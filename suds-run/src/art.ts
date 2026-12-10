// Every sprite is painted in code with the Quest shaded painter, so the hero, light
// direction and palette match Captain Laundry Quest and Tower of Suds.
import { box, canvas, ctx, cyl, cylH, flipX, INK, noise2, Painter, poly, R, rng, sphere } from '../../quest/src/gfx';
import { buildHero } from '../../quest/src/hero';
import { buildIcons, quarter } from '../../quest/src/items';
import { poof, washerProp } from '../../quest/src/props';
import { bush, clothesline, laundromat, tree } from '../../quest/src/tiles';

type C = HTMLCanvasElement;
export const T = 16;
export const H = 240;

const P = (w: number, h: number, f: (p: Painter) => void, outline: string | false = INK): C => {
  const p = new Painter(w, h);
  f(p);
  return p.render(outline);
};

const METAL = R.silver.slice(0, 6);
const SOCK = ['#5e5a52', '#9f978a', '#d8d2c4', '#f2eee4', '#ffffff'];
const RED_SOCK = ['#5c1111', '#a52222', '#d63a3a', '#f05b5b'];
const GREEN = ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'];

// ---------------------------------------------------------------------------
// Recolouring (power-up forms reuse the same frames with swapped ramps)
// ---------------------------------------------------------------------------
const hexRgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function recolor(src: C, pairs: [string[], string[]][]): C {
  const map = new Map<number, number[]>();
  for (const [from, to] of pairs)
    from.forEach((c, i) => {
      const [r, g, b] = hexRgb(c);
      map.set((r << 16) | (g << 8) | b, hexRgb(to[Math.min(to.length - 1, Math.round((i / Math.max(1, from.length - 1)) * (to.length - 1)))]));
    });
  const c = canvas(src.width, src.height);
  const g = ctx(c);
  g.drawImage(src, 0, 0);
  const id = g.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const m = map.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (m) {
      d[i] = m[0];
      d[i + 1] = m[1];
      d[i + 2] = m[2];
    }
  }
  g.putImageData(id, 0, 0);
  return c;
}

export type Form = 'normal' | 'blaster' | 'charge0' | 'charge1' | 'charge2';
const SUIT = R.navy;
const CAPE = R.red;
const FORM_MAP: Record<Form, [string[], string[]][]> = {
  normal: [],
  blaster: [
    [SUIT, ['#2c5a66', '#4f8f9c', '#8fcbd2', '#c8eef0', '#ecfbfb', '#ffffff']],
    [CAPE, R.water.slice(1)],
  ],
  charge0: [
    [SUIT, R.yellow],
    [CAPE, R.purple.slice(1)],
  ],
  charge1: [
    [SUIT, R.pink],
    [CAPE, R.teal.slice(1)],
  ],
  charge2: [
    [SUIT, R.teal.slice(1)],
    [CAPE, R.fire],
  ],
};

// ---------------------------------------------------------------------------
// Small (chibi) Captain Laundry, same parts and palette as the Quest hero
// ---------------------------------------------------------------------------
interface ChibiPose {
  lx: number;
  lLift: number;
  rLift: number;
  arm: number;
  armUp?: boolean;
  cape: number;
  bob: number;
}
const CP0: ChibiPose = { lx: 0, lLift: 0, rLift: 0, arm: 0, cape: 0, bob: 0 };

function chibiSide(o: Partial<ChibiPose>): C {
  const q = { ...CP0, ...o };
  return P(20, 20, (p) => {
    const b = q.bob;
    const hip = 10;
    // cape
    p.shape(
      poly(
        [
          [6.5, 10 + b],
          [10, 10 + b],
          [8.5 + q.cape * 0.5, 17.5],
          [5 + q.cape, 18],
          [2 + q.cape, 17],
        ],
        (x, y) => 0.65 + 0.2 * Math.sin(x * 1.1 + y * 0.3) - (y - 10) * 0.03,
      ),
      CAPE,
    );
    const leg = (fx: number, lift: number, shift: number) => {
      p.shape(
        poly(
          [
            [hip - 1.6, 14 + b],
            [hip + 1.6, 14 + b],
            [fx + 1.4, 18 - lift],
            [fx - 1.4, 18 - lift],
          ],
          () => 0.55,
        ),
        SUIT,
        { shift },
      );
      p.shape(cyl(fx - 1.8, 16.4 - lift, fx + 2.6, 19.6 - lift, 1, 0.25, -0.45), R.silver, { shift });
    };
    const armAt = (ax: number, shift: number) => {
      if (q.armUp) {
        p.shape(cyl(ax, 6.5 + b, ax + 2.6, 11.5 + b, 1), SUIT, { shift });
        p.shape(sphere(ax + 1.3, 6.2 + b, 1.9, 1.8, 0.3), R.silver, { shift });
      } else {
        p.shape(cyl(ax, 10.5 + b, ax + 2.6, 14 + b, 1), SUIT, { shift });
        p.shape(sphere(ax + 1.3, 14.4 + b, 1.9, 1.8, 0.3), R.silver, { shift });
      }
    };
    armAt(7.5 - q.arm, -1);
    leg(hip - q.lx, q.rLift, -1);
    p.shape(cyl(6.5, 10 + b, 13.5, 15.4 + b, 1.6), SUIT);
    p.shape(cyl(6.6, 13.4 + b, 13.4, 14.6 + b, 0, 0.45, 0), R.gold, { edge: false });
    p.px(11, 11 + b, '#ffffff');
    p.px(12, 11 + b, '#a8c8ff');
    p.px(11, 12 + b, '#ffffff');
    leg(hip + q.lx, q.lLift, 0);
    armAt(9.5 + q.arm, 0);
    const helm = p.shape(sphere(10, 6 + b, 5.8, 5.4, 0.2), METAL);
    p.px(7, 2 + b, '#ffffff');
    p.px(8, 2 + b, '#ffffff');
    p.shape(sphere(13.2, 7 + b, 3.4, 3.3, 0.62), R.yellow, { clip: helm, edge: R.yellow[0] });
    p.shape(sphere(7, 6.8 + b, 1.3, 1.8, 0.2), R.silver);
    p.px(13, 5 + b, INK);
    p.px(13, 6 + b, INK);
    p.px(12, 9 + b, INK);
    p.px(13, 9 + b, INK);
    p.px(14, 8 + b, INK);
  });
}

