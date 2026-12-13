// The six racers: stats, colours and the primitive models for each driver and kart.
// Model units are sprite pixels: +x is the kart's right, +y is up, +z is the nose.
import { INK, R, Ramp } from '../../quest/src/gfx';
import { Model, renderModel, V3 } from './model';

export type RacerId = 'captain' | 'ironing-girl' | 'sock-bandit' | 'lint-golem' | 'detergent-demon' | 'stain-queen';
export type Exhaust = 'bubbles' | 'steam' | 'lint' | 'suds' | 'splat' | 'sparkle';

export interface Pose {
  steer: number;
  drift: number;
  phase: number;
  cheer: boolean;
}

export interface RacerDef {
  id: RacerId;
  name: string;
  kart: string;
  role: string;
  blurb: string;
  /** HUD / minimap colour and a darker partner for badges. */
  color: string;
  dark: string;
  /** Display stats, 1-5. */
  speed: number;
  accel: number;
  handling: number;
  weight: number;
  boost: number;
  exhaust: Exhaust;
  build: (m: Model, p: Pose) => void;
}

export const CYAN: Ramp = ['#06303e', '#0b5266', '#11809a', '#1fb2c6', '#4fdae6', '#a8f4f8'];
export const CORAL: Ramp = ['#4a0f14', '#86202a', '#c2363a', '#e85a52', '#ff8a74', '#ffc2ab'];
const STEAM: Ramp = ['#6f7fa0', '#97a8c6', '#c2cee2', '#e2e9f5', '#ffffff'];
/** Ironing Girl's red hair: deep auburn shadows up to copper and ginger highlights. */
const HAIR: Ramp = ['#2a0705', '#4f0f09', '#7c1c0c', '#a8310f', '#d14f16', '#ee7a2a', '#ffad5e'];
const RUBBER: Ramp = ['#101219', '#1f222e', '#323646', '#4b5064'];
const SOCK: Ramp = ['#5e5a52', '#9f978a', '#d8d2c4', '#f2eee4', '#ffffff'];
const STRIPE: Ramp = ['#5c1111', '#a52222', '#d63a3a', '#f05b5b'];
const MASK: Ramp = ['#07081a', '#121530', '#1e2348', '#2c3462'];
export const BERRY: Ramp = ['#26030f', '#4a0a1f', '#741230', '#9c1c44', '#c22f5c', '#e25a82', '#f78fae'];
export const ORANGE: Ramp = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c', '#ffd99a'];
const GLASS: Ramp = ['#0c2348', '#123a72', '#1a5aa0', '#2a7fc6', '#6fbbe8', '#c8ecff'];
const DARK: Ramp = ['#0b0d16', '#151826', '#20253a'];

const PI = Math.PI;
const SEAT: V3 = [0, 9, -4];

// ---------------------------------------------------------------- shared parts
function wheel(m: Model, x: number, z: number, rad: number, hw: number, tire: Ramp, hub: Ramp, phase: number, steer = 0, drum = false) {
  const side = Math.sign(x);
  m.push([x, rad, z], [0, steer, 0]);
  m.cyl([0, 0, 0], [rad, hw, rad], tire, {
    rot: [0, 0, PI / 2],
    bevel: 0.9,
    pat: (p) => {
      const a = Math.atan2(p[2], p[0]) / (2 * PI) + 0.5;
      if (Math.abs(p[1]) > hw - 0.05) {
        const q = Math.hypot(p[0], p[2]) / rad;
        return q < 0.45 ? 1 : 0;
      }
      if (drum) {
        const k = Math.floor(a * 12 + phase * 0.5);
        return k % 2 === 0 && Math.abs(p[1]) < hw * 0.6 ? -2 : 0;
      }
      return Math.floor(a * 14 + phase * 0.5) % 2 ? -1 : 0;
    },
  });
  m.cyl([side * (hw + 0.2), 0, 0], [rad * 0.52, 0.5, rad * 0.52], hub, {
    rot: [0, 0, PI / 2],
    pat: (p) => (Math.floor((Math.atan2(p[2], p[0]) / (2 * PI) + 0.5) * 6 + phase * 0.5) % 2 ? -1 : 0),
  });
  m.pop();
}

/** Cylinder from a to b. */
function limb(m: Model, a: V3, b: V3, rad: number, ramp: Ramp, group?: string) {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]) || 1;
  const rx = Math.acos(Math.max(-1, Math.min(1, d[1] / len))),
    ry = Math.atan2(d[0], d[2]);
  m.cyl([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [rad, len / 2, rad], ramp, { rot: [rx, ry, 0], group, bevel: 0.2 });
}

