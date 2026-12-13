// Every sprite is painted in code with the Quest shaded painter, so Captain Laundry, the light
// direction and the palette match the other games.
import { box, canvas, ctx, cyl, cylH, flipX, INK, noise2, Painter, poly, R, rng, scaled, silhouette, sphere } from '../../quest/src/gfx';
import { buildHero, HeroFrames } from '../../quest/src/hero';
import { heart } from '../../quest/src/items';
import { washerProp } from '../../quest/src/props';
import { bush, clothesline, fountain, tree } from '../../quest/src/tiles';
import type { EnemyType, TokenId, VKey } from './data';
import { COLS, MapDef, pathCells, ROWS, T } from './maps';

const ORANGE = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c', '#ffd99a'];
const GREEN = ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'];
const RUBBER = ['#14161e', '#252836', '#3a3e4f', '#555a6e'];
const SOCK = ['#5e5a52', '#9f978a', '#d8d2c4', '#f2eee4', '#ffffff'];
const RED_STRIPE = ['#5c1111', '#a52222', '#d63a3a', '#f05b5b'];
const BLUE_STRIPE = ['#0b1438', '#1c3488', '#2848ad', '#5d86e8'];
const ICE = ['#5a7aa8', '#8fb2dc', '#c4dcf5', '#eaf4ff', '#ffffff'];
const WINE = ['#2a0410', '#4f0a1e', '#7a1028', '#a3193a', '#c92e4f', '#e85a72'];
const GREASE = ['#2f2a08', '#4f4710', '#76691a', '#9d8b25', '#c2ad3b', '#ddc95e', '#f0e08c'];
const MUD = ['#24150a', '#3d2412', '#5a361b', '#7a4b27', '#9a6536', '#b9844e'];
const LAV = ['#3b2a5c', '#5f4a8a', '#8a73b8', '#b3a0dc', '#d8ccf2', '#f3eeff'];
const DARKCLOUD = ['#14161e', '#252a3a', '#3a4258', '#566079', '#76809a'];
const HAZ = ['#3a2a00', '#7a5800', '#c99a06', '#f2c21a', '#ffe066'];

const P = (w: number, h: number, f: (p: Painter) => void, outline: string | false = INK) => {
  const p = new Painter(w, h);
  f(p);
  return p.render(outline);
};

// ===========================================================================
// Towers (28 x 32, facing right, feet on the bottom row)
// ===========================================================================
const TW = 28,
  TH = 32;

function stand(p: Painter, w = 10) {
  p.shape(cyl(14 - w / 2, 26, 14 + w / 2, 31, 2, 0.3, -0.5), R.silver);
}

