// Fold Rush art, all painted in code with the Quest shaded painter.
import { box, canvas, ctx, cyl, INK, Painter, poly, R, Ramp, sphere } from '../../quest/src/gfx';
import { heart } from '../../quest/src/items';
import { poof } from '../../quest/src/props';
import { buildPartner, HAIR, partnerIcon } from './partner';

export type Tag = 'blue' | 'green' | 'yellow' | 'white';
export const TAGS: Tag[] = ['blue', 'green', 'yellow', 'white'];
export type Garment = 'towel' | 'shirt' | 'pants' | 'sheet';
export type SockPat = 0 | 1 | 2;
export type Power = 'spin' | 'scent' | 'van';

export const RAMP: Record<Tag, Ramp> = {
  blue: ['#0c2348', '#123a72', '#1a5aa0', '#2a7fc6', '#4ea4e0', '#8acdf2'],
  green: ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'],
  yellow: ['#7a4e00', '#c08a06', '#e9b512', '#f9d23a', '#ffe77a', '#fff6c2'],
  white: ['#6f7fa0', '#97a8c6', '#c2cee2', '#e2e9f5', '#ffffff'],
};
/** Bright UI colour and a short label for each order colour (labels help colour-blind players). */
export const TAG_COL: Record<Tag, string> = { blue: '#4ea4e0', green: '#6fd27a', yellow: '#f9d23a', white: '#f2f5fb' };
export const TAG_LABEL: Record<Tag, string> = { blue: 'B', green: 'G', yellow: 'Y', white: 'W' };
const PINK: Ramp = ['#83254f', '#b83c72', '#e05f95', '#f58fb7', '#ffc4db', '#ffe6f0'];
const RUBBER: Ramp = ['#101219', '#1f222e', '#323646', '#4b5064'];
const SOCKS: [Ramp, Ramp][] = [
  [R.white, R.red],
  [R.purple, R.gold],
  [R.teal, R.white],
];

const P = (w: number, h: number, f: (p: Painter) => void) => {
  const p = new Painter(w, h);
  f(p);
  return p.render();
};

/** Soft cloth: a gentle ripple across the lit surface. */
const cloth = (base: number, k = 0.9, amp = 0.12) => (x: number, y: number) => base + amp * Math.sin(x * k + y * 0.4) - y * 0.015;

// ---------------------------------------------------------------- garments on the belt
function towelFlat(r: Ramp) {
  return P(24, 12, (p) => {
    const t = p.shape(poly([[1, 3], [22, 1], [23, 10], [2, 11]], cloth(0.62)), r);
    for (const x of [5, 18]) p.shape(box(x, 0, x + 1.5, 12, 0.35), r, { clip: t, edge: false });
    p.px(4, 4, r[r.length - 1]);
  });
}

function shirtFlat(r: Ramp, sly = false) {
  return P(24, 18, (p) => {
    p.shape(
      poly(
        [
          [7, 1],
          [10, 3],
          [14, 3],
          [17, 1],
          [23, 5],
          [21, 9],
          [18, 7.5],
          [18, 17],
          [6, 17],
          [6, 7.5],
          [3, 9],
          [1, 5],
        ],
        cloth(0.66, 0.7),
      ),
      r,
    );
    p.shape(sphere(12, 2.6, 2.6, 1.5, 0.3), r, { shift: -2, edge: false });
    for (const y of [7, 10, 13]) p.px(12, y, r[1]);
    if (sly) {
      for (const x of [9, 14]) {
        p.px(x, 9, '#ffffff');
        p.px(x + 1, 9, '#ffffff');
        p.px(x + 1, 10, INK);
      }
      p.px(8, 8, INK);
      p.px(9, 7, INK);
      p.px(16, 7, INK);
      p.px(17, 8, INK);
      for (let x = 10; x <= 15; x++) p.px(x, 13 + (x === 10 || x === 15 ? -1 : 0), INK);
    }
  });
}

