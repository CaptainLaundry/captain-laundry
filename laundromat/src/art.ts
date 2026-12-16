// Laundromat art, painted in code with the Quest shaded painter so it matches the other games.
import { box, canvas, ctx, cyl, drawText, INK, noise2, Painter, poly, R, Ramp, sphere } from '../../quest/src/gfx';
import { buildHero } from '../../quest/src/hero';
import { poof, villager } from '../../quest/src/props';
import { buildPartner } from '../../fold-rush/src/partner';
import { van } from '../../fold-stack/src/art';

export type LoadArt = 'dirty' | 'wet' | 'dry' | 'bag';

/** Customer tag colours: a bright swatch and a darker edge. */
export const TAGS: [string, string][] = [
  ['#ff5a5a', '#8a1420'],
  ['#4ea4ff', '#123a72'],
  ['#6fdc5a', '#1f6a24'],
  ['#ffd23a', '#8a5c00'],
  ['#c07dff', '#4e1e84'],
  ['#ff9a3a', '#8a3e10'],
];

const CANVAS_BAG: Ramp = ['#5e5446', '#8f8270', '#b9ab94', '#d9ccb3', '#f1e7d2', '#fffaf0'];
const DIRTY: Ramp = ['#2f2a24', '#4d4538', '#6e6450', '#8f8468', '#ada283'];
const WET: Ramp = ['#123a72', '#1a5aa0', '#2a7fc6', '#4ea4e0', '#8acdf2'];
const FRESH: Ramp = ['#9fb0cc', '#d8e2f2', '#f2f6ff', '#ffffff'];
const SEAT: Ramp = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c'];

function P(w: number, h: number, f: (p: Painter) => void, outline: string | false = INK) {
  const p = new Painter(w, h);
  f(p);
  return p.render(outline);
}

/** Front-loading machine, 32x40. The porthole glass is left dark so the game can paint the spin inside it. */
function machine(dryer: boolean): HTMLCanvasElement {
  return P(32, 40, (p) => {
    const body: Ramp = dryer ? ['#3a4250', '#5d6880', '#8792ab', '#aeb8cc', '#d0d8e6', '#eef2f8'] : R.enamel;
    p.shape(cyl(1, 1, 31, 39, 2, 0.3, -0.12), body);
    p.shape(box(2, 9, 30, 9.8, 0.15), body, { edge: false });
    p.shape(box(3, 3, 13, 7, 0.1), ['#10141f', '#1d2333'], { edge: false });
    p.shape(sphere(24, 5, 2.4, 2.4, 0.4), dryer ? R.fire.slice(1, 5) : R.water.slice(2), { edge: false });
    p.shape(box(16, 4, 19, 6, 0.6), R.silver, { edge: false });
    p.shape(sphere(16, 24, 11, 11, 0.3), R.silver);
    p.shape(sphere(16, 24, 8.4, 8.4, 0.4), ['#0b1020', '#141c33', '#1d2a48'], { edge: R.silver[1] });
    p.shape(box(5, 36, 27, 37, 0.2), body, { edge: false });
    if (dryer) p.shape(box(2, 10, 30, 11.5, 0.8), R.fire.slice(1, 5), { edge: false });
  });
}

function table(): HTMLCanvasElement {
  return P(58, 32, (p) => {
    for (const lx of [5, 51]) p.shape(cyl(lx, 12, lx + 2.5, 31, 1, 0.3), R.silver, { shift: -1 });
    p.shape(cyl(1, 10, 57, 17, 1, 0.3, -0.1), R.wood);
    p.shape(cyl(1, 2, 57, 12, 2, 0.55, -0.6), ['#764822', '#9c6633', '#c08a4c', '#ddb071', '#f0d098']);
    p.shape(box(4, 5, 54, 5.6, 0.2), R.wood, { edge: false });
  });
}

function chair(): HTMLCanvasElement {
  return P(20, 24, (p) => {
    for (const lx of [3, 15]) p.shape(cyl(lx, 14, lx + 2, 23, 1, 0.3), R.silver, { shift: -1 });
    p.shape(cyl(2, 1, 18, 12, 3, 0.35, -0.3), SEAT);
    p.shape(cyl(1, 11, 19, 16, 2, 0.5, -0.5), SEAT);
  });
}

