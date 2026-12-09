// Shaded pixel painter: shapes are lit by a fixed top-left light and quantized
// onto hand-picked colour ramps, then outlined. Every sprite and tile uses it,
// so the whole game shares one lighting model.

export type Ramp = string[];
export type Shader = (x: number, y: number) => number | null;

export const INK = '#16131f';

const LV = (() => {
  const v = [-0.5, -0.68, 0.55];
  const m = Math.hypot(v[0], v[1], v[2]);
  return v.map((n) => n / m);
})();

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const R = {
  silver: ['#252838', '#41485b', '#626b80', '#8891a5', '#adb5c5', '#d3d9e4', '#f7f9fc'],
  navy: ['#0b1438', '#132463', '#1c3488', '#2848ad', '#3d66d1', '#5d86e8'],
  yellow: ['#7a4e00', '#c08a06', '#e9b512', '#f9d23a', '#ffe77a', '#fff6c2'],
  red: ['#3d0a10', '#6c1320', '#981c29', '#be2730', '#dc4339', '#f06b55'],
  gold: ['#5a3c00', '#a87508', '#e2ae1e', '#f8d457', '#fff1a6'],
  white: ['#9fb0cc', '#d8e2f2', '#ffffff'],
  grass: ['#173d1f', '#235a2a', '#2f7634', '#3f9440', '#5ab14d', '#83cc63'],
  leaf: ['#0f2d18', '#1b4a24', '#286830', '#37873b', '#4ea648', '#74c35c', '#a3df7c'],
  dirt: ['#4a2f1c', '#6e4a2c', '#93673e', '#b58a55', '#d3ad74', '#ead19c'],
  wood: ['#2e1a0c', '#4f2f16', '#764822', '#9c6633', '#c08a4c', '#ddb071'],
  wicker: ['#3a220e', '#64401c', '#8d5f2c', '#b5833f', '#d7a95c', '#f0cf86'],
  stone: ['#1e2029', '#33363f', '#4b4f5b', '#666b78', '#868c99', '#a9afbb', '#cdd2db'],
  slate: ['#121a24', '#1d2a38', '#2a3c4f', '#3a5167', '#4f6b83', '#6b89a0', '#91aec2'],
  water: ['#0c2348', '#123a72', '#1a5aa0', '#2a7fc6', '#4ea4e0', '#8acdf2', '#d6f1ff'],
  lint: ['#2e2a3f', '#4b4662', '#6e6888', '#948fab', '#bbb7cd', '#dfdcea', '#ffffff'],
  bone: ['#3e3730', '#6d655a', '#9f978a', '#cbc4b4', '#ebe6d8', '#fffdf4'],
  purple: ['#1c0b33', '#33135a', '#4e1e84', '#6c2fae', '#8e4fd2', '#b27ff0', '#d9b8ff'],
  enamel: ['#3a4250', '#69748a', '#9ba6bb', '#c6cfdd', '#e7ecf4', '#ffffff'],
  pink: ['#4d1530', '#83254f', '#b83c72', '#e05f95', '#f58fb7', '#ffc4db'],
  skin: ['#5c2d16', '#91502b', '#c27c4c', '#e2a473', '#f5c79a', '#ffe4c4'],
  brick: ['#2f1412', '#561f1a', '#7d2e24', '#a3442f', '#c4613e', '#dd8a5c'],
  roof: ['#0b1438', '#16285e', '#20398a', '#2e50b0', '#4672d0'],
  teal: ['#0b2a2c', '#124245', '#1b5f60', '#27807d', '#3ea39b', '#66c6b9', '#a5e8da'],
  moth: ['#2b1d14', '#4a3423', '#715339', '#9a7754', '#c3a079', '#e5c9a3', '#fff0d6'],
  fire: ['#6e1a08', '#b8360c', '#ef6c17', '#ffa431', '#ffd85c', '#fff6c4'],
  zap: ['#4a3800', '#a88400', '#f2d22a', '#fff27a', '#ffffff'],
};

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function ctx(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return g;
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export function noise2(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/** Lambert term for a surface normal, remapped so unlit sides stay readable. */
export function lit(nx: number, ny: number, nz: number, amb = 0.18): number {
  const d = nx * LV[0] + ny * LV[1] + nz * LV[2];
  return Math.pow(clamp(amb + (1 - amb) * Math.max(0, d) * 1.12), 1.45);
}

export function sphere(cx: number, cy: number, rx: number, ry: number, amb = 0.18, wobble?: (a: number) => number): Shader {
  return (x, y) => {
    const dx = (x - cx) / rx,
      dy = (y - cy) / ry;
    let d = dx * dx + dy * dy;
    if (wobble) d /= wobble(Math.atan2(dy, dx)) ** 2;
    if (d > 1) return null;
    return lit(dx, dy, Math.sqrt(1 - Math.min(1, dx * dx + dy * dy)), amb);
  };
}

/** Vertical cylinder in a rounded box; `ty` tilts the normal for a top highlight. */
export function cyl(x0: number, y0: number, x1: number, y1: number, rad = 0, amb = 0.2, ty = -0.25): Shader {
  const cx = (x0 + x1) / 2,
    hw = (x1 - x0) / 2;
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    if (rad > 0) {
      const qx = Math.max(x0 + rad - x, x - (x1 - rad), 0);
      const qy = Math.max(y0 + rad - y, y - (y1 - rad), 0);
      if (qx * qx + qy * qy > rad * rad) return null;
    }
    const nx = clamp((x - cx) / (hw + 0.5), -0.95, 0.95);
    const t = (y - y0) / Math.max(1, y1 - y0);
    const ny = ty * (1 - t * 2);
    return lit(nx, ny, Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)), amb);
  };
}