function chibiFront(kind: 'hit' | 'win'): C {
  return P(20, 20, (p) => {
    p.shape(poly([[6, 10], [14, 10], [17, 18], [3, 18]], (x, y) => 0.6 - (y - 10) * 0.04 + Math.sin(x) * 0.05), CAPE);
    for (const s of [-1, 1]) {
      p.shape(cyl(10 + s * 2.4 - 1.5, 14, 10 + s * 2.4 + 1.5, 18, 1), SUIT);
      p.shape(cyl(10 + s * 2.6 - 2, 16.5, 10 + s * 2.6 + 2, 19.6, 1, 0.25, -0.45), R.silver);
    }
    p.shape(cyl(6.5, 10, 13.5, 15.4, 1.6), SUIT);
    p.shape(cyl(6.6, 13.4, 13.4, 14.6, 0, 0.45, 0), R.gold, { edge: false });
    for (const s of [-1, 1]) {
      const ax = 10 + s * 5.2;
      if (kind === 'hit' || s > 0) {
        p.shape(cyl(ax - 1.3, 6.5, ax + 1.3, 11.5, 1), SUIT);
        p.shape(sphere(ax, 6, 1.9, 1.8, 0.3), R.silver);
      } else {
        p.shape(cyl(ax - 1.3, 10.5, ax + 1.3, 14, 1), SUIT);
        p.shape(sphere(ax, 14.4, 1.9, 1.8, 0.3), R.silver);
      }
    }
    const helm = p.shape(sphere(10, 6, 5.8, 5.4, 0.2), METAL);
    p.px(6, 2, '#ffffff');
    p.px(7, 2, '#ffffff');
    p.shape(sphere(10, 7.4, 4, 3.4, 0.62), R.yellow, { clip: helm, edge: R.yellow[0] });
    for (const s of [-1, 1]) p.shape(sphere(10 + s * 5.9, 6.8, 1.2, 1.8, 0.2), R.silver);
    if (kind === 'hit') {
      for (const ex of [8, 12]) {
        p.px(ex - 1, 5, INK);
        p.px(ex, 6, INK);
        p.px(ex - 1, 7, INK);
        p.px(ex + 1, 5, INK);
        p.px(ex + 1, 7, INK);
      }
      p.px(10, 9, INK);
      p.px(10, 10, INK);
    } else {
      p.px(8, 6, INK);
      p.px(12, 6, INK);
      for (let x = 8; x <= 12; x++) p.px(x, 9, INK);
      p.px(9, 10, '#d8424a');
      p.px(10, 10, '#d8424a');
      p.px(11, 10, '#d8424a');
    }
  });
}

export interface HeroSet {
  idle: C[];
  walk: C[];
  jump: C;
  skid: C;
  shoot: C;
  hit: C;
  win: C;
  /** Pixel offset from the sprite's left edge to the body centre, and to the feet. */
  cx: number;
  foot: number;
}
export type Facing = { r: HeroSet; l: HeroSet };

function mirrorSet(s: HeroSet, w: number): HeroSet {
  return {
    idle: s.idle.map(flipX),
    walk: s.walk.map(flipX),
    jump: flipX(s.jump),
    skid: flipX(s.skid),
    shoot: flipX(s.shoot),
    hit: s.hit,
    win: s.win,
    cx: w - s.cx,
    foot: s.foot,
  };
}

function recolorSet(s: HeroSet, f: Form): HeroSet {
  if (f === 'normal') return s;
  const m = FORM_MAP[f];
  const rc = (c: C) => recolor(c, m);
  return { ...s, idle: s.idle.map(rc), walk: s.walk.map(rc), jump: rc(s.jump), skid: rc(s.skid), shoot: rc(s.shoot), hit: rc(s.hit), win: rc(s.win) };
}

function buildHeroes() {
  const q = buildHero();
  const big: HeroSet = {
    idle: q.idle.right,
    walk: q.walk.right,
    jump: q.walk.right[0],
    skid: q.walk.right[2],
    shoot: q.attack.right,
    hit: q.hit,
    win: q.victory,
    cx: 15.5,
    foot: 31,
  };
  const WALK: Partial<ChibiPose>[] = [{ lx: 2.6, arm: 1.5, cape: -1, bob: 0 }, { rLift: 1.5, bob: 1 }, { lx: -2.6, arm: -1.5, cape: 1 }, { lLift: 1.5, bob: 1 }];
  const small: HeroSet = {
    idle: [chibiSide({}), chibiSide({ cape: 1 })],
    walk: WALK.map(chibiSide),
    jump: chibiSide({ lx: 2.8, lLift: 2.5, rLift: 0.5, armUp: true, cape: -2 }),
    skid: chibiSide({ lx: -2, arm: -1, cape: 2 }),
    shoot: chibiSide({ lx: 1.5, arm: 3, cape: -1 }),
    hit: chibiFront('hit'),
    win: chibiFront('win'),
    cx: 10,
    foot: 20,
  };
  const forms: Form[] = ['normal', 'blaster', 'charge0', 'charge1', 'charge2'];
  const out = { big: {} as Record<Form, Facing>, small: {} as Record<Form, Facing> };
  for (const f of forms) {
    const b = recolorSet(big, f);
    out.big[f] = { r: b, l: mirrorSet(b, 32) };
    if (f !== 'blaster') {
      const s = recolorSet(small, f);
      out.small[f] = { r: s, l: mirrorSet(s, 20) };
    }
  }
  out.small.blaster = out.small.normal;
  return out;
}

// ---------------------------------------------------------------------------
// Enemies (all painted facing left; the game mirrors them)
// ---------------------------------------------------------------------------
function eyes(p: Painter, pts: [number, number][], look = -1, angry = false) {
  for (const [x, y] of pts) {
    p.shape(sphere(x, y, 1.9, 2.3, 0.6), R.white, { edge: INK });
    p.px(x + (look < 0 ? -0.6 : 0.6), y + 0.4, INK);
    p.px(x + (look < 0 ? -0.6 : 0.6), y + 1.2, INK);
    if (angry) {
      p.px(x - 1.5, y - 2.6, INK);
      p.px(x - 0.5, y - 2.2, INK);
      p.px(x + 0.5, y - 2.2, INK);
      p.px(x + 1.5, y - 2.6, INK);
    }
  }
}

/** Walking tube sock: an L-shaped sock that waddles toe-first. */
function sock(f: number, squash = false): C {
  if (squash)
    return P(16, 16, (p) => {
      const s = p.shape(sphere(8, 13, 7.4, 2.8, 0.3), SOCK);
      p.shape(box(11, 10, 13, 16, 0.6), RED_SOCK, { clip: s, edge: false });
      p.px(5, 12, INK);
      p.px(8, 12, INK);
    });
  return P(16, 16, (p) => {
    const lean = f ? 1 : 0;
    const leg = p.shape(cyl(7 + lean, 1, 13.5 + lean, 13, 2.5, 0.3), SOCK);
    p.shape(box(6, 1, 15, 2.6, 0.75), RED_SOCK, { clip: leg, edge: false });
    p.shape(box(6, 4, 15, 5.2, 0.75), RED_SOCK, { clip: leg, edge: false });
    p.shape(cylH(1.5, 9.5 + (f ? 0.5 : 0), 13.5, 15.5, 3, 0.3), SOCK);
    p.shape(sphere(3.5, 12.6, 2.4, 2.6, 0.4), ['#8a2b2b', '#c94545', '#e86a6a'], { edge: false });
    p.shape(sphere(12, 14.4, 2.2, 1.4, 0.4), ['#8a2b2b', '#c94545', '#e86a6a'], { edge: false });
    eyes(p, [
      [8.5 + lean, 7.6],
      [11.6 + lean, 7.6],
    ]);
  });
}

