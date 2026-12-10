// Sprites, first-person weapons and the HUD portrait, painted with the Quest shaded painter
// so lighting and palette match the other Captain Laundry games.
import { box, canvas, cyl, cylH, INK, lit, Painter, poly, R, rng, sphere } from '../../quest/src/gfx';

export interface Spr {
  w: number;
  h: number;
  /** Column-major ABGR pixels; alpha 0 is transparent. */
  d: Uint32Array;
  img: HTMLCanvasElement;
}

export function toSpr(img: HTMLCanvasElement): Spr {
  const w = img.width,
    h = img.height;
  const src = new Uint32Array(img.getContext('2d')!.getImageData(0, 0, w, h).data.buffer);
  const d = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[x * h + y] = src[y * w + x];
  return { w, h, d, img };
}

const ORANGE = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c', '#ffd99a'];
const TEAL = ['#0b2a2c', '#124245', '#1b5f60', '#27807d', '#3ea39b', '#66c6b9', '#a5e8da'];
const GREEN = ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'];
const GOO = ['#1d4a0e', '#3a7d16', '#5fb324', '#93e04a', '#cfff8a'];
const ZSOCK = ['#3a4038', '#5e685a', '#87927f', '#aab5a0', '#cdd6c0', '#e9efdc'];
const SOCK = ['#5e5a52', '#9f978a', '#d8d2c4', '#f2eee4', '#ffffff'];
const SHEET = ['#6f6688', '#9a93b4', '#c4bfdc', '#e4e1f2', '#f8f7fd', '#ffffff'];
const DARK = ['#120d1e', '#1f1730', '#2e2346', '#43345f', '#5d4a80', '#7c66a6'];
const LAV = ['#6c2fae', '#8e4fd2', '#b27ff0', '#d9b8ff', '#f4ecff'];
const CYAN = ['#1a5aa0', '#2a9fd6', '#5fd0f2', '#b8f0ff', '#ffffff'];
const PINK = R.pink;
const METAL = R.silver.slice(0, 6);
const SUDS = ['#7d8fb0', '#b4c6e0', '#dfeaf8', '#ffffff'];
const RED_GLOW = ['#6c1320', '#be2730', '#ff4a3a', '#ff9a7a', '#ffe0d0'];

// ======================================================================
// Monsters
// ======================================================================
export type MFrame = 'w0' | 'w1' | 'atk' | 'pain';

export function sockZombie(f: MFrame): HTMLCanvasElement {
  const p = new Painter(36, 48);
  const bob = f === 'w1' ? 1 : 0;
  const lean = f === 'w0' ? -1 : f === 'w1' ? 1 : 0;
  const armY = f === 'atk' ? 10 : 22 + (f === 'w0' ? 2 : f === 'w1' ? -1 : 0);
  const armY2 = f === 'atk' ? 12 : 22 + (f === 'w0' ? -1 : f === 'w1' ? 2 : 0);
  if (f !== 'atk') {
    p.shape(cylH(1, armY, 12, armY + 5, 2), ZSOCK, { shift: -1 });
    p.shape(cylH(24, armY2, 35, armY2 + 5, 2), ZSOCK, { shift: -1 });
  }
  p.shape(sphere(18 + lean, 44, 10, 4, 0.3), ZSOCK);
  const body = p.shape(cyl(10 + lean, 5 + bob, 26 + lean, 44, 6, 0.3), ZSOCK);
  for (const sy of [9, 14]) p.shape(box(0, sy + bob, 36, sy + 2 + bob, 0.6), R.purple.slice(1, 6), { clip: body, edge: false });
  p.shape(box(0, 5 + bob, 36, 7 + bob, 0.85), ZSOCK, { clip: body, edge: false });
  const ex = [14 + lean, 22 + lean];
  for (const x of ex) {
    if (f === 'pain') {
      for (let k = -1; k <= 1; k++) {
        p.px(x + k, 20 + bob + k, INK);
        p.px(x + k, 20 + bob - k, INK);
      }
    } else {
      p.shape(sphere(x, 20 + bob, 2.6, 2.4, 0.5), R.white);
      p.px(x, 21 + bob, INK);
      p.px(x - 2, 18 + bob, ZSOCK[1]);
      p.px(x - 1, 18 + bob, ZSOCK[1]);
      p.px(x, 18 + bob, ZSOCK[1]);
      p.px(x + 1, 18 + bob, ZSOCK[1]);
    }
  }
  if (f === 'atk' || f === 'pain') p.shape(sphere(18 + lean, 28 + bob, 3.2, 2.6, 0.2), ['#1c0b33', '#33135a', '#4e1e84']);
  else for (let x = 14; x <= 22; x++) p.px(x + lean, 27 + bob + (x % 2), INK);
  if (f === 'atk') {
    p.shape(cyl(1, armY - 8, 7, armY + 6, 2), ZSOCK);
    p.shape(cyl(29, armY - 8, 35, armY + 6, 2), ZSOCK);
  }
  return p.render();
}

export function detergentImp(f: MFrame): HTMLCanvasElement {
  const p = new Painter(36, 40);
  const bob = f === 'w1' ? 1 : 0;
  const step = f === 'w0' ? 1 : f === 'w1' ? -1 : 0;
  p.shape(cyl(11, 33 - step, 16, 39, 1), TEAL.slice(0, 5));
  p.shape(cyl(20, 33 + step, 25, 39, 1), TEAL.slice(0, 5));
  if (f !== 'atk') p.shape(sphere(5, 25 + bob + step, 3.5, 3.5, 0.3), GREEN);
  p.shape(sphere(31, 25 + bob - step, 3.5, 3.5, 0.3), GREEN);
  const body = p.shape(cyl(8, 12 + bob, 28, 36, 5, 0.3), ORANGE);
  const label = p.shape(box(11, 23 + bob, 25, 31 + bob, 0.85), R.white, { clip: body });
  p.shape((x, y) => (y > 27 + bob + Math.sin(x * 0.8) * 1.5 ? 0.6 : null), R.water, { clip: label, edge: false });
  p.shape(poly([[12, 8 + bob], [8, 1 + bob], [15, 5 + bob]], (x) => 0.7 - x * 0.02), TEAL);
  p.shape(poly([[24, 8 + bob], [28, 1 + bob], [21, 5 + bob]], (x) => 0.5 + x * 0.005), TEAL);
  p.shape(cyl(12, 4 + bob, 24, 13 + bob, 2, 0.3), TEAL);
  for (const s of [-1, 1]) {
    const x = 18 + s * 4;
    if (f === 'pain') {
      p.px(x - 1, 16 + bob, INK);
      p.px(x, 17 + bob, INK);
      p.px(x + 1, 16 + bob, INK);
    } else {
      p.shape(sphere(x, 17 + bob, 2.6, 2.4, 0.5), R.white);
      p.px(x, 17 + bob, '#be2730');
      p.px(x, 18 + bob, '#6c1320');
      for (let k = 0; k < 4; k++) p.px(x - s * 2 + s * k, 13 + bob + (s > 0 ? k * 0.5 : (3 - k) * 0.5), INK);
    }
  }
  if (f === 'atk') {
    p.shape(sphere(18, 21 + bob, 4.5, 3, 0.3), ['#1d4a0e', '#3a7d16'], { clip: body });
    p.shape(sphere(18, 22 + bob, 2.5, 1.5, 0.5), GOO, { edge: false });
    p.shape(sphere(4, 18, 4.5, 4.5, 0.3), GREEN);
  } else {
    for (let x = 13; x <= 23; x++) p.px(x, 21 + bob, INK);
    for (const x of [15, 18, 21]) p.px(x, 22 + bob, '#ffffff');
  }
  return p.render();
}