/** Horizontal cylinder (arms pointing sideways, logs, pipes). */
export function cylH(x0: number, y0: number, x1: number, y1: number, rad = 0, amb = 0.2): Shader {
  const cy = (y0 + y1) / 2,
    hh = (y1 - y0) / 2;
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    if (rad > 0) {
      const qx = Math.max(x0 + rad - x, x - (x1 - rad), 0);
      const qy = Math.max(y0 + rad - y, y - (y1 - rad), 0);
      if (qx * qx + qy * qy > rad * rad) return null;
    }
    const ny = clamp((y - cy) / (hh + 0.5), -0.95, 0.95);
    return lit(-0.15, ny, Math.sqrt(Math.max(0.05, 1 - ny * ny)), amb);
  };
}

export function poly(pts: [number, number][], shade: (x: number, y: number) => number): Shader {
  return (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i],
        [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside ? shade(x, y) : null;
  };
}

export function box(x0: number, y0: number, x1: number, y1: number, shade: number | ((x: number, y: number) => number)): Shader {
  return (x, y) => (x < x0 || x > x1 || y < y0 || y > y1 ? null : typeof shade === 'number' ? shade : shade(x, y));
}

export interface ShapeOpts {
  edge?: string | false;
  dither?: boolean;
  /** Only paint over pixels that already belong to this part id. */
  clip?: number;
  /** Shift the ramp index (negative = darker), handy for far-side limbs. */
  shift?: number;
}

export class Painter {
  col: string[];
  pid: Int32Array;
  private next = 1;
  constructor(public w: number, public h: number) {
    this.col = new Array(w * h).fill('');
    this.pid = new Int32Array(w * h);
  }

