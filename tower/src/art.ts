// Every sprite is painted in code with the Quest shaded painter, so the hero, light
// direction and palette match Captain Laundry Quest.
import { box, canvas, ctx, cyl, cylH, flipX, INK, Painter, poly, R, rotate90, sphere } from '../../quest/src/gfx';
import { buildHero, plungerBlade } from '../../quest/src/hero';
import { buildIcons, heart, quarter } from '../../quest/src/items';
import { poof } from '../../quest/src/props';

const ORANGE = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c', '#ffd99a'];
const GLOVE = ['#6a4300', '#b07c06', '#e6b412', '#f9d23a', '#ffe77a', '#fff6c2'];
const RUBBER = ['#14161e', '#252836', '#3a3e4f', '#555a6e'];
const OFF = ['#2c2f38', '#454955', '#62677a', '#80869a', '#a0a6b8', '#bec3d0'];
const GREEN = ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'];
const SOCK = ['#5e5a52', '#9f978a', '#d8d2c4', '#f2eee4', '#ffffff'];
const RED_SOCK = ['#5c1111', '#a52222', '#d63a3a', '#f05b5b'];

// ---------------------------------------------------------------------------
// The Agitator: a towering, furious front-load washing machine.
// ---------------------------------------------------------------------------
export type BossPose = 'idle' | 'throwL' | 'throwR' | 'rage' | 'off';
export const BOSS_W = 88;
export const BOSS_H = 88;
/** Fist positions (sprite coordinates) for the raised arm, where a held hazard is drawn. */
export const BOSS_FIST = { L: [11, 13], R: [77, 13] } as const;

function hose(p: Painter, x0: number, y0: number, x1: number, y1: number, ramp: string[]) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.6));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.shape(sphere(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 3.4, 3.4, 0.3), ramp, { shift: i % 2 ? -1 : 0 });
  }
}

function glove(p: Painter, x: number, y: number, ramp: string[]) {
  p.shape(cyl(x - 4, y + 3, x + 4, y + 7, 1.5, 0.3), ramp, { shift: -1 });
  p.shape(sphere(x, y, 5.6, 5.2, 0.3), ramp);
  p.shape(sphere(x - 2.5, y - 4, 1.6, 1.6, 0.4), ramp);
  p.shape(sphere(x + 0.2, y - 4.6, 1.6, 1.6, 0.4), ramp);
  p.shape(sphere(x + 2.8, y - 4, 1.6, 1.6, 0.4), ramp);
}