function steeringWheel(m: Model) {
  m.cyl([0, 15.5, 5], [3.4, 0.5, 3.4], RUBBER, { rot: [-1.05, 0, 0] });
  m.cyl([0, 13, 6], [0.7, 2.2, 0.7], R.silver, { rot: [-0.5, 0, 0] });
}

/** Arms reaching for the wheel, or thrown up for the podium. */
function arms(m: Model, p: Pose, sleeve: Ramp, glove: Ramp, sh = 11, sx = 5, rad = 1.6, gloveR = 1.9) {
  for (const s of [-1, 1]) {
    const a: V3 = [s * sx, sh, 0.4];
    const hand: V3 = p.cheer ? [s * (sx + 3), sh + 10, 1] : [s * 3.4, 7, 8];
    limb(m, a, hand, rad, sleeve);
    m.ell(hand, [gloveR, gloveR, gloveR * 1.1], glove);
  }
}

function cape(m: Model, p: Pose, ramp: Ramp, top: number, w: number, len: number, flow = 0.35) {
  const fl = p.phase ? 0.06 : -0.04;
  const pat = (q: V3) => (Math.sin(q[0] * 1.1 + p.phase * 2) > 0.35 ? -1 : 0);
  m.box([0, top - len * 0.5, -5.2 - len * 0.18], [w, len * 0.52, 0.55], ramp, { rot: [flow + fl, 0, 0], group: 'cape', pat, bevel: 0.2 });
  m.box([0, top - len * 0.95, -6.6 - len * 0.45], [w + 1.6, len * 0.28, 0.55], ramp, { rot: [flow + 0.35 + fl * 2, 0, 0], group: 'cape', pat, bevel: 0.2 });
}

/** Painted pixels on the front of an ellipsoid (z = front surface for each x, y). */
function front(m: Model, c: V3, r: V3, x: number, y: number, col: string) {
  const q = 1 - (x / r[0]) ** 2 - (y / r[1]) ** 2;
  if (q <= 0) return;
  m.dot([c[0] + x, c[1] + y, c[2] + r[2] * Math.sqrt(q) + 0.15], col);
}

const LOGO = ['.WWW.', 'W..ww', 'W.WW.', 'W..W.', '.WWW.'];

function leanIn(m: Model, p: Pose) {
  const s = p.drift ? p.drift * 1.2 : p.steer;
  m.push(SEAT, [p.cheer ? -0.1 : 0, s * 0.18, -s * 0.2]);
}