/** Snapping clothespin: two wooden prongs on a steel spring, jaws at the top. */
function pin(f: number): C {
  return P(16, 24, (p) => {
    const open = f % 2 ? 2.2 : 0;
    p.shape(poly([[3.5 - open, 1], [7.6, 1], [7.6, 22.5], [5, 22.5]], (x, y) => 0.75 - y * 0.012), R.wood);
    p.shape(poly([[8.4, 1], [12.5 + open, 1], [11, 22.5], [8.4, 22.5]], (x, y) => 0.55 - y * 0.012), R.wood);
    p.shape(box(7.6, 2, 8.4, 22, 0.1), [INK], { edge: false });
    for (let i = 0; i < 3; i++) p.shape(cylH(3.2, 11 + i * 1.6, 12.8, 12.4 + i * 1.6, 0.6, 0.35), R.silver);
    if (open) {
      for (const [x, y] of [
        [3, 2],
        [4.5, 3.5],
        [11.6, 3.5],
        [13, 2],
      ])
        p.px(x, y, '#fffdf4');
    }
    eyes(p, [
      [6, 7],
      [10, 7],
    ], -1, true);
    p.shape(sphere(5.5, 23, 2.2, 1.2, 0.3), R.wood, { shift: -1 });
    p.shape(sphere(10.5, 23, 2.2, 1.2, 0.3), R.wood, { shift: -1 });
  });
}

/** Lint bunny: a hopping dust bunny made of dryer lint. */
function bunny(f: number): C {
  return P(16, 16, (p) => {
    const up = f === 1;
    const cy = up ? 9 : 10.5;
    const ry = up ? 5.6 : 4.8;
    const rx = up ? 5.6 : 6.6;
    p.shape(sphere(5, cy - ry - 1.5, 1.5, 3.4, 0.4), R.lint);
    p.shape(sphere(9.5, cy - ry - 2, 1.5, 3.6, 0.4), R.lint);
    p.px(5, cy - ry - 2, '#f58fb7');
    p.px(9.5, cy - ry - 2.5, '#f58fb7');
    p.shape(sphere(8, cy, rx, ry, 0.3, (a) => 1 + 0.12 * Math.sin(a * 9)), R.lint, { dither: true });
    p.shape(sphere(13.6, cy + 0.6, 1.8, 1.8, 0.5, (a) => 1 + 0.2 * Math.sin(a * 7)), R.lint);
    eyes(p, [
      [5, cy - 1],
      [8.4, cy - 1],
    ]);
    p.px(3.5, cy + 1.5, '#f58fb7');
    if (!up) {
      p.shape(sphere(4.5, 15, 2, 1, 0.5), R.lint, { shift: -1 });
      p.shape(sphere(11, 15, 2, 1, 0.5), R.lint, { shift: -1 });
    }
  });
}

/** Hamper: a wicker laundry hamper that walks on little feet and hides inside its lid. */
function hamper(f: number): C {
  return P(18, 22, (p) => {
    const step = f % 2;
    p.shape(sphere(5 + step, 20.5, 2.4, 1.4, 0.3), R.wood);
    p.shape(sphere(13 - step, 20.5, 2.4, 1.4, 0.3), R.wood);
    const b = p.shape(cyl(1.5, 8, 16.5, 20, 2.5, 0.3, -0.1), R.wicker);
    for (let y = 10; y < 20; y += 2.5) p.shape(box(1, y, 17, y + 0.6, 0.15), R.wicker, { clip: b, edge: false });
    for (let x = 4; x < 16; x += 3.5) p.shape(box(x, 8, x + 0.6, 20, 0.2), R.wicker, { clip: b, edge: false });
    p.shape(box(1, 5, 17, 8.4, 0.1), ['#0b0c12'], { edge: false });
    eyes(p, [
      [5.5, 6.8],
      [10, 6.8],
    ], -1, true);
    p.shape(cyl(0.5, 1.5 - step * 0.5, 17.5, 5 - step * 0.5, 1.5, 0.5, -0.6), R.wicker);
    p.shape(sphere(9, 1.8 - step * 0.5, 2.2, 1.4, 0.4), R.wood);
    p.shape(cyl(13, 7, 15.5, 14, 1), R.pink);
  });
}

function hamperShell(f: number): C {
  return P(18, 16, (p) => {
    const b = p.shape(cyl(1.5, 4, 16.5, 15.5, 2.5, 0.3, -0.1), R.wicker);
    for (let y = 6 + (f % 2); y < 15; y += 2.5) p.shape(box(1, y, 17, y + 0.6, 0.15), R.wicker, { clip: b, edge: false });
    for (let x = 3 + (f % 4); x < 16; x += 4) p.shape(box(x, 4, x + 0.6, 16, 0.2), R.wicker, { clip: b, edge: false });
    p.shape(cyl(0.5, 1, 17.5, 4.6, 1.5, 0.5, -0.6), R.wicker);
    p.shape(sphere(9, 1.4, 2.2, 1.3, 0.4), R.wood);
  });
}

function hamperPeek(): C {
  return P(18, 16, (p) => {
    const b = p.shape(cyl(1.5, 4, 16.5, 15.5, 2.5, 0.3, -0.1), R.wicker);
    for (let y = 6; y < 15; y += 2.5) p.shape(box(1, y, 17, y + 0.6, 0.15), R.wicker, { clip: b, edge: false });
    p.shape(box(1, 3, 17, 5, 0.1), ['#0b0c12'], { edge: false });
    p.px(6, 4, '#ffffff');
    p.px(11, 4, '#ffffff');
    p.shape(cyl(0.5, 0, 17.5, 3, 1.5, 0.5, -0.6), R.wicker);
  });
}

/** Flying dryer sheet: flaps along in a wave. */
function sheet(f: number): C {
  return P(20, 14, (p) => {
    const ph = f * Math.PI;
    p.shape(
      (x, y) => {
        const wave = Math.sin(x * 0.45 + ph) * 2;
        if (x < 1 || x > 19 || y < 3 + wave || y > 11 + wave) return null;
        return 0.82 - (y - 3 - wave) * 0.05 + Math.sin(x * 0.9 + ph) * 0.12;
      },
      ['#7c8eb0', '#b9c6dd', '#e6ecf6', '#ffffff'],
    );
    for (const ex of [6, 10]) {
      const ey = 6 + Math.sin(ex * 0.45 + ph) * 2;
      p.px(ex, ey, INK);
      p.px(ex, ey + 1, INK);
      p.px(ex + 1, ey, '#ffffff');
    }
    p.px(8, 9 + Math.sin(8 * 0.45 + ph) * 2, INK);
    p.px(14, 7 + Math.sin(14 * 0.45 + ph) * 2, '#8acdf2');
    p.px(16, 5 + Math.sin(16 * 0.45 + ph) * 2, '#f58fb7');
  });
}

function lintBall(): C {
  return P(10, 10, (p) => p.shape(sphere(5, 5, 4, 4, 0.35, (a) => 1 + 0.15 * Math.sin(a * 7)), R.lint, { dither: true }));
}

function steamPuff(f: number): C {
  return P(16, 14, (p) => {
    for (let i = 0; i < 3; i++) p.shape(sphere(4 + i * 4, 8 - (i % 2) * 2 + (f ? 1 : 0), 3.6, 3.4, 0.6), ['#9aa3b8', '#d8dde8', '#ffffff'], { edge: false });
  }, '#5a6178');
}