export function agitator(pose: BossPose, f: number): HTMLCanvasElement {
  const p = new Painter(BOSS_W, BOSS_H);
  const off = pose === 'off';
  const body = off ? OFF : R.enamel;
  const gl = off ? OFF : GLOVE;
  const hoseR = off ? OFF : R.silver;
  const bob = pose === 'idle' && f % 2 ? 1 : 0;
  // feet
  p.shape(sphere(31, 83, 9, 4.5, 0.3), RUBBER);
  p.shape(sphere(57, 83, 9, 4.5, 0.3), RUBBER);
  // arms (behind the cabinet)
  const arm = (side: -1 | 1, raised: boolean, low = false) => {
    const sx = side < 0 ? 22 : 66;
    if (raised) {
      const fx = side < 0 ? BOSS_FIST.L[0] : BOSS_FIST.R[0];
      const fy = BOSS_FIST.L[1] + (pose === 'rage' && f % 2 ? 8 : 0);
      hose(p, sx, 44, fx + -side * 1, fy + 6, hoseR);
      glove(p, fx, fy, gl);
    } else {
      const fx = side < 0 ? 11 : 77;
      const fy = (low ? 78 : 70) + bob;
      hose(p, sx, 46, fx, fy - 5, hoseR);
      glove(p, fx, fy, gl);
    }
  };
  arm(-1, pose === 'throwL' || pose === 'rage', off);
  arm(1, pose === 'throwR' || pose === 'rage', off);
  // cabinet
  const cab = p.shape(cyl(20, 20 + bob, 68, 81, 5, 0.32, -0.1), body);
  p.shape(cyl(21, 20 + bob, 67, 37 + bob, 4, 0.35, -0.5), off ? OFF : R.slate, { clip: cab });
  p.shape(box(20, 37 + bob, 68, 38 + bob, 0.15), body, { clip: cab, edge: false });
  // wild lint hair
  for (let i = 0; i < 7; i++) {
    const hx = 25 + i * 6.3;
    p.shape(sphere(hx, 18 + bob - (i % 2) * 2, 4.4, 4, 0.35, (a) => 1 + 0.15 * Math.sin(a * 5 + i)), R.lint);
  }
  // eyes on the control panel
  for (const s of [-1, 1]) {
    const ex = 44 + s * 11;
    p.shape(sphere(ex, 29 + bob, 6, 4.6, 0.55), off ? OFF : R.white);
  }
  if (off) {
    for (const s of [-1, 1]) {
      const ex = 44 + s * 11;
      for (let k = -2; k <= 2; k++) {
        p.px(ex + k, 29 + bob + k, INK);
        p.px(ex + k, 29 + bob - k, INK);
      }
    }
  } else {
    const look = pose === 'throwL' ? -1 : pose === 'throwR' ? 1 : 0;
    for (const s of [-1, 1]) {
      const ex = 44 + s * 11 + look;
      p.px(ex, 30 + bob, '#be2730');
      p.px(ex + 1, 30 + bob, '#be2730');
      p.px(ex, 31 + bob, '#6c1320');
      p.px(ex + 1, 31 + bob, '#6c1320');
      p.px(ex, 29 + bob, '#ff8a7a');
    }
    // furious brows
    p.shape(
      poly(
        [
          [26, 21 + bob],
          [41, 25 + bob],
          [41, 27.5 + bob],
          [26, 24 + bob],
        ],
        () => 0.2,
      ),
      [INK, INK],
      { edge: false },
    );
    p.shape(
      poly(
        [
          [47, 25 + bob],
          [62, 21 + bob],
          [62, 24 + bob],
          [47, 27.5 + bob],
        ],
        () => 0.2,
      ),
      [INK, INK],
      { edge: false },
    );
  }
  // knob nose
  p.shape(sphere(44, 32 + bob, 2.6, 2.6, 0.3), off ? OFF : R.gold);
  // porthole mouth
  const cy = 59 + bob;
  p.shape(sphere(44, cy, 17, 17, 0.25), off ? OFF : R.silver);
  p.shape(box(24, cy - 3, 28, cy + 3, 0.5), off ? OFF : R.silver);
  const glass = p.shape(sphere(44, cy, 13, 13, 0.25), off ? ['#1e2029', '#33363f', '#4b4f5b'] : ['#0b1438', '#132463', '#1c3488', '#2848ad'], { edge: R.silver[1] });
  if (!off) {
    // sloshing suds inside the drum
    p.shape(
      (x, y) => {
        const wave = cy + 2 + Math.sin(x * 0.45 + f * 1.6) * 1.5;
        return y > wave ? 0.5 + 0.3 * Math.sin(x * 0.7 + y) : null;
      },
      R.water,
      { clip: glass, edge: false },
    );
    // gritted teeth across the drum
    for (let i = 0; i < 6; i++) {
      const tx = 33 + i * 4;
      p.shape(poly([[tx, cy - 6], [tx + 4, cy - 6], [tx + 2, cy - 1]], () => 0.8), R.bone, { clip: glass, edge: R.bone[1] });
    }
    for (let i = 0; i < 5; i++) {
      const tx = 35 + i * 4;
      p.shape(poly([[tx, cy + 6], [tx + 4, cy + 6], [tx + 2, cy + 1]], () => 0.7), R.bone, { clip: glass, edge: R.bone[1] });
    }
    for (let i = 0; i < 4; i++) {
      const a = f * 0.9 + i * 1.6;
      p.px(44 + Math.cos(a) * 9, cy + 4 + Math.sin(a) * 3, '#ffffff');
    }
    p.px(37, cy - 9, '#d6f1ff');
    p.px(38, cy - 10, '#d6f1ff');
  } else {
    for (let x = 36; x <= 52; x++) p.px(x, cy + Math.round(Math.sin(x * 0.8) * 1.2), INK);
  }
  // detergent drawer and dial
  p.shape(cyl(24, 40 + bob, 34, 44 + bob, 1, 0.4, -0.3), off ? OFF : R.enamel, { shift: -1 });
  p.shape(sphere(60, 42 + bob, 3, 3, 0.3), off ? OFF : R.silver);
  return p.render();
}