// ---------------------------------------------------------------- 1. Captain Laundry
function captain(m: Model, p: Pose) {
  const fs = p.drift ? -p.drift * 0.3 : p.steer * 0.45;
  m.box([0, 4, 0], [8.5, 1.5, 15], R.silver, { group: 'chassis' });
  m.box([0, 7.6, 1], [9, 3.6, 12], R.silver, { bevel: 0.7, group: 'body' });
  m.box([0, 7.4, 1], [9.3, 1.1, 12.3], CYAN, { group: 'trim', bevel: 0.2 });
  m.cyl([0, 8.2, 13.2], [5.2, 0.9, 5.2], R.silver, { rot: [PI / 2, 0, 0] });
  m.cyl([0, 8.2, 13.7], [3.8, 0.8, 3.8], GLASS, {
    rot: [PI / 2, 0, 0],
    pat: (q) => (Math.hypot(q[0] + 1.4, q[2] - 1.2) < 1.1 ? 2 : Math.sin(q[0] * 1.5 + q[2] + p.phase * 3) > 0.6 ? 1 : 0),
  });
  m.box([0, 3.6, 15.4], [8, 1.3, 1.3], CYAN, { bevel: 0.6 });
  m.box([0, 11.6, 7.5], [5, 1, 2.6], R.navy);
  m.dot([-2, 12.7, 7.5], '#5ee07a');
  m.dot([0, 12.7, 7.5], '#ffe066');
  m.dot([2, 12.7, 7.5], '#ef4b4f');
  m.cyl([0, 9.4, -11.5], [4.4, 6.4, 4.4], R.silver, {
    rot: [0, 0, PI / 2],
    pat: (q) => (Math.abs(q[1]) < 5.6 && Math.floor((Math.atan2(q[2], q[0]) / (2 * PI)) * 10 + p.phase * 0.5) % 2 === 0 && Math.floor(q[1] / 1.6) % 2 === 0 ? -2 : 0),
  });
  m.box([0, 9.4, -11.5], [6.7, 1, 4.6], CYAN, { bevel: 0.2 });
  for (const s of [-1, 1]) m.cyl([s * 3.8, 9.6, -16], [1.4, 1.7, 1.4], R.silver, { rot: [PI / 2, 0, 0] });
  wheel(m, -11.4, -10, 4.6, 2.3, R.silver, CYAN, p.phase, 0, true);
  wheel(m, 11.4, -10, 4.6, 2.3, R.silver, CYAN, p.phase, 0, true);
  wheel(m, -10.8, 10, 4, 2, R.silver, CYAN, p.phase, fs, true);
  wheel(m, 10.8, 10, 4, 2, R.silver, CYAN, p.phase, fs, true);
  steeringWheel(m);

  leanIn(m, p);
  m.ell([0, 3, 0], [5, 3, 4], R.navy, { group: 'suit' });
  const torsoC: V3 = [0, 8, 0],
    torsoR: V3 = [5.5, 6, 4.5];
  m.ell(torsoC, torsoR, R.navy, { group: 'suit' });
  m.cyl([0, 4.3, 0], [4.6, 1, 3.8], R.gold, { bevel: 0.2 });
  LOGO.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') front(m, torsoC, torsoR, i - 2, 3 - j, row[i] === 'W' ? '#ffffff' : '#a8c8ff');
  });
  cape(m, p, R.red, 12, 6, 13);
  for (const s of [-1, 1]) m.ell([s * 5.4, 11.6, 0], [2.6, 2, 2.6], R.silver);
  arms(m, p, R.navy, R.silver);
  const hc: V3 = [0, 18.5, 0.5];
  m.ell(hc, [7.2, 7, 7.2], R.silver, { group: 'helm' });
  m.dot([-3.8, 23.8, 3.6], '#ffffff');
  m.dot([-4.6, 23, 3.6], '#ffffff');
  const fc: V3 = [0, 17.9, 4],
    fr: V3 = [5.6, 4.9, 4.3];
  m.ell(fc, fr, R.yellow, { edge: R.yellow[0], amb: 0.5 });
  for (const s of [-1, 1]) m.cyl([s * 7.3, 18.3, 0.5], [2.4, 0.9, 2.6], R.silver, { rot: [0, 0, PI / 2] });
  for (const s of [-1, 1]) for (const pt of [8, 18, 28]) m.surf(fc, fr, s * 27, pt, INK);
  if (p.cheer) {
    for (let a = -36; a <= 36; a += 7) m.surf(fc, fr, a, -18, INK);
    for (let a = -28; a <= 28; a += 7) m.surf(fc, fr, a, -32, a > -8 && a < 8 ? '#d8424a' : INK);
  } else {
    m.surf(fc, fr, -40, -16, INK);
    m.surf(fc, fr, 40, -16, INK);
    for (let a = -30; a <= 30; a += 7) m.surf(fc, fr, a, -28, INK);
  }
  m.pop();
}