  shape(f: Shader, ramp: Ramp, o: ShapeOpts = {}): number {
    const id = this.next++;
    const n = ramp.length;
    const mine: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        if (o.clip !== undefined && this.pid[i] !== o.clip) continue;
        const b = f(x + 0.5, y + 0.5);
        if (b === null) continue;
        let v = clamp(b) * (n - 1) + (o.shift ?? 0);
        if (o.dither) {
          const base = Math.floor(v);
          v = base + (v - base > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0);
        } else v = Math.round(v);
        this.col[i] = ramp[clamp(v, 0, n - 1) | 0];
        this.pid[i] = id;
        mine.push(i);
      }
    if (o.edge !== false) {
      const ec = o.edge ?? ramp[0];
      const set: number[] = [];
      for (const i of mine) {
        const x = i % this.w,
          y = (i / this.w) | 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
          const p = this.pid[ny * this.w + nx];
          if (p !== 0 && p !== id && p !== o.clip) {
            set.push(i);
            break;
          }
        }
      }
      for (const i of set) this.col[i] = ec;
    }
    return id;
  }

  px(x: number, y: number, c: string, id?: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.col[i] = c;
    if (id !== undefined) this.pid[i] = id;
    else if (!this.pid[i]) this.pid[i] = -1;
  }

  rows(x0: number, y0: number, rows: string[], pal: Record<string, string>) {
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) if (pal[r[x]]) this.px(x0 + x, y0 + y, pal[r[x]]);
    });
  }

  get(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return '';
    return this.col[y * this.w + x];
  }

  render(outline: string | false = INK): HTMLCanvasElement {
    const c = canvas(this.w, this.h);
    const g = c.getContext('2d')!;
    const img = g.createImageData(this.w, this.h);
    const d = img.data;
    const put = (i: number, hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      d[i * 4] = (n >> 16) & 255;
      d[i * 4 + 1] = (n >> 8) & 255;
      d[i * 4 + 2] = n & 255;
      d[i * 4 + 3] = 255;
    };
    for (let i = 0; i < this.col.length; i++) if (this.col[i]) put(i, this.col[i]);
    if (outline) {
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) {
          const i = y * this.w + x;
          if (this.col[i]) continue;
          if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) put(i, outline);
        }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
}

export function flipX(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const g = ctx(c);
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

export function rotate90(src: HTMLCanvasElement, turns: number): HTMLCanvasElement {
  const t = ((turns % 4) + 4) % 4;
  const c = canvas(t % 2 ? src.height : src.width, t % 2 ? src.width : src.height);
  const g = ctx(c);
  g.translate(c.width / 2, c.height / 2);
  g.rotate((t * Math.PI) / 2);
  g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

export function silhouette(src: HTMLCanvasElement, color = '#ffffff'): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const g = ctx(c);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export function scaled(src: HTMLCanvasElement, s: number): HTMLCanvasElement {
  const c = canvas(src.width * s, src.height * s);
  ctx(c).drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// ---------------------------------------------------------------------------
// Crisp pixel text (Press Start 2P, alpha-thresholded so it stays on-grid)
// ---------------------------------------------------------------------------
const textCache = new Map<string, HTMLCanvasElement>();

export function textImg(s: string, color: string, size = 8, shadow: string | null = INK): HTMLCanvasElement {
  const key = `${s}|${color}|${size}|${shadow}`;
  const hit = textCache.get(key);
  if (hit) return hit;
  const font = `${size}px "Press Start 2P"`;
  const m = canvas(1, 1).getContext('2d')!;
  m.font = font;
  const w = Math.ceil(m.measureText(s).width) + 2;
  const h = size + 2;
  const raw = canvas(w, h);
  const g = raw.getContext('2d')!;
  g.font = font;
  g.textBaseline = 'top';
  g.fillStyle = '#fff';
  g.fillText(s, 0, 0);
  const id = g.getImageData(0, 0, w, h);
  const out = canvas(w, h);
  const og = out.getContext('2d')!;
  const od = og.createImageData(w, h);
  const parse = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const fc = parse(color);
  const sc = shadow ? parse(shadow) : null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const on = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < w && yy < h && id.data[(yy * w + xx) * 4 + 3] > 110;
      const i = (y * w + x) * 4;
      let c: number[] | null = null;
      if (on(x, y)) c = fc;
      else if (sc && (on(x - 1, y - 1) || on(x - 1, y) || on(x, y - 1))) c = sc;
      if (c) {
        od.data[i] = c[0];
        od.data[i + 1] = c[1];
        od.data[i + 2] = c[2];
        od.data[i + 3] = 255;
      }
    }
  og.putImageData(od, 0, 0);
  textCache.set(key, out);
  return out;
}

export function drawText(g: CanvasRenderingContext2D, s: string, x: number, y: number, color = '#ffffff', size = 8, align: 'left' | 'center' | 'right' = 'left', shadow: string | null = INK) {
  const t = textImg(s, color, size, shadow);
  const ox = align === 'center' ? Math.round(t.width / 2) : align === 'right' ? t.width : 0;
  g.drawImage(t, Math.round(x - ox), Math.round(y));
}
