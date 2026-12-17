// Suds Squadron scenery: tileable soapy seas, laundromat islands, the Curbside Laundries detergent
// carrier the squadron launches from and lands on, and drifting clouds. Everything scrolls south
// while the heroes fly north.
import { box, canvas, ctx, cyl, drawText, noise2, Painter, poly, R, Ramp, rng, sphere } from '../../quest/src/gfx';
import { CORAL, CYAN } from '../../fold-rush/src/partner';
import { GLASS } from './art';
import type { IsleTheme, SeaTheme, StageDef } from './stages';

const W = 240;
const H = 320;

export const SEA: Record<SeaTheme, Ramp> = {
  blue: R.water,
  teal: ['#06262a', '#0b3d44', '#11585f', '#1b7779', '#2d9893', '#56bbb0', '#9ae0d2'],
  dusk: ['#140c2e', '#21154a', '#2e2266', '#3c3382', '#51499c', '#6f6ab6', '#a3a2d8'],
  deep: ['#061433', '#0b2150', '#11316e', '#1a468e', '#2a60ad', '#4b83c9', '#8ab4e6'],
  lagoon: ['#0a3a44', '#0f5762', '#167a84', '#2099a0', '#39b9b6', '#6fd6cc', '#b9f1e6'],
  storm: ['#0b1018', '#141c28', '#1e2a3a', '#2b3b4e', '#3d5064', '#58697e', '#8597ab'],
};
const SAND: Ramp = ['#5a4a2a', '#8c7444', '#b89a5e', '#d9be80', '#efdcaa', '#fff3d6'];
const DECK: Ramp = ['#1e2029', '#2b2e38', '#3a3e4a', '#4b505e', '#5f6573', '#7a8190'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Value noise that wraps every `W` x `H` pixels, so the sea tiles seamlessly. */
function vnoise(x: number, y: number, cell: number, seed: number): number {
  const pw = W / cell,
    ph = H / cell;
  const gx = x / cell,
    gy = y / cell;
  const ix = Math.floor(gx),
    iy = Math.floor(gy);
  const fx = gx - ix,
    fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy);
  const v = (a: number, b: number) => noise2(((a % pw) + pw) % pw, ((b % ph) + ph) % ph, seed);
  const top = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * sx;
  const bot = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * sx;
  return top + (bot - top) * sy;
}

function seaTile(ramp: Ramp, seed: number): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const img = g.createImageData(W, H);
  const d = img.data;
  const cols = ramp.map(rgb);
  const put = (x: number, y: number, col: number[]) => {
    x = ((x % W) + W) % W;
    y = ((y % H) + H) % H;
    const i = (y * W + x) * 4;
    d[i] = col[0];
    d[i + 1] = col[1];
    d[i + 2] = col[2];
    d[i + 3] = 255;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = 0.55 * vnoise(x, y, 40, seed) + 0.3 * vnoise(x, y, 16, seed + 1) + 0.15 * vnoise(x, y, 8, seed + 2);
      const f = 1.1 + v * 2.9;
      const base = Math.floor(f);
      const idx = base + (f - base > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0);
      put(x, y, cols[Math.min(ramp.length - 1, idx)]);
    }
  const r = rng(seed * 31 + 7);
  for (let i = 0; i < 110; i++) {
    const x = Math.floor(r() * W),
      y = Math.floor(r() * H),
      len = 3 + Math.floor(r() * 5);
    for (let k = 0; k < len; k++) {
      put(x + k, y, cols[5]);
      if (k > 0 && k < len - 1) put(x + k, y + 1, cols[1]);
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = Math.floor(r() * W),
      y = Math.floor(r() * H);
    const big = r() < 0.4;
    const ring = big
      ? [
          [-1, -2],
          [0, -2],
          [1, -2],
          [-2, -1],
          [2, -1],
          [-2, 0],
          [2, 0],
          [-2, 1],
          [2, 1],
          [-1, 2],
          [0, 2],
          [1, 2],
        ]
      : [
          [0, -1],
          [-1, 0],
          [1, 0],
          [0, 1],
        ];
    for (const [dx, dy] of ring) put(x + dx, y + dy, cols[6]);
    put(x - (big ? 1 : 0), y - (big ? 1 : 0), [255, 255, 255]);
  }
  g.putImageData(img, 0, 0);
  return c;
}