// ---------------------------------------------------------------------------
// Bosses
// ---------------------------------------------------------------------------
export type GolemPose = 'idle' | 'jump' | 'spit' | 'hurt';
/** The Lint Golem: a towering heap of dryer lint with button eyes and a sock tongue. */
function golem(pose: GolemPose, f: number): C {
  return P(48, 44, (p) => {
    const sq = pose === 'jump' ? -2 : f % 2;
    p.shape(sphere(14, 41, 6, 3, 0.3), R.lint, { shift: -1 });
    p.shape(sphere(34, 41, 6, 3, 0.3), R.lint, { shift: -1 });
    p.shape(sphere(5, 26 + sq, 5, 6, 0.3, (a) => 1 + 0.15 * Math.sin(a * 6)), R.lint, { shift: -1 });
    p.shape(sphere(43, 26 + sq, 5, 6, 0.3, (a) => 1 + 0.15 * Math.sin(a * 6)), R.lint, { shift: -1 });
    p.shape(sphere(24, 24 + sq, 19, 17 - sq, 0.25, (a) => 1 + 0.06 * Math.sin(a * 11 + f) + 0.04 * Math.sin(a * 5)), R.lint, { dither: true });
    for (const [x, y] of [
      [12, 12],
      [30, 34],
      [36, 16],
      [16, 33],
    ])
      p.shape(sphere(x, y + sq, 2.2, 1.6, 0.5), [R.pink[2], R.pink[3], R.pink[4]], { edge: false });
    for (const s of [-1, 1]) {
      const ex = 24 + s * 7;
      p.shape(sphere(ex, 18 + sq, 4, 4, 0.4), pose === 'hurt' ? R.white : ['#2a1a40', '#4a2c6e', '#6c3f9e'], { edge: INK });
      if (pose !== 'hurt') {
        p.px(ex - 1, 17 + sq, '#ffffff');
        for (const [dx, dy] of [
          [-1, -1],
          [1, 1],
          [-1, 1],
          [1, -1],
        ])
          p.px(ex + dx, 18 + sq + dy, '#16131f');
      } else {
        p.px(ex - 1, 17 + sq, INK);
        p.px(ex + 1, 19 + sq, INK);
        p.px(ex + 1, 17 + sq, INK);
        p.px(ex - 1, 19 + sq, INK);
      }
      for (let k = 0; k < 4; k++) p.px(ex - 3 + k + (s > 0 ? 0 : 1), 12 + sq + (s > 0 ? k * 0.5 : (3 - k) * 0.5), INK);
    }
    if (pose === 'spit') {
      p.shape(sphere(24, 29 + sq, 6, 4.5, 0.2), ['#16131f', '#3a1020'], { edge: INK });
      p.shape(sphere(24, 31 + sq, 3.4, 1.8, 0.5), RED_SOCK, { edge: false });
    } else {
      for (let x = 18; x <= 30; x++) p.px(x, 28 + sq + Math.round(Math.sin((x - 18) * 0.55) * 0.8), INK);
      p.px(20, 29 + sq, '#fffdf4');
      p.px(27, 29 + sq, '#fffdf4');
    }
  });
}

export type IronPose = 'walk' | 'charge' | 'steam' | 'jump' | 'hurt';
/** Baron Von Wrinkle: a furious steam iron with a crown-shaped water cap. */
function iron(pose: IronPose, f: number): C {
  return P(56, 44, (p) => {
    const hot = pose === 'charge';
    const step = f % 2;
    p.shape(sphere(16 + step * 2, 41, 4, 2.4, 0.3), ['#2a1a1a', '#4a2f2a', '#6e4a40']);
    p.shape(sphere(40 - step * 2, 41, 4, 2.4, 0.3), ['#2a1a1a', '#4a2f2a', '#6e4a40']);
    // handle
    p.shape(cylH(18, 4, 46, 9, 3, 0.25), ['#1a1420', '#2e2438', '#463852', '#5f4e70']);
    p.shape(cyl(42, 4, 47, 18, 2), ['#1a1420', '#2e2438', '#463852', '#5f4e70']);
    // body shell
    p.shape(poly([[3, 34], [10, 18], [24, 12], [52, 12], [53, 34]], (x, y) => 0.8 - (y - 12) * 0.018 - x * 0.004), R.purple);
    p.shape(box(30, 14, 50, 16, 0.85), R.purple, { edge: false });
    // sole plate
    const sole = p.shape(poly([[1, 34], [54, 34], [54, 39], [6, 39]], (x) => 0.6 - x * 0.004), hot ? R.fire : R.silver);
    for (let x = 12; x < 52; x += 6) p.px(x, 36.5, hot ? R.fire[5] : R.silver[1], sole);
    // water tank and crown cap
    p.shape(sphere(28, 24, 7, 6, 0.4), R.water);
    p.px(26, 21, '#ffffff');
    p.shape(poly([[22, 13], [24, 8], [26, 11], [28, 7], [30, 11], [32, 8], [34, 13]], () => 0.8), R.gold);
    // face
    eyes(p, [
      [12, 25],
      [18, 23],
    ], -1, true);
    if (pose === 'hurt') {
      p.shape(sphere(14, 30, 3, 2, 0.3), ['#16131f', '#3a1020'], { edge: false });
    } else {
      for (let x = 9; x <= 19; x++) p.px(x, 30 - (x - 9) * 0.25, INK);
      p.px(11, 31, '#fffdf4');
      p.px(16, 30, '#fffdf4');
    }
    // dial
    p.shape(sphere(42, 24, 3.4, 3.4, 0.3), R.gold);
    p.px(42, 22, INK);
    if (pose === 'steam' || hot) {
      for (let i = 0; i < 3; i++) p.shape(sphere(2 + i * 3, 30 - i * 4 - step * 2, 2.4, 2.2, 0.7), ['#9aa3b8', '#d8dde8', '#ffffff'], { edge: false });
    }
  });
}

// ---------------------------------------------------------------------------
// Items and effects
// ---------------------------------------------------------------------------
function chargeOrb(f: number): C {
  return P(16, 16, (p) => {
    p.shape(sphere(8, 8, 6.4, 6.4, 0.5, (a) => 1 + 0.18 * Math.sin(a * 8 + f * 2)), R.zap);
    p.shape(sphere(8, 8, 3.2, 3.2, 0.9), ['#fff27a', '#ffffff'], { edge: false });
    const pts: [number, number][] = f
      ? [
          [1, 3],
          [3, 6],
          [1, 9],
        ]
      : [
          [14, 4],
          [12, 8],
          [15, 11],
        ];
    for (const [x, y] of pts) p.px(x, y, '#ffffff');
    p.px(6, 6, INK);
    p.px(10, 6, INK);
    p.px(7, 10, INK);
    p.px(8, 11, INK);
    p.px(9, 10, INK);
  });
}