function pantsFlat(r: Ramp) {
  return P(26, 13, (p) => {
    p.shape(poly([[1, 1], [16, 1], [25, 2], [25, 6], [1, 6]], cloth(0.6, 0.6)), r);
    p.shape(poly([[1, 6.5], [25, 6.5], [25, 11], [16, 12], [1, 12]], cloth(0.5, 0.6)), r);
    p.shape(box(22, 1, 25, 12, 0.75), r, { edge: false, shift: 1 });
    p.px(23, 6, R.gold[3]);
    p.px(23, 7, R.gold[2]);
  });
}

function sheetFlat(r: Ramp, f: number) {
  return P(38, 20, (p) => {
    p.shape(sphere(19, 11, 18, 8.5, 0.3, (a) => 1 + 0.08 * Math.sin(a * 5 + f * 1.3)), r);
    for (const [cx, cy] of [
      [4, 5],
      [34, 5],
      [5, 17],
      [33, 17],
    ])
      p.shape(sphere(cx, cy, 3.2, 2.6, 0.4), r, { shift: 1 });
    for (let i = 0; i < 3; i++) p.shape(box(8 + i * 9, 8, 9 + i * 9, 15, 0.25), r, { edge: false });
    p.px(8, 6, '#ffffff');
    p.px(9, 6, '#ffffff');
  });
}

function sockFlat(pat: SockPat) {
  const [a, b] = SOCKS[pat];
  return P(16, 12, (p) => {
    const s = p.shape(cyl(1, 1, 7, 9, 2, 0.35), a);
    const t = p.shape(cyl(1, 5, 14, 11, 3, 0.35), a);
    if (pat === 0) for (const y of [2.5, 5]) p.shape(box(0, y, 8, y + 1, 0.7), b, { clip: s, edge: false });
    if (pat === 1) {
      for (let i = 0; i < 3; i++) p.shape(poly([[3 + i * 4, 6], [5 + i * 4, 8], [3 + i * 4, 10], [1 + i * 4, 8]], () => 0.7), b, { clip: t, edge: false });
    }
    if (pat === 2) for (const [x, y] of [[3, 3], [10, 8], [6, 9], [12, 7]]) p.shape(sphere(x, y, 1.2, 1.2, 0.8), b, { edge: false, clip: x < 7 && y < 5 ? s : t });
    p.shape(box(1, 1, 7, 2.2, 0.85), a, { edge: false, shift: 1 });
  });
}

// ---------------------------------------------------------------- folded garments (in hand and on the stacks)
function folded(kind: Garment, r: Ramp) {
  const w = kind === 'sheet' ? 22 : 18,
    h = kind === 'sheet' ? 9 : 7;
  return P(w, h, (p) => {
    p.shape(cyl(0.5, 0.5, w - 0.5, h - 0.5, 1.5, 0.35, -0.6), r);
    if (kind === 'towel') for (const x of [4, w - 5]) p.shape(box(x, 1, x + 1, h - 1, 0.4), r, { edge: false });
    if (kind === 'shirt') {
      p.shape(poly([[w / 2 - 3, 0.5], [w / 2 + 3, 0.5], [w / 2, 3]], () => 0.3), r, { edge: false });
      p.px(w / 2, 4, r[1]);
    }
    if (kind === 'pants') p.shape(box(1, h / 2, w - 1, h / 2 + 0.4, 0.3), r, { edge: false });
    if (kind === 'sheet') for (const x of [5, 11, 17]) p.shape(box(x, 2, x + 0.6, h - 2, 0.35), r, { edge: false });
    p.px(2, 1, r[r.length - 1]);
  });
}

function sockPair(pat: SockPat) {
  const [a, b] = SOCKS[pat];
  return P(14, 10, (p) => {
    p.shape(sphere(7, 5, 6, 4.4, 0.35), a);
    p.shape(box(0, 4, 14, 5, 0.75), b, { edge: false });
    p.shape(sphere(5, 3.5, 1.6, 1.2, 0.8), a, { edge: false, shift: 1 });
  });
}

