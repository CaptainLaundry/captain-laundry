// Tiny orthographic ray caster for sprite models. Karts and drivers are built from
// ellipsoids, boxes and cylinders, then every pixel's nearest surface is handed to the
// quest Painter, so the sprites get the same top-left light, colour ramps, part edges and
// ink outline as every other Captain Laundry game, from any angle.
import { INK, lit, Painter, Ramp } from '../../quest/src/gfx';

export type V3 = [number, number, number];
type M3 = number[];

const I3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function mul(a: M3, b: M3): M3 {
  const o: M3 = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
}
const ap = (m: M3, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const apT = (m: M3, v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Yaw (around y, +x is right), pitch (around x, + tips the top forward) and roll (around z). */
export function euler(rx = 0, ry = 0, rz = 0): M3 {
  const cx = Math.cos(rx),
    sx = Math.sin(rx),
    cy = Math.cos(ry),
    sy = Math.sin(ry),
    cz = Math.cos(rz),
    sz = Math.sin(rz);
  const X = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  const Y = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const Z = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  return mul(Y, mul(X, Z));
}

export interface PrimOpts {
  rot?: V3;
  amb?: number;
  shift?: number;
  /** Prims sharing a group are painted as one part (no edge line between them). */
  group?: string;
  edge?: string | false;
  dither?: boolean;
  /** Softens box edges / cylinder rims so they catch the light. */
  bevel?: number;
  /** Ramp shift for a local hit point (treads, stripes, weave). */
  pat?: (p: V3, n: V3) => number;
}

interface Prim extends PrimOpts {
  kind: 'ell' | 'box' | 'cyl';
  c: V3;
  r: V3;
  R: M3;
  ramp: Ramp;
  key: string;
}

interface Decal {
  p: V3;
  col: string;
}

export class Model {
  prims: Prim[] = [];
  decals: Decal[] = [];
  private stack: { R: M3; t: V3 }[] = [{ R: I3, t: [0, 0, 0] }];
  private n = 0;

  private get top() {
    return this.stack[this.stack.length - 1];
  }

  /** Move the local frame (for a leaning driver, a steering wheel...). */
  push(t: V3, rot?: V3) {
    const T = this.top;
    this.stack.push({ R: rot ? mul(T.R, euler(...rot)) : T.R, t: add(T.t, ap(T.R, t)) });
  }
  pop() {
    if (this.stack.length > 1) this.stack.pop();
  }

  private prim(kind: Prim['kind'], c: V3, r: V3, ramp: Ramp, o: PrimOpts) {
    const T = this.top;
    const R = o.rot ? mul(T.R, euler(...o.rot)) : T.R;
    this.prims.push({ ...o, kind, c: add(T.t, ap(T.R, c)), r, R, ramp, key: o.group ?? `p${this.n++}` });
  }
  ell(c: V3, r: V3, ramp: Ramp, o: PrimOpts = {}) {
    this.prim('ell', c, r, ramp, o);
  }
  box(c: V3, r: V3, ramp: Ramp, o: PrimOpts = {}) {
    this.prim('box', c, r, ramp, o);
  }
  /** Cylinder along its local y axis; r = [radius x, half height, radius z]. */
  cyl(c: V3, r: V3, ramp: Ramp, o: PrimOpts = {}) {
    this.prim('cyl', c, r, ramp, o);
  }
  /** A single painted pixel on a surface (eyes, mouths, logos). */
  dot(p: V3, col: string) {
    const T = this.top;
    this.decals.push({ p: add(T.t, ap(T.R, p)), col });
  }
  /** Point on an ellipsoid surface, `yaw` degrees right of forward and `pitch` degrees up. */
  surf(c: V3, r: V3, yaw: number, pitch: number, col: string) {
    const a = (yaw * Math.PI) / 180,
      b = (pitch * Math.PI) / 180;
    this.dot([c[0] + Math.sin(a) * Math.cos(b) * r[0], c[1] + Math.sin(b) * r[1], c[2] + Math.cos(a) * Math.cos(b) * r[2]], col);
  }
}

interface Hit {
  t: number;
  n: V3;
  p: V3;
}

function hitPrim(pr: Prim, o: V3, d: V3): Hit | null {
  const [rx, ry, rz] = pr.r;
  if (pr.kind === 'ell') {
    const O: V3 = [o[0] / rx, o[1] / ry, o[2] / rz],
      D: V3 = [d[0] / rx, d[1] / ry, d[2] / rz];
    const a = dot(D, D),
      b = 2 * dot(O, D),
      c = dot(O, O) - 1;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    return { t, p, n: [p[0] / (rx * rx), p[1] / (ry * ry), p[2] / (rz * rz)] };
  }
  if (pr.kind === 'box') {
    let tmin = -Infinity,
      tmax = Infinity,
      ax = 0,
      sg = 1;
    for (let i = 0; i < 3; i++) {
      const r = pr.r[i];
      if (Math.abs(d[i]) < 1e-9) {
        if (o[i] < -r || o[i] > r) return null;
        continue;
      }
      let t1 = (-r - o[i]) / d[i],
        t2 = (r - o[i]) / d[i];
      let s = -1;
      if (t1 > t2) {
        const k = t1;
        t1 = t2;
        t2 = k;
        s = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        ax = i;
        sg = s;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    const p: V3 = [o[0] + d[0] * tmin, o[1] + d[1] * tmin, o[2] + d[2] * tmin];
    const n: V3 = [0, 0, 0];
    n[ax] = sg;
    const bv = pr.bevel ?? 0.45;
    if (bv) for (let i = 0; i < 3; i++) if (i !== ax) n[i] += bv * Math.pow(p[i] / pr.r[i], 7);
    return { t: tmin, p, n };
  }
  // cylinder along local y
  let best: Hit | null = null;
  const a = (d[0] * d[0]) / (rx * rx) + (d[2] * d[2]) / (rz * rz);
  if (a > 1e-9) {
    const b = 2 * ((o[0] * d[0]) / (rx * rx) + (o[2] * d[2]) / (rz * rz));
    const c = (o[0] * o[0]) / (rx * rx) + (o[2] * o[2]) / (rz * rz) - 1;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      const y = o[1] + d[1] * t;
      if (Math.abs(y) <= ry) {
        const p: V3 = [o[0] + d[0] * t, y, o[2] + d[2] * t];
        const bv = pr.bevel ?? 0.6;
        best = { t, p, n: [p[0] / (rx * rx), bv * Math.pow(y / ry, 9) * (1 / Math.min(rx, rz)), p[2] / (rz * rz)] };
      }
    }
  }
  if (Math.abs(d[1]) > 1e-9) {
    for (const s of [-1, 1]) {
      const t = (s * ry - o[1]) / d[1];
      if (best && t >= best.t) continue;
      const px = o[0] + d[0] * t,
        pz = o[2] + d[2] * t;
      const q = (px * px) / (rx * rx) + (pz * pz) / (rz * rz);
      if (q > 1) continue;
      const bv = pr.bevel ?? 0.6;
      const k = bv * Math.pow(q, 4);
      best = { t, p: [px, s * ry, pz], n: [(px / rx) * k, s, (pz / rz) * k] };
    }
  }
  return best;
}

export interface View {
  /** Kart heading relative to the camera, radians; + turns the nose to screen right. */
  yaw: number;
  pitch: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
}

export function renderModel(m: Model, v: View, outline: string | false = INK): HTMLCanvasElement {
  const th = -v.yaw,
    ph = v.pitch;
  const d: V3 = [Math.sin(th) * Math.cos(ph), -Math.sin(ph), Math.cos(th) * Math.cos(ph)];
  const r: V3 = [Math.cos(th), 0, -Math.sin(th)];
  const u: V3 = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];
  const { w, h, ox, oy } = v;
  const N = w * h;
  const zb = new Float32Array(N).fill(Infinity);
  const part = new Int32Array(N).fill(-1);
  const bright = new Float32Array(N);
  const keys: string[] = [];
  const keyIdx = new Map<string, number>();
  const pre = m.prims.map((pr) => {
    const sx = dot(pr.c, r),
      sy = dot(pr.c, u);
    const rad = Math.hypot(pr.r[0], pr.r[1], pr.r[2]) + 1;
    if (!keyIdx.has(pr.key)) {
      keyIdx.set(pr.key, keys.length);
      keys.push(pr.key);
    }
    return { pr, x0: ox + sx - rad, x1: ox + sx + rad, y0: oy - sy - rad, y1: oy - sy + rad, dl: apT(pr.R, d), k: keyIdx.get(pr.key)! };
  });
  const rampOf: Ramp[] = [];
  const optOf: Prim[] = [];
  for (const q of pre) {
    if (!rampOf[q.k]) {
      rampOf[q.k] = q.pr.ramp;
      optOf[q.k] = q.pr;
    }
  }
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const sx = px + 0.5 - ox,
        sy = oy - (py + 0.5);
      const O: V3 = [sx * r[0] + sy * u[0] - 500 * d[0], sx * r[1] + sy * u[1] - 500 * d[1], sx * r[2] + sy * u[2] - 500 * d[2]];
      let bt = Infinity,
        bh: Hit | null = null,
        bq: (typeof pre)[0] | null = null;
      for (const q of pre) {
        if (px + 0.5 < q.x0 || px + 0.5 > q.x1 || py + 0.5 < q.y0 || py + 0.5 > q.y1) continue;
        const ol = apT(q.pr.R, [O[0] - q.pr.c[0], O[1] - q.pr.c[1], O[2] - q.pr.c[2]]);
        const hh = hitPrim(q.pr, ol, q.dl);
        if (hh && hh.t > 0 && hh.t < bt) {
          bt = hh.t;
          bh = hh;
          bq = q;
        }
      }
      if (!bh || !bq) continue;
      const i = py * w + px;
      zb[i] = bt;
      part[i] = bq.k;
      const nm = ap(bq.pr.R, bh.n);
      const len = Math.hypot(nm[0], nm[1], nm[2]) || 1;
      const nx = dot(nm, r) / len,
        ny = -dot(nm, u) / len,
        nz = -dot(nm, d) / len;
      let b = lit(nx, ny, Math.max(0, nz), bq.pr.amb ?? 0.2);
      if (bq.pr.pat) b += bq.pr.pat(bh.p, bh.n) / Math.max(1, bq.pr.ramp.length - 1);
      if (bq.pr.shift) b += bq.pr.shift / Math.max(1, bq.pr.ramp.length - 1);
      bright[i] = b;
    }
  const p = new Painter(w, h);
  for (let k = 0; k < keys.length; k++) {
    const o = optOf[k];
    if (!o) continue;
    p.shape(
      (x, y) => {
        const i = Math.floor(y) * w + Math.floor(x);
        return part[i] === k ? bright[i] : null;
      },
      rampOf[k],
      { edge: o.edge, dither: o.dither },
    );
  }
  for (const dc of m.decals) {
    const x = Math.floor(ox + dot(dc.p, r)),
      y = Math.floor(oy - dot(dc.p, u));
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const t = dot(dc.p, d) + 500;
    if (t <= zb[y * w + x] + 1.6) p.px(x, y, dc.col);
  }
  return p.render(outline);
}