function luckySock(): C {
  return P(16, 16, (p) => {
    p.shape(cyl(4, 0.5, 10, 11, 2.2, 0.35), GREEN);
    p.shape(cyl(4, 8, 15, 15, 3.2, 0.35), GREEN);
    p.shape(box(4, 1, 10, 3, 0.8), R.gold, { edge: false });
    p.shape(box(4, 5, 10, 6, 0.8), R.gold, { edge: false });
    p.px(7, 9, '#ffffff');
    p.px(12, 11, '#ffffff');
  });
}

function bubble(): C {
  return P(10, 10, (p) => {
    p.shape(sphere(5, 5, 4.2, 4.2, 0.5), ['#2a7fc6', '#8acdf2', '#d6f1ff', '#ffffff'], { edge: '#2a7fc6' });
    p.px(3, 3, '#ffffff');
    p.px(4, 3, '#ffffff');
    p.px(3, 4, '#ffffff');
  }, false);
}

function debris(ramp: string[]): C {
  return P(8, 8, (p) => p.shape(cyl(1, 1, 7, 7, 2, 0.35), ramp));
}

function goldenSock(): C {
  return P(18, 18, (p) => {
    p.shape(cyl(4, 0.5, 11, 12, 2.5, 0.35), R.gold);
    p.shape(cyl(4, 9, 17, 17, 3.5, 0.35), R.gold);
    p.shape(box(4, 1, 11, 3, 0.95), R.white, { edge: false });
    p.px(7, 6, '#ffffff');
    p.px(13, 12, '#ffffff');
  });
}

/** The last sock hung on the goal clothesline. */
function goalSock(): C {
  return P(12, 16, (p) => {
    p.shape(cyl(2, 1, 8, 11, 2, 0.35), SOCK);
    p.shape(cyl(2, 8, 11.5, 15, 3, 0.35), SOCK);
    p.shape(box(2, 2, 8, 3.4, 0.75), RED_SOCK, { edge: false });
    p.shape(box(2, 5, 8, 6.2, 0.75), RED_SOCK, { edge: false });
  });
}

function clothespinSmall(): C {
  return P(4, 7, (p) => p.shape(cyl(0.5, 0, 3.5, 7, 0.5), R.wood), false);
}

function checkpoint(on: boolean): C {
  return P(20, 40, (p) => {
    p.shape(cyl(8.5, 2, 11.5, 39, 1), R.wood);
    p.shape(sphere(10, 2, 2.4, 2.4, 0.3), R.gold);
    if (on) {
      p.shape(poly([[11, 5], [19, 5], [19.5, 8], [17.5, 9], [17.5, 17], [11.5, 17]], (x, y) => 0.75 - y * 0.02 + Math.sin(x) * 0.05), R.red);
      p.rows(13, 8, ['WWW', 'W..', 'W.W', 'WWW'], { W: '#ffffff' });
    } else {
      p.shape(poly([[11, 28], [16, 28], [16, 36], [11, 36]], () => 0.5), R.stone);
    }
    p.shape(cyl(4, 36, 16, 40, 1, 0.3), R.stone);
  });
}

function goalPole(): C {
  return P(14, 152, (p) => {
    p.shape(cyl(5, 6, 9, 151, 1), R.wood);
    p.shape(cyl(1, 6, 13, 9, 1, 0.4), R.wood);
    p.shape(sphere(7, 4, 3.4, 3.4, 0.3), R.gold);
    p.shape(cyl(1, 144, 13, 152, 1, 0.3), R.stone);
  });
}

// ---------------------------------------------------------------------------
// Tiles
// ---------------------------------------------------------------------------
export type ThemeId = 'mat' | 'cellar' | 'roof' | 'duct' | 'park' | 'fort' | 'night';

const tex = (s: (x: number, y: number) => number | null, seed: number, amt = 0.2) => (x: number, y: number) => {
  const v = s(x, y);
  return v === null ? null : v + (noise2(Math.floor(x), Math.floor(y), seed) - 0.5) * amt;
};

interface GroundStyle {
  top: C;
  fill: C;
}

function groundTiles(th: ThemeId): GroundStyle {
  switch (th) {
    case 'mat':
      return {
        top: P(16, 16, (p) => {
          p.shape(tex(box(0, 5, 16, 16, (x, y) => 0.55 - y * 0.012), 3), R.stone, { edge: false, dither: true });
          p.shape(box(0, 0, 16, 5, (x, y) => ((Math.floor(x / 4) + Math.floor(y / 2.5)) % 2 ? 0.9 : 0.15) - y * 0.03), ['#1b1d2a', '#2c3040', '#d8d2c4', '#f2eee4', '#ffffff'], { edge: false });
          p.shape(box(0, 5, 16, 6, 0.2), ['#1b1d2a', '#3a3e4f'], { edge: false });
        }, false),
        fill: P(16, 16, (p) => p.shape(tex(box(0, 0, 16, 16, 0.45), 4), R.stone, { edge: false, dither: true }), false),
      };
    case 'cellar':
    case 'fort': {
      const ramp = th === 'fort' ? ['#1a0f22', '#2a1838', '#3d2450', '#553468', '#704a82', '#8e66a0'] : R.stone;
      const brick = (top: boolean) =>
        P(16, 16, (p) => {
          const shade = (x: number, y: number) => {
            const row = Math.floor(y / 8);
            const off = row % 2 ? 8 : 0;
            const bx = (x + off) % 16;
            const by = y % 8;
            if (bx < 1 || by < 1) return 0.05;
            return 0.6 - by * 0.04 - bx * 0.008 + (top && y < 2 ? 0.25 : 0);
          };
          p.shape(tex(box(0, 0, 16, 16, shade), th === 'fort' ? 11 : 5, 0.15), ramp, { edge: false });
          if (th === 'fort' && top) {
            for (const x of [3, 12]) p.px(x, 3, ramp[5]);
          }
        }, false);
      return { top: brick(true), fill: brick(false) };
    }
    case 'roof':
    case 'night': {
      const dark = th === 'night';
      return {
        top: P(16, 16, (p) => {
          p.shape(tex(box(0, 4, 16, 16, (x, y) => (y % 5 < 1 || (x + Math.floor(y / 5) * 8) % 16 < 1 ? 0.1 : 0.6 - (y % 5) * 0.05)), 7, 0.15), dark ? R.brick.slice(0, 5) : R.brick, { edge: false });
          p.shape(tex(box(0, 0, 16, 4, (x, y) => 0.6 - y * 0.12), 8, 0.5), dark ? R.slate.slice(0, 5) : R.slate, { edge: false, dither: true });
        }, false),
        fill: P(16, 16, (p) => {
          p.shape(tex(box(0, 0, 16, 16, (x, y) => (y % 5 < 1 || (x + Math.floor(y / 5) * 8) % 16 < 1 ? 0.1 : 0.55 - (y % 5) * 0.05)), 9, 0.15), dark ? R.brick.slice(0, 5) : R.brick, { edge: false });
        }, false),
      };
    }
    case 'duct':
      return {
        top: P(16, 16, (p) => {
          p.shape(box(0, 3, 16, 16, (x, y) => 0.55 + 0.25 * Math.cos((x / 16) * Math.PI * 2) - y * 0.01), R.silver, { edge: false });
          p.px(3, 7, R.silver[6]);
          p.px(12, 7, R.silver[6]);
          for (let i = 0; i < 4; i++) p.shape(sphere(2 + i * 4.2, 3 - (i % 2), 2.8, 2.4, 0.4), R.lint, { edge: false });
        }, false),
        fill: P(16, 16, (p) => {
          p.shape(box(0, 0, 16, 16, (x, y) => 0.45 + 0.25 * Math.cos((x / 16) * Math.PI * 2) - y * 0.005), R.silver.slice(0, 5), { edge: false });
          p.shape(box(0, 15, 16, 16, 0.1), R.silver, { edge: false });
        }, false),
      };
    case 'park':
      return {
        top: P(16, 16, (p) => {
          p.shape(tex(box(0, 3, 16, 16, (x, y) => 0.6 - y * 0.015), 12, 0.3), R.dirt, { edge: false, dither: true });
          p.shape((x, y) => (y < 5 + Math.sin(x * 1.7) * 1.2 ? 0.75 - y * 0.08 : null), R.grass, { edge: false });
          p.px(4, 7, R.dirt[5]);
          p.px(11, 10, R.dirt[1]);
        }, false),
        fill: P(16, 16, (p) => {
          p.shape(tex(box(0, 0, 16, 16, 0.5), 13, 0.3), R.dirt, { edge: false, dither: true });
          p.px(5, 4, R.dirt[5]);
          p.px(12, 11, R.dirt[1]);
        }, false),
      };
  }
}