export function dryerGhost(f: MFrame): HTMLCanvasElement {
  const p = new Painter(40, 44);
  const ph = f === 'w1' ? 1.6 : f === 'atk' ? 0.8 : 0;
  const wide = f === 'atk' ? 3 : 0;
  const skirt = (x: number, y: number) => {
    if (x < 6 - wide || x > 34 + wide || y < 14) return null;
    if (y > 36 + Math.sin(x * 0.8 + ph) * 3) return null;
    return 0.72 - (x - 20) * 0.012 - y * 0.004 + 0.08 * Math.sin(x * 0.9 + ph);
  };
  p.shape(skirt, SHEET);
  const dome = sphere(20, 15, 14, 13, 0.5);
  p.shape((x, y) => (y > 16 ? null : dome(x, y)), SHEET, { edge: false });
  const armY = f === 'atk' ? 8 : 20 + (f === 'w1' ? 2 : 0);
  p.shape(poly([[7 - wide, 18], [0, armY], [3, armY + 7], [8 - wide, 28]], () => 0.55), SHEET);
  p.shape(poly([[33 + wide, 18], [40, armY], [37, armY + 7], [32 + wide, 28]], () => 0.7), SHEET);
  const hollow = ['#1c0b33', '#33135a', '#4e1e84'];
  if (f === 'pain') {
    for (const x of [15, 25]) for (let k = -2; k <= 2; k++) p.px(x + k, 15 + Math.abs(k) * 0.5, hollow[0]);
  } else {
    p.shape(sphere(15, 15, 2.6, 3.6, 0.2), hollow, { edge: false });
    p.shape(sphere(25, 15, 2.6, 3.6, 0.2), hollow, { edge: false });
  }
  const mr = f === 'atk' ? 5 : 2.6;
  p.shape(sphere(20, 24, mr * 0.8, mr, 0.2), hollow, { edge: false });
  return p.render('#4b4466');
}

export function hamperBrute(f: MFrame | 'charge'): HTMLCanvasElement {
  const p = new Painter(56, 56);
  const open = f === 'atk' ? 6 : f === 'charge' ? 3 : f === 'pain' ? 4 : 1;
  const step = f === 'w0' ? 2 : f === 'w1' ? -2 : 0;
  const jeans = R.navy;
  p.shape(cyl(17, 46 - Math.max(0, step), 25, 55, 2), jeans);
  p.shape(cyl(31, 46 - Math.max(0, -step), 39, 55, 2), jeans);
  const armsUp = f === 'atk';
  if (!armsUp && f !== 'charge') {
    p.shape(cyl(2, 22 + step, 11, 42 + step, 4), jeans, { shift: -1 });
    p.shape(sphere(6.5, 44 + step, 5.5, 5, 0.3), SOCK);
    p.shape(cyl(45, 22 - step, 54, 42 - step, 4), jeans, { shift: -1 });
    p.shape(sphere(49.5, 44 - step, 5.5, 5, 0.3), SOCK);
  }
  const body = p.shape(cyl(10, 16, 46, 50, 4, 0.3, -0.1), R.wicker);
  for (let y = 20; y < 50; y += 4) p.shape(box(10, y, 46, y + 0.8, 0.18), R.wicker, { clip: body, edge: false });
  for (let x = 14; x < 46; x += 6) p.shape(box(x, 16, x + 0.8, 50, 0.22), R.wicker, { clip: body, edge: false });
  // the gap under the lid: a dark maw with teeth and glowing eyes
  p.shape(box(11, 16 - open, 45, 18, 0.1), ['#120a06', '#24140a'], { edge: false });
  for (let i = 0; i < 6; i++) {
    const tx = 13 + i * 5.4;
    p.shape(poly([[tx, 17], [tx + 4, 17], [tx + 2, 13.5 - open * 0.2]], () => 0.8), SOCK, { edge: SOCK[1] });
  }
  if (f === 'pain') {
    for (const ex of [20, 36])
      for (let k = -1; k <= 1; k++) {
        p.px(ex + k, 13 - open + k + 2, '#ff6a4a');
        p.px(ex + k, 13 - open - k + 2, '#ff6a4a');
      }
  } else
    for (const ex of [20, 36]) {
      p.px(ex, 14 - open + 1, '#ff4a3a');
      p.px(ex + 1, 14 - open + 1, '#ff4a3a');
      p.px(ex, 15 - open + 1, '#ffd0a0');
    }
  p.shape(cyl(8, 9 - open, 48, 16 - open, 2, 0.35, -0.5), R.wicker);
  p.shape(sphere(16, 8 - open, 6, 3.5, 0.4), PINK);
  p.shape(sphere(38, 8 - open, 6, 3.5, 0.4), R.water.slice(2));
  p.shape(cyl(25, 2 - open, 30, 10 - open, 2), R.purple.slice(1, 6));
  if (armsUp) {
    p.shape(cyl(1, 6, 10, 26, 4), jeans);
    p.shape(sphere(5.5, 5, 5.5, 5, 0.3), SOCK);
    p.shape(cyl(46, 6, 55, 26, 4), jeans);
    p.shape(sphere(50.5, 5, 5.5, 5, 0.3), SOCK);
  }
  if (f === 'charge') {
    p.shape(cyl(9, 26, 19, 40, 4), jeans);
    p.shape(sphere(14, 40, 7, 6.5, 0.3), SOCK);
    p.shape(cyl(37, 26, 47, 40, 4), jeans);
    p.shape(sphere(42, 40, 7, 6.5, 0.3), SOCK);
  }
  return p.render();
}