// ---------------------------------------------------------------- 2. Ironing Girl
function ironingGirl(m: Model, p: Pose) {
  const fs = p.drift ? -p.drift * 0.3 : p.steer * 0.45;
  m.box([0, 3.6, -1.5], [9.6, 1.5, 12.5], R.silver, { group: 'plate', bevel: 0.6 });
  m.box([-3.7, 3.6, 11.5], [5.6, 1.5, 5.6], R.silver, { group: 'plate', rot: [0, 0.62, 0], bevel: 0.6 });
  m.box([3.7, 3.6, 11.5], [5.6, 1.5, 5.6], R.silver, { group: 'plate', rot: [0, -0.62, 0], bevel: 0.6 });
  for (const s of [-1, 1]) for (let z = -10; z <= 8; z += 4) m.dot([s * 9.7, 3.4, z], '#252838');
  m.ell([0, 7.5, -2.5], [8.6, 4.2, 12.4], CORAL, { group: 'shell' });
  m.ell([0, 6.4, 7.5], [5.6, 3.2, 8.2], CORAL, { group: 'shell' });
  m.ell([0, 7.7, -2.5], [2.3, 4.45, 12.6], CYAN, { group: 'stripe' });
  m.ell([0, 6.6, 7.5], [1.8, 3.45, 8.4], CYAN, { group: 'stripe' });
  m.ell([0, 8.4, 11.6], [2.4, 1.3, 2], GLASS);
  for (const s of [-1, 1]) m.cyl([s * 5.6, 12.6, -11], [1.1, 3.2, 1.1], R.silver);
  m.box([0, 15.6, -11], [7.4, 1.1, 2], R.silver, { bevel: 0.6 });
  m.box([0, 15.7, -11], [3.6, 1.2, 2.1], CYAN, { bevel: 0.6 });
  for (const s of [-1, 1]) m.cyl([s * 3.2, 6.5, -15.2], [1.5, 1.2, 1.5], R.silver, { rot: [PI / 2, 0, 0] });
  wheel(m, -11, -9.5, 4.3, 2.1, RUBBER, CYAN, p.phase);
  wheel(m, 11, -9.5, 4.3, 2.1, RUBBER, CYAN, p.phase);
  wheel(m, -10.4, 9.5, 3.8, 1.8, RUBBER, CYAN, p.phase, fs);
  wheel(m, 10.4, 9.5, 3.8, 1.8, RUBBER, CYAN, p.phase, fs);
  steeringWheel(m);

  leanIn(m, p);
  m.ell([0, 3, 0], [4.6, 2.8, 3.8], CORAL, { group: 'suit' });
  const tc: V3 = [0, 8, 0],
    tr: V3 = [4.8, 5.6, 4];
  m.ell(tc, tr, CORAL, { group: 'suit' });
  m.cyl([0, 4.3, 0], [4.1, 0.9, 3.5], CYAN, { bevel: 0.2 });
  for (const [x, y] of [
    [0, 4],
    [-1, 3],
    [0, 3],
    [1, 3],
    [-2, 2],
    [-1, 2],
    [0, 2],
    [1, 2],
    [2, 2],
  ])
    front(m, tc, tr, x, y - 1, y === 2 ? '#a8f4f8' : '#ffffff');
  cape(m, p, STEAM, 12, 5.6, 15, 0.5);
  for (const s of [-1, 1]) m.ell([s * 4.8, 11.4, 0], [2.1, 1.7, 2.1], CYAN);
  arms(m, p, CORAL, CYAN, 11, 4.6, 1.4, 1.7);
  const sway = p.phase ? 0.12 : -0.12;
  const strands = (q: V3) => (Math.sin(q[0] * 1.9 + q[1] * 0.3) > 0.72 ? -1 : 0);
  m.ell([0, 19.5, -8.2], [2.5, 5, 2.8], HAIR, { rot: [-0.95, sway, 0], group: 'hair', pat: strands });
  m.ell([0, 15, -10.5], [2, 3.2, 2.2], HAIR, { rot: [-0.6, sway * 2, 0], group: 'hair', pat: strands });
  const hc: V3 = [0, 18.3, 0.8],
    hr: V3 = [6.5, 6.3, 6.3];
  m.ell(hc, hr, R.skin, { amb: 0.45 });
  m.ell([0, 19.6, -1.2], [7, 6.8, 6.6], HAIR, { group: 'hair', pat: strands });
  for (const s of [-1, 1]) m.ell([s * 5.3, 17.6, 1.6], [2, 4.4, 3], HAIR, { group: 'hair', pat: (q) => (Math.sin(q[2] * 1.8) > 0.7 ? -1 : 0) });
  m.ell([0, 23, 3.4], [5.4, 2.1, 3.2], HAIR, { group: 'hair', pat: strands });
  m.cyl([0, 21.4, -0.3], [7.3, 1.05, 7.2], R.silver, { group: 'band', bevel: 0.5 });
  m.box([-0.9, 22.2, 7], [1.5, 1.5, 0.7], R.gold, { rot: [0, 0, 0.62], group: 'crest' });
  m.box([0.9, 22.2, 7], [1.5, 1.5, 0.7], R.gold, { rot: [0, 0, -0.62], group: 'crest' });
  m.box([0, 21, 7.1], [2.4, 0.8, 0.7], R.gold, { group: 'crest' });
  m.dot([0, 21.9, 7.9], '#4fdae6');
  for (const s of [-1, 1]) {
    for (const pt of [6, 15]) m.surf(hc, hr, s * 24, pt, INK);
    m.surf(hc, hr, s * 31, 17, INK);
  }
  for (let a = -24; a <= 30; a += 6) m.surf(hc, hr, a, a > 18 ? -20 : -25, INK);
  for (let a = -16; a <= 18; a += 6) m.surf(hc, hr, a, -19, '#ffffff');
  m.surf(hc, hr, -34, -8, '#ff9f8a');
  m.surf(hc, hr, 34, -8, '#ff9f8a');
  m.pop();
}