const TOWER_PAINT: Record<VKey, (p: Painter, f: number) => void> = {
  soap1(p, f) {
    stand(p);
    p.shape(cyl(12, 16, 16, 27, 1), R.silver);
    p.shape(cylH(13, 10.5, 24 - f, 16.5, 2), R.navy);
    p.shape(sphere(12.5, 13.5, 5.2, 5, 0.25), R.navy);
    p.shape(cylH(22 - f, 10, 27 - f, 17, 1.5), R.silver);
    p.shape(sphere(11, 11.5, 1.6, 1.4, 0.6), R.water, { edge: false });
  },
  soap2(p, f) {
    p.shape(sphere(8, 27, 3.6, 3.6, 0.3), RUBBER);
    p.shape(sphere(20, 27, 3.6, 3.6, 0.3), RUBBER);
    p.shape(cyl(6, 6, 8.5, 15, 1), R.silver);
    p.shape(cylH(6, 5, 18, 7.5, 1), R.silver);
    p.shape(cyl(4, 12, 22, 27, 3, 0.25, -0.2), R.navy);
    p.shape(box(7, 15, 14, 20, 0.15), ['#0b1020', '#16203a'], { edge: false });
    p.px(9, 17, '#5ee07a');
    p.px(11, 17, '#ffe066');
    p.shape(sphere(18, 17.5, 2.4, 2.4, 0.6), R.white);
    p.shape(cylH(17, 20, 27 - f, 22.6, 1), R.silver);
    p.shape(box(24 - f, 19, 26 - f, 24, 0.4), R.silver);
  },
  soap3a(p, f) {
    p.shape(cyl(5, 23, 23, 31, 2, 0.3, -0.4), R.silver);
    p.shape(cylH(1, 9, 25 - f, 22, 5), R.navy);
    for (const x of [7, 14]) p.shape(box(x, 8.5, x + 2, 22.5, (xx, yy) => 0.85 - (yy - 8) * 0.04), R.gold);
    p.shape(cylH(22 - f, 7.5, 27 - f, 23.5, 2), R.gold);
    p.shape(sphere(25 - f, 15.5, 1.8, 5, 0.2), ['#0b1438', '#132463'], { edge: false });
    for (const [x, y, r] of [
      [4, 5, 2.2],
      [9, 3, 1.6],
      [3, 1.8, 1.2],
    ] as const)
      p.shape(sphere(x, y + (f ? 1 : 0), r, r, 0.6), R.water.slice(3));
  },
  soap3b(p, f) {
    stand(p, 14);
    p.shape(cyl(9, 22, 19, 27, 1), R.navy);
    p.shape(
      poly(
        [
          [8, 22],
          [15, 6],
          [23, 9],
          [18, 24],
        ],
        (x, y) => 0.75 - (x - 8) * 0.025 + (y - 6) * -0.01,
      ),
      R.enamel,
    );
    p.shape(box(10, 15, 21, 17, (x) => 0.6 - (x - 10) * 0.02), R.navy, { edge: false });
    for (const [x, y, r] of [
      [18, 5, 4],
      [14, 4, 3],
      [22, 7, 3],
      [19, 1.5, 2.2],
    ] as const)
      p.shape(sphere(x, y - f, r, r, 0.5), R.white.concat(['#ffffff']));
  },
  steam1(p, f) {
    p.shape(cyl(7, 27, 21, 31, 1, 0.3, -0.6), R.slate);
    p.shape(cyl(9, 14, 16, 28, 1), ORANGE);
    p.shape(sphere(12.5, 13, 4.6, 4.6, 0.25), ORANGE);
    p.shape(cylH(12, 9, 22, 16.5, 1), ORANGE);
    p.shape(cylH(21, 7.5, 25, 18, 1), ORANGE, { shift: -1 });
    p.shape(box(23, 9.5, 25, 16, 0.1), ['#2a1206', '#3a1a0a'], { edge: false });
    if (f) for (const [x, y] of [[26, 9], [27, 12], [26, 14]]) p.px(x, y, '#ffffff');
  },
  steam2(p, f) {
    p.shape(cyl(9, 25, 19, 31, 2, 0.3, -0.5), R.silver);
    p.shape(cyl(12.5, 18, 15.5, 26, 1), R.silver);
    p.shape(
      poly(
        [
          [3, 19],
          [27 - f, 19],
          [23 - f, 11],
          [10, 9],
          [4, 13],
        ],
        (x, y) => 0.8 - (y - 9) * 0.03 - (x - 3) * 0.008,
      ),
      R.enamel,
    );
    p.shape(box(3, 17.5, 27 - f, 20, 0.5), R.silver, { edge: false });
    p.shape(cylH(8, 4, 20, 7.5, 1.5), ORANGE);
    p.shape(cyl(8, 5, 10.5, 11, 1), ORANGE);
    p.shape(cyl(17.5, 5, 20, 11, 1), ORANGE);
    p.px(14, 14, '#ef6c17');
    p.px(15, 14, '#ffd85c');
  },
  steam3a(p, f) {
    p.shape(cyl(4, 25, 24, 31, 2, 0.3, -0.5), R.slate);
    p.shape(cyl(5, 2 - f, 9, 12, 1), R.silver);
    p.shape(cylH(1, 9, 24, 27, 7), R.silver);
    for (const x of [6, 12, 18]) p.shape(box(x, 8.5, x + 1.6, 27.5, (xx, yy) => 0.85 - (yy - 9) * 0.03), R.gold);
    p.shape(sphere(23.5, 18, 4, 7.5, 0.25), R.silver);
    p.shape(sphere(23.5, 18, 2.4, 4.4, 0.2), ['#2a1206', '#6e1a08', '#b8360c', '#ef6c17'], { edge: R.gold[1] });
    p.shape(sphere(14, 14, 2.6, 2.6, 0.6), R.white);
    p.px(14, 13, INK);
    p.px(15, 14, INK);
  },
  steam3b(p, f) {
    p.shape(cyl(2, 26, 26, 31, 1, 0.3, -0.5), R.slate);
    p.shape(cyl(4, 5, 7.5, 27, 1), R.silver);
    p.shape(cyl(20.5, 5, 24, 27, 1), R.silver);
    p.shape(cylH(2, 2, 26, 8, 2), R.slate);
    p.shape(cyl(12, 7, 16, 14 + f * 6, 1), R.silver);
    p.shape(cyl(6, 13 + f * 6, 22, 19 + f * 6, 2, 0.25, -0.5), ['#1e2029', '#33363f', '#4b4f5b', '#666b78', '#868c99', '#a9afbb']);
    p.shape(box(7, 18 + f * 6, 21, 19 + f * 6, 0.3), ORANGE, { edge: false });
    p.px(9, 4, '#ef4b4f');
    p.px(19, 4, '#5ee07a');
  },
  bleach1(p, f) {
    p.shape(cyl(8, 27, 20, 31, 1, 0.3, -0.5), R.slate);
    p.shape(cyl(8, 13, 19, 28, 3), GREEN);
    p.shape(box(9.5, 17, 17.5, 23, 0.85), R.white, { edge: GREEN[1] });
    p.shape(cyl(11, 9, 16, 14, 1), R.white);
    p.shape(
      poly(
        [
          [9, 5],
          [22 - f, 5],
          [22 - f, 9],
          [12, 10],
          [9, 9],
        ],
        (x, y) => 0.8 - y * 0.03,
      ),
      R.enamel,
    );
    p.shape(cyl(16, 9, 18, 15, 1), R.enamel, { shift: -1 });
    p.px(13, 20, '#25883b');
    p.px(14, 19, '#25883b');
  },
  bleach2(p, f) {
    p.shape(cyl(6, 27, 22, 31, 1, 0.3, -0.5), R.slate);
    p.shape(cyl(7, 9, 20, 28, 4), R.enamel);
    p.shape(cyl(8, 5, 19, 10, 2), GREEN);
    p.shape(cyl(12.5, 1, 14.5, 6, 0.5), R.silver);
    p.shape(cylH(10, 0.5, 17, 2.5, 1), R.silver);
    p.shape(box(10, 15, 17, 22, 0.8), ['#83254f', '#b83c72', '#e05f95'], { edge: false });
    for (let i = 0; i < 4; i++) {
      p.px(11 + i, 16 + i * 1.5, '#ffffff');
      p.px(16 - i, 16 + i * 1.5, '#ffffff');
    }
    for (let i = 0; i < 4; i++) p.shape(sphere(21 + i * 1.5, 22 - i * 3, 1.3, 1.3, 0.4), R.pink);
    p.shape(cylH(21, 9, 27 - f, 11.4, 1), R.silver);
  },
  bleach3a(p, f) {
    p.shape(cyl(5, 23, 23, 31, 2, 0.3, -0.4), R.silver);
    p.shape(cylH(1, 9, 23, 22, 5), R.enamel);
    for (const x of [6, 13]) p.shape(box(x, 8.5, x + 2.4, 22.5, (xx, yy) => 0.8 - (yy - 9) * 0.03), GREEN);
    p.shape(cylH(20, 7.5, 24, 23.5, 2), GREEN);
    p.shape(sphere(25, 15.5, 2.6, 5.2, 0.4), R.pink);
    p.px(25, 13 + f, '#ffffff');
  },
  bleach3b(p, f) {
    stand(p, 16);
    p.shape(sphere(14, 19, 9, 7.5, 0.25), GREEN);
    p.shape(box(5, 18, 23, 20, 0.6), R.white, { edge: false });
    p.shape(cyl(12, 5, 16, 13, 1), R.silver);
    p.shape(cylH(10, 4, 18, 6.5, 1), R.silver);
    for (const [x, y, r] of [
      [8, 3, 2.4],
      [20, 2, 2],
      [14, 0.5 + f, 1.8],
    ] as const)
      p.shape(sphere(x, y + 1, r, r, 0.6), GREEN.slice(3).concat(['#e9ffe9']));
  },
  soft1(p, f) {
    p.shape(cyl(7, 27, 21, 31, 1, 0.3, -0.5), R.slate);
    p.shape(sphere(12.5, 20, 7.5, 7.5, 0.25), R.purple);
    p.shape(cyl(10.5, 7 + f, 14.5, 14, 1), R.purple, { shift: -1 });
    p.shape(cylH(7, 5.5 + f, 18, 8 + f, 1), R.silver);
    p.shape(cylH(18, 17.5, 26, 21, 1), R.silver);
    p.shape(sphere(25, 23.5, 1.4, 1.6, 0.6), LAV, { edge: false });
    p.shape(sphere(10, 17, 2.2, 2, 0.7), LAV, { edge: false });
  },
  soft2(p, f) {
    p.shape(
      (x, y) => {
        const dx = (x - 14) / 13,
          dy = (y - 18) / 12;
        return y < 18 || dx * dx + dy * dy > 1 ? null : 0.62 - dy * 0.3 - dx * 0.1;
      },
      R.purple,
    );
    p.shape(sphere(14, 18, 12, 3.5, 0.6), LAV);
    p.shape(box(8, 29, 20, 31, 0.3), R.purple, { edge: false });
    for (const [x, y] of [
      [5, 14],
      [22, 15],
      [11, 13],
      [18, 11],
    ] as const) {
      p.shape(sphere(x, y - (f && x > 12 ? 1 : 0), 2.6, 2.4, 0.5), R.pink);
      p.px(x, y - (f && x > 12 ? 1 : 0), '#ffe77a');
    }
  },
  soft3a(p, f) {
    p.shape(cyl(2, 10, 24, 29, 3), R.purple);
    p.shape(box(4, 13, 14, 15, 0.2), ['#1c0b33', '#33135a'], { edge: false });
    p.shape(box(4, 17, 14, 19, 0.2), ['#1c0b33', '#33135a'], { edge: false });
    p.shape(sphere(20, 19, 4, 4, 0.3), R.silver);
    p.shape(sphere(20, 19, 2.6, 2.6, 0.5), R.pink, { edge: R.silver[1] });
    p.shape(cyl(5, 5, 9, 11, 1), R.purple, { shift: -1 });
    for (const [x, y, r] of [
      [7, 3, 3],
      [12, 2, 2.4],
      [17, 3.5, 2],
    ] as const)
      p.shape(sphere(x + f, y, r, r, 0.6), LAV);
  },
  soft3b(p, f) {
    stand(p);
    p.shape(cyl(13, 13, 15, 27, 0.5), R.silver);
    p.shape(cylH(9, 16, 19, 18, 1), R.purple);
    for (const [x, y, r] of [
      [8, 9, 5],
      [14, 6, 6],
      [20, 9, 5],
      [11, 11, 4],
      [18, 11, 4],
    ] as const)
      p.shape(sphere(x, y + (f ? 1 : 0), r, r * 0.85, 0.45), LAV);
    p.px(12, 8 + f, INK);
    p.px(16, 8 + f, INK);
    p.px(13, 10 + f, INK);
    p.px(14, 10 + f, INK);
    p.px(15, 10 + f, INK);
  },
  zap1(p, f) {
    p.shape(cyl(4, 28, 24, 31, 1, 0.3, -0.5), R.slate);
    p.shape(cyl(5, 6, 7, 29, 0.5), R.silver);
    p.shape(cyl(21, 6, 23, 29, 0.5), R.silver);
    p.shape(cylH(4, 5, 24, 7, 1), R.silver);
    p.shape(box(7, 7, 21, 22, (x, y) => 0.75 + 0.12 * Math.sin(y * 0.9 + x * 0.2) - (x - 7) * 0.012), R.yellow);
    for (let x = 8; x < 21; x += 3) p.px(x, 21 + ((x / 3) % 2), R.yellow[1]);
    if (f) {
      p.px(3, 10, '#ffffff');
      p.px(25, 14, '#fff27a');
      p.px(24, 9, '#ffffff');
    }
  },
  zap2(p, f) {
    p.shape(cyl(3, 7, 25, 30, 3), R.yellow);
    p.shape(box(5, 9, 23, 12, 0.3), R.yellow, { edge: false, shift: -2 });
    p.px(7, 10, '#ef4b4f');
    p.px(9, 10, '#5ee07a');
    p.shape(sphere(14, 20, 7, 7, 0.3), R.silver);
    p.shape(sphere(14, 20, 5, 5, 0.5), R.navy, { edge: R.silver[1] });
    for (let i = 0; i < 5; i++) {
      p.shape(sphere(2 + i * 1.2, 14 + i * 3, 1.2, 1.2, 0.5), R.silver);
      p.shape(sphere(26 - i * 1.2, 14 + i * 3, 1.2, 1.2, 0.5), R.silver);
    }
    if (f) for (const [x, y] of [[14, 3], [13, 4], [15, 5], [14, 6]]) p.px(x, y, '#fff27a');
  },
  zap3a(p, f) {
    p.shape(cyl(2, 8, 26, 31, 3), R.gold);
    p.shape(box(4, 10, 24, 13, 0.3), R.gold, { edge: false, shift: -2 });
    p.shape(sphere(14, 21, 7.5, 7.5, 0.3), R.silver);
    p.shape(sphere(14, 21, 5.4, 5.4, 0.5), ['#4a3800', '#a88400', '#f2d22a', '#fff27a'], { edge: R.silver[1] });
    for (const x of [6, 22]) {
      p.shape(cyl(x - 1, 1, x + 1, 9, 0.5), R.silver);
      p.shape(sphere(x, 1.5, 2, 2, 0.6), R.zap);
    }
    const bolt = [
      [13, 17],
      [15, 19],
      [13, 21],
      [15, 23],
      [14, 25],
    ];
    for (const [x, y] of bolt) p.px(x, y, f ? '#ffffff' : '#a88400');
  },
  zap3b(p, f) {
    p.shape(cyl(8, 27, 20, 31, 1, 0.3, -0.5), R.slate);
    p.shape(cyl(13, 12, 15, 28, 0.5), R.silver);
    p.shape(sphere(14, 12, 2, 2, 0.6), R.gold);
    for (const [x, y, r] of [
      [7, 6, 5],
      [14, 4, 6],
      [21, 6, 5],
    ] as const)
      p.shape(sphere(x, y, r, r * 0.8, 0.3), DARKCLOUD);
    if (f) for (const [x, y] of [[9, 10], [8, 11], [9, 12], [20, 10], [21, 11], [20, 12]]) p.px(x, y, '#fff27a');
  },
};