export type BossFrame = 'idle0' | 'idle1' | 'atk' | 'spin' | 'pain';

function hose(p: Painter, x0: number, y0: number, x1: number, y1: number, ramp: string[], r = 3.6) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.8));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.shape(sphere(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, 0.3), ramp, { shift: i % 2 ? -1 : 0 });
  }
}

export function overlord(f: BossFrame): HTMLCanvasElement {
  const p = new Painter(96, 112);
  const ph = f === 'idle1' ? 1 : f === 'spin' ? 2.2 : 0;
  const bob = f === 'idle1' ? 1 : 0;
  // legs
  p.shape(cyl(26, 90, 38, 108, 3), R.silver, { shift: -1 });
  p.shape(cyl(58, 90, 70, 108, 3), R.silver, { shift: -1 });
  p.shape(sphere(31, 108, 9, 3.6, 0.3), R.stone);
  p.shape(sphere(65, 108, 9, 3.6, 0.3), R.stone);
  // lower hose arms
  const low = f === 'atk' ? 0 : 6;
  hose(p, 20, 70, 6, 84 - low, R.silver);
  hose(p, 76, 70, 90, 84 - low, R.silver);
  p.shape(cyl(1, 82 - low, 11, 92 - low, 2), R.gold);
  p.shape(cyl(85, 82 - low, 95, 92 - low, 2), R.gold);
  // upper hose arms holding nozzle cannons
  const up = f === 'atk' ? 14 : f === 'spin' ? 6 : 0;
  hose(p, 22, 42 + bob, 8, 30 - up + bob, R.silver);
  hose(p, 74, 42 + bob, 88, 30 - up + bob, R.silver);
  for (const cx of [8, 88]) {
    p.shape(cyl(cx - 6, 18 - up + bob, cx + 6, 32 - up + bob, 3), R.gold);
    p.shape(sphere(cx, 20 - up + bob, 4, 2.6, 0.2), ['#16131f', '#33135a', f === 'atk' ? '#ff6ad0' : '#4e1e84']);
  }
  // cabinet
  const body = p.shape(cyl(16, 30 + bob, 80, 96, 8, 0.3, -0.1), DARK);
  p.shape(box(16, 84 + bob, 80, 88 + bob, 0.6), R.gold, { clip: body, edge: false });
  for (let i = 0; i < 5; i++) p.shape(box(22 + i * 12, 90 + bob, 28 + i * 12, 94 + bob, 0.4), R.slate, { clip: body });
  // drum chest with a single great eye in the swirl
  const cy = 62 + bob;
  p.shape(sphere(48, cy, 21, 21, 0.25), R.silver);
  const glass = p.shape(sphere(48, cy, 17, 17, 0.4), ['#1c0b33', '#33135a', '#4e1e84'], { edge: R.silver[1] });
  const swirl = ['#33135a', '#6c2fae', '#b27ff0', '#3ea39b', '#a5e8da', '#ffffff'];
  p.shape(
    (x, y) => {
      const dx = x - 48,
        dy = y - cy;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const v = 0.5 + 0.5 * Math.sin(a * 3 + r * 0.45 - ph * 2.2);
      return v > 0.55 ? 0.3 + v * 0.7 - r * 0.012 : null;
    },
    swirl,
    { clip: glass, edge: false },
  );
  if (f === 'pain') {
    p.shape(sphere(48, cy, 8, 2, 0.4), R.white, { edge: INK });
  } else {
    p.shape(sphere(48, cy, 8, 7, 0.55), R.white, { edge: INK });
    const look = f === 'atk' ? 0 : f === 'idle1' ? 1 : -1;
    p.shape(sphere(48 + look, cy + 1, 4, 4, 0.4), RED_GLOW);
    p.px(48 + look, cy + 1, INK);
    p.px(49 + look, cy + 1, INK);
    p.px(46 + look, cy - 2, '#ffffff');
  }
  // control-panel head with angry LED slits and a grill
  const head = p.shape(cyl(22, 12 + bob, 74, 32 + bob, 4, 0.3), R.enamel.slice(0, 5));
  p.shape(box(24, 14 + bob, 72, 30 + bob, 0.15), R.slate, { clip: head, edge: false });
  const glow = f === 'pain' ? ['#6c1320', '#981c29'] : RED_GLOW;
  p.shape(poly([[28, 17 + bob], [44, 21 + bob], [43, 24 + bob], [28, 21 + bob]], () => 0.7), glow, { edge: false });
  p.shape(poly([[68, 17 + bob], [52, 21 + bob], [53, 24 + bob], [68, 21 + bob]], () => 0.7), glow, { edge: false });
  for (let i = 0; i < 4; i++) p.shape(box(36, 26 + i * 1.2 + bob, 60, 26.5 + i * 1.2 + bob, 0.05), ['#0b0c16'], { clip: head, edge: false });
  // crown of agitator fins
  for (let i = 0; i < 5; i++) {
    const fx = 28 + i * 10;
    const tall = i === 2 ? 12 : i % 2 ? 9 : 7;
    p.shape(poly([[fx - 4, 14 + bob], [fx, 14 - tall + bob], [fx + 4, 14 + bob]], (x) => 0.85 - (x - fx + 4) * 0.08), i === 2 ? R.gold : R.silver);
  }
  if (f === 'spin') {
    p.shape(
      (x, y) => {
        const dx = (x - 48) / 46,
          dy = (y - 60) / 30;
        const d = Math.hypot(dx, dy);
        return d > 0.92 && d < 1 && Math.sin(Math.atan2(dy, dx) * 5) > 0.2 ? 0.8 : null;
      },
      CYAN,
      { edge: false },
    );
  }
  return p.render();
}

export function poof(f: number, ramp = SUDS): HTMLCanvasElement {
  const p = new Painter(32, 32);
  const r = rng(f + 7);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + f * 0.7;
    const d = 3 + f * 3.4;
    const s = 6.5 - f * 1.4 + r() * 1.5;
    if (s > 0.8) p.shape(sphere(16 + Math.cos(a) * d, 17 + Math.sin(a) * d * 0.9, s, s, 0.6), ramp, { edge: false });
  }
  if (f < 2) p.shape(sphere(16, 17, 6 - f * 2.5, 6 - f * 2.5, 0.7), ramp, { edge: false });
  return p.render(f < 3 ? '#4b5a78' : false);
}

export function lintPile(): HTMLCanvasElement {
  const p = new Painter(24, 10);
  for (let i = 0; i < 5; i++) p.shape(sphere(4 + i * 4, 7 - (i % 2), 4, 3, 0.4), R.lint);
  p.shape(sphere(10, 5, 2.4, 1.6, 0.5), R.purple.slice(2));
  return p.render();
}

