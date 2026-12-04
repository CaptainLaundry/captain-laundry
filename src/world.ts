import type { SpriteLib } from './sprites';

export interface Prop {
  img: HTMLCanvasElement;
  x: number; // top-left in world units
  y: number;
  block?: { x: number; y: number; w: number; h: number };
  glow?: string;
  float?: number; // bob phase for floating decor
}

const CHUNK = 200;

function hash(a: number, b: number, s: number): () => number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  let st = (h ^ (h >>> 16)) >>> 0 || 7;
  return () => {
    st ^= st << 13;
    st ^= st >>> 17;
    st ^= st << 5;
    return ((st >>> 0) % 1000003) / 1000003;
  };
}

export class World {
  chunks = new Map<number, Prop[]>();
  constructor(
    public stage: string,
    private lib: SpriteLib,
    private seed: number,
  ) {}

  private key(cx: number, cy: number) {
    return (cx + 30000) * 65536 + (cy + 30000);
  }

  chunk(cx: number, cy: number): Prop[] {
    const k = this.key(cx, cy);
    let c = this.chunks.get(k);
    if (!c) {
      c = this.generate(cx, cy);
      this.chunks.set(k, c);
      if (this.chunks.size > 600) this.chunks.clear();
    }
    return c;
  }

  private generate(cx: number, cy: number): Prop[] {
    const out: Prop[] = [];
    const r = hash(cx, cy, this.seed);
    const ox = cx * CHUNK,
      oy = cy * CHUNK;
    const P = this.lib.props;
    const place = (img: HTMLCanvasElement, blockFrac: number | null, opts: Partial<Prop> = {}, inset = 2) => {
      const x = ox + 10 + r() * (CHUNK - img.width - 20);
      const y = oy + 10 + r() * (CHUNK - img.height - 20);
      if (Math.abs(x + img.width / 2) < 90 + img.width / 2 && Math.abs(y + img.height / 2) < 80 + img.height / 2) return;
      for (const o of out) {
        if (x < o.x + o.img.width + 8 && x + img.width + 8 > o.x && y < o.y + o.img.height + 8 && y + img.height + 8 > o.y) return;
      }
      const p: Prop = { img, x, y, ...opts };
      if (blockFrac !== null) {
        const bh = img.height * blockFrac;
        p.block = { x: x + inset, y: y + img.height - bh, w: img.width - inset * 2, h: bh - 2 };
      }
      out.push(p);
    };
    const pick = <T>(arr: T[]) => arr[Math.floor(r() * arr.length)];

    if (this.stage === 'suds') {
      const roll = r();
      if (roll < 0.35) place(pick([P.washers3, P.washers4, P.washers2]), 0.92);
      else if (roll < 0.6) {
        place(P.table, 0.7);
        const t = out[out.length - 1];
        if (t && t.img === P.table) {
          out.push({ img: P.stool, x: t.x + 4, y: t.y + t.img.height + 2 });
          out.push({ img: P.stool, x: t.x + t.img.width - 14, y: t.y + t.img.height + 2 });
        }
      } else if (roll < 0.68) place(P.vending, 0.9);
      if (r() < 0.45) place(pick([P.plant, P.cart]), 0.6);
      if (r() < 0.2) place(P.wet, null);
      if (r() < 0.25) place(P.basketP, 0.6);
    } else if (this.stage === 'sock') {
      if (r() < 0.32) {
        const i = Math.floor(r() * 4);
        place(P['portal' + i], null, { glow: ['purple', 'orange', 'blue', 'pink'][i] });
      }
      const n = 1 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) place(pick(this.lib.socks).img, null, { float: r() * 6 });
    } else if (this.stage === 'country') {
      if (r() < 0.38) {
        place(pick([P.line0, P.line1]), null);
        const l = out[out.length - 1];
        if (l) {
          l.block = { x: l.x + 1, y: l.y + l.img.height - 10, w: 6, h: 8 };
          out.push({ img: P.flowers0, x: l.x + 30, y: l.y + l.img.height - 4 });
          // second post
          out.push({ img: P.flowers1, x: l.x + l.img.width - 20, y: l.y + l.img.height - 2, block: { x: l.x + l.img.width - 7, y: l.y + l.img.height - 10, w: 6, h: 8 } });
        }
      }
      if (r() < 0.5) place(pick([P.bush0, P.bush1]), 0.7);
      if (r() < 0.25) place(P.rockG, 0.7);
      if (r() < 0.25) place(P.basketP, 0.6);
      for (let i = 0; i < 2; i++) if (r() < 0.6) place(pick([P.flowers0, P.flowers1]), null);
    } else {
      const roll = r();
      if (roll < 0.3) {
        const i = Math.floor(r() * 3);
        place([P.crystalP, P.crystalO, P.crystalB][i], 0.6, { glow: ['purple', 'orange', 'blue'][i] });
      } else if (roll < 0.5) place(P.pipe, 0.8, {}, 0);
      if (r() < 0.45) place(P.rockC, 0.7);
      if (r() < 0.3) place(P.vent, null);
      for (let i = 0; i < 2; i++) if (r() < 0.5) place(P.lint, null);
    }
    return out;
  }

  /** Props overlapping a world rect. */
  query(x0: number, y0: number, x1: number, y1: number, out: Prop[]) {
    out.length = 0;
    const c0 = Math.floor((x0 - 100) / CHUNK),
      c1 = Math.floor(x1 / CHUNK);
    const r0 = Math.floor((y0 - 100) / CHUNK),
      r1 = Math.floor(y1 / CHUNK);
    for (let cy = r0; cy <= r1; cy++)
      for (let cx = c0; cx <= c1; cx++) for (const p of this.chunk(cx, cy)) out.push(p);
    return out;
  }

  /** Pushes a circle out of blocking props. Returns the corrected position in `pos`. */
  collide(pos: { x: number; y: number }, r: number) {
    const cx0 = Math.floor((pos.x - r) / CHUNK),
      cx1 = Math.floor((pos.x + r) / CHUNK);
    const cy0 = Math.floor((pos.y - r) / CHUNK),
      cy1 = Math.floor((pos.y + r) / CHUNK);
    for (let cy = cy0; cy <= cy1; cy++)
      for (let cx = cx0; cx <= cx1; cx++) {
        const props = this.chunk(cx, cy);
        for (let i = 0; i < props.length; i++) {
          const b = props[i].block;
          if (!b) continue;
          const nx = Math.max(b.x, Math.min(pos.x, b.x + b.w));
          const ny = Math.max(b.y, Math.min(pos.y, b.y + b.h));
          const dx = pos.x - nx,
            dy = pos.y - ny;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r * r) continue;
          if (d2 > 0.0001) {
            const d = Math.sqrt(d2);
            pos.x = nx + (dx / d) * r;
            pos.y = ny + (dy / d) * r;
          } else {
            // centre inside the box: exit via the nearest side
            const l = pos.x - b.x,
              rr = b.x + b.w - pos.x,
              t = pos.y - b.y,
              bb = b.y + b.h - pos.y;
            const m = Math.min(l, rr, t, bb);
            if (m === l) pos.x = b.x - r;
            else if (m === rr) pos.x = b.x + b.w + r;
            else if (m === t) pos.y = b.y - r;
            else pos.y = b.y + b.h + r;
          }
        }
      }
  }
}