// ---------------------------------------------------------------- power-ups
function powerIcon(kind: Power, f: number) {
  return P(18, 18, (p) => {
    const ring = kind === 'spin' ? ['#06303e', '#11809a', '#4fdae6', '#a8f4f8'] : kind === 'scent' ? PINK : R.gold;
    p.shape(sphere(9, 9, 8, 8, 0.3), ring);
    p.shape(sphere(9, 9, 6, 6, 0.6), R.white, { edge: ring[1] });
    if (kind === 'spin') {
      for (let i = 0; i < 10; i++) {
        const a = i * 0.7 + f * 0.8;
        const rr = 1 + i * 0.45;
        p.px(9 + Math.cos(a) * rr, 9 + Math.sin(a) * rr, i % 2 ? '#11809a' : '#4fdae6');
      }
    } else if (kind === 'scent') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + f * 0.2;
        p.shape(sphere(9 + Math.cos(a) * 2.4, 9 + Math.sin(a) * 2.4, 1.7, 1.7, 0.6), PINK, { edge: false });
      }
      p.shape(sphere(9, 9, 1.4, 1.4, 0.8), R.yellow, { edge: false });
    } else {
      p.shape(cyl(4, 6, 14, 12, 1.5, 0.4), R.navy);
      p.shape(box(10, 7, 13, 9, 0.8), ['#8acdf2', '#d6f1ff'], { edge: false });
      p.shape(sphere(6.5, 12.5, 1.6, 1.6, 0.3), RUBBER);
      p.shape(sphere(11.5, 12.5, 1.6, 1.6, 0.3), RUBBER);
      p.px(6, 9, R.gold[3]);
      p.px(7, 9, R.gold[3]);
    }
  });
}

// ---------------------------------------------------------------- machines, counters, people
export const DRYER_W = 46,
  DRYER_H = 44;
function dryer(f: number, glow: boolean) {
  return P(DRYER_W, DRYER_H, (p) => {
    const cab = p.shape(cyl(1, 1, 45, 43, 3, 0.3, -0.1), R.enamel);
    p.shape(box(1, 1, 45, 8, 0.35), R.slate, { clip: cab, edge: false });
    p.px(5, 4, glow ? '#ff5a3a' : '#5ee07a');
    p.px(7, 4, '#ffd85c');
    p.shape(sphere(38, 4.5, 2, 2, 0.3), R.silver);
    p.shape(sphere(20, 26, 13.5, 13.5, 0.3), R.silver);
    const gl = p.shape(sphere(20, 26, 10.5, 10.5, 0.4), ['#0b1438', '#132463', '#1c3488', '#2848ad', '#3d66d1'], { edge: R.silver[1] });
    const cols = [RAMP.blue, RAMP.yellow, RAMP.green, RAMP.white];
    for (let i = 0; i < 4; i++) {
      const a = f * 0.9 + i * 1.57;
      p.shape(sphere(20 + Math.cos(a) * 5, 28 + Math.sin(a) * 4.5, 3.4, 2.6, 0.45), cols[i], { clip: gl, edge: false });
    }
    p.px(14, 19, '#d6f1ff');
    p.px(15, 18, '#d6f1ff');
    if (glow) p.shape(sphere(20, 26, 10.5, 10.5, 0.9), ['#ffd85c', '#fff6c4'], { clip: gl, edge: false });
  });
}