const TOWEL: Record<ThemeId, string[]> = {
  mat: R.pink,
  cellar: R.water.slice(0, 6),
  roof: R.teal.slice(0, 6),
  duct: R.yellow,
  park: R.pink,
  fort: R.purple.slice(1),
  night: R.water.slice(0, 6),
};

/** Breakable "towel block": a stack of folded towels. */
function towelBlock(ramp: string[]): C {
  return P(16, 16, (p) => {
    for (let r = 0; r < 2; r++) {
      const y0 = r * 8;
      p.shape(cyl(0.5, y0 + 0.5, 15.5, y0 + 7.5, 1.5, 0.3, -0.4), ramp);
      p.shape(box(1, y0 + 4, 15, y0 + 4.6, 0.15), ramp, { edge: false });
      const sx = r ? 3 : 10;
      p.shape(box(sx, y0 + 1, sx + 1.2, y0 + 7, 0.95), R.white, { edge: false });
      p.px(r ? 13 : 2, y0 + 2, ramp[ramp.length - 1]);
    }
  }, false);
}

function washBlock(f: number, used = false): C {
  return P(16, 16, (p) => {
    p.shape(cyl(0.5, 0.5, 15.5, 15.5, 1.5, 0.3, -0.15), used ? R.stone.slice(1) : R.yellow);
    p.shape(box(1, 1, 15, 3.6, 0.35), used ? R.stone : R.wood.slice(1), { edge: false });
    if (!used) {
      p.px(3, 2, f === 0 ? '#ffd85c' : '#5ee07a');
      p.px(5, 2, '#5ee07a');
      p.px(12, 2, '#ffffff');
      p.px(1.5, 5, '#fff6c2');
      p.px(1.5, 6, '#fff6c2');
    }
    p.shape(sphere(8, 9.5, 5.2, 5.2, 0.3), used ? R.stone : R.silver);
    const glass = p.shape(sphere(8, 9.5, 3.8, 3.8, 0.4), used ? ['#0b0c12', '#16131f'] : R.water, { edge: used ? R.stone[1] : R.silver[1] });
    if (!used) {
      const a = f * 2.1;
      p.px(8 + Math.cos(a) * 2, 9.5 + Math.sin(a) * 2, '#ffffff', glass);
      p.px(8 + Math.cos(a + 3) * 1.5, 10 + Math.sin(a + 3) * 1.5, '#d6f1ff', glass);
      p.px(6, 8, '#ffffff', glass);
    }
  }, INK);
}

function hardBlock(th: ThemeId): C {
  const ramp = th === 'fort' ? R.slate : th === 'park' ? R.wood : R.stone;
  return P(16, 16, (p) => {
    p.shape(cyl(0.5, 0.5, 15.5, 15.5, 1, 0.3, -0.2), ramp);
    p.shape(box(2, 2, 14, 14, (x, y) => 0.5 - (x + y) * 0.008), ramp, { edge: false, shift: -1 });
    for (const [x, y] of [
      [2.5, 2.5],
      [13.5, 2.5],
      [2.5, 13.5],
      [13.5, 13.5],
    ])
      p.px(x, y, ramp[ramp.length - 1]);
  });
}

function shelf(th: ThemeId): C {
  const ramp = th === 'duct' || th === 'fort' ? R.silver : R.wood;
  return P(16, 8, (p) => {
    p.shape(cyl(0, 0, 16, 4.5, 0, 0.4, -0.6), ramp, { edge: false });
    p.shape(box(0, 4.5, 16, 5.2, 0.1), ramp, { edge: false });
    p.shape(poly([[6, 5], [10, 5], [8, 8]], () => 0.3), ramp.slice(0, 3), { edge: false });
  }, false);
}

function sudsPit(f: number): C {
  return P(16, 16, (p) => {
    p.shape(box(0, 3, 16, 16, (x, y) => 0.55 - y * 0.02 + 0.1 * Math.sin(x * 0.8 + y * 0.6 + f * 2)), ['#3a0f3a', '#6a1d63', '#9a2f8a', '#c94fb0', '#ef85d2'], { edge: false });
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 4 + (f ? 2 : 0);
      p.shape(sphere(x, 3 + ((i + f) % 2), 2.4, 2, 0.7), ['#c94fb0', '#ef85d2', '#ffd0f0', '#ffffff'], { edge: false });
    }
  }, false);
}

function chuteTop(): C {
  return P(32, 16, (p) => {
    p.shape(cyl(0.5, 0.5, 31.5, 15.5, 2, 0.3, -0.5), R.navy);
    p.shape(cyl(3, 1.5, 29, 5.5, 1.5, 0.15, 0), ['#06081a', '#0b1438', '#132463'], { edge: false });
    p.shape(box(4, 8, 28, 9, 0.85), R.gold, { edge: false });
    p.px(6, 3, R.navy[5]);
    p.px(26, 11, '#ffffff');
  });
}

function chuteBody(): C {
  return P(32, 16, (p) => {
    p.shape(box(2.5, 0, 29.5, 16, (x) => 0.35 + 0.55 * Math.sin(((x - 2.5) / 27) * Math.PI) - (x > 20 ? 0.1 : 0)), R.silver, { edge: false });
    p.shape(box(2.5, 0, 3.5, 16, 0.1), [INK], { edge: false });
    p.shape(box(28.5, 0, 29.5, 16, 0.1), [INK], { edge: false });
    p.shape(box(3.5, 7, 28.5, 8, 0.2), R.silver, { edge: false });
    p.px(8, 4, R.silver[6]);
    p.px(24, 12, R.silver[1]);
  }, false);
}