// ---------------------------------------------------------------- 3. Sock Bandit
function sockBandit(m: Model, p: Pose) {
  const fs = p.drift ? -p.drift * 0.3 : p.steer * 0.45;
  const weave = (q: V3) => ((Math.floor((q[0] + q[2] + 40) / 2) + Math.floor((q[1] + 40) / 2)) % 2 ? -1 : 0);
  m.box([0, 7.4, 0], [9.4, 4.8, 12.2], R.wicker, { pat: weave, bevel: 0.5 });
  m.box([0, 12.4, 0], [10, 0.9, 12.8], R.wicker, { shift: 1, bevel: 0.8 });
  m.box([0, 12.6, 0], [8.8, 0.4, 11.6], DARK, { edge: false });
  m.ell([4.5, 12.5, 7.5], [3, 1.8, 2.6], R.pink);
  m.ell([-5, 12.4, -8], [3.2, 1.8, 2.8], R.water);
  m.ell([-4.5, 12.6, 7], [2.4, 1.4, 2.2], R.yellow);
  wheel(m, -10.3, -8.6, 3.4, 1.8, RUBBER, STRIPE, p.phase);
  wheel(m, 10.3, -8.6, 3.4, 1.8, RUBBER, STRIPE, p.phase);
  wheel(m, -10, 8.6, 3.2, 1.6, RUBBER, STRIPE, p.phase, fs);
  wheel(m, 10, 8.6, 3.2, 1.6, RUBBER, STRIPE, p.phase, fs);
  steeringWheel(m);

  leanIn(m, p);
  m.cyl([0, 7.5, 0], [4.2, 6.5, 4.2], SOCK, { group: 'sock', bevel: 0.2 });
  for (const y of [3.5, 7, 10.5]) m.cyl([0, y, 0], [4.35, 0.75, 4.35], STRIPE, { group: 'stripe', bevel: 0.1 });
  const hc: V3 = [0, 17.2, 1.4],
    hr: V3 = [5, 4.6, 6.4];
  m.ell(hc, hr, SOCK, { group: 'sock' });
  m.ell([0, 17.2, 6.8], [3.6, 3.4, 2.4], STRIPE, { group: 'toe' });
  m.ell([0, 17.5, -3.6], [3.4, 3.4, 2], STRIPE, { group: 'heel' });
  m.cyl([0, 18.4, 1.4], [5.2, 1.4, 6.6], MASK, { group: 'mask', bevel: 0.3 });
  for (const s of [-1, 1]) {
    m.ell([s * 4.2, 18.6, -5.4], [1, 0.8, 2.4], MASK, { rot: [0.3, s * 0.5, 0], group: 'mask' });
    for (const [a, b, col] of [
      [s * 22, 4, '#ffffff'],
      [s * 28, 4, '#ffffff'],
      [s * 22, 12, '#ffffff'],
      [s * 26, 9, INK],
    ] as const)
      m.surf([0, 18.4, 1.4], [5.25, 1.45, 6.65], a, b * 3, col);
  }
  for (let a = -20; a <= 26; a += 7) m.surf(hc, hr, a, a > 14 ? -16 : -22, INK);
  m.surf(hc, hr, 8, -18, '#ffffff');
  arms(m, p, SOCK, STRIPE, 9.5, 4, 1.3, 1.6);
  m.pop();
}

// ---------------------------------------------------------------- 4. Lint Golem
function lintGolem(m: Model, p: Pose) {
  const fs = p.drift ? -p.drift * 0.3 : p.steer * 0.4;
  m.box([0, 9, 0], [11, 6, 14.2], R.enamel, { bevel: 0.5 });
  m.box([0, 13.6, 0], [11.3, 0.9, 14.5], ORANGE, { bevel: 0.2 });
  m.box([0, 5.2, 0], [11.3, 0.9, 14.5], R.slate, { bevel: 0.2 });
  m.cyl([0, 9.6, 14.3], [5.4, 0.9, 5.4], R.silver, { rot: [PI / 2, 0, 0] });
  m.cyl([0, 9.6, 14.7], [4, 0.9, 4], R.lint, { rot: [PI / 2, 0, 0], pat: (q) => (Math.sin(q[0] * 2 + q[2] * 1.3 + p.phase * 2) > 0.3 ? 1 : -1) });
  m.box([0, 15.6, 9], [9, 1.2, 3], R.slate);
  for (const x of [-5, -2, 1]) m.dot([x, 16.9, 9.5], '#ffe066');
  m.dot([5, 16.9, 9.5], '#ef4b4f');
  for (let y = 7; y <= 11; y += 2) for (const s of [-1, 1]) m.dot([s * 11.1, y, -6], '#3a4250');
  for (const s of [-1, 1]) {
    m.cyl([s * 6, 17.5, -12], [1.9, 4, 1.9], R.silver);
    m.cyl([s * 6, 21.6, -12], [2.3, 0.6, 2.3], ORANGE);
  }
  wheel(m, -12.4, -9.8, 5.3, 2.8, RUBBER, ORANGE, p.phase);
  wheel(m, 12.4, -9.8, 5.3, 2.8, RUBBER, ORANGE, p.phase);
  wheel(m, -12.2, 9.8, 5, 2.6, RUBBER, ORANGE, p.phase, fs);
  wheel(m, 12.2, 9.8, 5, 2.6, RUBBER, ORANGE, p.phase, fs);
  m.push([0, 3.5, -2]);
  steeringWheel(m);
  m.pop();

  m.push([0, 5, 0]);
  leanIn(m, p);
  const fuzz = (q: V3) => (Math.sin(q[0] * 3.1 + q[1] * 2.3) + Math.sin(q[2] * 2.7 - q[1] * 1.9) > 0.9 ? 1 : 0);
  m.ell([0, 7, 0], [8, 7.5, 6.4], R.lint, { group: 'golem', dither: true, pat: fuzz });
  const hc: V3 = [0, 15.6, 0.8],
    hr: V3 = [6.2, 5.4, 5.8];
  m.ell(hc, hr, R.lint, { group: 'golem', dither: true, pat: fuzz });
  for (const s of [-1, 1]) {
    const hand: V3 = p.cheer ? [s * 10, 19, 1] : [s * 4, 4, 9];
    m.ell([s * 7.6, 7.5, 2], [3.4, 3.2, 4.4], R.lint, { group: 'arm' + s, dither: true });
    limb(m, [s * 7.6, 7.5, 3], hand, 2.4, R.lint, 'arm' + s);
    m.ell(hand, [2.8, 2.6, 2.8], R.lint, { shift: -1 });
  }
  for (const s of [-1, 1]) {
    m.surf(hc, hr, s * 22, 8, '#ff6b6b');
    m.surf(hc, hr, s * 28, 8, '#ff6b6b');
    m.surf(hc, hr, s * 22, 0, '#be2730');
    m.surf(hc, hr, s * 28, 0, '#be2730');
    for (const a of [16, 24, 32]) m.surf(hc, hr, s * a, a === 24 ? 22 : 18, INK);
  }
  for (let a = -18; a <= 18; a += 6) m.surf(hc, hr, a, -24, INK);
  m.surf(hc, hr, -9, -30, '#dfdcea');
  m.surf(hc, hr, 9, -30, '#dfdcea');
  m.pop();
  m.pop();
}