function towerSprite(k: VKey, f: number) {
  return P(TW, TH, (p) => TOWER_PAINT[k](p, f));
}

// ===========================================================================
// Enemies
// ===========================================================================
function sock(f: number, blue: boolean): HTMLCanvasElement {
  return P(14, 16, (p) => {
    const b = f ? 1 : 0;
    const leg = p.shape(cyl(3, 1 + b, 9, 12, 2), SOCK);
    const foot = p.shape(cylH(3, 9, 13, 15 - b * 0, 3), SOCK);
    for (const y of [3, 6]) p.shape(box(3, y + b, 9, y + 1 + b, 0.7), blue ? BLUE_STRIPE : RED_STRIPE, { clip: leg, edge: false });
    p.shape(box(10, 9, 13, 15, 0.6), blue ? BLUE_STRIPE : RED_STRIPE, { clip: foot, edge: false });
    p.shape(cyl(2.5, 0 + b, 9.5, 2.5 + b, 1, 0.5), SOCK, { shift: 1 });
    p.px(5, 7 + b, INK);
    p.px(8, 7 + b, INK);
    p.px(4, 6 + b, INK);
    p.px(9, 6 + b, INK);
    p.px(6, 10 + b, INK);
    p.px(7, 10 + b, INK);
  });
}

function golem(f: number): HTMLCanvasElement {
  return P(28, 28, (p) => {
    const b = f ? 1 : 0;
    p.shape(sphere(9 - b, 25, 4, 3, 0.3), R.lint, { shift: -1 });
    p.shape(sphere(19 + b, 25, 4, 3, 0.3), R.lint, { shift: -1 });
    const bump = (a: number) => 1 + 0.08 * Math.sin(a * 7);
    p.shape(sphere(14, 15 + b * 0.5, 10, 9.5, 0.22, bump), R.lint, { dither: true });
    p.shape(sphere(4, 15 - b, 4, 5, 0.25, bump), R.lint, { shift: -1 });
    p.shape(sphere(24, 15 + b, 4, 5, 0.25, bump), R.lint);
    p.shape(sphere(14, 7, 6, 5, 0.3, bump), R.lint);
    for (const s of [-1, 1]) {
      p.px(14 + s * 3, 8, '#ff6b6b');
      p.px(14 + s * 3 + (s > 0 ? 0 : 1), 8, '#ff6b6b');
      p.px(14 + s * 2, 6, INK);
      p.px(14 + s * 3, 6, INK);
      p.px(14 + s * 4, 7, INK);
    }
    for (let x = 11; x <= 17; x++) p.px(x, 11, INK);
    p.px(12, 12, '#dfdcea');
    p.px(16, 12, '#dfdcea');
  });
}

function blob(f: number): HTMLCanvasElement {
  return P(14, 12, (p) => {
    p.shape(sphere(7, 7 - (f ? 1 : 0), 6, 4.5 + (f ? 0.5 : 0), 0.3, (a) => 1 + 0.1 * Math.sin(a * 6)), R.lint);
    p.px(5, 6 - f, INK);
    p.px(9, 6 - f, INK);
    p.px(6, 8 - f, INK);
    p.px(7, 8 - f, INK);
    p.px(8, 8 - f, INK);
  });
}