function laundromat(p: Painter, x: number, y: number, w: number, h: number, roof: Ramp, ground: number) {
  p.shape(box(x + 2, y + 2, x + w + 2, y + h + 2, 0.05), R.grass, { clip: ground, edge: false, shift: -2 });
  p.shape(box(x, y, x + w, y + h, (_x, yy) => 0.5 + 0.3 * (1 - (yy - y) / h)), roof);
  p.shape(box(x + 1, y + h * 0.42, x + w - 1, y + h * 0.5, 0.95), roof, { edge: false });
  for (let i = 0; i * 6 + 6 < w; i++) p.shape(sphere(x + 4 + i * 6, y + 4, 2.1, 2.1, 0.3), R.silver);
  p.shape(box(x + 2, y + h - 3, x + w - 2, y + h - 1, 0.7), CYAN, { edge: false });
}

function clothesline(p: Painter, x: number, y: number, len: number, seed: number) {
  const cols = ['#f06b55', '#5d86e8', '#ffe77a', '#ffffff', '#ff8a74', '#66c6b9'];
  for (let k = 0; k <= len; k++) p.px(x + k, y, '#e8e4d8');
  p.px(x, y + 1, '#764822');
  p.px(x + len, y + 1, '#764822');
  for (let k = 2; k < len - 1; k += 4) {
    const c = cols[(k + seed) % cols.length];
    p.px(x + k, y + 1, c);
    p.px(x + k + 1, y + 1, c);
    p.px(x + k, y + 2, c);
    p.px(x + k + 1, y + 2, c);
  }
}

function palm(p: Painter, x: number, y: number) {
  p.shape(sphere(x + 2, y + 2, 4, 4, 0.1), R.grass, { edge: false, shift: -2 });
  p.shape(sphere(x, y, 4.4, 4.4, 0.3, (a) => 1 + 0.32 * Math.sin(a * 5)), R.leaf);
}

function island(theme: IsleTheme, sea: Ramp, seed: number): HTMLCanvasElement {
  const r = rng(seed);
  const w = 92 + Math.floor(r() * 44),
    h = 72 + Math.floor(r() * 34);
  const p = new Painter(w, h);
  const cx = w / 2,
    cy = h / 2;
  const k1 = r() * 10,
    k2 = r() * 10;
  const wob = (k: number) => (a: number) => 1 + 0.12 * Math.sin(a * 3 + k) + 0.07 * Math.sin(a * 7 + k * 2);
  const rx = w / 2 - 2,
    ry = h / 2 - 2;
  p.shape(sphere(cx, cy, rx, ry, 0.7, wob(k1)), sea.slice(3), { edge: false, dither: true });
  p.shape(sphere(cx, cy, rx * 0.84, ry * 0.84, 0.95, wob(k1)), R.white, { edge: false });
  p.shape(sphere(cx, cy, rx * 0.78, ry * 0.78, 0.3, wob(k1)), theme === 'rock' ? R.stone : SAND);
  const innerRamp = theme === 'reef' ? R.enamel : theme === 'rock' ? R.leaf.slice(0, 5) : R.grass;
  const ground = p.shape(sphere(cx - 1, cy - 1, rx * 0.58, ry * 0.58, 0.3, wob(k2)), innerRamp, { dither: true });
  const spot = () => [cx + (r() - 0.5) * rx * 0.8, cy + (r() - 0.5) * ry * 0.7] as const;
  if (theme === 'tropic') {
    const [lx, ly] = spot();
    laundromat(p, Math.round(lx - 10), Math.round(ly - 7), 20, 14, R.brick, ground);
    for (let i = 0; i < 5; i++) {
      const [x, y] = spot();
      if (Math.abs(x - lx) > 12 || Math.abs(y - ly) > 10) palm(p, x, y);
    }
  } else if (theme === 'town') {
    laundromat(p, Math.round(cx - rx * 0.5), Math.round(cy - ry * 0.45), 22, 14, R.roof, ground);
    laundromat(p, Math.round(cx + rx * 0.05), Math.round(cy - ry * 0.1), 18, 12, R.brick, ground);
    clothesline(p, Math.round(cx - rx * 0.45), Math.round(cy + ry * 0.3), 18, seed);
    clothesline(p, Math.round(cx + rx * 0.05), Math.round(cy + ry * 0.4), 14, seed + 2);
    palm(p, cx - rx * 0.1, cy + ry * 0.05);
  } else if (theme === 'harbor') {
    for (let i = 0; i < 2; i++) {
      const dx = cx + (i ? 1 : -1) * rx * 0.55;
      p.shape(box(dx - 2, cy + ry * 0.3, dx + 2, cy + ry * 0.98, 0.6), R.wood);
    }
    laundromat(p, Math.round(cx - 16), Math.round(cy - ry * 0.4), 32, 13, R.slate, ground);
    clothesline(p, Math.round(cx - 12), Math.round(cy + ry * 0.12), 24, seed);
  } else if (theme === 'rock') {
    for (let i = 0; i < 6; i++) {
      const [x, y] = spot();
      p.shape(sphere(x, y, 3 + r() * 4, 3 + r() * 3, 0.25, (a) => 1 + 0.2 * Math.sin(a * 4 + i)), R.stone);
    }
    if (r() < 0.6) {
      const [x, y] = spot();
      laundromat(p, Math.round(x - 8), Math.round(y - 6), 16, 11, R.roof, ground);
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const [x, y] = spot();
      p.shape(sphere(x, y, 2.5 + r() * 2.5, 2.5 + r() * 2.5, 0.35, (a) => 1 + 0.25 * Math.sin(a * 6 + i)), i % 2 ? R.pink : CORAL);
    }
    laundromat(p, Math.round(cx - 8), Math.round(cy - 6), 16, 11, R.teal, ground);
  }
  return p.render(false);
}