// ======================================================================
// Projectiles and effects
// ======================================================================
function ball(size: number, ramp: string[], extra?: (p: Painter) => void, outline: string | false = false): HTMLCanvasElement {
  const p = new Painter(size, size);
  const c = size / 2;
  p.shape(sphere(c, c, c - 1, c - 1, 0.45), ramp, { edge: false });
  extra?.(p);
  p.px(c - 2, c - 2, '#ffffff');
  return p.render(outline);
}

export function boltArt() {
  return ball(12, CYAN);
}
export function podShot(): HTMLCanvasElement {
  const p = new Painter(14, 14);
  const cols = [R.water, GREEN, R.white];
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2;
    p.shape(
      (x, y) => {
        const dx = x - 7,
          dy = y - 7;
        if (dx * dx + dy * dy > 30) return null;
        let a = Math.atan2(dy, dx) - a0 + Math.hypot(dx, dy) * 0.3;
        a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        return a < (Math.PI * 2) / 3 ? lit(dx / 5.5, dy / 5.5, 0.6) : null;
      },
      cols[i],
      { edge: false },
    );
  }
  return p.render();
}
export function vortexArt(f: number): HTMLCanvasElement {
  const p = new Painter(32, 32);
  p.shape(
    (x, y) => {
      const dx = x - 16,
        dy = y - 16;
      const r = Math.hypot(dx, dy);
      if (r > 15) return null;
      const v = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 3 - r * 0.6 + f * 1.8);
      return v > 0.35 ? 1 - r / 18 + v * 0.2 : null;
    },
    CYAN,
    { edge: false },
  );
  p.shape(sphere(16, 16, 4, 4, 0.9), ['#b8f0ff', '#ffffff'], { edge: false });
  return p.render(false);
}
export function gooArt() {
  return ball(12, GOO, (p) => p.px(6, 11, GOO[2]), '#1d4a0e');
}
export function sockBallArt(): HTMLCanvasElement {
  return ball(12, SOCK, (p) => {
    p.shape(box(0, 4, 12, 5, 0.6), R.red, { edge: false, clip: 1 });
    p.shape(box(0, 7, 12, 8, 0.6), R.red, { edge: false, clip: 1 });
  }, INK);
}
export function soapBallArt() {
  return ball(14, PINK.slice(2).concat(['#ffffff']), undefined, '#83254f');
}
export function lintWadArt(): HTMLCanvasElement {
  const p = new Painter(12, 12);
  p.shape(sphere(6, 6, 5, 5, 0.4, (a) => 1 + 0.18 * Math.sin(a * 6)), R.lint);
  p.px(4, 5, '#ff4a3a');
  p.px(7, 5, '#ff4a3a');
  return p.render();
}
export function burst(f: number): HTMLCanvasElement {
  const p = new Painter(40, 40);
  const r = rng(11 + f);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r();
    const d = 4 + f * 4 + r() * 3;
    const s = 7 - f * 1.5 + r() * 2;
    if (s > 0.8) p.shape(sphere(20 + Math.cos(a) * d, 20 + Math.sin(a) * d, s, s, 0.6), f < 2 ? CYAN : SUDS, { edge: false });
  }
  if (f < 2) p.shape(sphere(20, 20, 8 - f * 3, 8 - f * 3, 0.9), ['#d6f1ff', '#ffffff'], { edge: false });
  return p.render(false);
}
export function popArt(f: number): HTMLCanvasElement {
  const p = new Painter(12, 12);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + f;
    const d = 1.5 + f * 2;
    p.shape(sphere(6 + Math.cos(a) * d, 6 + Math.sin(a) * d, 1.8 - f * 0.4, 1.8 - f * 0.4, 0.7), CYAN.slice(2), { edge: false });
  }
  return p.render(false);
}
export function mistArt(f: number): HTMLCanvasElement {
  const p = new Painter(24, 24);
  const r = rng(30 + f);
  for (let i = 0; i < 6; i++) p.shape(sphere(5 + r() * 14, 5 + r() * 14, 3 + r() * 3, 3 + r() * 3, 0.7), LAV.slice(1), { edge: false });
  return p.render(false);
}