// ---------------------------------------------------------------- 5. Detergent Demon
function detergentDemon(m: Model, p: Pose) {
  const fs = p.drift ? -p.drift * 0.3 : p.steer * 0.45;
  m.ell([0, 6.4, 0], [10, 4.2, 15.6], R.purple, { group: 'pod' });
  m.ell([0, 6.5, 1], [10.25, 4.4, 4.6], CYAN, { rot: [0, 0.75, 0], group: 'swirl' });
  m.ell([0, 6.5, -5], [10.2, 4.35, 3.4], R.white, { rot: [0, -0.7, 0], group: 'swirl2' });
  m.box([0, 10.6, 6.5], [5, 1.8, 0.5], GLASS, { rot: [-0.6, 0, 0] });
  for (const [x, y, z, r] of [
    [-3.5, 8.5, -15, 2.2],
    [3.5, 8.5, -15, 2.2],
    [0, 10, -15.5, 2.6],
  ] as const)
    m.ell([x, y, z], [r, r, r], R.white.concat(['#ffffff']));
  wheel(m, -11, -10, 4.2, 2.1, RUBBER, R.purple, p.phase);
  wheel(m, 11, -10, 4.2, 2.1, RUBBER, R.purple, p.phase);
  wheel(m, -10.6, 10, 3.9, 1.9, RUBBER, R.purple, p.phase, fs);
  wheel(m, 10.6, 10, 3.9, 1.9, RUBBER, R.purple, p.phase, fs);
  steeringWheel(m);

  leanIn(m, p);
  m.ell([0, 6, 0], [5, 5.6, 4.4], R.purple, { group: 'imp' });
  m.cyl([0, 3.6, 0], [4.4, 0.9, 3.8], CYAN, { bevel: 0.2 });
  arms(m, p, R.purple, CYAN, 9.5, 4.4, 1.3, 1.7);
  const hc: V3 = [0, 15.6, 0.8],
    hr: V3 = [6.2, 5.6, 5.6];
  m.ell(hc, hr, R.purple, { group: 'imp' });
  for (const s of [-1, 1]) {
    limb(m, [s * 4, 19.5, -0.5], [s * 7.4, 25, -1], 1.1, R.bone, 'horn' + s);
    m.ell([s * 7.6, 25.4, -1], [0.9, 1.2, 0.9], R.bone, { group: 'horn' + s });
  }
  for (const [x, y, z, r] of [
    [-3.4, 20.6, -0.5, 2.6],
    [0, 21.6, 0.2, 3],
    [3.4, 20.6, -0.5, 2.6],
    [0, 20.5, -3.5, 2.6],
  ] as const)
    m.ell([x, y, z], [r, r * 0.85, r], R.white.concat(['#ffffff']), { group: 'foam' });
  for (const s of [-1, 1]) {
    for (const [a, b] of [
      [22, 8],
      [29, 8],
      [22, 0],
      [29, 0],
    ])
      m.surf(hc, hr, s * a, b, '#ffe77a');
    m.surf(hc, hr, s * 25, 4, INK);
    m.surf(hc, hr, s * 18, 16, INK);
  }
  for (let a = -30; a <= 30; a += 6) m.surf(hc, hr, a, Math.abs(a) > 20 ? -18 : -24, INK);
  m.surf(hc, hr, -12, -30, '#ffffff');
  m.surf(hc, hr, 12, -30, '#ffffff');
  m.pop();
}