/** The Curbside Laundries detergent carrier, bow up. The heroes stand on the deck at `DECK_SPOT` before take-off and after landing. */
export const CARRIER_W = 96;
export const CARRIER_H = 300;
export const DECK_SPOT = 214;
export const DECK_BOW = 40;

function carrier(): HTMLCanvasElement {
  const p = new Painter(CARRIER_W, CARRIER_H);
  p.shape(
    poly(
      [
        [48, 2],
        [70, 30],
        [80, 70],
        [82, 292],
        [14, 292],
        [16, 70],
        [26, 30],
      ],
      (x) => 0.62 - Math.abs(x - 46) * 0.008,
    ),
    R.slate,
  );
  p.shape(box(76, 132, 92, 200, (x) => 0.6 - (x - 76) * 0.01), R.slate);
  const deck = p.shape(
    poly(
      [
        [48, 10],
        [66, 34],
        [74, 72],
        [76, 286],
        [20, 286],
        [22, 72],
        [30, 34],
      ],
      (_x, y) => 0.42 + 0.05 * Math.sin(y * 0.9),
    ),
    DECK,
  );
  for (let y = 44; y < 280; y += 14) p.shape(box(47, y, 49, y + 7, 0.95), R.white, { clip: deck, edge: false });
  p.shape(box(25, 80, 26, 282, 0.8), R.gold, { clip: deck, edge: false });
  p.shape(box(70, 80, 71, 282, 0.8), R.gold, { clip: deck, edge: false });
  for (const [x, y] of [
    [36, 196],
    [58, 196],
    [36, 232],
    [58, 232],
  ]) {
    p.shape(box(x - 3, y, x + 3, y + 1, 0.95), R.white, { clip: deck, edge: false });
    p.shape(box(x - (x < 48 ? 3 : -2), y - 2, x - (x < 48 ? 2 : -3), y + 3, 0.95), R.white, { clip: deck, edge: false });
  }
  p.shape(box(28, 112, 42, 128, 0.25), DECK, { edge: DECK[0] });
  p.shape(box(28, 150, 42, 166, 0.25), DECK, { edge: DECK[0] });
  p.shape(box(76, 140, 91, 190, (_x, y) => 0.85 - (y - 140) * 0.006), R.fire);
  p.shape(cyl(78, 150, 89, 182, 4), CYAN);
  p.shape(sphere(83.5, 166, 3.4, 3.4, 0.6), R.white);
  p.shape(sphere(83.5, 146, 2.2, 2.2, 0.4), GLASS);
  const c = p.render();
  drawText(ctx(c), 'CL', 40, 252, '#ffffff', 8, 'left', null);
  return c;
}

interface Isle {
  img: HTMLCanvasElement;
  x: number;
  y: number;
}
interface Cloud {
  img: HTMLCanvasElement;
  x: number;
  y: number;
  sp: number;
}