export function buildTiles(th: ThemeId) {
  const g = groundTiles(th);
  return {
    top: g.top,
    fill: g.fill,
    brick: towelBlock(TOWEL[th]),
    hard: hardBlock(th),
    shelf: shelf(th),
    debris: debris(TOWEL[th]),
  };
}
export type Tiles = ReturnType<typeof buildTiles>;

// ---------------------------------------------------------------------------
// Parallax backgrounds (two layers per theme over a sky gradient)
// ---------------------------------------------------------------------------
export interface Backdrop {
  sky: string[];
  far: C;
  near: C;
  farY: number;
  nearY: number;
  stars?: boolean;
}

const BW = 512;

function skyline(seed: number, col: string, lit: string | null, h0: number, h1: number, height = 120): C {
  const c = canvas(BW, height);
  const g = ctx(c);
  const r = rng(seed);
  let x = 0;
  while (x < BW) {
    const w = 18 + Math.floor(r() * 30);
    const h = h0 + Math.floor(r() * (h1 - h0));
    g.fillStyle = col;
    g.fillRect(x, height - h, w - 2, h);
    if (r() < 0.3) g.fillRect(x + w / 2 - 2, height - h - 8, 3, 8);
    if (lit)
      for (let yy = height - h + 5; yy < height - 4; yy += 7)
        for (let xx = x + 3; xx < x + w - 5; xx += 6) if (r() < 0.35) {
          g.fillStyle = lit;
          g.fillRect(xx, yy, 2, 3);
        }
    x += w;
  }
  return c;
}

function sudsClouds(seed: number, n: number, y0: number, y1: number, ramp: string[]): C {
  const p = new Painter(BW, 110);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * (BW / n) + (r() - 0.5) * 30;
    const cy = y0 + r() * (y1 - y0);
    for (let k = 0; k < 5; k++) p.shape(sphere(cx - 16 + k * 8, cy - (k % 2 ? 4 : 0) - (k === 2 ? 4 : 0), 7 + r() * 3, 6 + r() * 2, 0.6), ramp, { edge: false });
  }
  return p.render(false);
}

function hills(seed: number, ramp: string[], base: number, amp: number): C {
  const p = new Painter(BW, 120);
  p.shape((x, y) => {
    const h = base + Math.sin((x / BW) * Math.PI * 4 + seed) * amp + Math.sin((x / BW) * Math.PI * 10 + seed * 2) * amp * 0.3;
    return y > 120 - h ? 0.4 + 0.3 * Math.cos((x / BW) * Math.PI * 8 + seed) - (y - (120 - h)) * 0.006 : null;
  }, ramp, { edge: false, dither: true });
  return p.render(false);
}

function compose(w: number, h: number, f: (g: CanvasRenderingContext2D) => void): C {
  const c = canvas(w, h);
  f(ctx(c));
  return c;
}