// ---------------------------------------------------------------- 6. Stain Queen
function stainQueen(m: Model, p: Pose) {
  const fs = p.drift ? -p.drift * 0.3 : p.steer * 0.4;
  m.box([0, 6.5, 0], [9.5, 3.5, 13.5], BERRY, { bevel: 0.6 });
  m.box([0, 9.6, 0], [9.8, 0.7, 13.8], R.gold, { bevel: 0.3 });
  m.box([0, 18, -11.5], [8, 9, 1.6], BERRY, { bevel: 0.5, group: 'throne' });
  m.box([0, 18, -11.2], [6.4, 7.4, 1.6], R.purple, { bevel: 0.3, group: 'velvet', pat: (q) => (Math.floor((q[0] + 9) / 2.2) % 2 ? -1 : 0) });
  m.box([0, 27, -11.5], [8.6, 1, 2], R.gold, { bevel: 0.5, group: 'gt' });
  for (const x of [-6, 0, 6]) m.ell([x, 29, -11.5], [1.7, 1.7, 1.7], R.gold, { group: 'gt' });
  m.dot([0, 29, -9.8], '#5ee07a');
  for (const [x, y, z, a, b, c] of [
    [-10, 5, 6, 2.4, 2, 3.4],
    [10, 5.5, -4, 2.2, 1.8, 3],
    [-9.5, 4, -9, 2, 1.6, 2.4],
    [9, 4, 9, 1.8, 1.5, 2.6],
    [0, 4, 14, 3.4, 2, 2],
  ] as const)
    m.ell([x, y, z], [a, b, c], BERRY, { group: 'splat' });
  m.ell([0, 7.2, 13.6], [2.6, 2.4, 1], R.gold);
  wheel(m, -11, -9.5, 4.4, 2.2, RUBBER, R.gold, p.phase);
  wheel(m, 11, -9.5, 4.4, 2.2, RUBBER, R.gold, p.phase);
  wheel(m, -10.6, 9.5, 4, 2, RUBBER, R.gold, p.phase, fs);
  wheel(m, 10.6, 9.5, 4, 2, RUBBER, R.gold, p.phase, fs);
  steeringWheel(m);

  leanIn(m, p);
  const wob = (q: V3) => (Math.sin(q[0] * 1.7 + q[1] * 1.3) > 0.7 ? 1 : 0);
  m.ell([0, 6, 0], [6.6, 6.4, 5.4], BERRY, { group: 'blob', pat: wob });
  m.cyl([0, 10.4, 0], [6, 1.3, 5.3], R.white.concat(['#ffffff']), { group: 'fur', pat: (q) => (Math.floor((q[0] + q[2] + 20) / 1.5) % 3 === 0 ? -1 : 0) });
  arms(m, p, BERRY, R.gold, 9.4, 5.6, 1.6, 1.8);
  const hc: V3 = [0, 15.4, 0.8],
    hr: V3 = [6.4, 5.8, 5.8];
  m.ell(hc, hr, BERRY, { group: 'blob', pat: wob });
  m.cyl([0, 21.4, 0.4], [4.2, 1.3, 4.2], R.gold, { group: 'crown' });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 2 * PI + 0.3;
    m.box([Math.sin(a) * 3.6, 23.4, 0.4 + Math.cos(a) * 3.6], [0.9, 1.4, 0.9], R.gold, { rot: [0, a, 0], group: 'crown' });
  }
  m.dot([0, 21.4, 4.8], '#ef4b4f');
  m.dot([-2.4, 21.4, 4.1], '#5d86e8');
  m.dot([2.4, 21.4, 4.1], '#5d86e8');
  for (const s of [-1, 1]) {
    for (const [a, b] of [
      [20, 6],
      [27, 6],
      [20, -1],
      [27, -1],
    ])
      m.surf(hc, hr, s * a, b, '#ffffff');
    m.surf(hc, hr, s * 22, 0, INK);
    for (const a of [16, 22, 28, 34]) m.surf(hc, hr, s * a, 12, INK);
  }
  for (let a = -18; a <= 24; a += 6) m.surf(hc, hr, a, a > 12 ? -20 : -24, INK);
  m.pop();
}