// ---------------------------------------------------------------------------
// Pip the laundromat kitten
// ---------------------------------------------------------------------------
export function pip(f: number): HTMLCanvasElement {
  const p = new Painter(20, 18);
  const tail = f === 1 ? -1 : 1;
  for (let i = 0; i < 5; i++) p.shape(sphere(15 + i * 0.6 * tail, 13 - i * 1.6, 1.6, 1.6, 0.35), ORANGE);
  p.shape(sphere(10, 13, 6, 4.4, 0.3), ORANGE);
  p.shape(poly([[5.5, 5], [6.5, 0.5], [9, 3.5]], (x) => 0.5 + x * 0.03), ORANGE);
  p.shape(poly([[11, 3.5], [13.5, 0.5], [14.5, 5]], (x) => 0.7 - x * 0.02), ORANGE);
  const head = p.shape(sphere(10, 7, 5, 4.4, 0.35), ORANGE);
  p.shape(sphere(10, 9, 2.6, 1.8, 0.7), R.bone, { clip: head, edge: false });
  p.px(7.5, 6.5, INK);
  p.px(12.5, 6.5, INK);
  p.px(10, 8, '#f58fb7');
  p.px(9, 3, ORANGE[1]);
  p.px(11, 3, ORANGE[1]);
  p.px(10, 4, ORANGE[1]);
  p.shape(sphere(7, 16.5, 1.8, 1.2, 0.6), R.bone);
  if (f === 2) p.shape(sphere(4, 9, 1.8, 1.8, 0.6), R.bone);
  else p.shape(sphere(13, 16.5, 1.8, 1.2, 0.6), R.bone);
  return p.render();
}

// ---------------------------------------------------------------------------
// Hazards
// ---------------------------------------------------------------------------
function bottle(): HTMLCanvasElement {
  const p = new Painter(14, 14);
  const body = p.shape(cylH(1, 2, 11.5, 12, 3, 0.3), R.water);
  p.shape(box(4, 4, 8.5, 10, (x, y) => 0.7 - y * 0.02), R.white, { clip: body, edge: false });
  p.shape(sphere(6.2, 7, 1.6, 1.6, 0.8), R.pink, { clip: body, edge: false });
  p.shape(cylH(11, 4.5, 13.5, 9.5, 1, 0.3), R.red);
  p.shape(box(2, 2.6, 5, 3.6, 0.1), ['#0b1438'], { clip: body, edge: false });
  return p.render();
}

function basket(): HTMLCanvasElement {
  const p = new Painter(18, 18);
  p.shape(sphere(6, 6.5, 4.4, 3.4, 0.4), R.pink);
  p.shape(sphere(12, 6, 4, 3.2, 0.4), R.water.slice(2));
  p.shape(sphere(9, 5, 2.6, 2.2, 0.5), GREEN.slice(2));
  const b = p.shape(cyl(1, 7, 17, 16.5, 3, 0.3, -0.1), R.wicker);
  for (let y = 9; y < 16; y += 2.5) p.shape(box(1, y, 17, y + 0.6, 0.15), R.wicker, { clip: b, edge: false });
  for (let x = 4; x < 16; x += 4) p.shape(box(x, 7, x + 0.6, 17, 0.2), R.wicker, { clip: b, edge: false });
  p.shape(cyl(0.5, 6.4, 17.5, 8.6, 1, 0.5, -0.6), R.wicker);
  return p.render();
}