// ======================================================================
// Pickups and decor
// ======================================================================
function towel(): HTMLCanvasElement {
  const p = new Painter(20, 14);
  const t = p.shape(cyl(1, 4, 19, 13, 2, 0.3), R.water.slice(1));
  p.shape(box(0, 8, 20, 9, 0.9), R.white, { clip: t, edge: false });
  p.shape(cyl(1, 2, 19, 6, 2, 0.4, -0.5), R.water.slice(2));
  return p.render();
}
function towelStack(): HTMLCanvasElement {
  const p = new Painter(22, 22);
  const cols = [PINK, R.water.slice(1), R.white.concat(['#ffffff'])];
  for (let i = 0; i < 3; i++) {
    const y = 15 - i * 6;
    const t = p.shape(cyl(1, y, 21, y + 6, 2, 0.3), cols[i]);
    p.shape(box(0, y + 3, 22, y + 3.8, 0.95), R.white, { clip: t, edge: false });
  }
  return p.render();
}
function linen(): HTMLCanvasElement {
  const p = new Painter(22, 24);
  p.shape(sphere(11, 15, 10, 8, 0.4), ['#c8d4e8', '#e8f0fa', '#ffffff']);
  p.shape(sphere(11, 8, 6, 5, 0.5), ['#c8d4e8', '#e8f0fa', '#ffffff']);
  p.shape(box(10, 7, 12.5, 23, 0.7), R.gold, { edge: false });
  p.shape(box(1, 14, 21, 16, 0.7), R.gold, { edge: false });
  p.shape(sphere(11, 15, 2.5, 2, 0.6), R.gold);
  for (const [x, y] of [[2, 3], [19, 5], [4, 21]]) {
    p.px(x, y, '#fff6c2');
    p.px(x - 1, y, '#ffe77a');
    p.px(x + 1, y, '#ffe77a');
    p.px(x, y - 1, '#ffe77a');
    p.px(x, y + 1, '#ffe77a');
  }
  return p.render();
}
function starchCan(): HTMLCanvasElement {
  const p = new Painter(12, 20);
  const b = p.shape(cyl(2, 5, 10, 19, 2, 0.3), ['#5b7fa8', '#8fb3d8', '#c4dcf2', '#ffffff']);
  p.shape(box(2, 10, 10, 13, 0.6), R.gold, { clip: b, edge: false });
  p.shape(cyl(3, 1, 9, 5, 1, 0.4), R.white);
  p.shape(box(5, 0, 7, 1.5, 0.5), R.red, { edge: false });
  return p.render();
}
function starchDrum(): HTMLCanvasElement {
  const p = new Painter(22, 24);
  const b = p.shape(cyl(1, 5, 21, 23, 3, 0.3), R.enamel);
  p.shape(box(1, 11, 21, 17, 0.55), R.navy, { clip: b, edge: false });
  p.shape(poly([[11, 11.5], [12.4, 13.6], [14.6, 14], [12.6, 15.2], [11, 17], [9.4, 15.2], [7.4, 14], [9.6, 13.6]], () => 0.8), R.gold, { edge: false });
  p.shape(cyl(0, 2, 22, 6, 2, 0.4, -0.6), R.navy);
  return p.render();
}
function soapBottle(): HTMLCanvasElement {
  const p = new Painter(10, 16);
  const b = p.shape(cyl(1, 5, 9, 15, 2, 0.3), R.water);
  p.shape(sphere(5, 10, 2, 2, 0.8), R.white, { clip: b, edge: false });
  p.shape(cyl(3, 1, 7, 5, 1, 0.4), R.white);
  return p.render();
}
function soapCrate(): HTMLCanvasElement {
  const p = new Painter(24, 18);
  for (let i = 0; i < 3; i++) {
    p.shape(cyl(3 + i * 6.5, 1, 8 + i * 6.5, 9, 1, 0.3), R.water);
    p.shape(cyl(4.5 + i * 6.5, 0, 6.5 + i * 6.5, 2, 0.5), R.white);
  }
  const c = p.shape(cyl(1, 7, 23, 17, 1, 0.3, 0), R.wood);
  p.shape(box(1, 11, 23, 12, 0.2), R.wood, { clip: c, edge: false });
  return p.render();
}
function softJug(): HTMLCanvasElement {
  const p = new Painter(14, 18);
  p.shape(cylH(8, 4, 13, 8, 2), R.purple.slice(1));
  const b = p.shape(cyl(1, 5, 12, 17, 3, 0.3), R.purple.slice(1));
  p.shape(sphere(6.5, 12, 2.5, 2.5, 0.8), PINK, { clip: b, edge: false });
  p.shape(cyl(3, 1, 8, 5, 1, 0.4), PINK);
  return p.render();
}
function softCase(): HTMLCanvasElement {
  const p = new Painter(24, 18);
  for (let i = 0; i < 2; i++) {
    const b = p.shape(cyl(1 + i * 11, 5, 11 + i * 11, 17, 3, 0.3), R.purple.slice(1));
    p.shape(sphere(6 + i * 11, 11, 2.2, 2.2, 0.8), PINK, { clip: b, edge: false });
    p.shape(cyl(3.5 + i * 11, 1, 8 + i * 11, 5, 1, 0.4), PINK);
  }
  return p.render();
}
function podPair(): HTMLCanvasElement {
  const p = new Painter(16, 10);
  const pod = podShot();
  const c = canvas(16, 10);
  const g = c.getContext('2d')!;
  g.drawImage(pod, 0, 0, 14, 14, -1, -2, 11, 11);
  g.drawImage(pod, 0, 0, 14, 14, 6, -1, 11, 11);
  void p;
  return c;
}
function podTub(): HTMLCanvasElement {
  const p = new Painter(20, 18);
  const cols = [R.water, GREEN, PINK, R.yellow];
  for (let i = 0; i < 4; i++) p.shape(sphere(4 + i * 4, 5 + (i % 2), 3, 2.6, 0.4), cols[i]);
  const t = p.shape(cyl(1, 6, 19, 17, 2, 0.3), R.enamel);
  p.shape(box(1, 10, 19, 13, 0.6), GREEN, { clip: t, edge: false });
  return p.render();
}
function steamCan(): HTMLCanvasElement {
  const p = new Painter(10, 16);
  const b = p.shape(cyl(1, 3, 9, 15, 2, 0.3), R.silver);
  p.shape(box(3, 6, 7, 12, 0.8), CYAN, { clip: b, edge: false });
  p.shape(cyl(3, 0, 7, 3, 1, 0.4), R.silver);
  return p.render();
}
function steamTank(): HTMLCanvasElement {
  const p = new Painter(18, 26);
  const b = p.shape(cyl(1, 4, 17, 25, 4, 0.3), R.silver);
  p.shape(box(5, 8, 13, 21, (x, y) => 0.6 + Math.sin(y * 0.8) * 0.3), CYAN, { clip: b, edge: false });
  p.shape(cyl(6, 0, 12, 4, 1, 0.4), R.gold);
  return p.render();
}
function tag(ramp: string[]): HTMLCanvasElement {
  const p = new Painter(12, 18);
  p.shape(box(5.5, 0, 6.5, 6, 0.6), R.bone, { edge: false });
  p.shape(poly([[1, 9], [6, 5], [11, 9], [11, 17], [1, 17]], (x, y) => 0.85 - x * 0.03 - y * 0.01), ramp);
  p.shape(sphere(6, 9, 1.4, 1.4, 0.2), ['#16131f', '#16131f'], { edge: false });
  p.shape(box(3, 12, 9, 13, 0.95), R.white, { edge: false });
  p.shape(box(3, 14.5, 7, 15.5, 0.95), R.white, { edge: false });
  return p.render();
}
function basket(): HTMLCanvasElement {
  const p = new Painter(30, 26);
  p.shape(sphere(9, 8, 6, 4, 0.4), PINK);
  p.shape(sphere(20, 7, 6, 4, 0.4), R.water.slice(2));
  p.shape(sphere(15, 6, 4, 3, 0.5), GREEN.slice(2));
  const b = p.shape(cyl(1, 9, 29, 25, 3, 0.3, -0.1), R.wicker);
  for (let y = 12; y < 25; y += 3) p.shape(box(1, y, 29, y + 0.7, 0.15), R.wicker, { clip: b, edge: false });
  for (let x = 5; x < 28; x += 5) p.shape(box(x, 9, x + 0.7, 25, 0.2), R.wicker, { clip: b, edge: false });
  p.shape(cyl(0, 8, 30, 11, 1, 0.5, -0.6), R.wicker);
  return p.render();
}
export function barrel(): HTMLCanvasElement {
  const p = new Painter(22, 30);
  const b = p.shape(cyl(1, 3, 21, 29, 4, 0.3, 0), R.water.slice(0, 6));
  for (const y of [8, 22]) p.shape(box(1, y, 21, y + 1.6, 0.85), R.silver, { clip: b, edge: false });
  p.shape(sphere(11, 15, 4.5, 4.5, 0.5), R.white, { clip: b });
  p.shape(poly([[9, 13], [13, 13], [11, 17.5]], () => 0.6), R.water, { edge: false });
  p.shape(cyl(2, 1, 20, 5, 2, 0.5, -0.7), R.water.slice(1));
  for (const [x, y] of [[5, 0], [15, 1], [10, -1]]) p.shape(sphere(x, y + 1, 1.6, 1.6, 0.7), CYAN.slice(2), { edge: false });
  return p.render();
}
function column(): HTMLCanvasElement {
  const p = new Painter(22, 64);
  p.shape(cyl(1, 56, 21, 64, 1, 0.3), R.stone);
  p.shape(cyl(4, 6, 18, 57, 0, 0.25, 0), R.enamel);
  for (let y = 12; y < 56; y += 11) p.shape(box(4, y, 18, y + 1, 0.3), R.enamel, { edge: false });
  p.shape(sphere(11, 28, 4, 4, 0.3), R.silver);
  p.shape(sphere(11, 28, 2.6, 2.6, 0.5), CYAN, { edge: false });
  p.shape(cyl(1, 0, 21, 7, 1, 0.3), R.stone);
  return p.render();
}
function lamp(): HTMLCanvasElement {
  const p = new Painter(18, 26);
  p.shape(box(8.5, 0, 9.5, 12, 0.3), R.stone, { edge: false });
  p.shape(sphere(9, 21, 6, 3, 0.9), ['#fff2b0', '#ffffff'], { edge: false });
  p.shape(poly([[3, 20], [6, 12], [12, 12], [15, 20]], (x) => 0.8 - x * 0.03), R.gold);
  return p.render();
}
function sockPile(): HTMLCanvasElement {
  const p = new Painter(24, 10);
  const cols = [PINK, SOCK, R.water.slice(2), R.yellow.slice(1), ZSOCK];
  for (let i = 0; i < 5; i++) p.shape(cyl(1 + i * 4.3, 3 + (i % 2) * 2, 7 + i * 4.3, 9.5, 2, 0.4), cols[i]);
  return p.render();
}

