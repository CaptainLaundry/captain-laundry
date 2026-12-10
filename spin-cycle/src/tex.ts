// Wall, floor and ceiling textures, all generated in code. Walls are stored column-major so the
// raycaster reads each wall slice from contiguous memory; floors and ceilings are row-major.
import { box, canvas, ctx, cyl, drawText, noise2, Painter, poly, R, sphere } from '../../quest/src/gfx';

export const TS = 64;

export interface Tex {
  w: number;
  h: number;
  d: Uint32Array;
}

const rgbInt = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
};
const rampCache = new Map<string[], Uint32Array>();
function pick(ramp: string[], v: number): number {
  let a = rampCache.get(ramp);
  if (!a) {
    a = Uint32Array.from(ramp.map(rgbInt));
    rampCache.set(ramp, a);
  }
  const i = Math.max(0, Math.min(ramp.length - 1, Math.round(v * (ramp.length - 1))));
  return a[i];
}

function fill(f: (x: number, y: number) => number): Uint32Array {
  const d = new Uint32Array(TS * TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) d[y * TS + x] = f(x, y);
  return d;
}

function fromCanvas(c: HTMLCanvasElement): Uint32Array {
  const g = c.getContext('2d')!;
  const id = g.getImageData(0, 0, c.width, c.height);
  return new Uint32Array(id.data.buffer.slice(0));
}

function toCanvas(d: Uint32Array, w = TS, h = TS): HTMLCanvasElement {
  const c = canvas(w, h);
  const g = c.getContext('2d')!;
  const id = g.createImageData(w, h);
  new Uint32Array(id.data.buffer).set(d);
  g.putImageData(id, 0, 0);
  return c;
}

function colMajor(d: Uint32Array): Tex {
  const o = new Uint32Array(TS * TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) o[x * TS + y] = d[y * TS + x];
  return { w: TS, h: TS, d: o };
}

/** Layered value noise in 0..1, tiling every 64 px. */
function fbm(x: number, y: number, seed: number, scale = 8): number {
  let v = 0,
    amp = 0.5,
    s = scale;
  for (let o = 0; o < 3; o++) {
    const cells = TS / s;
    const gx = x / s,
      gy = y / s;
    const x0 = Math.floor(gx),
      y0 = Math.floor(gy);
    const fx = gx - x0,
      fy = gy - y0;
    const n = (a: number, b: number) => noise2(((a % cells) + cells) % cells, ((b % cells) + cells) % cells, seed + o * 31);
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    const top = n(x0, y0) * (1 - sx) + n(x0 + 1, y0) * sx;
    const bot = n(x0, y0 + 1) * (1 - sx) + n(x0 + 1, y0 + 1) * sx;
    v += (top * (1 - sy) + bot * sy) * amp;
    amp *= 0.5;
    s /= 2;
  }
  return v / 0.875;
}

const TILE = ['#7f909c', '#a9bac3', '#c9d8de', '#dbe7ea', '#eef5f6'];
const TEAL = ['#0f3d3d', '#1a5c5a', '#24807b', '#36a39a', '#5cc4b6'];
const GROUT = rgbInt('#5d6b76');
const INKI = rgbInt('#16131f');

// ------------------------------------------------------------------ walls
function tileWall(): Uint32Array {
  return fill((x, y) => {
    const band = y >= 44 && y < 52;
    const s = band ? 8 : 16;
    const tx = x % s,
      ty = band ? (y - 44) % 8 : y % 16;
    if (tx === 0 || ty === 0 || (band && y === 51)) return GROUT;
    const tid = noise2(Math.floor(x / s), Math.floor(y / s), band ? 9 : 3);
    let v = 0.62 + tid * 0.18 + (noise2(x, y, 5) - 0.5) * 0.1;
    if (tx === 1 || ty === 1) v += 0.25;
    if (tx === s - 1 || ty === s - 1) v -= 0.25;
    if (y > 54) v -= (y - 54) * 0.03 * fbm(x, y, 4);
    return pick(band ? TEAL : TILE, v);
  });
}