function sockBall(squash: boolean): HTMLCanvasElement {
  const p = new Painter(14, 13);
  const s = squash ? p.shape(sphere(7, 8.5, 6.6, 4.2, 0.3), SOCK) : p.shape(sphere(7, 6.5, 5.6, 5.6, 0.3), SOCK);
  const y1 = squash ? 7 : 4,
    y2 = squash ? 10 : 8.5;
  p.shape(box(0, y1, 14, y1 + 1.2, 0.7), RED_SOCK, { clip: s, edge: false });
  p.shape(box(0, y2, 14, y2 + 1.2, 0.7), RED_SOCK, { clip: s, edge: false });
  p.px(5, squash ? 6 : 3, '#ffffff');
  return p.render();
}

function spark(f: number): HTMLCanvasElement {
  const p = new Painter(16, 18);
  const fl = f % 2;
  p.shape(
    poly(
      [
        [2.5, 11],
        [3.5, 4 + fl],
        [6, 7.5],
        [8, 1 + fl * 2],
        [10.2, 7],
        [12.8, 3 + (1 - fl) * 2],
        [13.5, 11],
      ],
      (x, y) => 0.95 - y * 0.05 + Math.sin(x * 2) * 0.05,
    ),
    R.fire,
  );
  const b = p.shape(sphere(8, 12.5, 5.6, 4.8, 0.3, (a) => 1 + 0.12 * Math.sin(a * 6 + f)), R.lint);
  p.shape(sphere(8, 13.5, 3.6, 2.6, 0.6), R.lint, { clip: b, edge: false, shift: 1 });
  p.px(6, 12, '#ffffff');
  p.px(10, 12, '#ffffff');
  p.px(6, 13, INK);
  p.px(10, 13, INK);
  p.px(fl ? 1 : 14, fl ? 7 : 9, R.zap[3]);
  p.px(fl ? 14 : 1, fl ? 15 : 14, R.zap[3]);
  return p.render();
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
function dryer(f: number): HTMLCanvasElement {
  const p = new Painter(34, 40);
  const cab = p.shape(cyl(1, 2, 33, 39, 3, 0.3, -0.1), R.enamel);
  p.shape(box(1, 2, 33, 9, 0.35), R.slate, { clip: cab, edge: false });
  p.px(5, 5, f ? '#ff5a3a' : '#ffd85c');
  p.px(7, 5, '#5ee07a');
  p.shape(sphere(25, 5.5, 2, 2, 0.3), R.silver);
  p.shape(sphere(17, 24, 11.5, 11.5, 0.3), R.silver);
  p.shape(sphere(17, 24, 8.6, 8.6, 0.55, (a) => 1 + 0.08 * Math.sin(a * 5 + f * 2)), R.fire.slice(f ? 1 : 0, f ? 6 : 5), { edge: R.silver[1] });
  p.shape(sphere(17, 26, 4, 3 + f, 0.8), R.fire.slice(3), { edge: false });
  return p.render();
}

function hamper(): HTMLCanvasElement {
  const p = new Painter(44, 36);
  p.shape(poly([[3, 9], [8, 0], [42, 2], [40, 9]], (x, y) => 0.6 - y * 0.03), R.wicker);
  p.shape(sphere(10, 9, 5, 3, 0.4), R.pink);
  p.shape(sphere(30, 9, 5, 3, 0.4), R.water.slice(2));
  const b = p.shape(cyl(3, 9, 41, 35, 4, 0.3, -0.1), R.wicker);
  for (let y = 12; y < 34; y += 3) p.shape(box(3, y, 41, y + 0.7, 0.15), R.wicker, { clip: b, edge: false });
  for (let x = 7; x < 40; x += 5) p.shape(box(x, 9, x + 0.7, 35, 0.2), R.wicker, { clip: b, edge: false });
  p.shape(cyl(2, 8, 42, 11, 1, 0.5, -0.6), R.wicker);
  p.shape(cyl(16, 7, 20, 20, 2), RED_SOCK);
  return p.render();
}

function grate(): HTMLCanvasElement {
  const p = new Painter(18, 8);
  p.shape(cyl(0, 0, 18, 8, 1, 0.3), R.stone);
  for (let x = 3; x < 16; x += 3) p.shape(box(x, 2, x + 1, 6, 0.05), ['#0b0c12'], { edge: false });
  return p.render();
}

function switchArt(on: boolean): HTMLCanvasElement {
  const p = new Painter(26, 14);
  if (on) p.shape(sphere(13, 10, 8, 3, 0.5), GREEN);
  else p.shape(sphere(13, 8, 8, 5.5, 0.35), R.red);
  p.shape(cyl(1, 9, 25, 14, 2, 0.3, -0.3), R.stone);
  p.shape(box(4, 11, 22, 12, 0.85), on ? GREEN : R.gold, { edge: false });
  return p.render();
}

function bonusSock(): HTMLCanvasElement {
  const p = new Painter(14, 14);
  p.shape(cyl(3, 0, 8.5, 10, 2, 0.35), R.pink);
  p.shape(cyl(3, 7, 13, 13, 3, 0.35), R.pink);
  p.shape(box(3, 0.5, 8.5, 2.5, 0.8), R.white);
  p.px(10, 10, '#ffffff');
  return p.render();
}

function raft(tint: 'blue' | 'pink'): HTMLCanvasElement {
  const ramp = tint === 'blue' ? ['#1a5aa0', '#2a7fc6', '#4ea4e0', '#8acdf2', '#d6f1ff', '#ffffff'] : ['#83254f', '#b83c72', '#e05f95', '#f58fb7', '#ffc4db', '#ffffff'];
  const p = new Painter(38, 12);
  for (let i = 0; i < 6; i++) p.shape(sphere(4 + i * 6, 6.5 - (i % 2), 4.2, 4.5, 0.45), ramp);
  p.shape(cyl(2, 1, 36, 5, 2, 0.6, -0.7), ramp);
  p.px(6, 2, '#ffffff');
  p.px(20, 2, '#ffffff');
  return p.render();
}

function lifeIcon(hero: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(12, 12);
  const g = ctx(c);
  g.drawImage(hero, 7, 0, 18, 18, 0, 0, 12, 12);
  return c;
}

export function buildArt() {
  const hero = buildHero();
  const b = bottle();
  const bk = basket();
  const sparks = [0, 1, 2, 3].map(spark);
  const icons = buildIcons();
  return {
    hero,
    plunger: plungerBlade(),
    boss: {
      idle: [0, 1, 2, 3].map((f) => agitator('idle', f)),
      throwL: [0, 2].map((f) => agitator('throwL', f)),
      throwR: [0, 2].map((f) => agitator('throwR', f)),
      rage: [0, 1].map((f) => agitator('rage', f)),
      off: agitator('off', 0),
    },
    pip: [pip(0), pip(1), pip(2)],
    bottle: [0, 1, 2, 3].map((k) => rotate90(b, k)),
    basket: [0, 1, 2, 3].map((k) => rotate90(bk, k)),
    sock: [sockBall(false), sockBall(true)],
    spark: { r: sparks, l: sparks.map(flipX) },
    dryer: [dryer(0), dryer(1)],
    hamper: hamper(),
    grate: grate(),
    switches: [switchArt(false), switchArt(true)],
    bonus: { sock: bonusSock(), quarter: quarter('lg'), pod: icons.pod },
    raft: { blue: raft('blue'), pink: raft('pink') },
    poof: [0, 1, 2, 3].map(poof),
    heart: heart(2),
    life: lifeIcon(hero.idle.down[0]),
  };
}

export type Art = ReturnType<typeof buildArt>;