// ======================================================================
// First-person weapons (drawn straight onto the buffer, anchored bottom-centre)
// ======================================================================
function gauntlet(p: Painter, cx: number, cy: number, rx: number, ry: number) {
  p.shape(sphere(cx, cy, rx, ry, 0.25), METAL);
  for (let i = 0; i < 4; i++) p.shape(sphere(cx - rx * 0.6 + i * rx * 0.4, cy - ry * 0.7, rx * 0.24, ry * 0.2, 0.3), METAL);
}

function pistolArt(fire: boolean): HTMLCanvasElement {
  const p = new Painter(120, 90);
  p.shape(cyl(54, 10, 68, 32, 3, 0.3), R.silver);
  p.shape(cyl(52, 8, 70, 14, 2, 0.4, -0.5), R.gold);
  p.shape(sphere(61, 9, 5, 2, 0.2), ['#0b1438', '#132463'], { edge: false });
  p.shape(poly([[46, 76], [76, 76], [70, 30], [52, 30]], (x, y) => 0.75 - (x - 46) * 0.012 - y * 0.002), R.water);
  p.shape(sphere(61, 42, 12, 10, 0.4), ['#1a5aa0', '#4ea4e0', '#8acdf2', '#d6f1ff'], { edge: R.water[1] });
  for (const [x, y, r] of [[57, 40, 2], [64, 45, 1.5], [60, 47, 1]]) p.shape(sphere(x, y, r, r, 0.8), ['#ffffff'], { edge: false });
  gauntlet(p, 62, 80, 17, 13);
  if (fire) {
    for (const [x, y, r] of [[61, 3, 5.5], [52, 6, 3.4], [70, 5, 3.6], [57, -1, 2.6], [66, 0, 2.2]])
      p.shape(sphere(x, y + 3, r, r, 0.75), ['#8acdf2', '#d6f1ff', '#ffffff'], { edge: '#4ea4e0' });
  }
  return p.render();
}

function sprayerArt(fire: boolean): HTMLCanvasElement {
  const p = new Painter(120, 90);
  gauntlet(p, 30, 76, 11, 12);
  const jug = p.shape(cyl(34, 44, 86, 92, 10, 0.3), R.purple.slice(1));
  const lab = p.shape(box(44, 58, 76, 80, 0.85), R.bone, { clip: jug });
  p.shape(sphere(60, 69, 6, 6, 0.5), PINK, { clip: lab });
  p.shape(sphere(60, 69, 2.5, 2.5, 0.8), R.yellow, { clip: lab, edge: false });
  p.shape(cylH(70, 36, 88, 44, 3), R.purple.slice(1));
  p.shape(cyl(53, 26, 67, 47, 2, 0.35), R.bone);
  p.shape(cylH(44, 16, 76, 28, 4), PINK);
  p.shape(sphere(60, 15, 4.5, 3.2, 0.3), R.silver);
  gauntlet(p, 80, 30, 9, 8);
  if (fire) {
    const r = rng(5);
    for (let i = 0; i < 9; i++) p.shape(sphere(42 + r() * 36, 2 + r() * 12, 3 + r() * 4, 3 + r() * 3, 0.7), LAV.slice(1), { edge: false });
  }
  return p.render();
}

function ironArt(fire: boolean): HTMLCanvasElement {
  const p = new Painter(120, 90);
  p.shape(poly([[32, 90], [88, 90], [80, 52], [60, 16], [40, 52]], (x, y) => 0.75 - (x - 32) * 0.008 - y * 0.002), R.silver);
  p.shape(poly([[38, 86], [82, 86], [75, 54], [60, 26], [45, 54]], (x, y) => 0.8 - (x - 38) * 0.01 - y * 0.003), R.red);
  for (let i = 0; i < 5; i++) p.px(41 + i * 9.5, 88, '#b8f0ff');
  p.shape(sphere(60, 66, 6, 5, 0.5), CYAN, { edge: R.red[1] });
  p.shape(cylH(44, 48, 76, 56, 4), R.bone);
  p.shape(cyl(44, 50, 50, 68, 2), R.bone);
  gauntlet(p, 63, 56, 13, 10);
  if (fire) {
    p.shape(sphere(60, 12, 9, 8, 0.85), CYAN, { edge: false });
    p.shape(sphere(60, 12, 4, 4, 1), ['#ffffff'], { edge: false });
    for (const [x, y] of [[48, 22], [72, 20], [54, 4]]) p.shape(sphere(x, y, 3, 3, 0.8), SUDS, { edge: false });
  }
  return p.render();
}