export const RACERS: RacerDef[] = [
  {
    id: 'captain',
    name: 'CAPTAIN LAUNDRY',
    kart: 'TURBO WASHER',
    role: 'ALL-ROUNDER',
    blurb: 'Steady speed, grip and boost. Bubbles out the back!',
    color: '#3d8bff',
    dark: '#132463',
    speed: 3,
    accel: 3,
    handling: 3,
    weight: 3,
    boost: 3,
    exhaust: 'bubbles',
    build: captain,
  },
  {
    id: 'ironing-girl',
    name: 'IRONING GIRL',
    kart: 'STEAM-IRON RACER',
    role: 'SPEED & DRIFT',
    blurb: 'Presses every corner flat. Drift boosts vent steam.',
    color: '#ff7a64',
    dark: '#86202a',
    speed: 4,
    accel: 3,
    handling: 5,
    weight: 2,
    boost: 3,
    exhaust: 'steam',
    build: ironingGirl,
  },
  {
    id: 'sock-bandit',
    name: 'SOCK BANDIT',
    kart: 'BASKET BUGGY',
    role: 'LIGHTWEIGHT',
    blurb: 'Zero to sixty in one hop. Gets knocked around.',
    color: '#f2eee4',
    dark: '#a52222',
    speed: 2,
    accel: 5,
    handling: 4,
    weight: 1,
    boost: 3,
    exhaust: 'suds',
    build: sockBandit,
  },
  {
    id: 'lint-golem',
    name: 'LINT GOLEM',
    kart: 'INDUSTRIAL DRYER RIG',
    role: 'HEAVYWEIGHT',
    blurb: 'Huge top speed, slow off the line. Bumps win.',
    color: '#bbb7cd',
    dark: '#4b4662',
    speed: 5,
    accel: 1,
    handling: 2,
    weight: 5,
    boost: 2,
    exhaust: 'lint',
    build: lintGolem,
  },
  {
    id: 'detergent-demon',
    name: 'DETERGENT DEMON',
    kart: 'POD ROADSTER',
    role: 'TRICKY / BOOST',
    blurb: 'Every boost lasts longer. Loves a mini-turbo.',
    color: '#b27ff0',
    dark: '#33135a',
    speed: 3,
    accel: 4,
    handling: 3,
    weight: 2,
    boost: 5,
    exhaust: 'sparkle',
    build: detergentDemon,
  },
  {
    id: 'stain-queen',
    name: 'STAIN QUEEN',
    kart: 'SPLATTER THRONE',
    role: 'HEAVY RIVAL',
    blurb: 'Royal top speed and weight. Hard to push around.',
    color: '#e25a82',
    dark: '#4a0a1f',
    speed: 4,
    accel: 2,
    handling: 2,
    weight: 4,
    boost: 3,
    exhaust: 'splat',
    build: stainQueen,
  },
];

export const racerIndex = (id: string) => Math.max(0, RACERS.findIndex((r) => r.id === id));

// ---------------------------------------------------------------- frames
export const SW = 64,
  SH = 60,
  SOX = 32,
  SOY = 53;
export const SPIN_N = 24;
const PITCH = 0.36;

export interface RacerArt {
  /** [steer -2..2 + 2][wheel phase] */
  drive: HTMLCanvasElement[][];
  /** [left, right][wheel phase] */
  drift: HTMLCanvasElement[][];
  /** Full turn in SPIN_N steps, from behind and clockwise. */
  spin: HTMLCanvasElement[];
  cheer: HTMLCanvasElement[];
}

function frame(def: RacerDef, pose: Partial<Pose>, yaw: number, pitch = PITCH) {
  const m = new Model();
  def.build(m, { steer: 0, drift: 0, phase: 0, cheer: false, ...pose });
  return renderModel(m, { yaw, pitch, w: SW, h: SH, ox: SOX, oy: SOY });
}

export function buildRacer(def: RacerDef): RacerArt {
  const drive = [-2, -1, 0, 1, 2].map((k) => [0, 1].map((ph) => frame(def, { steer: k / 2, phase: ph }, (k / 2) * 0.32)));
  const drift = [-1, 1].map((d) => [0, 1].map((ph) => frame(def, { drift: d, phase: ph }, d * 0.62)));
  const spin: HTMLCanvasElement[] = [];
  for (let i = 0; i < SPIN_N; i++) spin.push(frame(def, {}, (i / SPIN_N) * 2 * PI, 0.3));
  const cheer = [PI - 0.4, PI + 0.4].map((y, i) => frame(def, { cheer: true, phase: i }, y, 0.22));
  return { drive, drift, spin, cheer };
}