const seaCache = new Map<SeaTheme, HTMLCanvasElement>();
const isleCache = new Map<string, HTMLCanvasElement[]>();
let carrierImg: HTMLCanvasElement | null = null;

export class Scenery {
  sea: HTMLCanvasElement;
  isleImgs: HTMLCanvasElement[] = [];
  carrier: HTMLCanvasElement;
  seaY = 0;
  speed = 24;
  isles: Isle[] = [];
  clouds: Cloud[] = [];
  /** Screen y of the carrier's bow, or null when it is off screen. */
  carrierY: number | null = null;
  islesOn = true;
  private nextIsle = 3;
  private nextCloud = 2;
  private isleIdx = 0;

  constructor(
    private cloudImgs: HTMLCanvasElement[],
    stage: StageDef,
  ) {
    this.sea = this.setStage(stage);
    if (!carrierImg) carrierImg = carrier();
    this.carrier = carrierImg;
  }

  setStage(s: StageDef): HTMLCanvasElement {
    let sea = seaCache.get(s.sea);
    if (!sea) {
      sea = seaTile(SEA[s.sea], 11 + s.name.length);
      seaCache.set(s.sea, sea);
    }
    const key = s.isle + s.sea;
    let isles = isleCache.get(key);
    if (!isles) {
      isles = [0, 1, 2].map((i) => island(s.isle, SEA[s.sea], 101 + i * 53 + s.name.length * 7));
      isleCache.set(key, isles);
    }
    this.sea = sea;
    this.isleImgs = isles;
    this.isles = [];
    this.clouds = [];
    this.nextIsle = 4;
    this.nextCloud = 1;
    this.seaY = 0;
    return sea;
  }

  update(dt: number) {
    const dy = this.speed * dt;
    this.seaY = (this.seaY + dy) % H;
    for (const i of this.isles) i.y += dy;
    this.isles = this.isles.filter((i) => i.y < H + 10);
    for (const c of this.clouds) c.y += c.sp * dt;
    this.clouds = this.clouds.filter((c) => c.y < H + 10);
    if (this.islesOn) {
      this.nextIsle -= dt;
      if (this.nextIsle <= 0) {
        const img = this.isleImgs[this.isleIdx++ % this.isleImgs.length];
        const left = this.isleIdx % 2 === 0;
        this.isles.push({ img, x: left ? -20 + Math.random() * 70 : W - img.width + 20 - Math.random() * 70, y: -img.height });
        this.nextIsle = 7 + Math.random() * 7;
      }
    }
    this.nextCloud -= dt;
    if (this.nextCloud <= 0) {
      const img = this.cloudImgs[Math.floor(Math.random() * this.cloudImgs.length)];
      this.clouds.push({ img, x: -30 + Math.random() * (W - 20), y: -img.height, sp: this.speed * 2.4 });
      this.nextCloud = 5 + Math.random() * 6;
    }
  }

  drawBase(g: CanvasRenderingContext2D, t: number) {
    const y = Math.floor(this.seaY);
    g.drawImage(this.sea, 0, y - H);
    g.drawImage(this.sea, 0, y);
    for (const i of this.isles) g.drawImage(i.img, Math.round(i.x), Math.round(i.y));
    if (this.carrierY !== null) {
      const cx = Math.round(W / 2 - CARRIER_W / 2),
        cy = Math.round(this.carrierY);
      const stern = cy + CARRIER_H - 8;
      for (let k = 0; k < 34; k++) {
        const yy = stern + k * 4;
        if (yy > H) break;
        const spread = 18 + k * 1.3 + Math.sin(t * 6 + k) * 1.5;
        g.fillStyle = `rgba(240,250,255,${0.75 - k * 0.02})`;
        g.fillRect(Math.round(W / 2 - spread), yy, 3 + (k % 3), 2);
        g.fillRect(Math.round(W / 2 + spread - 3), yy, 3 + ((k + 1) % 3), 2);
        if (k < 10) g.fillRect(Math.round(W / 2 - 8 + Math.sin(t * 9 + k) * 4), yy, 16 - k, 2);
      }
      g.drawImage(this.carrier, cx, cy);
    }
  }

  drawClouds(g: CanvasRenderingContext2D) {
    g.globalAlpha = 0.42;
    for (const c of this.clouds) g.drawImage(c.img, Math.round(c.x), Math.round(c.y));
    g.globalAlpha = 1;
  }
}