function demon(f: number): HTMLCanvasElement {
  return P(26, 26, (p) => {
    const b = f ? 1 : 0;
    p.shape(cylH(19, 11, 25, 18, 3), R.purple, { shift: -1 });
    p.shape(sphere(22, 14.5, 1.6, 2, 0.2), ['#0b0418'], { edge: false });
    p.shape(cyl(3, 9, 21, 25, 6, 0.22, -0.2), R.purple);
    for (const s of [-1, 1])
      p.shape(
        poly(
          [
            [12 + s * 6, 9],
            [12 + s * 9.5, 1 + b],
            [12 + s * 9.5, 6],
            [12 + s * 8.5, 10],
          ],
          (x, y) => 0.85 - y * 0.04,
        ),
        R.bone,
      );
    for (const [x, y, r] of [
      [7, 8, 3.5],
      [12, 6.5 - b, 4],
      [17, 8, 3.5],
    ] as const)
      p.shape(sphere(x, y, r, r * 0.8, 0.55), R.white.concat(['#ffffff']));
    for (const s of [-1, 1]) {
      p.shape(sphere(12 + s * 4, 14, 2.2, 1.8, 0.7), R.yellow, { edge: INK });
      p.px(12 + s * 4, 14, INK);
    }
    p.shape(box(7, 18, 17, 20.5, 0.9), R.white, { edge: INK });
    for (const x of [9, 12, 15]) p.px(x, 19, INK);
  });
}

function sheet(f: number): HTMLCanvasElement {
  return P(22, 22, (p) => {
    p.shape(
      (x, y) => {
        const top = sphere(11, 8, 8, 7.5, 0.3)(x, y);
        if (top !== null) return top;
        if (y < 8 || y > 20 || x < 3 || x > 19) return null;
        const wave = 18 + Math.sin(x * 1.1 + f * 2.5) * 2;
        return y > wave ? null : 0.75 - (x - 3) * 0.02 - (y - 8) * 0.015;
      },
      ICE,
    );
    for (const s of [-1, 1]) p.shape(sphere(11 + s * 3, 8, 1.6, 2.2, 0), ['#0b1438', '#1c3488'], { edge: false });
    p.shape(sphere(11, 12.5, 1.8, 1.4, 0), ['#0b1438'], { edge: false });
    for (const [x, y] of [
      [5, 11],
      [17, 13],
      [9, 16],
    ])
      p.px(x, y, '#ffffff');
  });
}

function wine(f: number): HTMLCanvasElement {
  return P(52, 48, (p) => {
    const b = f ? 1 : 0;
    p.shape(sphere(26, 38, 24, 9 + b, 0.3, (a) => 1 + 0.08 * Math.sin(a * 9 + f)), WINE);
    for (const [x, y, r] of [
      [5, 44, 2.4],
      [47, 43, 2],
      [12, 46, 1.6],
    ] as const)
      p.shape(sphere(x, y, r, r * 0.6, 0.4), WINE);
    p.shape(cyl(24, 22, 28, 34, 1), R.white);
    p.shape(sphere(26, 34, 7, 2.2, 0.4), R.white);
    const bowl = p.shape(
      (x, y) => {
        const dx = (x - 26) / 11,
          dy = (y - 10) / 13;
        return y < 4 || dx * dx + dy * dy > 1 ? null : 0.75 - dx * 0.2 - dy * 0.1;
      },
      ['#9fb0cc', '#c4d2e8', '#e8f0ff', '#ffffff'],
    );
    p.shape(box(14, 12 - b, 38, 24, (x, y) => 0.7 - (x - 14) * 0.012 - (y - 12) * 0.02), WINE, { clip: bowl, edge: false });
    p.px(19, 8, '#ffffff');
    p.px(19, 9, '#ffffff');
    for (const s of [-1, 1]) {
      p.shape(sphere(26 + s * 8, 37, 3, 2.4, 0.6), R.white);
      p.px(26 + s * 8 - s, 37, INK);
      p.px(26 + s * 8, 37, INK);
      p.shape(
        poly(
          [
            [26 + s * 4, 34],
            [26 + s * 12, 32],
            [26 + s * 12, 33.5],
            [26 + s * 4, 35.5],
          ],
          () => 0.2,
        ),
        [INK, INK],
        { edge: false },
      );
    }
    for (let x = 20; x <= 32; x++) p.px(x, 42 - (x % 2), INK);
  });
}

function grease(f: number): HTMLCanvasElement {
  return P(52, 48, (p) => {
    const b = f ? 1 : 0;
    p.shape(cylH(36, 10, 50, 13, 1), ['#14161e', '#252836', '#3a3e4f', '#555a6e']);
    p.shape(sphere(39, 20 - b, 10, 9, 0.25), ['#14161e', '#252836', '#3a3e4f', '#555a6e', '#6e7488']);
    p.shape(sphere(39, 20 - b, 7.5, 6.5, 0.25), ['#0d0e14', '#191b24', '#252836'], { edge: false });
    p.shape(
      (x, y) => {
        const s = sphere(22, 30, 20, 16 + b, 0.25, (a) => 1 + 0.07 * Math.sin(a * 8 + f * 2))(x, y);
        if (s !== null) return s;
        return y > 34 && y < 46 && Math.abs(x - 22) < 23 - (y - 34) * 0.3 ? 0.4 : null;
      },
      GREASE,
      { dither: true },
    );
    for (const [x, y] of [
      [10, 45],
      [35, 46],
    ])
      p.shape(sphere(x, y, 3, 1.6, 0.4), GREASE);
    for (const s of [-1, 1]) {
      p.shape(sphere(22 + s * 7, 25, 3.4, 3, 0.6), R.white);
      p.px(22 + s * 7, 25, INK);
      p.px(22 + s * 7 + 1, 25, INK);
    }
    p.shape(sphere(22, 34, 6, 3, 0.1), ['#1f1b05', '#2f2a08'], { edge: false });
    for (const x of [18, 22, 26]) p.px(x, 32, '#f0e08c');
    p.px(12, 20, '#ffffff');
    p.px(13, 19, '#ffffff');
  });
}

function mud(f: number): HTMLCanvasElement {
  return P(52, 48, (p) => {
    const b = f ? 1 : 0;
    p.shape(sphere(26, 42, 24, 5, 0.3, (a) => 1 + 0.1 * Math.sin(a * 7)), MUD);
    p.shape(cyl(13, 4 - b, 33, 34, 4, 0.25, -0.1), MUD);
    p.shape(cyl(12, 3 - b, 34, 8 - b, 2, 0.35, -0.6), MUD, { shift: 1 });
    p.shape(cylH(10, 26, 46, 42, 7), MUD);
    p.shape(box(10, 39, 46, 42, 0.2), ['#140b04', '#24150a'], { edge: false });
    for (let y = 12; y < 30; y += 4) {
      p.px(20, y - b, R.bone[3]);
      p.px(26, y - b, R.bone[3]);
    }
    for (const [x, y, r] of [
      [16, 22, 3],
      [36, 34, 4],
      [44, 30, 2.4],
      [28, 14, 2],
    ] as const)
      p.shape(sphere(x, y, r, r * 0.8, 0.3, (a) => 1 + 0.15 * Math.sin(a * 5)), ['#1a0e05', '#2e1a0c', '#4a2f1c'], { edge: false });
    for (const s of [-1, 1]) {
      p.shape(sphere(23 + s * 5, 18 - b, 3, 3, 0.6), R.white);
      p.px(23 + s * 5, 18 - b, '#be2730');
      p.px(23 + s * 5 + 1, 18 - b, '#be2730');
    }
    for (let x = 18; x <= 28; x++) p.px(x, 24 - b + (x % 3 === 0 ? 1 : 0), INK);
  });
}

