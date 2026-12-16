// Fold Stack art: every garment cell, the basket, bags and props are painted in code with the
// Quest shaded painter, so the cast and lighting match the other Captain Laundry games.
import { box, canvas, ctx, cyl, noise2, Painter, poly, R, Ramp, sphere } from '../../quest/src/gfx';
import { buildHero } from '../../quest/src/hero';
import { poof, washerProp } from '../../quest/src/props';
import { buildPartner, CORAL } from '../../fold-rush/src/partner';
import { PieceId, PIECES } from './pieces';

const DENIM: Ramp = ['#0b1438', '#1a2e6a', '#26428f', '#3a5bb0', '#5a7cc8', '#86a3de'];
const ORANGE: Ramp = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c', '#ffd99a'];
const CANVAS_BAG: Ramp = ['#5e5446', '#8f8270', '#b9ab94', '#d9ccb3', '#f1e7d2', '#fffaf0'];
const RUBBER: Ramp = ['#101219', '#1f222e', '#323646', '#4b5064'];

export const RAMPS: Record<PieceId, Ramp> = {
  towel: R.teal,
  jeans: DENIM,
  shirt: CORAL,
  sockG: R.grass,
  sockP: R.pink,
  hoodie: ORANGE,
  sweater: R.purple.slice(1),
};
/** Bright UI accent per garment, for particles and the ghost outline. */
export const ACCENT: Record<PieceId, string> = {
  towel: '#66c6b9',
  jeans: '#5a7cc8',
  shirt: '#ff8a74',
  sockG: '#83cc63',
  sockP: '#f58fb7',
  hoodie: '#ffb25c',
  sweater: '#b27ff0',
};

/** One cell of fabric. `detail` adds the garment's signature mark (collar, waistband, hood...). */
function cell(id: PieceId, s: number, detail: boolean): HTMLCanvasElement {
  const p = new Painter(s, s);
  const r = RAMPS[id];
  const k = s / 16;
  const base = p.shape(cyl(0, 0, s, s, 0, 0.32, -0.35), r, { edge: false });
  const over = (f: (x: number, y: number) => number | null, ramp: Ramp = r) => p.shape(f, ramp, { edge: false, clip: base });
  switch (id) {
    case 'towel': {
      over((x, y) => (noise2(Math.floor(x), Math.floor(y), 3) > 0.72 ? 0.85 : null));
      over((x, y) => (y > 4 * k && y < 6 * k ? 0.95 : y > 10 * k && y < 12 * k ? 0.95 : null), R.white);
      break;
    }
    case 'jeans': {
      over((x, y) => ((Math.floor(x) + Math.floor(y)) % 3 === 0 ? 0.35 : null));
      over((x, y) => ((y > 1.5 * k && y < 2.5 * k) || (y > 13.5 * k && y < 14.5 * k) ? (Math.floor(x / (2 * k)) % 2 ? 0.8 : null) : null), ORANGE);
      if (detail) {
        over((x, y) => (y < 4 * k ? 0.7 : null));
        over((x, y) => (Math.hypot(x - 8 * k, y - 2 * k) < 1.4 * k ? 0.9 : null), R.gold);
      }
      break;
    }
    case 'shirt': {
      over((x, y) => (Math.floor(y / (2 * k)) % 2 ? 0.72 : null));
      if (detail) {
        over((x, y) => (y < 7 * k - Math.abs(x - 8 * k) * 0.9 && y < 6 * k ? 0.2 : null));
        over((x, y) => (Math.hypot(x - 8 * k, y - 10 * k) < 1.2 * k ? 0.95 : null), R.white);
      }
      break;
    }
    case 'sockG':
    case 'sockP': {
      over((x, y) => (Math.floor(x / (2 * k)) % 2 ? 0.4 : null));
      over((x, y) => (y > 6 * k && y < 9 * k ? 0.95 : null), R.white);
      if (detail) over((x, y) => (Math.hypot(x - 8 * k, y - 12 * k) < 5 * k ? 0.2 : null));
      break;
    }
    case 'hoodie': {
      over((x, y) => (noise2(Math.floor(x), Math.floor(y), 9) > 0.8 ? 0.35 : null));
      if (detail) {
        over((x, y) => (Math.hypot(x - 8 * k, y - 2 * k) < 6.5 * k ? 0.18 : null));
        over((x, y) => ((Math.abs(x - 5 * k) < 0.6 * k || Math.abs(x - 11 * k) < 0.6 * k) && y > 6 * k && y < 13 * k ? 0.98 : null), R.white);
      } else over((x, y) => (y > 9 * k && y < 14 * k && x > 3 * k && x < 13 * k ? 0.42 : null));
      break;
    }
    case 'sweater': {
      over((x, y) => {
        const cx = (Math.floor(x / (8 * k)) + 0.5) * 8 * k;
        const w = Math.sin((y / k) * 0.8) * 1.6 * k;
        return Math.abs(x - cx - w) < 1 * k || Math.abs(x - cx + w) < 1 * k ? 0.92 : null;
      });
      if (detail) over((x, y) => (y < 3 * k ? 0.2 : null));
      break;
    }
  }
  return p.render(false);
}