function washerWall(): Uint32Array {
  const p = new Painter(TS, TS);
  p.shape(box(0, 0, 64, 64, 0.3), R.slate, { edge: false });
  for (let i = 0; i < 2; i++) {
    const x0 = i * 32;
    const cab = p.shape(cyl(x0 + 1, 1, x0 + 31, 63, 2, 0.32, -0.1), R.enamel);
    p.shape(box(x0 + 2, 2, x0 + 30, 11, 0.4), R.slate, { clip: cab, edge: false });
    p.shape(sphere(x0 + 24, 6.5, 3, 3, 0.3), R.silver);
    p.px(x0 + 6, 6, i ? '#ff6a4a' : '#7dff8a');
    p.px(x0 + 9, 6, '#ffd85c');
    p.shape(sphere(x0 + 16, 35, 12, 12, 0.25), R.silver);
    const glass = p.shape(sphere(x0 + 16, 35, 9, 9, 0.3), R.navy, { edge: R.silver[1] });
    p.shape((x, y) => (y > 35 + Math.sin(x * 0.6 + i * 2) * 1.5 ? 0.45 + 0.3 * Math.sin(x * 0.9 + y * 0.7) : null), R.water, { clip: glass, edge: false });
    for (let k = 0; k < 4; k++) p.px(x0 + 11 + k * 3, 38 + (k % 2) * 2, '#ffffff');
    p.px(x0 + 12, 30, '#d6f1ff');
    p.px(x0 + 13, 29, '#d6f1ff');
    p.shape(box(x0 + 4, 54, x0 + 28, 60, 0.35), R.enamel, { clip: cab, edge: R.enamel[0] });
  }
  return fromCanvas(p.render(false));
}

function dryerWall(): Uint32Array {
  const p = new Painter(TS, TS);
  p.shape(box(0, 0, 64, 64, 0.3), R.slate, { edge: false });
  const cloth = [R.pink, R.water.slice(2), R.yellow.slice(1), TEAL];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const x0 = i * 32,
        y0 = j * 32;
      const cab = p.shape(cyl(x0 + 1, y0 + 1, x0 + 31, y0 + 31, 2, 0.3, -0.1), R.enamel);
      p.shape(box(x0 + 2, y0 + 2, x0 + 30, y0 + 6, 0.4), R.slate, { clip: cab, edge: false });
      p.px(x0 + 5, y0 + 4, '#ffb347');
      p.shape(sphere(x0 + 16, y0 + 18, 10, 10, 0.25), R.silver);
      const g = p.shape(sphere(x0 + 16, y0 + 18, 7.5, 7.5, 0.4), ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c'], { edge: R.silver[1] });
      p.shape(sphere(x0 + 13 + j * 3, y0 + 20, 3.5, 2.5, 0.4), cloth[(i + j * 2) % 4], { clip: g });
      p.shape(sphere(x0 + 19 - j * 2, y0 + 15, 3, 2.5, 0.4), cloth[(i + j * 2 + 1) % 4], { clip: g });
      p.px(x0 + 12, y0 + 14, '#ffe2b0');
    }
  return fromCanvas(p.render(false));
}

function brickWall(): Uint32Array {
  const mortar = rgbInt('#2a1d1a');
  return fill((x, y) => {
    const row = Math.floor(y / 8);
    const off = row % 2 ? 8 : 0;
    const bx = (x + off) % 16,
      by = y % 8;
    if (by === 0 || bx === 0) return mortar;
    const id = noise2(Math.floor((x + off) / 16), row, 11);
    let v = 0.42 + id * 0.3 + (noise2(x, y, 12) - 0.5) * 0.18;
    if (by === 1) v += 0.15;
    if (by === 7 || bx === 15) v -= 0.18;
    v -= fbm(x, y, 13, 16) * 0.25;
    return pick(R.brick, v);
  });
}

function pipeWall(): Uint32Array {
  const p = new Painter(TS, TS);
  p.shape((x, y) => 0.25 + (x % 16 < 1 ? -0.15 : 0) + noise2(x, y, 21) * 0.08, R.slate, { edge: false });
  const copper = ['#3d1d0e', '#6a3418', '#9a5626', '#c47a3a', '#e3a15c', '#f6cc94'];
  const pipes: [number, number, string[]][] = [
    [4, 15, copper],
    [24, 38, R.silver],
    [48, 59, copper],
  ];
  for (const [a, b, ramp] of pipes) {
    p.shape(cyl(a, -1, b, 65, 0, 0.25, 0), ramp);
    for (const fy of [10, 42]) p.shape(cyl(a - 2, fy, b + 2, fy + 4, 1, 0.3, -0.4), ramp);
  }
  p.shape(sphere(31, 26, 7, 7, 0.3), R.red);
  p.shape(sphere(31, 26, 4, 4, 0.3), R.slate);
  p.shape(sphere(31, 26, 1.6, 1.6, 0.4), R.silver);
  return fromCanvas(p.render(false));
}