function crown(): HTMLCanvasElement {
  return P(16, 10, (p) => {
    p.shape(
      poly(
        [
          [1, 9],
          [1, 2],
          [5, 5],
          [8, 0],
          [11, 5],
          [15, 2],
          [15, 9],
        ],
        (x, y) => 0.85 - y * 0.05 - x * 0.01,
      ),
      R.gold,
    );
    p.px(8, 5, '#ef4b4f');
    p.px(4, 7, '#5d86e8');
    p.px(12, 7, '#5ee07a');
  });
}

export type EnemyFrames = HTMLCanvasElement[];

function glow(src: HTMLCanvasElement, col: string): HTMLCanvasElement {
  const c = canvas(src.width + 4, src.height + 4);
  const g = ctx(c);
  const s = silhouette(src, col);
  for (const [dx, dy] of [
    [0, 2],
    [4, 2],
    [2, 0],
    [2, 4],
    [1, 1],
    [3, 3],
    [1, 3],
    [3, 1],
  ])
    g.drawImage(s, dx, dy);
  g.drawImage(src, 2, 2);
  return c;
}

// ===========================================================================
// Pads, props, icons
// ===========================================================================
function pad(kind: 'pad' | 'girder' | 'fountain'): HTMLCanvasElement {
  return P(24, 24, (p) => {
    if (kind === 'girder') {
      p.shape(cyl(1, 3, 23, 23, 2, 0.3, -0.2), R.slate);
      p.shape(box(2, 4, 22, 9, (x, y) => (Math.floor((x + y) / 3) % 2 ? 0.75 : 0.15)), HAZ.slice(0, 1).concat(HAZ.slice(3)), { edge: false });
      p.shape(cyl(3, 10, 21, 21, 2, 0.4, -0.6), R.slate, { shift: 1 });
      for (const [x, y] of [
        [4, 12],
        [19, 12],
        [4, 19],
        [19, 19],
      ])
        p.px(x, y, R.slate[6]);
    } else if (kind === 'fountain') {
      p.shape(cyl(1, 3, 23, 23, 3, 0.3, -0.2), R.enamel);
      p.shape(cyl(3, 5, 21, 21, 3, 0.45, -0.6), R.bone, { shift: 1 });
      p.shape(sphere(12, 13, 4.5, 4, 0.5), R.water);
    } else {
      p.shape(cyl(1, 3, 23, 23, 3, 0.3, -0.2), R.stone);
      p.shape(cyl(3, 5, 21, 21, 3, 0.45, -0.6), R.slate, { shift: 1 });
      p.shape(box(6, 12, 18, 13, 0.25), R.slate, { edge: false });
      p.shape(box(11.5, 8, 12.5, 18, 0.25), R.slate, { edge: false });
    }
  });
}

function table(): HTMLCanvasElement {
  return P(24, 24, (p) => {
    p.shape(cyl(3, 12, 5, 23, 0.5), R.silver);
    p.shape(cyl(19, 12, 21, 23, 0.5), R.silver);
    p.shape(cyl(0, 6, 23, 14, 2, 0.4, -0.5), R.wood);
    p.shape(box(1, 12.5, 22, 14, 0.2), R.wood, { edge: false });
    p.shape(cyl(5, 3, 13, 8, 1, 0.5), R.pink);
    p.shape(cyl(12, 2, 19, 7, 1, 0.5), R.water.slice(2));
  });
}

function chute(): HTMLCanvasElement {
  return P(30, 30, (p) => {
    p.shape(cyl(4, 20, 22, 29, 2, 0.3, -0.5), R.slate);
    p.shape(cyl(8, 6, 16, 22, 2), R.silver);
    p.shape(cylH(8, 4, 27, 15, 4), R.silver);
    p.shape(sphere(26, 9.5, 2.5, 5.5, 0.3), R.silver, { shift: -1 });
    p.shape(sphere(26.5, 9.5, 1.6, 4.2, 0.1), ['#05060b', '#0b1438'], { edge: false });
    p.shape(box(12, 4, 14, 15, 0.3), ['#5a2a10', '#8a3e10', '#b8601a'], { edge: false });
  });
}

function basket(): HTMLCanvasElement {
  return P(28, 24, (p) => {
    p.shape(
      poly(
        [
          [1, 8],
          [27, 8],
          [24, 23],
          [4, 23],
        ],
        (x, y) => 0.75 - (x - 1) * 0.015 + (Math.floor(y) % 3 === 0 ? -0.2 : 0) + ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 0.08 : -0.05),
      ),
      R.wicker,
    );
    p.shape(cylH(0, 6, 28, 10, 2), R.wicker, { shift: 1 });
    p.shape(sphere(9, 6, 5, 3, 0.5), R.water.slice(2));
    p.shape(sphere(18, 5, 5, 3, 0.5), R.pink);
    p.shape(sphere(14, 3.5, 3, 2, 0.5), R.white.concat(['#ffffff']));
  });
}

function bench(): HTMLCanvasElement {
  return P(26, 20, (p) => {
    p.shape(cyl(3, 10, 5, 19, 0.5), R.silver);
    p.shape(cyl(21, 10, 23, 19, 0.5), R.silver);
    p.shape(cyl(0, 2, 26, 7, 1, 0.4, -0.5), R.wood);
    p.shape(cyl(0, 9, 26, 13, 1, 0.5, -0.6), R.wood);
  });
}

function cart(): HTMLCanvasElement {
  return P(22, 24, (p) => {
    p.shape(sphere(5, 21, 2.4, 2.4, 0.3), RUBBER);
    p.shape(sphere(17, 21, 2.4, 2.4, 0.3), RUBBER);
    p.shape(cyl(2, 7, 20, 19, 2), R.silver);
    p.shape(cyl(4, 9, 18, 17, 1, 0.2), ['#1d2333', '#2a3150'], { edge: false });
    p.shape(sphere(8, 7, 4, 3, 0.5), R.pink);
    p.shape(sphere(14, 6, 4, 3, 0.5), R.white.concat(['#ffffff']));
    p.shape(cyl(18, 1, 20, 8, 0.5), R.silver);
  });
}

function basketPile(): HTMLCanvasElement {
  return P(24, 24, (p) => {
    for (const [x, y] of [
      [2, 13],
      [12, 13],
      [7, 3],
    ] as const) {
      p.shape(cyl(x, y + 2, x + 10, y + 10, 1.5), R.wicker);
      p.shape(sphere(x + 5, y + 2, 4, 2, 0.5), [R.pink, R.water.slice(2), R.teal.slice(2)][x % 3]);
    }
  });
}

