// Software raycaster: textured floors/ceilings, walls with sliding mid-cell doors, per-cell
// light with distance fade, and depth-tested billboard sprites. Writes straight into an
// ImageData so it stays fast on phones.
import { canvas } from '../../quest/src/gfx';
import type { Spr } from './art';
import type { Tex, TexSet } from './tex';
import { DOOR, WALL, World } from './world';

/** Scales a packed ABGR colour by s/256, saturating each channel (lamps push light above 1). */
function shade(c: number, s: number): number {
  const r = ((c & 255) * s) >> 8,
    g = (((c >>> 8) & 255) * s) >> 8,
    b = (((c >>> 16) & 255) * s) >> 8;
  return (0xff000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r)) >>> 0;
}

export interface RSprite {
  x: number;
  y: number;
  /** Height of the sprite's bottom above the floor, in wall heights. */
  z: number;
  /** World height in wall heights. */
  hgt: number;
  spr: Spr;
  full?: boolean;
  ghost?: boolean;
  flash?: boolean;
  dist?: number;
}

export interface Cam {
  x: number;
  y: number;
  a: number;
  /** Eye height offset in wall heights (negative when dying). */
  dz?: number;
}

export class Renderer {
  w = 0;
  h = 0;
  canvas = canvas(1, 1);
  private g = this.canvas.getContext('2d')!;
  private img!: ImageData;
  private px!: Uint32Array;
  zbuf = new Float32Array(1);
  /** Focal length in pixels, shared with picking. */
  f = 1;

  resize(w: number, h: number) {
    w = Math.max(16, Math.round(w));
    h = Math.max(16, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.img = this.g.createImageData(w, h);
    this.px = new Uint32Array(this.img.data.buffer);
    this.zbuf = new Float32Array(w);
  }

  render(world: World, T: TexSet, cam: Cam, sprites: RSprite[], fog: number, floor: Tex, ceil: Tex) {
    const W = this.w,
      H = this.h,
      px = this.px,
      zb = this.zbuf;
    const half = H / 2;
    const eye = 0.5 + (cam.dz ?? 0);
    const planeLen = Math.min(1, Math.max(0.66, (W / H) * 0.5));
    const f = W / 2 / planeLen;
    this.f = f;
    const dirX = Math.cos(cam.a),
      dirY = Math.sin(cam.a);
    const plX = -dirY * planeLen,
      plY = dirX * planeLen;
    const mw = world.w,
      mh = world.h,
      light = world.light;
    const fd = floor.d,
      cd = ceil.d;

    // ---- floor and ceiling, row by row
    const r0x = dirX - plX,
      r0y = dirY - plY,
      r1x = dirX + plX,
      r1y = dirY + plY;
    for (let y = 0; y < H; y++) {
      const below = y >= half;
      const p = below ? y + 0.5 - half : half - y - 0.5;
      if (p <= 0) continue;
      const camZ = below ? eye : 1 - eye;
      const rowDist = (camZ * f) / p;
      const fade = Math.max(0.08, Math.min(1, 1.15 - rowDist * fog));
      const sx = (rowDist * (r1x - r0x)) / W,
        sy = (rowDist * (r1y - r0y)) / W;
      let fx = cam.x + rowDist * r0x,
        fy = cam.y + rowDist * r0y;
      const tex = below ? fd : cd;
      let o = y * W;
      for (let x = 0; x < W; x++, o++) {
        const cx = fx | 0,
          cy = fy | 0;
        let L = 0.5;
        if (cx >= 0 && cy >= 0 && cx < mw && cy < mh) L = light[cy * mw + cx];
        const s = (L * fade * 256) | 0;
        const c = tex[((((fy - cy) * 64) | 0) << 6) + (((fx - cx) * 64) | 0)];
        px[o] = shade(c, s);
        fx += sx;
        fy += sy;
      }
    }

    // ---- walls
    const cells = world.cells,
      doorAt = world.doorAt,
      doors = world.doors,
      texk = world.tex,
      seen = world.seen;
    for (let x = 0; x < W; x++) {
      const camX = (2 * x) / W - 1;
      const rdx = dirX + plX * camX,
        rdy = dirY + plY * camX;
      let mx = cam.x | 0,
        my = cam.y | 0;
      const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx),
        ddy = rdy === 0 ? 1e30 : Math.abs(1 / rdy);
      const stx = rdx < 0 ? -1 : 1,
        sty = rdy < 0 ? -1 : 1;
      let sdx = rdx < 0 ? (cam.x - mx) * ddx : (mx + 1 - cam.x) * ddx;
      let sdy = rdy < 0 ? (cam.y - my) * ddy : (my + 1 - cam.y) * ddy;
      let side = 0,
        perp = 64,
        u = 0,
        t: Tex | null = null,
        prev = my * mw + mx,
        inDoor = false;
      for (let it = 0; it < 96; it++) {
        if (sdx < sdy) {
          sdx += ddx;
          mx += stx;
          side = 0;
        } else {
          sdy += ddy;
          my += sty;
          side = 1;
        }
        if (mx < 0 || my < 0 || mx >= mw || my >= mh) break;
        const ci = my * mw + mx;
        const c = cells[ci];
        if (c === WALL) {
          perp = side === 0 ? sdx - ddx : sdy - ddy;
          u = side === 0 ? cam.y + perp * rdy : cam.x + perp * rdx;
          u -= Math.floor(u);
          if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) u = 1 - u;
          const k = texk[ci];
          t = inDoor ? T.jamb : k === 'X' && world.exitOn ? T.exitOn : T.walls[k];
          seen[ci] = 1;
          break;
        }
        if (c === DOOR) {
          const d = doors[doorAt[ci]];
          if (d.ew) {
            if (rdx !== 0) {
              const tt = (mx + 0.5 - cam.x) / rdx;
              const hy = cam.y + tt * rdy;
              if (tt > 0 && Math.floor(hy) === my) {
                const fr = hy - my;
                if (fr >= d.open) {
                  perp = tt;
                  u = fr - d.open;
                  side = 0;
                  t = T.walls[d.tex];
                  seen[ci] = 1;
                  break;
                }
              }
            }
          } else if (rdy !== 0) {
            const tt = (my + 0.5 - cam.y) / rdy;
            const hx = cam.x + tt * rdx;
            if (tt > 0 && Math.floor(hx) === mx) {
              const fr = hx - mx;
              if (fr >= d.open) {
                perp = tt;
                u = fr - d.open;
                side = 1;
                t = T.walls[d.tex];
                seen[ci] = 1;
                break;
              }
            }
          }
          seen[ci] = 1;
          inDoor = true;
          prev = ci;
          continue;
        }
        inDoor = false;
        prev = ci;
      }
      zb[x] = perp;
      if (!t) continue;
      const lineH = f / perp;
      const top = half - lineH * (1 - eye);
      const y0 = Math.max(0, Math.ceil(top)),
        y1 = Math.min(H, Math.ceil(top + lineH));
      const L = light[prev] * (side === 1 ? 0.82 : 1);
      const fade = Math.max(0.08, Math.min(1, 1.15 - perp * fog));
      const s = (L * fade * 256) | 0;
      const col = (Math.min(63, (u * 64) | 0)) << 6;
      const td = t.d;
      const vs = 64 / lineH;
      let v = (y0 - top) * vs;
      let o = y0 * W + x;
      for (let y = y0; y < y1; y++, o += W) {
        const c = td[col + ((v | 0) & 63)];
        px[o] = shade(c, s);
        v += vs;
      }
    }