function metalWall(): Uint32Array {
  const rivet = rgbInt('#d3d9e4');
  const yel = rgbInt('#f2c21a');
  return fill((x, y) => {
    if (y >= 54) return ((x + y) >> 2) % 2 ? yel : INKI;
    if (y === 53) return INKI;
    const px = x % 32,
      py = y % 32;
    if ((px === 3 || px === 28) && (py === 3 || py === 28)) return rivet;
    let v = 0.5 + (noise2(x, y, 31) - 0.5) * 0.08 + fbm(x, y, 32, 32) * 0.12;
    if (px === 0 || py === 0) v = 0.15;
    else if (px === 1 || py === 1) v += 0.3;
    else if (px === 31 || py === 31) v -= 0.25;
    return pick(R.stone, v);
  });
}

function lintWall(): Uint32Array {
  return fill((x, y) => {
    const f = fbm(x, y, 41, 16);
    const fuzz = f + (noise2(x, y, 42) - 0.5) * 0.25;
    if (fuzz > 0.55) return pick(R.lint, 0.3 + (fuzz - 0.55) * 1.6 + (noise2(x, y, 43) - 0.5) * 0.2);
    const bx = x % 32,
      by = (y + (Math.floor(x / 32) % 2) * 16) % 32;
    let v = 0.35 + noise2(Math.floor(x / 32), Math.floor((y + (Math.floor(x / 32) % 2) * 16) / 32), 44) * 0.2 + (noise2(x, y, 45) - 0.5) * 0.12;
    if (bx === 0 || by === 0) v = 0.1;
    return pick(R.stone, v);
  });
}

function shelfWall(): Uint32Array {
  const p = new Painter(TS, TS);
  p.shape(box(0, 0, 64, 64, 0.18), R.wood, { edge: false });
  const ramps = [R.water, R.pink, R.yellow, TEAL, R.purple, R.red];
  for (let s = 0; s < 3; s++) {
    const y0 = s * 21;
    let x = 2;
    let k = s * 3;
    while (x < 60) {
      const w = 6 + Math.floor(noise2(k, s, 51) * 6);
      const h = 10 + Math.floor(noise2(k, s, 52) * 7);
      const ramp = ramps[k % ramps.length];
      if (k % 3 === 0) p.shape(cyl(x, y0 + 18 - h, x + w, y0 + 18, 2, 0.3), ramp);
      else p.shape(box(x, y0 + 18 - h, x + w, y0 + 18, (xx) => 0.4 + ((xx - x) / w) * 0.4), ramp);
      p.shape(box(x + 1, y0 + 18 - h * 0.6, x + w - 1, y0 + 18 - h * 0.3, 0.9), R.white, { edge: false });
      x += w + 2;
      k++;
    }
    p.shape(box(0, y0 + 18, 64, y0 + 21, (xx, yy) => (yy < y0 + 19 ? 0.85 : 0.45)), R.wood);
  }
  return fromCanvas(p.render(false));
}

function drumWall(dark = false): Uint32Array {
  const ramp = dark ? R.slate : R.silver;
  const glow = rgbInt(dark ? '#3a1d6e' : '#2a4fb8');
  const deep = rgbInt('#0b0c16');
  return fill((x, y) => {
    const band = x % 32 < 5;
    if (band) return pick(ramp, 0.35 + (x % 32) * 0.1 - (noise2(x, y, 61) - 0.5) * 0.06);
    const row = Math.floor(y / 8);
    const cx = ((x + (row % 2) * 4) % 8) - 4,
      cy = (y % 8) - 4;
    const d = cx * cx + cy * cy;
    if (d <= 2) return d === 0 ? glow : deep;
    if (d <= 4) return pick(ramp, 0.25);
    const v = 0.55 + Math.sin((x % 32) * 0.18) * 0.18 + (noise2(x, y, 62) - 0.5) * 0.06 - y * 0.002;
    return pick(ramp, v);
  });
}