function vending(): HTMLCanvasElement {
  return P(22, 30, (p) => {
    p.shape(cyl(1, 1, 21, 29, 2, 0.3, -0.1), ['#3d0a10', '#6c1320', '#981c29', '#be2730', '#dc4339']);
    p.shape(box(3, 4, 14, 22, 0.2), ['#0b1438', '#132463', '#1c3488'], { edge: false });
    for (let y = 6; y < 21; y += 4) for (let x = 4; x < 13; x += 3) p.px(x, y, ['#ffe066', '#5ee07a', '#ff9fc4'][(x + y) % 3]);
    p.shape(box(16, 6, 19, 12, 0.6), R.silver, { edge: false });
  });
}

function plant(): HTMLCanvasElement {
  return P(20, 26, (p) => {
    p.shape(cyl(5, 16, 15, 25, 2), R.brick);
    for (const [x, y, r] of [
      [10, 8, 5],
      [5, 12, 4],
      [15, 12, 4],
      [10, 4, 3.5],
    ] as const)
      p.shape(sphere(x, y, r, r, 0.3), R.leaf, { dither: true });
  });
}

function crates(): HTMLCanvasElement {
  return P(26, 28, (p) => {
    p.shape(cyl(1, 14, 13, 27, 1, 0.4, -0.3), R.wood);
    p.shape(cyl(13, 14, 25, 27, 1, 0.4, -0.3), R.wood, { shift: -1 });
    p.shape(cyl(6, 2, 19, 15, 1, 0.4, -0.3), R.wood);
    for (const [x0, y0, x1, y1] of [
      [1, 14, 13, 27],
      [13, 14, 25, 27],
      [6, 2, 19, 15],
    ])
      for (let i = 0; i <= 12; i++) p.px(x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12, R.wood[1]);
  });
}

function forklift(): HTMLCanvasElement {
  return P(30, 28, (p) => {
    p.shape(sphere(8, 24, 3.5, 3.5, 0.3), RUBBER);
    p.shape(sphere(20, 24, 3.5, 3.5, 0.3), RUBBER);
    p.shape(cyl(3, 12, 24, 24, 2), HAZ);
    p.shape(cyl(5, 2, 7, 13, 0.5), R.slate);
    p.shape(cyl(16, 2, 18, 13, 0.5), R.slate);
    p.shape(cylH(4, 1, 19, 3.5, 1), R.slate);
    p.shape(cyl(25, 4, 27, 24, 0.5), R.silver);
    p.shape(cylH(25, 22, 30, 24, 0.5), R.silver);
  });
}

function barrel(): HTMLCanvasElement {
  return P(18, 24, (p) => {
    p.shape(cyl(2, 3, 16, 23, 3), R.navy);
    for (const y of [7, 16]) p.shape(box(2, y, 16, y + 1.5, 0.6), R.silver, { edge: false });
    p.shape(sphere(9, 3.5, 7, 2, 0.6), R.navy, { shift: 1 });
  });
}

function pallet(): HTMLCanvasElement {
  return P(26, 18, (p) => {
    p.shape(cyl(1, 10, 25, 17, 1, 0.4, -0.5), R.wood);
    p.shape(cyl(3, 1, 23, 11, 1, 0.5, -0.4), ['#5c4a2a', '#8a7448', '#b39d6c', '#d6c294']);
    p.shape(box(3, 5, 23, 6, 0.3), ['#5c4a2a', '#8a7448'], { edge: false });
  });
}

function flowers(seed: number): HTMLCanvasElement {
  return P(24, 16, (p) => {
    const r = rng(seed);
    for (let i = 0; i < 6; i++) {
      const x = 3 + r() * 18,
        y = 5 + r() * 8;
      p.shape(cyl(x - 0.4, y, x + 0.4, y + 4, 0), R.leaf);
      p.shape(sphere(x, y, 2, 2, 0.5), [R.pink, R.yellow, R.white.concat(['#ffffff'])][i % 3]);
    }
  });
}

function store(seed: number): HTMLCanvasElement {
  const awn = [R.red, R.teal, R.purple, R.navy][seed % 4];
  return P(72, 30, (p) => {
    p.shape(box(0, 0, 71, 29, (x, y) => 0.6 - y * 0.008), R.bone);
    p.shape(box(4, 12, 67, 29, 0.25), ['#0b1438', '#132463', '#1c3488', '#2848ad'], { edge: R.bone[1] });
    p.shape(box(0, 6, 71, 11, (x) => (Math.floor(x / 6) % 2 ? 0.8 : 0.4)), awn, { edge: false });
    for (let x = 10; x < 64; x += 12) p.shape(box(x, 16, x + 6, 26, 0.6), [R.pink, R.yellow, R.water.slice(2), R.teal.slice(2)][(x / 12 + seed) % 4 | 0], { edge: false });
    p.shape(box(30, 0.5, 42, 4.5, 0.85), R.white, { edge: false });
  }, false);
}

function escalator(): HTMLCanvasElement {
  return P(46, 34, (p) => {
    p.shape(
      poly(
        [
          [2, 33],
          [14, 33],
          [44, 3],
          [32, 3],
        ],
        (x, y) => 0.5 + (Math.floor(y) % 3 === 0 ? 0.25 : 0),
      ),
      R.slate,
    );
    p.shape(
      poly(
        [
          [1, 30],
          [3, 33],
          [33, 3],
          [31, 1],
        ],
        () => 0.3,
      ),
      RUBBER,
    );
  });
}

function planter(): HTMLCanvasElement {
  return P(24, 26, (p) => {
    p.shape(cyl(2, 15, 22, 25, 2), R.bone);
    for (const [x, y, r] of [
      [7, 11, 5],
      [17, 11, 5],
      [12, 6, 6],
    ] as const)
      p.shape(sphere(x, y, r, r, 0.3), R.leaf, { dither: true });
  });
}

function kiosk(): HTMLCanvasElement {
  return P(26, 30, (p) => {
    p.shape(cyl(3, 14, 23, 29, 2), R.teal);
    p.shape(cyl(4, 4, 6, 15, 0.5), R.silver);
    p.shape(cyl(20, 4, 22, 15, 0.5), R.silver);
    p.shape(cyl(1, 1, 25, 6, 2, 0.5, -0.5), R.pink);
    p.shape(sphere(9, 13, 2.5, 2.5, 0.6), R.yellow);
    p.shape(sphere(16, 13, 2.5, 2.5, 0.6), R.water.slice(2));
  });
}

function pole(): HTMLCanvasElement {
  return P(16, 64, (p) => {
    p.shape(sphere(8, 60, 7, 3, 0.3), R.stone);
    p.shape(cyl(6, 6, 10, 61, 1), R.silver);
    p.shape(sphere(8, 5, 3.5, 3.5, 0.5), R.gold);
  });
}

function lever(dir: 'split' | 'up' | 'down'): HTMLCanvasElement {
  return P(20, 24, (p) => {
    p.shape(cyl(2, 14, 18, 23, 2, 0.3, -0.5), HAZ);
    p.shape(box(3, 16, 17, 18, (x) => (Math.floor(x / 3) % 2 ? 0.2 : 0.8)), ['#14161e', '#252836', '#f2c21a', '#ffe066'], { edge: false });
    const ang = dir === 'up' ? -0.7 : dir === 'down' ? 0.7 : 0;
    const tx = 10 + Math.sin(ang) * 0,
      ty = 14;
    const ex = 10 + Math.cos(-Math.PI / 2 + ang) * 11,
      ey = 14 + Math.sin(-Math.PI / 2 + ang) * 11;
    for (let i = 0; i <= 10; i++) p.shape(sphere(tx + ((ex - tx) * i) / 10, ty + ((ey - ty) * i) / 10, 1, 1, 0.5), R.silver);
    p.shape(sphere(ex, ey, 2.6, 2.6, 0.5), dir === 'split' ? R.yellow : dir === 'up' ? R.red : R.water);
  });
}