function coffee(): HTMLCanvasElement {
  return P(26, 36, (p) => {
    p.shape(cyl(1, 14, 25, 35, 1, 0.3, -0.1), R.wood);
    p.shape(cyl(4, 1, 18, 18, 2, 0.3, -0.2), R.red);
    p.shape(box(6, 4, 16, 7, 0.1), ['#10141f', '#1d2333'], { edge: false });
    p.shape(box(8, 11, 14, 12, 0.7), R.silver, { edge: false });
    p.shape(cyl(8, 13, 13.5, 18, 1, 0.5), R.white);
    p.shape(cyl(18, 10, 23, 16, 1, 0.5), R.white);
    p.px(20, 8, '#d8e2f2');
    p.px(21, 7, '#d8e2f2');
  });
}

function basket(state: Exclude<LoadArt, 'bag'>, tag: number): HTMLCanvasElement {
  const ramp = state === 'dirty' ? DIRTY : state === 'wet' ? WET : FRESH;
  return P(20, 17, (p) => {
    for (const [cx, cy, r] of [
      [6, 6, 4],
      [11, 5, 4.5],
      [15, 6.5, 3.5],
    ] as const)
      p.shape(sphere(cx, cy, r, r * 0.8, 0.35, (a) => 1 + 0.12 * Math.sin(a * 5 + cx)), ramp);
    if (state === 'dry') p.shape(sphere(10, 5, 2, 1.6, 0.6), [TAGS[tag][1], TAGS[tag][0]], { edge: false });
    const b = p.shape(poly([[1, 7], [19, 7], [17, 16], [3, 16]], (x, y) => 0.75 - y * 0.03 - x * 0.01), R.wicker);
    for (let y = 9; y < 16; y += 3) p.shape(box(1, y, 19, y + 0.8, 0.25), R.wicker, { clip: b, edge: false });
    p.shape(box(7, 9, 13, 14, 0.5), [TAGS[tag][1], TAGS[tag][0]]);
    if (state === 'wet') {
      p.px(4, 16, '#8acdf2');
      p.px(15, 17, '#4ea4e0');
    }
  });
}

function bag(tag: number): HTMLCanvasElement {
  return P(18, 20, (p) => {
    const body = p.shape(sphere(9, 13, 7.5, 6.5, 0.3), CANVAS_BAG);
    p.shape(box(1, 12, 17, 15, 0.7), [TAGS[tag][1], TAGS[tag][0]], { clip: body, edge: false });
    p.shape(poly([[6, 7.5], [12, 7.5], [14, 1], [10, 3], [8, 3], [4, 1]], (x) => 0.45 + (x - 4) * 0.04), CANVAS_BAG);
    p.shape(cyl(5.5, 6, 12.5, 8, 1, 0.4), R.red);
    p.px(4, 10, '#ffffff');
  });
}

/** Tiny patience hearts: full, half, empty (5x5). */
function tinyHeart(fill: 0 | 1 | 2): HTMLCanvasElement {
  const c = canvas(5, 5);
  const g = ctx(c);
  const rows = ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'];
  rows.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      if (ch !== 'X') return;
      g.fillStyle = fill === 2 || (fill === 1 && x < 3) ? (y < 2 ? '#ff8a7a' : '#e0353d') : '#3c1d34';
      g.fillRect(x, y, 1, 1);
    }),
  );
  return c;
}

const CUSTOMERS: Parameters<typeof villager>[0][] = [
  { top: R.teal, hair: R.wood },
  { top: R.purple.slice(1), hair: ['#2a1a10', '#4a2f1c', '#6e4a2c', '#93673e'] },
  { top: R.gold, hair: ['#5b5a68', '#8f8e9e', '#c3c2cf', '#e9e8f1', '#ffffff'], beard: true },
  { top: R.pink, hair: R.dirt },
  { top: R.grass, hair: ['#3a2a10', '#6b4a1c', '#a8762c', '#d8a648'], hat: R.water.slice(1) },
  { top: R.brick, hair: ['#1a1a22', '#2c2c38', '#45455a', '#61617a'] },
  { top: R.water.slice(1), hair: ['#2e1a0c', '#4f2f16', '#764822'], hat: R.red },
  { top: ['#3a3f4f', '#555c70', '#727a90', '#929ab0', '#b6bdd0'], hair: R.moth },
];
/** Business folk in a hurry wear a navy suit and tie. */
const HURRY = { top: R.navy, hair: ['#1a1a22', '#2c2c38', '#45455a', '#61617a'] };
const GRANNY = { top: R.pink.slice(1), hair: ['#8f8e9e', '#c3c2cf', '#e9e8f1', '#ffffff'], apron: true };