function signWall(): Uint32Array {
  const base = tileWall();
  const c = toCanvas(base);
  const p = new Painter(TS, TS);
  p.shape(box(14, 8, 50, 46, (x, y) => 0.85 - y * 0.004), R.bone);
  p.shape(sphere(32, 23, 9, 9, 0.35, (a) => 1 + 0.12 * Math.sin(a * 7)), R.lint);
  p.px(29, 21, '#16131f');
  p.px(35, 21, '#16131f');
  p.shape((x, y) => {
    const d = Math.hypot(x - 32, y - 23);
    const onRing = d > 10.5 && d < 13.5;
    const slash = Math.abs(x - 32 + (y - 23)) < 1.8 && d < 11;
    return onRing || slash ? 0.7 : null;
  }, R.red, { edge: false });
  for (let i = 0; i < 3; i++) p.shape(box(19, 39 + i * 2.5, 45 - i * 6, 39.8 + i * 2.5, 0.2), R.navy, { edge: false });
  ctx(c).drawImage(p.render(false), 0, 0);
  return fromCanvas(c);
}

function exitWall(on: boolean): Uint32Array {
  const c = toCanvas(metalWall());
  const g = ctx(c);
  g.fillStyle = '#0b0c16';
  g.fillRect(14, 3, 36, 13);
  drawText(g, 'EXIT', 32, 6, on ? '#7dff8a' : '#2e8a3c', 8, 'center', null);
  const p = new Painter(TS, TS);
  p.shape(cyl(20, 20, 44, 50, 3, 0.3), R.slate);
  p.shape(cyl(30, on ? 34 : 24, 34, 44, 1, 0.3), R.silver);
  p.shape(sphere(32, on ? 36 : 25, 5, 5, 0.3), on ? ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'] : R.red);
  p.px(24, 46, on ? '#7dff8a' : '#3a3e4f');
  p.px(40, 46, on ? '#3a3e4f' : '#ff5a3a');
  g.drawImage(p.render(false), 0, 0);
  return fromCanvas(c);
}

const KEY_COL: Record<string, string[]> = {
  r: ['#3d0a10', '#6c1320', '#981c29', '#be2730', '#dc4339', '#f06b55'],
  b: ['#0b1438', '#132463', '#1c3488', '#2848ad', '#3d66d1', '#5d86e8'],
  y: ['#7a4e00', '#c08a06', '#e9b512', '#f9d23a', '#ffe77a', '#fff6c2'],
};

function doorTex(color?: string): Uint32Array {
  const yel = rgbInt('#f2c21a');
  const kc = color ? KEY_COL[color] : null;
  const d = fill((x, y) => {
    if (y >= 58) return ((x + y) >> 2) % 2 ? yel : INKI;
    if (x < 3 || x > 60) return pick(R.slate, x < 3 ? 0.3 + x * 0.15 : 0.6 - (x - 60) * 0.15);
    if (kc && y >= 24 && y < 38) return pick(kc, y === 24 ? 0.95 : y === 37 ? 0.1 : 0.55 + (noise2(x, y, 70) - 0.5) * 0.1);
    const s = y % 6;
    const v = s === 0 ? 0.2 : s === 1 ? 0.75 : 0.55 - s * 0.04 + (noise2(x, y, 71) - 0.5) * 0.06;
    return pick(R.enamel.slice(0, 5), v);
  });
  if (kc) {
    const c = toCanvas(d);
    const p = new Painter(TS, TS);
    p.shape(poly([[24, 26], [40, 26], [44, 31], [40, 36], [24, 36]], (x) => 0.85 - x * 0.006), R.bone);
    p.shape(sphere(27, 31, 1.6, 1.6, 0.2), ['#16131f', '#16131f']);
    p.shape(box(30, 30, 40, 31.5, 0.3), kc, { edge: false });
    ctx(c).drawImage(p.render(), 0, 0);
    return fromCanvas(c);
  }
  return d;
}

function jamb(): Uint32Array {
  return fill((x, y) => pick(R.slate, 0.35 + ((x >> 2) % 2) * 0.2 + (noise2(x, y, 81) - 0.5) * 0.06));
}

// ------------------------------------------------------------------ floors / ceilings
function lino(): Uint32Array {
  return fill((x, y) => {
    const white = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0;
    const n = (noise2(x, y, 91) - 0.5) * 0.08 - fbm(x, y, 92, 32) * 0.12;
    return pick(white ? TILE : R.stone.slice(0, 4), (white ? 0.82 : 0.5) + n);
  });
}

function concrete(): Uint32Array {
  return fill((x, y) => {
    let v = 0.42 + (noise2(x, y, 101) - 0.5) * 0.12 + (fbm(x, y, 102, 16) - 0.5) * 0.25;
    if (x % 32 === 0 || y % 32 === 0) v -= 0.18;
    return pick(R.stone, v);
  });
}

function grate(): Uint32Array {
  return fill((x, y) => {
    const a = (x + y) % 8,
      b = (x - y + 64) % 8;
    let v = 0.4;
    if (a === 0 || b === 0) v = 0.72;
    else if (a === 1 || b === 1) v = 0.2;
    v += (noise2(x, y, 111) - 0.5) * 0.08;
    return pick(R.stone, v);
  });
}

function tealFloor(): Uint32Array {
  return fill((x, y) => {
    if (x % 16 === 0 || y % 16 === 0) return GROUT;
    const v = 0.45 + noise2(x >> 4, y >> 4, 121) * 0.25 + (noise2(x, y, 122) - 0.5) * 0.08;
    return pick(TEAL, v);
  });
}

function lintFloor(): Uint32Array {
  return fill((x, y) => pick(R.lint, 0.2 + fbm(x, y, 131, 16) * 0.35 + (noise2(x, y, 132) - 0.5) * 0.15));
}

function panels(): Uint32Array {
  const light = ['#9fb6c6', '#d4e6f0', '#f4fbff', '#ffffff'];
  return fill((x, y) => {
    const px = x % 32,
      py = y % 32;
    if (px === 0 || py === 0) return rgbInt('#4b5260');
    const isLight = Math.floor(x / 32) === Math.floor(y / 32);
    if (isLight) return pick(light, px < 3 || py < 3 || px > 29 || py > 29 ? 0.2 : 0.75 + (py % 4 === 0 ? -0.2 : 0));
    const dot = (px * 7 + py * 13) % 11 === 0;
    return pick(R.stone, (dot ? 0.6 : 0.74) + (noise2(x, y, 141) - 0.5) * 0.05);
  });
}

function pipeCeil(): Uint32Array {
  return fill((x, y) => {
    const py = y % 32;
    if (py >= 6 && py < 14) return pick(R.silver, 0.25 + Math.sin(((py - 6) / 8) * Math.PI) * 0.45);
    if (py >= 20 && py < 24) return pick(['#3d1d0e', '#6a3418', '#9a5626', '#c47a3a'], 0.2 + Math.sin(((py - 20) / 4) * Math.PI) * 0.6);
    return pick(R.slate, 0.2 + (noise2(x, y, 151) - 0.5) * 0.08);
  });
}

function darkCeil(): Uint32Array {
  return fill((x, y) => pick(R.stone, 0.18 + (fbm(x, y, 161, 16) - 0.5) * 0.18 + (x % 32 === 0 || y % 32 === 0 ? -0.1 : 0)));
}

export interface TexSet {
  walls: Record<string, Tex>;
  exitOn: Tex;
  jamb: Tex;
  floors: Record<string, Tex>;
  /** Canvas copies for the level-select previews. */
  preview: Record<string, HTMLCanvasElement>;
}

export function buildTextures(): TexSet {
  const raw: Record<string, Uint32Array> = {
    '#': tileWall(),
    W: washerWall(),
    Q: dryerWall(),
    '%': brickWall(),
    '|': pipeWall(),
    '+': metalWall(),
    '~': lintWall(),
    '[': shelfWall(),
    U: drumWall(),
    S: signWall(),
    X: exitWall(false),
    D: doorTex(),
    r: doorTex('r'),
    b: doorTex('b'),
    y: doorTex('y'),
  };
  const walls: Record<string, Tex> = {};
  const preview: Record<string, HTMLCanvasElement> = {};
  for (const k in raw) {
    walls[k] = colMajor(raw[k]);
    preview[k] = toCanvas(raw[k]);
  }
  const floors: Record<string, Tex> = {};
  const fl: Record<string, Uint32Array> = {
    lino: lino(),
    concrete: concrete(),
    grate: grate(),
    teal: tealFloor(),
    drum: drumWall(true),
    lint: lintFloor(),
    panels: panels(),
    pipes: pipeCeil(),
    dark: darkCeil(),
  };
  for (const k in fl) {
    floors[k] = { w: TS, h: TS, d: fl[k] };
    preview['f:' + k] = toCanvas(fl[k]);
  }
  return { walls, exitOn: colMajor(exitWall(true)), jamb: colMajor(jamb()), floors, preview };
}