function customer(top: Ramp, hair: Ramp, f: number, mood: 'wait' | 'happy' | 'mad') {
  return P(24, 30, (p) => {
    const b = f % 2;
    p.shape(cyl(6, 12 + b, 18, 30, 3), top);
    for (const sx of [3.5, 17.5]) p.shape(cyl(sx, 13 + b, sx + 3, 21 + b, 1.5), top, { shift: -1 });
    if (mood === 'happy') {
      p.shape(sphere(5, 10, 1.6, 1.5, 0.5), R.skin);
      p.shape(sphere(19, 10, 1.6, 1.5, 0.5), R.skin);
    } else {
      p.shape(sphere(5, 21.5 + b, 1.6, 1.5, 0.5), R.skin);
      p.shape(sphere(19, 21.5 + b, 1.6, 1.5, 0.5), R.skin);
    }
    p.shape(sphere(12, 8 + b, 4.8, 4.6, 0.5), R.skin);
    p.shape(
      (x, y) => {
        const v = sphere(12, 6.4 + b, 5.6, 4.4, 0.3)(x, y);
        return v === null || y > 6 + b + Math.abs(x - 12) * 0.5 ? null : v;
      },
      hair,
    );
    p.px(10, 8 + b, INK);
    p.px(14, 8 + b, INK);
    if (mood === 'mad') {
      p.px(9, 6 + b, INK);
      p.px(15, 6 + b, INK);
      for (let x = 11; x <= 13; x++) p.px(x, 11 + b, INK);
      p.px(10, 12 + b, INK);
      p.px(14, 12 + b, INK);
    } else {
      p.px(10, 10 + b, INK);
      p.px(14, 10 + b, INK);
      for (let x = 11; x <= 13; x++) p.px(x, 11 + b, mood === 'happy' ? '#8a3b2a' : INK);
    }
  });
}

function counter() {
  return P(58, 22, (p) => {
    p.shape(cyl(0, 5, 57, 21, 1, 0.3, -0.1), R.wood);
    p.shape(cyl(0, 0, 57, 6, 1, 0.5, -0.6), R.wood, { shift: 1 });
    p.shape(box(3, 9, 54, 10, 0.2), R.wood, { edge: false });
  });
}

function hamper() {
  return P(22, 18, (p) => {
    const b = p.shape(cyl(1, 3, 21, 17, 3, 0.3, -0.1), R.wicker);
    for (let y = 6; y < 17; y += 3) p.shape(box(1, y, 21, y + 0.6, 0.15), R.wicker, { clip: b, edge: false });
    p.shape(cyl(0, 2, 22, 5, 1, 0.5, -0.6), R.wicker);
    p.shape(box(6, 7, 16, 12, 0.6), R.red, { edge: false });
    p.px(8, 9, '#ffffff');
    p.px(9, 9, '#ffffff');
    p.px(12, 9, '#ffffff');
    p.px(13, 9, '#ffffff');
  });
}

function van(f: number) {
  return P(76, 40, (p) => {
    p.shape(cyl(2, 4, 58, 32, 3, 0.3, -0.1), R.navy);
    p.shape(poly([[56, 10], [66, 12], [74, 22], [74, 32], [56, 32]], (x, y) => 0.6 - y * 0.01 - (x - 56) * 0.005), R.navy);
    p.shape(poly([[58, 13], [65, 14], [71, 22], [58, 22]], () => 0.7), ['#123a72', '#4ea4e0', '#8acdf2', '#d6f1ff']);
    p.shape(box(2, 24, 74, 26, 0.7), R.gold, { edge: false });
    p.shape(sphere(28, 15, 7, 7, 0.4), R.silver);
    p.shape(sphere(28, 15, 4.6, 4.6, 0.5), ['#0b1438', '#1c3488', '#3d66d1', '#8acdf2'], { edge: R.silver[1] });
    p.rows(26, 13, ['WWW.', 'W..w', 'W...', 'WWW.'], { W: '#ffffff', w: '#a8c8ff' });
    for (const wx of [16, 62]) {
      p.shape(sphere(wx, 33, 6, 6, 0.3), RUBBER);
      p.shape(sphere(wx, 33, 2.6, 2.6, 0.4), R.silver);
      p.px(wx + (f % 2 ? 1 : -1), 31, R.silver[0]);
    }
    p.shape(sphere(73, 26, 1.4, 1.4, 0.8), R.yellow, { edge: false });
  });
}