export function background(W: number, H: number): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  for (let y = 20; y < H; y += 16)
    for (let x = 0; x < W; x += 16) {
      const dark = ((x + y) / 16) % 2;
      g.fillStyle = dark ? '#bdb39c' : '#e3dccb';
      g.fillRect(x, y, 16, 16);
      g.fillStyle = dark ? '#b1a78f' : '#d6cfbd';
      g.fillRect(x, y + 15, 16, 1);
      g.fillRect(x + 15, y, 1, 16);
      if (noise2(x, y, 4) > 0.8) {
        g.fillStyle = 'rgba(0,0,0,0.06)';
        g.fillRect(x + 3, y + 5, 3, 2);
      }
    }
  // rug under the waiting chairs
  g.fillStyle = INK;
  g.fillRect(56, 232, 156, 46);
  g.fillStyle = '#2848ad';
  g.fillRect(57, 233, 154, 44);
  g.fillStyle = '#3d66d1';
  g.fillRect(60, 236, 148, 38);
  g.fillStyle = '#e2ae1e';
  for (let x = 64; x < 206; x += 8) g.fillRect(x, 238, 4, 1), g.fillRect(x, 271, 4, 1);
  // queue lane: yellow floor tape from the door to the drop-off spot
  g.fillStyle = '#e9b512';
  g.fillRect(4, 96, 36, 2);
  g.fillRect(4, 96, 2, H - 118);
  g.fillRect(38, 96, 2, H - 118);
  drawText(g, 'DROP', 22, 66, '#7a4e00', 8, 'center', null);
  // back wall
  const wall = g.createLinearGradient(0, 20, 0, 62);
  wall.addColorStop(0, '#2b5a8c');
  wall.addColorStop(1, '#1d3f69');
  g.fillStyle = wall;
  g.fillRect(0, 20, W, 42);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < W; x += 12) g.fillRect(x, 20, 1, 42);
  g.fillStyle = '#e2ae1e';
  g.fillRect(0, 60, W, 2);
  g.fillStyle = INK;
  g.fillRect(0, 62, W, 1);
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(0, 63, W, 5);
  g.fillStyle = INK;
  g.fillRect(6, 26, 58, 28);
  g.fillStyle = '#8acdf2';
  g.fillRect(8, 28, 54, 24);
  g.fillStyle = '#d6f1ff';
  g.fillRect(8, 28, 54, 6);
  drawText(g, 'CURBSIDE', 35, 33, '#ffe066', 8, 'center');
  drawText(g, 'LAUNDRIES', 35, 43, '#ffffff', 8, 'center');
  // entrance mat
  g.fillStyle = '#8f2e3c';
  g.fillRect(0, H - 22, 44, 22);
  g.fillStyle = '#b84452';
  g.fillRect(2, H - 20, 40, 18);
  drawText(g, 'IN', 22, H - 15, '#ffe066', 8, 'center', '#5a1520');
  // potted plant by the right wall
  const plant = new Painter(20, 30);
  plant.shape(cyl(4, 18, 16, 29, 2, 0.3), R.brick);
  for (const [lx, ly, r] of [
    [10, 10, 6],
    [5, 13, 4.5],
    [15, 13, 4.5],
    [10, 5, 4],
  ] as const)
    plant.shape(sphere(lx, ly, r, r, 0.35), R.leaf);
  g.drawImage(plant.render(), W - 24, 92);
  return c;
}

export function buildArt() {
  const loads = {} as Record<LoadArt, HTMLCanvasElement[]>;
  loads.dirty = TAGS.map((_, i) => basket('dirty', i));
  loads.wet = TAGS.map((_, i) => basket('wet', i));
  loads.dry = TAGS.map((_, i) => basket('dry', i));
  loads.bag = TAGS.map((_, i) => bag(i));
  return {
    washer: machine(false),
    dryer: machine(true),
    table: table(),
    chair: chair(),
    coffee: coffee(),
    van: [van(0), van(1)],
    loads,
    hearts: [tinyHeart(0), tinyHeart(1), tinyHeart(2)],
    regulars: CUSTOMERS.map((c) => villager(c)),
    hurry: villager(HURRY),
    granny: villager(GRANNY),
    hero: buildHero(),
    partner: buildPartner(),
    poof: [0, 1, 2, 3].map(poof),
  };
}

export type Art = ReturnType<typeof buildArt>;
