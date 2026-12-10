import { DOOR_CHARS, LevelDef, WALL_CHARS } from './levels';

export const EMPTY = 0;
export const WALL = 1;
export const DOOR = 2;

export interface Door {
  x: number;
  y: number;
  /** D, r, b, y, H, or L for the boss room door once it seals. */
  kind: string;
  /** Texture key. */
  tex: string;
  /** 0 = shut, 1 = fully open. */
  open: number;
  /** 1 opening, -1 closing, 0 still. */
  dir: number;
  wait: number;
  /** Passage runs east-west, so the panel sits on the cell's x midline. */
  ew: boolean;
  /** Tag doors and secret walls stay open once opened. */
  stay: boolean;
}

const SOLID_DECOR = 'kxo';

export class World {
  w: number;
  h: number;
  cells: Uint8Array;
  tex: string[];
  doorAt: Int16Array;
  doors: Door[] = [];
  seen: Uint8Array;
  light: Float32Array;
  /** Cells monsters path around (solid decor). */
  block: Uint8Array;
  secret: Uint8Array;
  flow: Int16Array;
  exitOn = false;

  constructor(public def: LevelDef) {
    const m = def.map;
    this.h = m.length;
    this.w = m[0].length;
    const n = this.w * this.h;
    this.cells = new Uint8Array(n);
    this.tex = new Array(n).fill('');
    this.doorAt = new Int16Array(n).fill(-1);
    this.seen = new Uint8Array(n);
    this.light = new Float32Array(n);
    this.block = new Uint8Array(n);
    this.secret = new Uint8Array(n);
    this.flow = new Int16Array(n).fill(-1);
    const wallAt = (x: number, y: number) => WALL_CHARS.includes(m[y]?.[x] ?? '#');
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = m[y][x];
        const i = y * this.w + x;
        if (WALL_CHARS.includes(c)) {
          this.cells[i] = WALL;
          this.tex[i] = c;
        } else if (DOOR_CHARS.includes(c)) {
          this.cells[i] = DOOR;
          this.doorAt[i] = this.doors.length;
          this.tex[i] = c === 'H' ? def.wall : c;
          this.doors.push({ x, y, kind: c, tex: this.tex[i], open: 0, dir: 0, wait: 0, ew: wallAt(x, y - 1) && wallAt(x, y + 1), stay: c !== 'D' });
        } else {
          if (SOLID_DECOR.includes(c)) this.block[i] = 1;
          if (c === '$') this.secret[i] = 1;
        }
      }
    // Lighting: a base level plus warm pools around hanging lamps.
    this.light.fill(def.light);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (m[y][x] !== 'l') continue;
        for (let yy = y - 4; yy <= y + 4; yy++)
          for (let xx = x - 4; xx <= x + 4; xx++) {
            if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
            const d = Math.hypot(xx - x, yy - y);
            const i = yy * this.w + xx;
            this.light[i] = Math.min(1.25, this.light[i] + Math.max(0, 0.42 * (1 - d / 4.5)));
          }
      }
  }

  idx(x: number, y: number) {
    return y * this.w + x;
  }

  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  door(x: number, y: number): Door | null {
    if (!this.inside(x, y)) return null;
    const d = this.doorAt[y * this.w + x];
    return d >= 0 ? this.doors[d] : null;
  }

  /** Blocks movement. */
  solidCell(x: number, y: number): boolean {
    if (!this.inside(x, y)) return true;
    const c = this.cells[y * this.w + x];
    if (c === WALL) return true;
    if (c === DOOR) return this.doors[this.doorAt[y * this.w + x]].open < 0.9;
    return false;
  }

  /** Blocks sight and shots. */
  opaqueCell(x: number, y: number): boolean {
    if (!this.inside(x, y)) return true;
    const c = this.cells[y * this.w + x];
    if (c === WALL) return true;
    if (c === DOOR) return this.doors[this.doorAt[y * this.w + x]].open < 0.6;
    return false;
  }

  /** Circle of radius r at (x, y) overlaps a solid cell. */
  blocked(x: number, y: number, r: number): boolean {
    const x0 = Math.floor(x - r),
      x1 = Math.floor(x + r),
      y0 = Math.floor(y - r),
      y1 = Math.floor(y + r);
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if (this.solidCell(xx, yy)) return true;
    return false;
  }

  /** Amanatides-Woo walk from a to b; false if an opaque cell is crossed. */
  clear(ax: number, ay: number, bx: number, by: number): boolean {
    let x = Math.floor(ax),
      y = Math.floor(ay);
    const tx = Math.floor(bx),
      ty = Math.floor(by);
    const dx = bx - ax,
      dy = by - ay;
    const sx = dx > 0 ? 1 : -1,
      sy = dy > 0 ? 1 : -1;
    const ddx = dx === 0 ? 1e30 : Math.abs(1 / dx),
      ddy = dy === 0 ? 1e30 : Math.abs(1 / dy);
    let mx = dx === 0 ? 1e30 : (dx > 0 ? x + 1 - ax : ax - x) * ddx;
    let my = dy === 0 ? 1e30 : (dy > 0 ? y + 1 - ay : ay - y) * ddy;
    for (let i = 0; i < 128; i++) {
      if (x === tx && y === ty) return true;
      if (mx < my) {
        mx += ddx;
        x += sx;
      } else {
        my += ddy;
        y += sy;
      }
      if (x === tx && y === ty) return true;
      if (this.opaqueCell(x, y)) return false;
    }
    return true;
  }

  /** Distance along a ray to the first opaque cell. */
  cast(ax: number, ay: number, ang: number, max = 32): number {
    const dx = Math.cos(ang),
      dy = Math.sin(ang);
    let x = Math.floor(ax),
      y = Math.floor(ay);
    const sx = dx > 0 ? 1 : -1,
      sy = dy > 0 ? 1 : -1;
    const ddx = dx === 0 ? 1e30 : Math.abs(1 / dx),
      ddy = dy === 0 ? 1e30 : Math.abs(1 / dy);
    let mx = dx === 0 ? 1e30 : (dx > 0 ? x + 1 - ax : ax - x) * ddx;
    let my = dy === 0 ? 1e30 : (dy > 0 ? y + 1 - ay : ay - y) * ddy;
    for (let i = 0; i < 128; i++) {
      let d: number;
      if (mx < my) {
        d = mx;
        mx += ddx;
        x += sx;
      } else {
        d = my;
        my += ddy;
        y += sy;
      }
      if (d > max) return max;
      if (this.opaqueCell(x, y)) return d;
    }
    return max;
  }

  /** Monster-passable: open floor, plain doors (monsters open them) and opened tag doors. */
  walkable(x: number, y: number): boolean {
    if (!this.inside(x, y)) return false;
    const i = y * this.w + x;
    const c = this.cells[i];
    if (c === WALL || this.block[i]) return false;
    if (c === DOOR) {
      const d = this.doors[this.doorAt[i]];
      return d.kind === 'D' || d.open > 0.9;
    }
    return true;
  }

  /** Breadth-first distance field out from the player, used for monster pathing. */
  computeFlow(px: number, py: number) {
    const f = this.flow;
    f.fill(-1);
    const sx = Math.floor(px),
      sy = Math.floor(py);
    if (!this.inside(sx, sy)) return;
    const q = new Int32Array(this.w * this.h);
    let head = 0,
      tail = 0;
    q[tail++] = sy * this.w + sx;
    f[sy * this.w + sx] = 0;
    while (head < tail) {
      const i = q[head++];
      const x = i % this.w,
        y = (i / this.w) | 0;
      const d = f[i] + 1;
      if (d > 60) continue;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0),
          ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (!this.walkable(nx, ny)) continue;
        const j = ny * this.w + nx;
        if (f[j] >= 0) continue;
        f[j] = d;
        q[tail++] = j;
      }
    }
  }

  /** Cells a noise at (x, y) reaches through open space; closed doors muffle it. */
  noise(x: number, y: number, range: number): Set<number> {
    const out = new Set<number>();
    const sx = Math.floor(x),
      sy = Math.floor(y);
    const q: [number, number, number][] = [[sx, sy, 0]];
    out.add(sy * this.w + sx);
    while (q.length) {
      const [cx, cy, d] = q.shift()!;
      if (d >= range) continue;
      for (let k = 0; k < 4; k++) {
        const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0),
          ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (!this.inside(nx, ny)) continue;
        const j = ny * this.w + nx;
        if (out.has(j) || this.opaqueCell(nx, ny)) continue;
        out.add(j);
        q.push([nx, ny, d + 1]);
      }
    }
    return out;
  }

  /** Returns doors that just started moving, for sound. */
  update(dt: number, occupied: (x: number, y: number) => boolean): Door[] {
    const moved: Door[] = [];
    for (const d of this.doors) {
      if (d.dir > 0) {
        d.open = Math.min(1, d.open + dt * 1.8);
        if (d.open >= 1) {
          d.dir = 0;
          d.wait = d.stay ? Infinity : 4;
        }
      } else if (d.dir < 0) {
        if (occupied(d.x, d.y)) {
          d.dir = 1;
          moved.push(d);
          continue;
        }
        d.open = Math.max(0, d.open - dt * 1.8);
        if (d.open <= 0) d.dir = 0;
      } else if (d.open >= 1 && d.wait !== Infinity) {
        d.wait -= dt;
        if (d.wait <= 0) {
          if (occupied(d.x, d.y)) d.wait = 1;
          else {
            d.dir = -1;
            moved.push(d);
          }
        }
      }
    }
    return moved;
  }

  openDoor(d: Door): boolean {
    if (d.dir > 0 || (d.open >= 1 && d.dir === 0)) {
      if (d.open >= 1 && d.wait !== Infinity) d.wait = 4;
      return false;
    }
    d.dir = 1;
    return true;
  }
}