function launcherArt(fire: boolean): HTMLCanvasElement {
  const p = new Painter(120, 90);
  gauntlet(p, 26, 78, 12, 13);
  gauntlet(p, 94, 78, 12, 13);
  const tube = p.shape(cyl(32, 34, 88, 94, 14, 0.3), TEAL);
  for (const y of [54, 70]) p.shape(box(32, y, 88, y + 4, 0.6), ORANGE, { clip: tube, edge: false });
  p.shape(sphere(60, 34, 24, 13, 0.4), TEAL.slice(2));
  p.shape(sphere(60, 34, 18, 9, 0.2), ['#0b0c16', '#16131f', '#24283a'], { edge: TEAL[1] });
  if (!fire) {
    const pod = podShot();
    const c = p.render();
    c.getContext('2d')!.drawImage(pod, 0, 0, 14, 14, 52, 28, 16, 12);
    return c;
  }
  p.shape(sphere(60, 30, 24, 15, 0.8), CYAN, { edge: false });
  p.shape(sphere(60, 30, 12, 8, 1), ['#d6f1ff', '#ffffff'], { edge: false });
  return p.render();
}

function agitatorArt(phase: number, glow: number): HTMLCanvasElement {
  const p = new Painter(140, 96);
  gauntlet(p, 24, 82, 13, 14);
  gauntlet(p, 116, 82, 13, 14);
  const body = p.shape(cyl(26, 36, 114, 100, 14, 0.3), DARK);
  for (const x of [40, 96]) p.shape(box(x, 36, x + 4, 100, 0.7), R.gold, { clip: body, edge: false });
  p.shape(sphere(70, 40, 38, 19, 0.3), R.silver);
  const ramp = glow > 1 ? ['#b8f0ff', '#ffffff'] : glow > 0 ? CYAN.slice(2) : CYAN.slice(0, 4);
  const core = p.shape(sphere(70, 40, 31, 14, 0.6), ramp, { edge: R.silver[1] });
  for (let i = 0; i < 3; i++) {
    const a = phase + (i / 3) * Math.PI * 2;
    const ex = 70 + Math.cos(a) * 28,
      ey = 40 + Math.sin(a) * 12;
    p.shape(poly([[70 - Math.sin(a) * 3, 40 + Math.cos(a) * 1.5], [ex, ey], [70 + Math.sin(a) * 3, 40 - Math.cos(a) * 1.5]], () => 0.5), R.slate, { clip: core, edge: false });
  }
  p.shape(sphere(70, 40, 5, 3, 0.4), R.silver);
  if (glow > 1) {
    p.shape(sphere(70, 30, 36, 20, 0.9), CYAN.slice(2), { edge: false });
    p.shape(sphere(70, 30, 18, 10, 1), ['#ffffff'], { edge: false });
  }
  return p.render();
}

function gunPickup(kind: number): HTMLCanvasElement {
  const p = new Painter(30, 16);
  if (kind === 2) {
    p.shape(cyl(4, 5, 18, 16, 4, 0.3), R.purple.slice(1));
    p.shape(cylH(10, 1, 26, 5, 2), PINK);
    p.shape(cyl(12, 3, 16, 7, 1), R.bone);
  } else if (kind === 3) {
    p.shape(poly([[2, 14], [28, 14], [22, 6], [8, 5]], (x) => 0.7 - x * 0.01), R.red);
    p.shape(box(2, 13, 28, 15.5, 0.6), R.silver);
    p.shape(cylH(9, 2, 21, 5, 2), R.bone);
  } else if (kind === 4) {
    p.shape(cylH(2, 4, 28, 13, 4), TEAL);
    p.shape(box(8, 4, 11, 13, 0.6), ORANGE, { edge: false });
    p.shape(box(18, 4, 21, 13, 0.6), ORANGE, { edge: false });
    p.shape(sphere(27, 8.5, 2, 4, 0.2), ['#0b0c16', '#24283a']);
  } else {
    p.shape(cylH(1, 2, 29, 15, 5), DARK);
    p.shape(sphere(25, 8.5, 4, 6, 0.6), CYAN);
    p.shape(box(8, 2, 10, 15, 0.7), R.gold, { edge: false });
  }
  return p.render();
}

// ======================================================================
// HUD portrait: Captain Laundry's helmeted face in the Quest hero style
// ======================================================================
export type Expr = 'idle' | 'left' | 'right' | 'ouch' | 'grin' | 'fierce' | 'dead' | 'cool';