export function buildBackdrop(th: ThemeId): Backdrop {
  switch (th) {
    case 'mat': {
      const washer = washerProp(false),
        dryer = washerProp(true);
      const far = compose(BW, 200, (g) => {
        g.fillStyle = '#b9d7d2';
        g.fillRect(0, 0, BW, 200);
        for (let y = 0; y < 120; y += 12)
          for (let x = (y / 12) % 2 ? 6 : 0; x < BW; x += 12) {
            g.fillStyle = '#c9e4df';
            g.fillRect(x + 1, y + 1, 10, 10);
          }
        g.fillStyle = '#4f8f9c';
        g.fillRect(0, 120, BW, 4);
        g.fillStyle = '#6aa6a8';
        g.fillRect(0, 124, BW, 76);
        for (let i = 0; i < 4; i++) {
          const wx = 30 + i * 128;
          g.fillStyle = '#2c3b55';
          g.fillRect(wx, 26, 64, 60);
          g.fillStyle = '#8acdf2';
          g.fillRect(wx + 4, 30, 56, 52);
          g.fillStyle = '#d6f1ff';
          g.fillRect(wx + 8, 34, 10, 4);
          g.fillStyle = '#2c3b55';
          g.fillRect(wx + 30, 30, 4, 52);
          g.fillRect(wx + 4, 54, 56, 3);
        }
        g.fillStyle = '#e2ae1e';
        g.beginPath();
        g.arc(110, 56, 10, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff6c2';
        g.beginPath();
        g.arc(110, 56, 7, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = INK;
        g.fillRect(110, 50, 1, 6);
        g.fillRect(110, 56, 4, 1);
      });
      const near = compose(BW, 64, (g) => {
        g.fillStyle = '#3a4250';
        g.fillRect(0, 30, BW, 4);
        for (let i = 0; i < 20; i++) g.drawImage(i % 5 === 4 ? dryer : washer, 4 + i * 25.5, 34);
        for (let i = 0; i < 20; i++) g.drawImage(i % 3 === 1 ? dryer : washer, 4 + i * 25.5, 0);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(70,120,135,0.55)';
        g.fillRect(0, 0, BW, 64);
      });
      return { sky: ['#9fc6c0', '#b9d7d2'], far, near, farY: 8, nearY: 144 };
    }
    case 'cellar': {
      const far = compose(BW, 240, (g) => {
        g.fillStyle = '#121624';
        g.fillRect(0, 0, BW, 240);
        for (let y = 0; y < 240; y += 10)
          for (let x = (y / 10) % 2 ? 10 : 0; x < BW; x += 20) {
            g.fillStyle = (x * 7 + y * 3) % 5 ? '#181d2f' : '#1d2338';
            g.fillRect(x + 1, y + 1, 18, 8);
          }
        for (let i = 0; i < 4; i++) {
          const ax = 40 + i * 128;
          g.fillStyle = '#0a0d18';
          g.beginPath();
          g.arc(ax + 30, 120, 30, Math.PI, 0);
          g.fillRect(ax, 120, 60, 90);
          g.fill();
        }
      });
      const near = compose(BW, 240, (g) => {
        g.fillStyle = '#41485b';
        g.fillRect(0, 36, BW, 8);
        g.fillStyle = '#626b80';
        g.fillRect(0, 37, BW, 2);
        for (let i = 0; i < 4; i++) {
          const px = 60 + i * 128;
          g.fillStyle = '#41485b';
          g.fillRect(px, 44, 8, 160);
          g.fillStyle = '#626b80';
          g.fillRect(px + 1, 44, 2, 160);
          g.fillStyle = '#a87508';
          g.fillRect(px - 3, 90, 14, 6);
        }
        g.fillStyle = '#2e2a3f';
        for (let i = 0; i < 12; i++) {
          g.beginPath();
          g.arc(20 + i * 44, 44 + (i % 3) * 3, 4 + (i % 2) * 2, 0, Math.PI * 2);
          g.fill();
        }
      });
      return { sky: ['#0c0f1a', '#121624'], far, near, farY: 0, nearY: 0 };
    }
    case 'roof':
    case 'night': {
      const dark = th === 'night';
      const far = skyline(21, dark ? '#141a3a' : '#7d9fd0', dark ? '#ffe066' : null, 30, 90);
      const lines = [clothesline(3), clothesline(8)];
      const near = compose(BW, 140, (g) => {
        g.drawImage(skyline(5, dark ? '#0b1030' : '#4a6aa8', dark ? '#ffd85c' : '#c9e4ff', 20, 70, 140), 0, 0);
        g.drawImage(lines[0], 40, 140 - 44 - 30);
        g.drawImage(lines[1], 300, 140 - 44 - 20);
      });
      const clouds = sudsClouds(dark ? 4 : 2, 5, 22, 70, dark ? ['#2a3160', '#3a4478', '#4e5a92'] : ['#c9d6f2', '#e6ecf6', '#ffffff']);
      const farC = compose(BW, 240, (g) => {
        g.drawImage(clouds, 0, 0);
        g.drawImage(far, 0, 240 - 120 - 40);
      });
      return { sky: dark ? ['#060a1e', '#1a2150'] : ['#5d9ae8', '#bfe0ff'], far: farC, near, farY: 0, nearY: 240 - 140 - 32, stars: dark };
    }
    case 'duct': {
      const far = compose(BW, 240, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 240);
        gr.addColorStop(0, '#1c0f08');
        gr.addColorStop(1, '#3a1c0a');
        g.fillStyle = gr;
        g.fillRect(0, 0, BW, 240);
        for (let i = 0; i < 4; i++) {
          const cx = 64 + i * 128;
          for (let r = 70; r > 10; r -= 12) {
            g.strokeStyle = r % 24 ? '#4a2a12' : '#5e3618';
            g.lineWidth = 4;
            g.beginPath();
            g.arc(cx, 110, r, 0, Math.PI * 2);
            g.stroke();
          }
          g.fillStyle = '#ef6c17';
          g.globalAlpha = 0.35;
          g.beginPath();
          g.arc(cx, 110, 10, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;
        }
      });
      const near = compose(BW, 240, (g) => {
        for (let x = 0; x < BW; x += 64) {
          g.fillStyle = '#41485b';
          g.fillRect(x, 0, 6, 240);
          g.fillStyle = '#626b80';
          g.fillRect(x + 1, 0, 2, 240);
        }
        const r = rng(9);
        for (let i = 0; i < 26; i++) {
          g.fillStyle = ['#6e6888', '#948fab', '#bbb7cd'][i % 3];
          g.globalAlpha = 0.6;
          g.beginPath();
          g.arc(r() * BW, r() * 200, 2 + r() * 4, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      });
      return { sky: ['#1c0f08', '#3a1c0a'], far, near, farY: 0, nearY: 0 };
    }
    case 'park': {
      const far = compose(BW, 240, (g) => {
        g.drawImage(sudsClouds(7, 4, 20, 60, ['#c9d6f2', '#e6ecf6', '#ffffff']), 0, 0);
        g.drawImage(hills(1, ['#2f6a5a', '#3f8a70', '#5aa884', '#7cc49a'], 60, 14), 0, 240 - 120 - 30);
      });
      const trees = [tree(1), tree(4), tree(9)];
      const shrubs = [bush(2), bush(5)];
      const lines = clothesline(11);
      const near = compose(BW, 120, (g) => {
        g.drawImage(hills(3, R.grass.slice(1), 34, 8), 0, 0);
        g.drawImage(trees[0], 20, 50);
        g.drawImage(lines, 80, 46);
        g.drawImage(trees[1], 200, 46);
        g.drawImage(shrubs[0], 250, 66);
        g.drawImage(trees[2], 360, 52);
        g.drawImage(shrubs[1], 420, 66);
      });
      return { sky: ['#6fb4f0', '#d6f1ff'], far, near, farY: 0, nearY: 240 - 120 - 32 };
    }
    case 'fort': {
      const far = compose(BW, 240, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 240);
        gr.addColorStop(0, '#12081c');
        gr.addColorStop(1, '#2e0f2e');
        g.fillStyle = gr;
        g.fillRect(0, 0, BW, 240);
        for (let i = 0; i < 4; i++) {
          const cx = 60 + i * 130,
            cy = 70 + (i % 2) * 50,
            rr = 30 + (i % 2) * 10;
          g.fillStyle = '#1e0f2a';
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            g.save();
            g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
            g.rotate(a);
            g.fillRect(-5, -5, 10, 10);
            g.restore();
          }
          g.beginPath();
          g.arc(cx, cy, rr, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#12081c';
          g.beginPath();
          g.arc(cx, cy, rr * 0.35, 0, Math.PI * 2);
          g.fill();
        }
      });
      const near = compose(BW, 240, (g) => {
        for (let i = 0; i < 4; i++) {
          const x = 30 + i * 128;
          g.fillStyle = '#2a1838';
          g.fillRect(x, 0, 10, 240);
          g.fillStyle = '#3d2450';
          g.fillRect(x + 2, 0, 3, 240);
          g.fillStyle = '#ef6c17';
          g.fillRect(x + 50, 90, 18, 26);
          g.fillStyle = '#ffd85c';
          g.fillRect(x + 54, 94, 10, 18);
          g.fillStyle = '#2a1838';
          g.fillRect(x + 58, 90, 2, 26);
          g.fillRect(x + 50, 102, 18, 2);
        }
      });
      return { sky: ['#12081c', '#2e0f2e'], far, near, farY: 0, nearY: 0 };
    }
  }
}

// ---------------------------------------------------------------------------
// Everything else
// ---------------------------------------------------------------------------
export function buildArt() {
  const icons = buildIcons();
  const q = quarter('lg');
  const shell = [0, 1, 2, 3].map(hamperShell);
  return {
    hero: buildHeroes(),
    sock: { walk: [sock(0), sock(1)], flat: sock(0, true) },
    pin: [pin(0), pin(1)],
    bunny: [bunny(0), bunny(1)],
    hamper: { walk: [hamper(0), hamper(1)], shell, peek: hamperPeek() },
    sheet: [sheet(0), sheet(0.5), sheet(1), sheet(1.5)],
    lintBall: lintBall(),
    steam: [steamPuff(0), steamPuff(1)],
    golem: {
      idle: [golem('idle', 0), golem('idle', 1)],
      jump: golem('jump', 0),
      spit: golem('spit', 0),
      hurt: golem('hurt', 0),
    },
    iron: {
      walk: [iron('walk', 0), iron('walk', 1)],
      charge: [iron('charge', 0), iron('charge', 1)],
      steam: [iron('steam', 0), iron('steam', 1)],
      jump: iron('jump', 0),
      hurt: iron('hurt', 0),
    },
    quarter: q,
    pack: icons.pod,
    blaster: icons.spray,
    charge: [chargeOrb(0), chargeOrb(1)],
    lucky: luckySock(),
    bubble: bubble(),
    goldSock: goldenSock(),
    goalSock: goalSock(),
    pinSmall: clothespinSmall(),
    checkpoint: [checkpoint(false), checkpoint(true)],
    pole: goalPole(),
    shop: laundromat(),
    wash: [washBlock(0), washBlock(1), washBlock(2)],
    used: washBlock(0, true),
    suds: [sudsPit(0), sudsPit(1)],
    chuteTop: chuteTop(),
    chuteBody: chuteBody(),
    poof: [0, 1, 2, 3].map(poof),
  };
}

export type Art = ReturnType<typeof buildArt>;