function barrier(): HTMLCanvasElement {
  return P(26, 22, (p) => {
    p.shape(cyl(2, 8, 5, 21, 0.5), R.silver);
    p.shape(cyl(21, 8, 24, 21, 0.5), R.silver);
    p.shape(cyl(0, 4, 26, 12, 2, 0.4, -0.4), R.red);
    p.shape(box(1, 5, 25, 11, (x) => (Math.floor(x / 4) % 2 ? 0.95 : 0.2)), R.white.concat(['#ffffff']), { edge: false });
  });
}

export function sudsIcon(): HTMLCanvasElement {
  return P(12, 12, (p) => {
    p.shape(sphere(5, 7, 4.4, 4.4, 0.4), R.water);
    p.shape(sphere(9, 4, 2.8, 2.8, 0.4), R.water);
    p.px(3, 5, '#ffffff');
    p.px(8, 3, '#ffffff');
  });
}

function tokenIcon(id: TokenId): HTMLCanvasElement {
  const ramp = { foam: R.water, lavender: R.purple, oxy: WINE, iron: R.silver, spark: R.yellow }[id];
  return P(14, 14, (p) => {
    p.shape(sphere(7, 7, 6, 6, 0.3), R.gold);
    p.shape(sphere(7, 7, 4.2, 4.2, 0.4), ramp, { edge: R.gold[1] });
    p.px(5, 4, '#ffffff');
  });
}

function lock(): HTMLCanvasElement {
  return P(12, 14, (p) => {
    p.shape(
      (x, y) => {
        const d = Math.hypot(x - 6, y - 6);
        return y < 7 && d < 5 && d > 2.8 ? 0.6 : null;
      },
      R.silver,
    );
    p.shape(cyl(1, 6, 11, 13, 1), R.gold);
    p.px(6, 9, INK);
    p.px(6, 10, INK);
  });
}

function pod(): HTMLCanvasElement {
  return P(12, 12, (p) => {
    p.shape(sphere(6, 6, 5, 5, 0.3), R.navy);
    p.shape(sphere(4.5, 6.5, 2.4, 3, 0.5), R.water, { edge: false });
    p.shape(sphere(8, 5, 2, 2.4, 0.5), R.white, { edge: false });
  });
}

function abilityIcon(kind: 'splash' | 'pod'): HTMLCanvasElement {
  if (kind === 'pod') return scaled(pod(), 2);
  return P(24, 24, (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.shape(sphere(12 + Math.cos(a) * 8, 12 + Math.sin(a) * 8, 2.6, 2.6, 0.5), R.water);
    }
    p.shape(sphere(12, 12, 5, 5, 0.3), R.silver);
    p.shape(sphere(12, 12, 3.4, 3.4, 0.4), R.water, { edge: R.silver[1] });
  });
}

// ===========================================================================
// Board backgrounds
// ===========================================================================
function floorPx(theme: MapDef['theme'], x: number, y: number): string {
  const n = noise2(Math.floor(x / 2), Math.floor(y / 2), 7);
  const tx = Math.floor(x / T),
    ty = Math.floor(y / T);
  const lx = x % T,
    ly = y % T;
  const shade = (ramp: string[], v: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v * (ramp.length - 1))))];
  switch (theme) {
    case 'floor': {
      const grout = lx === 0 || ly === 0;
      const v = grout ? 0.15 : 0.45 + ((tx + ty) % 2 ? 0.08 : 0) + (n - 0.5) * 0.1 + (lx < 2 || ly < 2 ? 0.08 : 0);
      return shade(R.teal, v);
    }
    case 'warehouse': {
      const grout = lx === 0 || ly === 0;
      const dia = (lx + ly) % 6 === 0 || (lx - ly + 24) % 6 === 0;
      const v = grout ? 0.08 : 0.35 + (dia ? 0.12 : 0) + (n - 0.5) * 0.12;
      return shade(R.slate, v);
    }
    case 'yard': {
      const v = 0.5 + (n - 0.5) * 0.35 + 0.1 * Math.sin(x * 0.07 + y * 0.05);
      return shade(R.grass, v);
    }
    case 'mall': {
      const grout = lx === 0 || ly === 0;
      const v = grout ? 0.3 : 0.62 + ((tx + ty) % 2 ? 0.1 : -0.04) + (n - 0.5) * 0.08 + 0.05 * Math.sin((x + y) * 0.15);
      return shade(R.bone, v);
    }
  }
}

function pathPx(theme: MapDef['theme'], x: number, y: number, edge: { n: boolean; s: boolean; e: boolean; w: boolean }): string {
  const lx = x % T,
    ly = y % T;
  const n = noise2(x, y, 3);
  const border = (!edge.n && ly < 2) || (!edge.s && ly > T - 3) || (!edge.w && lx < 2) || (!edge.e && lx > T - 3);
  switch (theme) {
    case 'floor': {
      if (border) return ly > T - 3 || lx > T - 3 ? '#16131f' : '#3a4250';
      const c = (Math.floor(x / 6) + Math.floor(y / 6)) % 2;
      return c ? (n > 0.9 ? '#d8e2f2' : '#f2f5fb') : n > 0.9 ? '#2a2f3c' : '#1d212b';
    }
    case 'warehouse': {
      if (border) return (Math.floor((x + y) / 4) % 2 ? '#f2c21a' : '#16131f');
      const across = edge.e || edge.w,
        along = edge.n || edge.s;
      if (across && along) {
        // Turntable plate on corners and junctions.
        const dx = lx - T / 2 + 0.5,
          dy = ly - T / 2 + 0.5;
        const r = Math.hypot(dx, dy);
        if (Math.abs(r - 8) < 0.7) return '#1e2029';
        if (r < 8 && (lx % 6 === 3) && (ly % 6 === 3)) return '#5b606d';
        return r < 8 ? '#3a3e48' : n > 0.85 ? '#4b4f5b' : '#33363f';
      }
      // Rollers run across the direction of travel.
      const roller = across ? lx % 6 < 1 : ly % 6 < 1;
      return roller ? '#1e2029' : n > 0.85 ? '#4b4f5b' : '#33363f';
    }
    case 'yard': {
      if (border) return '#4a2f1c';
      return [R.dirt[2], R.dirt[3], R.dirt[3], R.dirt[4]][Math.floor(n * 3.99)];
    }
    case 'mall': {
      if (border) return ly > T - 3 || lx > T - 3 ? '#5a3c00' : '#a87508';
      const c = (Math.floor(x / 12) + Math.floor(y / 12)) % 2;
      return c ? (n > 0.9 ? '#2848ad' : '#1c3488') : n > 0.9 ? '#e7ecf4' : '#c6cfdd';
    }
  }
}