export function face(tier: number, ex: Expr): HTMLCanvasElement {
  const p = new Painter(26, 30);
  const helm = p.shape(sphere(13, 14, 12, 13, 0.2), METAL);
  p.shape(box(12, 1, 14, 9, 0.85), R.gold, { clip: helm, edge: false });
  p.shape(sphere(13, 18, 10.5, 9, 0.5), METAL, { clip: helm, edge: false });
  const inHelm = sphere(13, 14, 12, 13);
  const fs = sphere(13, 18, 8.6, 7.6, 0.62);
  const fc = p.shape((x, y) => (inHelm(x, y) === null ? null : fs(x, y)), R.yellow, { edge: R.yellow[0] });
  for (const s of [-1, 1]) p.shape(sphere(13 + s * 11.5, 17, 2, 3.6, 0.2), R.silver);
  p.px(6, 4, '#ffffff');
  p.px(7, 4, '#ffffff');
  p.px(6, 5, '#ffffff');
  if (ex !== 'dead' && tier >= 1) {
    p.px(7, 21, R.yellow[1]);
    p.px(8, 22, R.yellow[1]);
    p.px(19, 20, R.yellow[1]);
  }
  if (ex !== 'dead' && tier >= 2) {
    p.shape(sphere(20.5, 13, 1.2, 1.8, 0.8), ['#5fb0e8', '#b8e6ff'], { edge: false });
    p.px(16, 3, R.silver[1]);
    p.px(17, 4, R.silver[1]);
  }
  if (tier >= 3) {
    for (const [x, y, r] of [[4, 9, 2.4], [7, 6, 1.8], [21, 7, 2]]) p.shape(sphere(x, y, r, r, 0.7), SUDS, { edge: false });
  }
  if (tier >= 4 || ex === 'dead') {
    p.shape(sphere(17, 22, 3, 2, 0.4), R.lint, { clip: fc, edge: false });
    for (const [x, y, r] of [[18, 3, 2.4], [10, 26, 2], [3, 14, 1.6]]) p.shape(sphere(x, y, r, r, 0.7), SUDS, { edge: false });
  }
  const look = ex === 'left' ? -1 : ex === 'right' ? 1 : 0;
  const ey = 14;
  if (ex === 'dead') {
    for (const cx of [9, 17])
      for (let k = -1; k <= 1; k++) {
        p.px(cx + k, ey + 1 + k, INK);
        p.px(cx + k, ey + 1 - k, INK);
      }
    for (let x = 9; x <= 17; x++) p.px(x, 21 + (x % 2), INK);
    return p.render();
  }
  if (ex === 'cool') {
    p.shape(box(5, ey - 1, 21, ey + 2, 0.3), ['#16131f', '#2c3058'], { edge: false });
    p.px(7, ey - 1, '#8acdf2');
    p.px(15, ey - 1, '#8acdf2');
  } else if (ex === 'ouch') {
    for (const [cx, s] of [[9, 1], [17, -1]]) {
      p.px(cx - s, ey, INK);
      p.px(cx, ey + 1, INK);
      p.px(cx - s, ey + 2, INK);
    }
  } else {
    const tired = tier >= 3 ? 1 : 0;
    for (const cx of [9, 17]) {
      p.px(cx + look, ey + tired, INK);
      p.px(cx + look, ey + 1, INK);
      p.px(cx + look, ey + 2, INK);
      p.px(cx + 1 + look, ey + 1, INK);
      p.px(cx + 1 + look, ey + 2, INK);
      if (!tired) p.px(cx + 1 + look, ey, '#ffffff');
    }
    if (ex === 'fierce' || tier >= 3) {
      for (let k = 0; k < 4; k++) {
        p.px(7 + k, ey - 2 + (ex === 'fierce' ? k * 0.5 : 0), INK);
        p.px(19 - k, ey - 2 + (ex === 'fierce' ? k * 0.5 : 0), INK);
      }
    }
  }
  if (ex === 'ouch') {
    p.shape(sphere(13, 21.5, 2, 2.4, 0.2), ['#16131f', '#6c1320']);
  } else if (ex === 'grin' || ex === 'cool') {
    for (let x = 8; x <= 18; x++) p.px(x, 20, INK);
    for (let x = 9; x <= 17; x++) p.px(x, 21, x === 12 || x === 14 ? '#ffffff' : '#ffffff');
    for (let x = 10; x <= 16; x++) p.px(x, 22, INK);
  } else if (ex === 'fierce') {
    for (let x = 9; x <= 17; x++) p.px(x, 21, INK);
    for (let x = 10; x <= 16; x++) p.px(x, 20, '#ffffff');
  } else if (tier >= 4) {
    for (let x = 10; x <= 16; x++) p.px(x, 21 + (x % 2), INK);
  } else if (tier >= 2) {
    for (let x = 9; x <= 17; x++) p.px(x, 21, INK);
  } else {
    p.px(8, 20, INK);
    p.px(18, 20, INK);
    for (let x = 9; x <= 17; x++) p.px(x, 21, INK);
  }
  return p.render();
}

// ======================================================================
export function buildArt() {
  const mon = <F extends string>(fn: (f: F) => HTMLCanvasElement, frames: F[]) => Object.fromEntries(frames.map((f) => [f, toSpr(fn(f))])) as Record<F, Spr>;
  const MF: MFrame[] = ['w0', 'w1', 'atk', 'pain'];
  const exprs: Expr[] = ['idle', 'left', 'right', 'ouch', 'grin', 'fierce', 'cool'];
  const faces = [0, 1, 2, 3, 4].map((t) => Object.fromEntries(exprs.map((e) => [e, face(t, e)])) as Record<Expr, HTMLCanvasElement>);
  return {
    zombie: mon(sockZombie, MF),
    imp: mon(detergentImp, MF),
    ghost: mon(dryerGhost, MF),
    brute: mon(hamperBrute, [...MF, 'charge' as const]),
    boss: mon(overlord, ['idle0', 'idle1', 'atk', 'spin', 'pain'] as BossFrame[]),
    poof: [0, 1, 2, 3].map((f) => toSpr(poof(f))),
    lintPoof: [0, 1, 2, 3].map((f) => toSpr(poof(f, R.lint.slice(2)))),
    lint: toSpr(lintPile()),
    bolt: toSpr(boltArt()),
    pod: toSpr(podShot()),
    vortex: [0, 1].map((f) => toSpr(vortexArt(f))),
    goo: toSpr(gooArt()),
    sockBall: toSpr(sockBallArt()),
    soapBall: toSpr(soapBallArt()),
    lintWad: toSpr(lintWadArt()),
    burst: [0, 1, 2, 3].map((f) => toSpr(burst(f))),
    pop: [0, 1, 2].map((f) => toSpr(popArt(f))),
    mist: [0, 1].map((f) => toSpr(mistArt(f))),
    items: {
      t: toSpr(towel()),
      T: toSpr(towelStack()),
      F: toSpr(linen()),
      a: toSpr(starchCan()),
      A: toSpr(starchDrum()),
      c: toSpr(soapBottle()),
      C: toSpr(soapCrate()),
      e: toSpr(softJug()),
      E: toSpr(softCase()),
      p: toSpr(podPair()),
      n: toSpr(podTub()),
      v: toSpr(steamCan()),
      V: toSpr(steamTank()),
      '2': toSpr(gunPickup(2)),
      '3': toSpr(gunPickup(3)),
      '4': toSpr(gunPickup(4)),
      '5': toSpr(gunPickup(5)),
      R: toSpr(tag(R.red)),
      B: toSpr(tag(R.navy.concat(['#8fb0ff']))),
      Y: toSpr(tag(R.yellow)),
    } as Record<string, Spr>,
    decor: {
      k: toSpr(basket()),
      x: toSpr(barrel()),
      o: toSpr(column()),
      l: toSpr(lamp()),
      q: toSpr(sockPile()),
    } as Record<string, Spr>,
    guns: [
      { idle: pistolArt(false), fire: pistolArt(true) },
      { idle: sprayerArt(false), fire: sprayerArt(true) },
      { idle: ironArt(false), fire: ironArt(true) },
      { idle: launcherArt(false), fire: launcherArt(true) },
      { idle: agitatorArt(0, 0), fire: agitatorArt(0.5, 2), alt: agitatorArt(1.05, 0), charge: agitatorArt(0.5, 1) },
    ] as { idle: HTMLCanvasElement; fire: HTMLCanvasElement; alt?: HTMLCanvasElement; charge?: HTMLCanvasElement }[],
    gunIcons: [2, 3, 4, 5].map(gunPickup),
    faces,
    faceDead: face(4, 'dead'),
    tags: { R: tag(R.red), B: tag(R.navy.concat(['#8fb0ff'])), Y: tag(R.yellow) } as Record<string, HTMLCanvasElement>,
  };
}

export type Art = ReturnType<typeof buildArt>;