    // ---- sprites, far to near
    const rx = -dirY,
      ry = dirX;
    for (const sp of sprites) {
      const dx = sp.x - cam.x,
        dy = sp.y - cam.y;
      sp.dist = dx * dirX + dy * dirY;
    }
    sprites.sort((a, b) => b.dist! - a.dist!);
    for (const sp of sprites) {
      const depth = sp.dist!;
      if (depth < 0.12) continue;
      const lat = (sp.x - cam.x) * rx + (sp.y - cam.y) * ry;
      const sx = W / 2 + (lat / depth) * f;
      const S = sp.spr;
      const hPx = (sp.hgt * f) / depth;
      const wPx = (hPx * S.w) / S.h;
      const left = sx - wPx / 2;
      const x0 = Math.max(0, Math.ceil(left)),
        x1 = Math.min(W, Math.ceil(left + wPx));
      if (x0 >= x1) continue;
      const bottom = half + ((eye - sp.z) * f) / depth;
      const top = bottom - hPx;
      const y0 = Math.max(0, Math.ceil(top)),
        y1 = Math.min(H, Math.ceil(bottom));
      if (y0 >= y1) continue;
      let s = 256;
      if (!sp.full) {
        const cx = sp.x | 0,
          cy = sp.y | 0;
        const L = cx >= 0 && cy >= 0 && cx < mw && cy < mh ? light[cy * mw + cx] : 0.6;
        s = (L * Math.max(0.08, Math.min(1, 1.15 - depth * fog)) * 256) | 0;
      }
      const us = S.w / wPx,
        vs = S.h / hPx;
      const sd = S.d,
        sh = S.h;
      const ghost = sp.ghost,
        flash = sp.flash;
      for (let x = x0; x < x1; x++) {
        if (depth >= zb[x]) continue;
        const col = Math.min(S.w - 1, ((x - left) * us) | 0) * sh;
        let v = (y0 - top) * vs;
        let o = y0 * W + x;
        for (let y = y0; y < y1; y++, o += W, v += vs) {
          const c = sd[col + Math.min(sh - 1, v | 0)];
          if (c >>> 24 < 128) continue;
          if (ghost && ((x + y) & 1)) continue;
          if (flash) {
            px[o] = 0xff000000 | (Math.min(255, (((c >>> 16) & 255) >> 1) + 150) << 16) | (Math.min(255, (((c >>> 8) & 255) >> 1) + 150) << 8) | Math.min(255, ((c & 255) >> 1) + 150);
          } else px[o] = shade(c, s);
        }
      }
    }
    this.g.putImageData(this.img, 0, 0);
  }
}