export type CellSet = Record<PieceId, { plain: HTMLCanvasElement; detail: HTMLCanvasElement }>;
function cells(s: number): CellSet {
  const o = {} as CellSet;
  for (const id of PIECES) o[id] = { plain: cell(id, s, false), detail: cell(id, s, true) };
  return o;
}

// ---------------------------------------------------------------- basket, bag, van
/** Wicker side strip, tiled down the basket walls. */
function wicker(w: number, h: number): HTMLCanvasElement {
  const p = new Painter(w, h);
  const b = p.shape(cyl(0, 0, w, h, 1, 0.3, 0), R.wicker);
  for (let y = 0; y < h; y += 4) p.shape(box(0, y, w, y + 1, 0.15), R.wicker, { clip: b, edge: false });
  for (let y = 0; y < h; y += 8) p.shape(box(w / 2 - 1, y + 1, w / 2 + 1, y + 4, 0.75), R.wicker, { clip: b, edge: false });
  return p.render(false);
}

function rim(w: number): HTMLCanvasElement {
  const p = new Painter(w, 10);
  p.shape(cyl(0, 1, w - 1, 9, 4, 0.45, -0.6), R.wicker, { shift: 1 });
  for (let x = 6; x < w - 4; x += 10) p.shape(box(x, 2, x + 1, 8, 0.2), R.wicker, { edge: false });
  return p.render();
}

function bag(f: number): HTMLCanvasElement {
  return P(20, 22, (p) => {
    const body = p.shape(sphere(10, 14.5, 8.5, 7, 0.3, (a) => 1 + 0.04 * Math.sin(a * 6 + f)), CANVAS_BAG);
    p.shape(box(1, 14, 19, 17, 0.75), R.teal, { clip: body, edge: false });
    p.shape(box(1, 15, 19, 15.8, 0.95), R.white, { clip: body, edge: false });
    p.shape(poly([[7, 8], [13, 8], [15, 1], [11, 3], [9, 3], [5, 1]], (x) => 0.45 + (x - 5) * 0.04), CANVAS_BAG);
    p.shape(cyl(6.5, 6.5, 13.5, 8.5, 1, 0.4), R.red);
    p.px(5, 11, '#ffffff');
    p.px(6, 10, '#ffffff');
  });
}

export function van(f: number): HTMLCanvasElement {
  return P(56, 30, (p) => {
    p.shape(cyl(1, 2, 42, 24, 3, 0.3, -0.1), R.navy);
    p.shape(poly([[40, 7], [48, 9], [55, 17], [55, 24], [40, 24]], (x, y) => 0.6 - y * 0.01), R.navy);
    p.shape(poly([[42, 10], [48, 11], [52, 17], [42, 17]], () => 0.7), ['#123a72', '#4ea4e0', '#8acdf2', '#d6f1ff']);
    p.shape(box(1, 18, 55, 19.5, 0.7), R.gold, { edge: false });
    p.shape(sphere(20, 11, 5, 5, 0.4), R.silver);
    p.shape(sphere(20, 11, 3.2, 3.2, 0.5), ['#0b1438', '#1c3488', '#3d66d1', '#8acdf2'], { edge: R.silver[1] });
    for (const wx of [12, 46]) {
      p.shape(sphere(wx, 25, 4.5, 4.5, 0.3), RUBBER);
      p.shape(sphere(wx, 25, 1.8, 1.8, 0.4), R.silver);
      p.px(wx + (f % 2 ? 1 : -1), 23.5, R.silver[0]);
    }
  });
}

function P(w: number, h: number, f: (p: Painter) => void) {
  const p = new Painter(w, h);
  f(p);
  return p.render();
}

export function background(W: number, H: number): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#16204a');
  grad.addColorStop(1, '#0b1030');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 0 : 16; x < W; x += 32) g.fillRect(x, y, 16, 16);
  const w = washerProp(false),
    d = washerProp(true);
  for (let x = -6, i = 0; x < W; x += 26, i++) g.drawImage(i % 3 === 2 ? d : w, x, H - 34);
  g.fillStyle = 'rgba(11,16,48,0.55)';
  g.fillRect(0, H - 34, W, 34);
  return c;
}

export function buildArt() {
  const hero = buildHero();
  const partner = buildPartner();
  return {
    cell: cells(16),
    mini: cells(10),
    wicker: wicker(8, 64),
    rim: rim(180),
    bag: [0, 1, 2, 3].map(bag),
    van: [van(0), van(1)],
    hero,
    partner,
    poof: [0, 1, 2, 3].map(poof),
  };
}

export type Art = ReturnType<typeof buildArt>;