function plate(w: number, h: number) {
  const c = canvas(w, h);
  const g = ctx(c);
  return { c, g };
}

/** Pre-rendered laundromat wall behind the lanes. */
export function background(W: number, H: number, laneTop: (i: number) => number, laneH: number) {
  const { c, g } = plate(W, H);
  g.fillStyle = '#1a2246';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) {
    const y = laneTop(i);
    const wall = g.createLinearGradient(0, y, 0, y + laneH);
    wall.addColorStop(0, '#2b3a6e');
    wall.addColorStop(1, '#1d2752');
    g.fillStyle = wall;
    g.fillRect(0, y, W, laneH);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = (i % 2) * 8; x < W; x += 16) g.fillRect(x, y + 2, 1, laneH - 26);
    for (let yy = y + 10; yy < y + laneH - 22; yy += 10) g.fillRect(0, yy, W, 1);
    g.fillStyle = '#3a4a85';
    g.fillRect(0, y + laneH - 12, W, 12);
    g.fillStyle = '#4c5d9c';
    for (let x = (i * 7) % 12; x < W; x += 12) g.fillRect(x, y + laneH - 12, 6, 6);
    g.fillRect(0, y + laneH - 12, W, 1);
    g.fillStyle = INK;
    g.fillRect(0, y + laneH - 1, W, 1);
  }
  return c;
}

export function buildArt() {
  const hairs: Ramp[] = [HAIR, R.dirt, ['#16131f', '#2a2438', '#3c3450', '#544a6e'], R.yellow.slice(1), R.bone.slice(1)];
  const tops: Record<Tag, Ramp> = { blue: RAMP.blue, green: RAMP.green, yellow: RAMP.yellow, white: RAMP.white };
  const cust = {} as Record<Tag, { wait: HTMLCanvasElement[]; happy: HTMLCanvasElement; mad: HTMLCanvasElement }[]>;
  for (const t of TAGS)
    cust[t] = hairs.map((h) => ({
      wait: [customer(tops[t], h, 0, 'wait'), customer(tops[t], h, 1, 'wait')],
      happy: customer(tops[t], h, 0, 'happy'),
      mad: customer(tops[t], h, 0, 'mad'),
    }));
  const flat = {} as Record<Tag | 'pink', Record<Garment, HTMLCanvasElement[]>>;
  const fold = {} as Record<Tag | 'pink', Record<Garment, HTMLCanvasElement>>;
  for (const t of [...TAGS, 'pink'] as (Tag | 'pink')[]) {
    const r = t === 'pink' ? PINK : RAMP[t];
    flat[t] = { towel: [towelFlat(r)], shirt: [shirtFlat(r)], pants: [pantsFlat(r)], sheet: [0, 1, 2, 3].map((f) => sheetFlat(r, f)) };
    fold[t] = { towel: folded('towel', r), shirt: folded('shirt', r), pants: folded('pants', r), sheet: folded('sheet', r) };
  }
  const partner = buildPartner();
  return {
    partner,
    life: partnerIcon(partner, 12),
    heart: heart(2),
    heartEmpty: heart(0),
    flat,
    fold,
    redShirt: shirtFlat(R.red, true),
    sock: [0, 1, 2].map((k) => sockFlat(k as SockPat)),
    pair: [0, 1, 2].map((k) => sockPair(k as SockPat)),
    power: {
      spin: [0, 1, 2, 3].map((f) => powerIcon('spin', f)),
      scent: [0, 1, 2, 3].map((f) => powerIcon('scent', f)),
      van: [0, 1, 2, 3].map((f) => powerIcon('van', f)),
    },
    dryer: [0, 1, 2, 3].map((f) => dryer(f, false)),
    dryerGlow: dryer(0, true),
    cust,
    counter: counter(),
    hamper: hamper(),
    van: [van(0), van(1)],
    poof: [0, 1, 2, 3].map(poof),
  };
}

export type Art = ReturnType<typeof buildArt>;