export function buildBoard(m: MapDef, A: Art): HTMLCanvasElement {
  const W = COLS * T,
    H = ROWS * T;
  const c = canvas(W, H);
  const g = ctx(c);
  const img = g.createImageData(W, H);
  const cells = pathCells(m);
  const has = (cx: number, cy: number) => cells.has(`${cx},${cy}`);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const cx = Math.floor(x / T),
        cy = Math.floor(y / T);
      const col = has(cx, cy)
        ? pathPx(m.theme, x, y, { n: has(cx, cy - 1), s: has(cx, cy + 1), e: has(cx + 1, cy), w: has(cx - 1, cy) })
        : floorPx(m.theme, x, y);
      const n = parseInt(col.slice(1), 16);
      const i = (y * W + x) * 4;
      img.data[i] = (n >> 16) & 255;
      img.data[i + 1] = (n >> 8) & 255;
      img.data[i + 2] = n & 255;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  // soft shadow under the path edges for depth
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (const k of cells) {
    const [cx, cy] = k.split(',').map(Number);
    if (!has(cx, cy + 1) && cy + 1 < ROWS) g.fillRect(cx * T, (cy + 1) * T, T, 3);
  }
  if (m.ring) {
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.setLineDash([3, 3]);
    g.beginPath();
    g.ellipse(m.ring.x * T, m.ring.y * T, m.ring.r * T, m.ring.r * T * 0.9, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }
  if (m.theme === 'mall') {
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let x = 0; x < W; x += 48) g.fillRect(x + 20, 0, 8, H);
  }
  const put = (im: HTMLCanvasElement, x: number, y: number) => g.drawImage(im, Math.round(x * T + T / 2 - im.width / 2), Math.round(y * T + T - im.height));
  const sorted = [...m.decor].sort((a, b) => a.y - b.y);
  for (const d of sorted) {
    const im = A.decor(d.kind, d.seed ?? 0);
    if (im) put(im, d.x, d.y);
  }
  return c;
}

// ===========================================================================
// Bundle
// ===========================================================================
export interface Art {
  hero: HeroFrames;
  towers: Record<VKey, HTMLCanvasElement[]>;
  towersL: Record<VKey, HTMLCanvasElement[]>;
  icons: Record<VKey, HTMLCanvasElement>;
  enemies: Record<string, { r: HTMLCanvasElement[]; l: HTMLCanvasElement[] }>;
  crown: HTMLCanvasElement;
  pads: Record<'pad' | 'girder' | 'fountain' | 'table', HTMLCanvasElement>;
  chute: HTMLCanvasElement;
  basket: HTMLCanvasElement;
  pole: HTMLCanvasElement;
  line: HTMLCanvasElement;
  fountain: HTMLCanvasElement[];
  lever: Record<'split' | 'up' | 'down', HTMLCanvasElement>;
  barrier: HTMLCanvasElement;
  washerOpen: HTMLCanvasElement;
  suds: HTMLCanvasElement;
  heart: HTMLCanvasElement;
  tokens: Record<TokenId, HTMLCanvasElement>;
  lock: HTMLCanvasElement;
  pod: HTMLCanvasElement;
  ability: { splash: HTMLCanvasElement; pod: HTMLCanvasElement };
  decor(kind: string, seed: number): HTMLCanvasElement | null;
}

function enemySet(f: (n: number) => HTMLCanvasElement, wrap?: (c: HTMLCanvasElement) => HTMLCanvasElement) {
  const r = [0, 1].map((n) => (wrap ? wrap(f(n)) : f(n)));
  return { r, l: r.map(flipX) };
}

export function buildArt(): Art {
  const keys = Object.keys(TOWER_PAINT) as VKey[];
  const towers = {} as Record<VKey, HTMLCanvasElement[]>;
  const towersL = {} as Record<VKey, HTMLCanvasElement[]>;
  const icons = {} as Record<VKey, HTMLCanvasElement>;
  for (const k of keys) {
    towers[k] = [towerSprite(k, 0), towerSprite(k, 1)];
    towersL[k] = towers[k].map(flipX);
    icons[k] = towers[k][0];
  }
  const shrink = (src: HTMLCanvasElement, s: number) => {
    const c = canvas(Math.round(src.width * s), Math.round(src.height * s));
    ctx(c).drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  const enemies: Art['enemies'] = {
    sockR: enemySet((n) => sock(n, false)),
    sockB: enemySet((n) => sock(n, true)),
    golem: enemySet(golem),
    golemE: enemySet(golem, (c) => glow(scaled(c, 1), '#ffe066')),
    blob: enemySet(blob),
    demon: enemySet(demon),
    demonE: enemySet(demon, (c) => glow(c, '#ffe066')),
    sheet: enemySet(sheet),
    wine: enemySet(wine),
    grease: enemySet(grease),
    mud: enemySet(mud),
    wineM: enemySet((n) => shrink(wine(n), 0.6)),
    greaseM: enemySet((n) => shrink(grease(n), 0.6)),
    mudM: enemySet((n) => shrink(mud(n), 0.6)),
  };
  const decorCache = new Map<string, HTMLCanvasElement | null>();
  const decorMake = (kind: string, seed: number): HTMLCanvasElement | null => {
    switch (kind) {
      case 'washer':
        return washerProp(false);
      case 'dryer':
        return washerProp(true);
      case 'bench':
        return bench();
      case 'cart':
        return cart();
      case 'basketPile':
        return basketPile();
      case 'vending':
        return vending();
      case 'plant':
        return plant();
      case 'crates':
        return crates();
      case 'forklift':
        return forklift();
      case 'barrel':
        return barrel();
      case 'pallet':
        return pallet();
      case 'tree':
        return tree(seed);
      case 'bush':
        return bush(seed);
      case 'flowers':
        return flowers(seed + 1);
      case 'puddle':
        return P(24, 12, (p) => p.shape(sphere(12, 6, 10, 4, 0.5), R.water), false);
      case 'store':
        return store(seed);
      case 'escalator':
        return escalator();
      case 'planter':
        return planter();
      case 'kiosk':
        return kiosk();
    }
    return null;
  };
  const washerOpen = (() => {
    const w = washerProp(false);
    const g = ctx(w);
    g.fillStyle = '#16131f';
    g.beginPath();
    g.arc(12, 18, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#dfdcea';
    g.fillRect(9, 19, 6, 3);
    return w;
  })();
  return {
    hero: buildHero(),
    towers,
    towersL,
    icons,
    enemies,
    crown: crown(),
    pads: { pad: pad('pad'), girder: pad('girder'), fountain: pad('fountain'), table: table() },
    chute: chute(),
    basket: basket(),
    pole: pole(),
    line: clothesline(4),
    fountain: [fountain(0), fountain(1), fountain(2)],
    lever: { split: lever('split'), up: lever('up'), down: lever('down') },
    barrier: barrier(),
    washerOpen,
    suds: sudsIcon(),
    heart: heart(2),
    tokens: { foam: tokenIcon('foam'), lavender: tokenIcon('lavender'), oxy: tokenIcon('oxy'), iron: tokenIcon('iron'), spark: tokenIcon('spark') },
    lock: lock(),
    pod: pod(),
    ability: { splash: abilityIcon('splash'), pod: abilityIcon('pod') },
    decor(kind, seed) {
      const key = kind + seed;
      if (!decorCache.has(key)) decorCache.set(key, decorMake(kind, seed));
      return decorCache.get(key)!;
    },
  };
}

export function enemyKey(type: EnemyType, elite: boolean, mini: boolean, id: number): string {
  if (type === 'sock') return id % 2 ? 'sockB' : 'sockR';
  if (elite && (type === 'golem' || type === 'demon')) return type + 'E';
  if (mini && (type === 'wine' || type === 'grease' || type === 'mud')) return type + 'M';
  return type;
}
