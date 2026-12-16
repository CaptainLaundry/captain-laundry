// Suds Squadron art, painted in code with the quest's shaded painter: Captain Laundry's twin-boom
// Suds Fighter, Ironing Girl's steam-iron wingman planes (red hair, silver visor band, coral and
// cyan livery, per DESIGN.md), the dirty-laundry air force, the six bosses, shots, pickups and
// explosions. Planes are drawn from above, nose up for the heroes and nose down for the enemies.
import { box, canvas, ctx, cyl, cylH, INK, Painter, poly, R, Ramp, Shader, ShapeOpts, silhouette, sphere } from '../../quest/src/gfx';
import { buildHero, HeroFrames } from '../../quest/src/hero';
import { buildPartner, CORAL, CYAN, HAIR, PartnerFrames, STEAM } from '../../fold-rush/src/partner';
import type { BossKind } from './stages';

export const STAIN: Ramp = ['#1c1108', '#352010', '#55361a', '#775024', '#9c6c33', '#c2934f', '#e2bd7c'];
export const GLASS: Ramp = ['#0b3a4a', '#16607a', '#2a8fb0', '#5cc2dc', '#a6e6f2', '#e8fbff'];
const SHOT_RED: Ramp = ['#4a0618', '#93122f', '#d8264a', '#ff5f78', '#ffb0bc', '#fff0f2'];
const GREEN: Ramp = ['#0d3317', '#17592a', '#22803a', '#35a64d', '#5cc96a', '#9ce79c'];

export type PickKind = 'wing' | 'spread' | 'heavy' | 'roll' | 'bleach' | 'life';
export type EnemyKind = 'stain' | 'cling' | 'red';

/** Rotates every shape about a point, so one painter routine draws all 16 headings. */
type Xf = (f: Shader) => Shader;

class RotPainter {
  private c: number;
  private s: number;
  private xf: Xf;
  constructor(
    public p: Painter,
    private cx: number,
    private cy: number,
    a: number,
  ) {
    this.c = Math.cos(a);
    this.s = Math.sin(a);
    const { c, s } = this;
    this.xf = (f) => (x, y) => {
      const dx = x - cx,
        dy = y - cy;
      return f(cx + dx * c + dy * s, cy - dx * s + dy * c);
    };
  }
  shape(f: Shader, ramp: Ramp, o?: ShapeOpts) {
    return this.p.shape(this.xf(f), ramp, o);
  }
  px(x: number, y: number, col: string) {
    const dx = x + 0.5 - this.cx,
      dy = y + 0.5 - this.cy;
    this.p.px(this.cx + dx * this.c - dy * this.s - 0.5, this.cy + dx * this.s + dy * this.c - 0.5, col);
  }
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Darker streaks that follow the hair flow, as on Ironing Girl's walking sprite. */
function strands(f: Shader): Shader {
  return (x, y) => {
    const v = f(x, y);
    if (v === null) return null;
    return v - (Math.sin(x * 2.1 + y * 0.5) > 0.7 ? 0.15 : 0);
  };
}

function addProps(src: HTMLCanvasElement, pts: [number, number][], f: number): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const g = ctx(c);
  g.drawImage(src, 0, 0);
  for (const [x, y] of pts) {
    g.fillStyle = 'rgba(236,242,252,0.85)';
    if (f === 0) g.fillRect(Math.round(x - 4), y, 9, 1);
    else {
      g.fillRect(Math.round(x - 3), y - 1, 2, 1);
      g.fillRect(Math.round(x - 1), y, 3, 1);
      g.fillRect(Math.round(x + 2), y + 1, 2, 1);
    }
  }
  return c;
}

// ---------------------------------------------------------------------------------------------
// Captain Laundry's Suds Fighter: twin booms with red cowls, navy wings with red tips, a silver
// nacelle with a washer-porthole nose and a bubble canopy showing his chrome helmet and red cape.
// ---------------------------------------------------------------------------------------------
export const FW = 34;
export const FH = 30;

function paintFighter(bank: number, under: boolean): { img: HTMLCanvasElement; props: [number, number][] } {
  const p = new Painter(FW, FH);
  const cx = 17 + bank * 0.45;
  const foreL = Math.max(0, -bank),
    foreR = Math.max(0, bank);
  const bL = cx - 7 + foreL * 0.9,
    bR = cx + 7 - foreR * 0.9;
  const sh = under ? -1 : 0;
  p.shape(cylH(bL - 1.5, 23.5, bR + 1.5, 26.5, 1.5), R.navy, { shift: sh });
  const wing = (side: -1 | 1, fore: number) => {
    const span = 15.5 - fore * 2.6;
    const tip = cx + side * span;
    const id = p.shape(
      poly(
        [
          [cx, 11.4],
          [tip - side * 2.6, 12],
          [tip, 13.8],
          [tip - side * 0.8, 16.6],
          [cx, 17.6],
        ],
        (x, y) => 0.8 - (y - 11.4) * 0.07 - Math.abs(x - cx) * 0.006,
      ),
      R.navy,
      { shift: sh - (fore > 0 ? 1 : 0) },
    );
    const a = tip - side * 3.2;
    p.shape(box(Math.min(tip, a), 11, Math.max(tip, a), 18, (_x, y) => 0.75 - (y - 11) * 0.06), R.red, { clip: id, edge: false, shift: sh });
  };
  wing(-1, foreL);
  wing(1, foreR);
  for (const [bx, fore] of [
    [bL, foreL],
    [bR, foreR],
  ]) {
    p.shape(cyl(bx - 2, 6, bx + 2, 26, 2), R.silver, { shift: sh - (fore > 0 ? 1 : 0) });
    p.shape(cyl(bx - 2.4, 4.4, bx + 2.4, 10.5, 2.2), R.red, { shift: sh });
    p.shape(box(bx - 0.6, 22, bx + 0.6, 28.6, 0.65), R.red, { shift: sh });
  }
  const nac = p.shape(cyl(cx - 3.2, 3.4, cx + 3.2, 22, 3), R.silver, { shift: sh });
  if (!under) {
    p.shape(box(cx - 3.2, 19, cx + 3.2, 20.4, 0.7), R.gold, { clip: nac, edge: false });
    p.shape(box(cx - 1.2, 15.4, cx + 1.2, 19, (_x, y) => 0.78 - (y - 15.4) * 0.06), R.red, { clip: nac, edge: false });
    p.shape(sphere(cx, 6.2, 2.8, 2.8, 0.3), R.silver);
    p.shape(sphere(cx, 6.2, 1.8, 1.8, 0.55), GLASS, { edge: false });
    p.shape(sphere(cx, 12.2, 2.5, 3.4, 0.45), GLASS);
    p.shape(sphere(cx, 12.6, 1.7, 1.8, 0.3), R.silver, { edge: false });
  } else {
    p.shape(box(cx - 3.2, 9, cx + 3.2, 10.6, 0.6), R.gold, { clip: nac, edge: false });
    p.shape(sphere(cx, 15, 1.8, 1.8, 0.45), CYAN, { clip: nac });
  }
  return {
    img: p.render(),
    props: [
      [bL, 3],
      [bR, 3],
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// Ironing Girl's Steam-Iron Wingman: a pointed silver soleplate, a coral shell with a cyan centre
// stripe, a silver iron handle at the tail and an open cockpit so her red hair, silver visor band
// and ponytail read at sprite size.
// ---------------------------------------------------------------------------------------------
export const WW = 26;
export const WH = 24;

function paintWingman(bank: number, under: boolean): HTMLCanvasElement {
  const p = new Painter(WW, WH);
  const cx = 13 + bank * 0.4;
  const sh = under ? -1 : 0;
  const wing = (side: -1 | 1, fore: number) => {
    const span = 12 - fore * 2.4;
    const tip = cx + side * span;
    const id = p.shape(
      poly(
        [
          [cx, 10.4],
          [tip - side * 2, 11.4],
          [tip, 13],
          [tip - side * 0.5, 15.6],
          [cx, 16.6],
        ],
        (x, y) => 0.82 - (y - 10.4) * 0.07 - Math.abs(x - cx) * 0.008,
      ),
      CORAL,
      { shift: sh - (fore > 0 ? 1 : 0) },
    );
    const a = tip - side * 2.8;
    p.shape(box(Math.min(tip, a), 10, Math.max(tip, a), 17, 0.75), CYAN, { clip: id, edge: false, shift: sh });
  };
  wing(-1, Math.max(0, -bank));
  wing(1, Math.max(0, bank));
  p.shape(
    poly(
      [
        [cx, 0.6],
        [cx + 5.6, 9.5],
        [cx + 6.2, 19.6],
        [cx - 6.2, 19.6],
        [cx - 5.6, 9.5],
      ],
      (x, y) => 0.86 - y * 0.012 - (x - cx + 3) * 0.025,
    ),
    R.silver,
    { shift: sh },
  );
  const shell = p.shape(
    poly(
      [
        [cx, 2.2],
        [cx + 4.8, 9.8],
        [cx + 5.3, 18.8],
        [cx - 5.3, 18.8],
        [cx - 4.8, 9.8],
      ],
      (x, y) => 0.8 - (y - 3) * 0.018 - (x - cx) * 0.03,
    ),
    CORAL,
    { shift: sh },
  );
  p.shape(box(cx - 0.8, 3.4, cx + 0.8, 18, 0.72), CYAN, { clip: shell, edge: false });
  p.shape(cyl(cx - 3.2, 17.4, cx + 3.2, 22.6, 2), R.silver, { shift: sh });
  p.shape(box(cx - 1.6, 19.2, cx + 1.6, 20.6, 0.05), R.silver, { edge: false });
  if (!under) {
    p.shape(sphere(cx, 11.2, 3.8, 4, 0.2), CYAN, { edge: false, shift: -3 });
    p.shape(strands(sphere(cx - bank * 0.5, 15.8, 1.7, 3.2, 0.45)), HAIR, { shift: 1 });
    p.shape(strands(sphere(cx - bank * 0.9, 18.6, 1.2, 1.6, 0.45)), HAIR);
    const hair = p.shape(strands(sphere(cx, 11.2, 3.3, 3.3, 0.5)), HAIR, { shift: 1, edge: HAIR[1] });
    p.shape(box(cx - 3.4, 8.8, cx + 3.4, 9.7, (x) => 0.6 + 0.35 * (1 - Math.abs(x - cx + 1) / 3)), R.silver, { clip: hair, edge: false });
    p.px(cx, 8.4, R.gold[3]);
    p.px(cx, 9.1, '#4fdae6');
    p.shape(box(cx - 1.8, 6.4, cx + 1.8, 7.3, 0.85), GLASS, { edge: false });
  }
  return p.render();
}

// ---------------------------------------------------------------------------------------------
// The dirty-laundry air force
// ---------------------------------------------------------------------------------------------
const ES = 20;

/** Stain Fighter: a muddy dive-bomber with splattered wings. */
function stainFighter(rp: RotPainter) {
  rp.shape(sphere(10, 8, 9.2, 3.8, 0.25, (a) => 1 + 0.15 * Math.sin(a * 5 + 1) + 0.06 * Math.sin(a * 11)), STAIN, { dither: true });
  rp.shape(cylH(5.5, 1.4, 14.5, 4.2, 1.2), STAIN, { shift: -1 });
  rp.shape(cyl(7.8, 1, 12.2, 17.6, 2.2), STAIN, { shift: 1 });
  rp.shape(sphere(10, 16.4, 2.4, 2.1, 0.3), R.brick);
  rp.shape(sphere(10, 10, 1.5, 2.2, 0.5), SHOT_RED);
  for (const [x, y] of [
    [3, 8],
    [5, 6],
    [15, 7],
    [16, 9],
    [13, 5],
  ])
    rp.px(x, y, STAIN[1]);
}

/** Static Cling Interceptor (purple, crackling yellow trim) and the red-squadron variant. */
function clingFighter(rp: RotPainter, red: boolean) {
  const body = red ? R.red : R.purple;
  const trim = red ? R.gold : R.zap;
  const wing = rp.shape(
    poly(
      [
        [8.6, 15.5],
        [11.4, 15.5],
        [19.6, 6.4],
        [19.2, 3.2],
        [11.4, 7.6],
        [8.6, 7.6],
        [0.8, 3.2],
        [0.4, 6.4],
      ],
      (x, y) => 0.72 - Math.abs(x - 10) * 0.018 + (15 - y) * 0.012,
    ),
    body,
  );
  rp.shape((x, y) => (y > 4.6 && y < 9.5 && Math.abs(((x + y * 0.8) % 3.2) - 1.6) < 0.55 ? 0.85 : null), trim, { clip: wing, edge: false });
  rp.shape(cyl(8, 0.8, 12, 17.6, 2), red ? R.silver : R.lint, { shift: red ? 0 : -1 });
  rp.shape(poly([[10, 0.6], [13.4, 2.6], [6.6, 2.6]], () => 0.6), body, { shift: -1 });
  rp.shape(sphere(10, 12.2, 1.4, 1.9, 0.5), GLASS);
}

function rotations(paint: (rp: RotPainter) => void): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let i = 0; i < 16; i++) {
    const p = new Painter(ES, ES);
    paint(new RotPainter(p, ES / 2, ES / 2, (i * Math.PI * 2) / 16));
    out.push(p.render());
  }
  return out;
}

/** Heavy Lint Cruiser: a fuzzy lint-grey bomber with two engines and a belly gunner. */
function cruiser(): HTMLCanvasElement {
  const p = new Painter(48, 40);
  const fuzz = (k: number) => (a: number) => 1 + 0.05 * Math.sin(a * 17 + k) + 0.04 * Math.sin(a * 29 + k * 2);
  p.shape(sphere(24, 18, 23, 5.6, 0.25, fuzz(1)), R.lint, { dither: true });
  p.shape(sphere(24, 4.6, 11, 3.2, 0.25, fuzz(2)), R.lint, { shift: -1 });
  for (const ex of [12.5, 35.5]) {
    p.shape(cyl(ex - 3, 9, ex + 3, 27, 2.5), R.lint, { shift: -1 });
    p.shape(cyl(ex - 3.4, 23, ex + 3.4, 28.4, 2.4), R.purple);
  }
  p.shape(cyl(19, 1, 29, 35, 5), R.lint, { dither: true });
  p.shape(sphere(24, 32, 4.6, 4, 0.5), GLASS, { shift: -1 });
  p.shape(sphere(24, 17, 3.2, 3.2, 0.3), R.stone);
  for (const [x, y] of [
    [8, 15],
    [40, 16],
    [22, 8],
    [27, 26],
    [16, 21],
    [33, 20],
  ])
    p.px(x, y, R.lint[5]);
  return addProps(
    p.render(),
    [
      [12.5, 30],
      [35.5, 30],
    ],
    0,
  );
}

// ---------------------------------------------------------------------------------------------
// Bosses
// ---------------------------------------------------------------------------------------------
export interface BossArt {
  img: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  w: number;
  h: number;
  turrets: [number, number][];
  core: [number, number, number];
  /** Half-size of the body for crash and shot blocking, as an ellipse. */
  body: [number, number];
}

function bossLeviathan(): Omit<BossArt, 'img' | 'flash'> & { p: Painter } {
  const w = 156,
    h = 88;
  const p = new Painter(w, h);
  const fuzz = (k: number) => (a: number) => 1 + 0.03 * Math.sin(a * 23 + k) + 0.02 * Math.sin(a * 41 + k);
  p.shape(sphere(78, 8, 28, 6, 0.25, fuzz(1)), R.lint, { shift: -1, dither: true });
  p.shape(sphere(78, 38, 76, 10, 0.25, fuzz(2)), R.lint, { dither: true });
  for (const ex of [26, 52, 104, 130]) {
    p.shape(cyl(ex - 4, 26, ex + 4, 56, 3), R.lint, { shift: -1 });
    p.shape(cyl(ex - 4.6, 50, ex + 4.6, 58, 3), R.purple);
  }
  p.shape(cyl(67, 2, 89, 82, 10), R.lint, { dither: true });
  p.shape(sphere(78, 72, 9, 9, 0.4), R.purple, { shift: -1 });
  p.shape(sphere(78, 72, 6, 6, 0.55), SHOT_RED);
  for (let i = 0; i < 30; i++) p.px(10 + ((i * 37) % 136), 30 + ((i * 13) % 18), R.lint[5]);
  return { p, w, h, turrets: [[40, 38], [116, 38]], core: [78, 72, 9], body: [74, 22] };
}

function bossDryer(): Omit<BossArt, 'img' | 'flash'> & { p: Painter } {
  const w = 150,
    h = 104;
  const p = new Painter(w, h);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? 2 : 148,
      x1 = s < 0 ? 44 : 106;
    p.shape(
      poly(
        [
          [x0, 32],
          [x1, 22],
          [x1, 84],
          [x0, 74],
        ],
        (x, y) => 0.65 - (y - 22) * 0.004 - Math.abs(x - 75) * 0.002,
      ),
      R.slate,
    );
  }
  p.shape(sphere(75, 54, 46, 46, 0.22), R.enamel);
  p.shape(box(44, 6, 106, 18, (_x, y) => 0.8 - (y - 6) * 0.03), R.silver);
  for (const kx of [54, 66, 96]) p.shape(sphere(kx, 12, 3, 3, 0.3), kx === 96 ? R.red : R.slate);
  p.shape(box(76, 9, 90, 15, 0.2), GLASS, { edge: false });
  p.shape(sphere(75, 56, 32, 32, 0.25), R.silver);
  p.shape(sphere(75, 56, 23, 23, 0.15), GLASS, { shift: -3 });
  for (const [x, y] of [
    [12, 52],
    [138, 52],
    [24, 32],
    [126, 32],
  ])
    p.px(x, y, R.slate[6]);
  return { p, w, h, turrets: [[20, 40], [130, 40], [20, 68], [130, 68]], core: [75, 56, 22], body: [60, 40] };
}

function bossZeppelin(): Omit<BossArt, 'img' | 'flash'> & { p: Painter } {
  const w = 128,
    h = 128;
  const p = new Painter(w, h);
  p.shape(poly([[64, 0], [74, 20], [54, 20]], () => 0.6), R.purple, { shift: -1 });
  for (const s of [-1, 1])
    p.shape(
      poly(
        [
          [64 + s * 26, 10],
          [64 + s * 50, 2],
          [64 + s * 46, 26],
          [64 + s * 26, 30],
        ],
        () => 0.55,
      ),
      R.purple,
      { shift: -1 },
    );
  const env = p.shape(sphere(64, 62, 44, 58, 0.22), R.purple, { dither: true });
  p.shape((x) => (Math.abs(((x - 64) % 16) + (x < 64 ? 16 : 0) - 8) > 7.2 ? 0.35 : null), R.purple, { clip: env, edge: false });
  p.shape((x, y) => (Math.abs(y - 62 - 4 * Math.sin(x * 0.5)) < 1.6 ? 0.9 : null), R.zap, { clip: env, edge: false });
  p.shape((x, y) => (Math.abs(y - 90 - 4 * Math.sin(x * 0.5 + 1)) < 1.4 ? 0.9 : null), R.zap, { clip: env, edge: false });
  p.shape(cyl(52, 92, 76, 120, 7), R.silver);
  p.shape(sphere(64, 112, 8, 7, 0.5), GLASS, { shift: -1 });
  return { p, w, h, turrets: [[64, 30], [34, 70], [94, 70]], core: [64, 110, 9], body: [42, 54] };
}

function bossHamper(): Omit<BossArt, 'img' | 'flash'> & { p: Painter } {
  const w = 152,
    h = 100;
  const p = new Painter(w, h);
  for (const ex of [12, 140]) {
    p.shape(cyl(ex - 9, 26, ex + 9, 82, 8), R.silver);
    p.shape(cyl(ex - 9.6, 74, ex + 9.6, 86, 6), R.red);
  }
  const basket = p.shape(cyl(22, 8, 130, 94, 16), R.wicker);
  p.shape((x, y) => ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? 0.42 : null), R.wicker, { clip: basket, edge: false });
  p.shape(cyl(22, 8, 130, 15, 6, 0.3, -0.6), R.wood);
  p.shape(sphere(76, 52, 38, 28, 0.15), R.wood, { shift: -3 });
  const blobs: [number, number, Ramp][] = [
    [56, 44, R.pink],
    [92, 40, R.navy],
    [70, 64, R.yellow],
    [98, 62, R.teal],
    [54, 62, R.white],
  ];
  for (const [x, y, rmp] of blobs) p.shape(sphere(x, y, 9, 7, 0.3, (a) => 1 + 0.15 * Math.sin(a * 4 + x)), rmp);
  p.shape(sphere(76, 52, 13, 12, 0.3, (a) => 1 + 0.1 * Math.sin(a * 6)), STAIN, { dither: true });
  p.shape(sphere(76, 53, 6, 6, 0.55), SHOT_RED);
  return { p, w, h, turrets: [[36, 24], [116, 24], [36, 82], [116, 82]], core: [76, 53, 12], body: [62, 44] };
}

function bossBleach(): Omit<BossArt, 'img' | 'flash'> & { p: Painter } {
  const w = 176,
    h = 92;
  const p = new Painter(w, h);
  const wing = p.shape(
    poly(
      [
        [88, 88],
        [174, 32],
        [170, 18],
        [88, 42],
        [6, 18],
        [2, 32],
      ],
      (x, y) => 0.75 - Math.abs(x - 88) * 0.002 - (y - 18) * 0.004,
    ),
    R.enamel,
  );
  p.shape((x, y) => (Math.abs(y - (42 + Math.abs(x - 88) * -0.29) - 14) < 1.8 ? 0.8 : null), CYAN, { clip: wing, edge: false });
  for (const ex of [28, 56, 120, 148]) p.shape(cyl(ex - 4, 18, ex + 4, 38, 3), R.silver, { shift: -1 });
  p.shape(cyl(70, 6, 106, 74, 10), R.enamel);
  p.shape(cyl(80, 0, 96, 10, 3), R.red);
  p.shape(box(74, 30, 102, 48, 0.55), R.navy, { edge: false });
  p.shape(sphere(88, 58, 10, 9, 0.4), R.navy, { shift: -1 });
  p.shape(sphere(88, 58, 6, 6, 0.55), SHOT_RED);
  return { p, w, h, turrets: [[30, 30], [146, 30], [58, 42], [118, 42], [88, 80]], core: [88, 58, 10], body: [80, 26] };
}

function bossMegaStain(): Omit<BossArt, 'img' | 'flash'> & { p: Painter } {
  const w = 176,
    h = 124;
  const p = new Painter(w, h);
  for (const [x, y, r] of [
    [30, 104, 7],
    [60, 114, 6],
    [122, 112, 7],
    [150, 100, 6],
    [88, 118, 5],
  ])
    p.shape(sphere(x, y, r, r * 1.3, 0.25), STAIN);
  p.shape(sphere(88, 60, 84, 56, 0.2, (a) => 1 + 0.08 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + 1)), STAIN, { dither: true });
  for (const s of [-1, 1]) {
    p.shape(
      poly(
        [
          [88 + s * 30, 30],
          [88 + s * 70, 34],
          [88 + s * 74, 60],
          [88 + s * 34, 56],
        ],
        (x) => 0.6 - Math.abs(x - 88) * 0.003,
      ),
      R.purple,
    );
  }
  p.shape(sphere(88, 70, 22, 20, 0.3), R.purple, { shift: -1 });
  p.shape(sphere(88, 70, 15, 15, 0.45), SHOT_RED);
  p.shape(sphere(88, 70, 5, 7, 0.2), STAIN, { shift: -2, edge: false });
  return { p, w, h, turrets: [[34, 46], [142, 46], [52, 92], [124, 92], [66, 22], [110, 22]], core: [88, 70, 15], body: [80, 52] };
}

function buildBoss(kind: BossKind): BossArt {
  const make = { leviathan: bossLeviathan, dryer: bossDryer, zeppelin: bossZeppelin, hamper: bossHamper, bleach: bossBleach, megastain: bossMegaStain }[kind];
  const { p, ...rest } = make();
  const img = p.render();
  return { ...rest, img, flash: silhouette(img, '#ffffff') };
}

function turret(ramp: Ramp): HTMLCanvasElement {
  const p = new Painter(16, 16);
  p.shape(sphere(8, 8, 7, 7, 0.25), R.stone);
  p.shape(sphere(8, 8, 5, 5, 0.35), ramp);
  p.shape(sphere(8, 8, 2, 2, 0.2), R.stone, { shift: -2 });
  return p.render();
}

function crater(): HTMLCanvasElement {
  const p = new Painter(16, 16);
  p.shape(sphere(8, 8, 6.5, 6, 0.2, (a) => 1 + 0.15 * Math.sin(a * 5)), R.stone, { shift: -3, dither: true });
  p.shape(sphere(8, 8, 3, 3, 0.1), R.fire, { shift: -1, edge: false });
  return p.render();
}

// ---------------------------------------------------------------------------------------------
// Shots, pickups, explosions, clouds of suds
// ---------------------------------------------------------------------------------------------
function bubbleShot(): HTMLCanvasElement {
  const p = new Painter(7, 7);
  p.shape(sphere(3.5, 3.5, 3.2, 3.2, 0.5), GLASS);
  p.px(2, 2, '#ffffff');
  return p.render('#0b3a4a');
}

function heavyShot(): HTMLCanvasElement {
  const p = new Painter(7, 12);
  p.shape(cyl(0.5, 0.5, 6.5, 11.5, 3, 0.4), CYAN);
  p.shape(cyl(2.2, 2, 4.8, 9, 1.2, 0.8), R.white, { edge: false });
  return p.render('#06303e');
}

function steamShot(): HTMLCanvasElement {
  const p = new Painter(4, 11);
  p.shape(cyl(0.5, 0.5, 3.5, 10.5, 1.5, 0.6), STEAM);
  return p.render('#86202a');
}

function orbShot(): HTMLCanvasElement {
  const p = new Painter(7, 7);
  p.shape(sphere(3.5, 3.5, 3.2, 3.2, 0.45), SHOT_RED);
  p.px(2, 2, '#ffffff');
  return p.render();
}

function blobShot(): HTMLCanvasElement {
  const p = new Painter(11, 11);
  p.shape(sphere(5.5, 5.5, 5, 5, 0.3, (a) => 1 + 0.12 * Math.sin(a * 5)), STAIN);
  p.shape(sphere(5.5, 5.5, 2.4, 2.4, 0.6), SHOT_RED, { edge: false });
  return p.render();
}

function boomFrames(S: number): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  const c = S / 2;
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const p = new Painter(S, S);
    if (i < 5) {
      const r = S * (0.16 + 0.3 * Math.min(1, k * 1.7));
      p.shape(sphere(c, c, r, r, 0.4, (a) => 1 + 0.14 * Math.sin(a * 7 + i * 2)), R.fire, { dither: true, shift: -Math.floor(i * 0.9), edge: false });
    }
    if (i < 2) p.shape(sphere(c, c, S * 0.12, S * 0.12, 0.8), R.zap, { edge: false });
    if (i >= 2) {
      const rr = S * (0.22 + 0.22 * k);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4 + i * 0.35;
        const br = S * (0.07 + 0.025 * (j % 2)) * (1 - k * 0.35);
        p.shape(sphere(c + Math.cos(a) * rr, c + Math.sin(a) * rr, br, br, 0.35), i < 5 ? R.lint : R.white, { edge: false });
      }
    }
    out.push(p.render(i < 5 ? INK : false));
  }
  return out;
}

function cloud(seed: number): HTMLCanvasElement {
  const p = new Painter(84, 44);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const a = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const f = a - Math.floor(a);
    puffs.push([16 + i * 9 + f * 6, 22 + Math.sin(i * 1.7 + seed) * 6, 9 + f * 7]);
  }
  for (const [x, y, r] of puffs) p.shape(sphere(x, y, r, r * 0.8, 0.55), STEAM, { edge: false });
  return p.render(false);
}

function lifeIcon(): HTMLCanvasElement {
  const p = new Painter(13, 11);
  p.shape(box(0.5, 4, 12.5, 6.5, (_x, y) => 0.8 - (y - 4) * 0.12), R.navy);
  for (const bx of [3.5, 9.5]) {
    p.shape(cyl(bx - 1, 2, bx + 1, 10, 1), R.silver);
    p.shape(cyl(bx - 1.2, 1, bx + 1.2, 3.5, 1), R.red);
  }
  p.shape(cyl(5, 0.5, 8, 9, 1.5), R.silver);
  p.shape(sphere(6.5, 4.5, 1, 1.4, 0.5), GLASS, { edge: false });
  return p.render();
}

/** A looping arrow: the Spin Cycle Roll. */
function rollIcon(): HTMLCanvasElement {
  const p = new Painter(11, 11);
  p.shape(
    (x, y) => {
      const dx = x - 5.5,
        dy = y - 6;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      if (a > -1.9 && a < -0.5) return null;
      return Math.abs(d - 3.4) < 1.05 ? 0.55 + 0.35 * (1 - (x + y) / 18) : null;
    },
    R.gold,
  );
  p.shape(poly([[6.2, 0.2], [10.2, 2.6], [6.2, 5.2]], () => 0.85), R.gold);
  return p.render();
}

function spreadIcon(): HTMLCanvasElement {
  const p = new Painter(12, 12);
  for (const [x, y] of [
    [3, 4],
    [9, 4],
    [4.5, 9],
    [7.5, 9],
  ])
    p.shape(sphere(x, y, 2.2, 2.2, 0.5), GLASS);
  return p.render();
}

function heavyIcon(): HTMLCanvasElement {
  const p = new Painter(12, 12);
  p.shape(cyl(2.5, 3, 9.5, 11.5, 2), R.navy);
  p.shape(cyl(4.5, 0.5, 7.5, 3.5, 1), R.white);
  p.shape(box(3.5, 6, 8.5, 8.5, 0.7), CYAN, { edge: false });
  return p.render();
}

function bleachIcon(): HTMLCanvasElement {
  const p = new Painter(12, 12);
  p.shape(cyl(2, 3, 10, 11.5, 2.5), R.enamel);
  p.shape(cyl(6.5, 0.5, 9.5, 3.5, 1), R.red);
  p.shape(cylH(1, 5, 3.5, 8, 1), R.enamel, { shift: -1 });
  p.px(5, 7, '#d8264a');
  p.px(6, 6, '#d8264a');
  p.px(7, 7, '#d8264a');
  p.px(6, 8, '#d8264a');
  return p.render();
}

const PICK_RAMP: Record<PickKind, Ramp> = {
  wing: CORAL,
  spread: GLASS,
  heavy: R.navy,
  roll: R.gold,
  bleach: R.enamel,
  life: GREEN,
};

function pickupBubble(kind: PickKind, icon: HTMLCanvasElement): HTMLCanvasElement {
  const p = new Painter(20, 20);
  const ramp = PICK_RAMP[kind];
  p.shape(sphere(10, 10, 9, 9, 0.2), ramp, { shift: -3, edge: false });
  p.shape(
    (x, y) => {
      const d = Math.hypot(x - 10, y - 10) / 9;
      if (d > 1 || d < 0.72) return null;
      return 0.4 + 0.6 * clamp(1 - (x + y - 8) / 22, 0, 1);
    },
    ramp,
    { edge: false },
  );
  p.px(5, 5, '#ffffff');
  p.px(6, 4, '#ffffff');
  const c = canvas(20, 20);
  const g = ctx(c);
  g.drawImage(p.render(), 0, 0);
  g.drawImage(icon, 10 - Math.floor(icon.width / 2), 10 - Math.floor(icon.height / 2));
  return c;
}

/** Head-and-shoulders crop of a 32x32 character frame, scaled with whole pixels. */
function portrait(src: HTMLCanvasElement, size: number, sx = 6, sy = 0, sw = 20): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = ctx(c);
  g.drawImage(src, sx, sy, sw, sw, 0, 0, size, size);
  return c;
}

export interface Art {
  /** [bank -2..2][prop frame] */
  fighter: HTMLCanvasElement[][];
  fighterUnder: HTMLCanvasElement[];
  /** [bank -2..2] */
  wing: HTMLCanvasElement[];
  wingUnder: HTMLCanvasElement;
  enemy: Record<EnemyKind, HTMLCanvasElement[]>;
  cruiser: HTMLCanvasElement;
  turret: HTMLCanvasElement;
  crater: HTMLCanvasElement;
  shot: Record<'bub' | 'heavy' | 'steam' | 'orb' | 'blob', HTMLCanvasElement>;
  pickup: Record<PickKind, HTMLCanvasElement>;
  boomS: HTMLCanvasElement[];
  boomL: HTMLCanvasElement[];
  clouds: HTMLCanvasElement[];
  life: HTMLCanvasElement;
  roll: HTMLCanvasElement;
  spreadIcon: HTMLCanvasElement;
  heavyIcon: HTMLCanvasElement;
  igBadge: HTMLCanvasElement;
  igBadgeOff: HTMLCanvasElement;
  igPortrait: HTMLCanvasElement;
  clPortrait: HTMLCanvasElement;
  hero: HeroFrames;
  partner: PartnerFrames;
  boss: (k: BossKind) => BossArt;
  shadow: (img: HTMLCanvasElement) => HTMLCanvasElement;
  white: (img: HTMLCanvasElement) => HTMLCanvasElement;
}

export function buildArt(): Art {
  const fighter: HTMLCanvasElement[][] = [];
  for (let b = -2; b <= 2; b++) {
    const f = paintFighter(b, false);
    fighter.push([addProps(f.img, f.props, 0), addProps(f.img, f.props, 1)]);
  }
  const fu = paintFighter(0, true);
  const hero = buildHero();
  const partner = buildPartner();
  const igBadge = portrait(partner.idle.down[0], 12);
  const bosses = new Map<BossKind, BossArt>();
  const shadows = new Map<HTMLCanvasElement, HTMLCanvasElement>();
  const whites = new Map<HTMLCanvasElement, HTMLCanvasElement>();
  const off = silhouette(igBadge, '#3a4470');
  return {
    fighter,
    fighterUnder: [addProps(fu.img, fu.props, 0), addProps(fu.img, fu.props, 1)],
    wing: [-2, -1, 0, 1, 2].map((b) => paintWingman(b, false)),
    wingUnder: paintWingman(0, true),
    enemy: {
      stain: rotations(stainFighter),
      cling: rotations((rp) => clingFighter(rp, false)),
      red: rotations((rp) => clingFighter(rp, true)),
    },
    cruiser: cruiser(),
    turret: turret(R.red),
    crater: crater(),
    shot: { bub: bubbleShot(), heavy: heavyShot(), steam: steamShot(), orb: orbShot(), blob: blobShot() },
    pickup: {
      wing: pickupBubble('wing', igBadge),
      spread: pickupBubble('spread', spreadIcon()),
      heavy: pickupBubble('heavy', heavyIcon()),
      roll: pickupBubble('roll', rollIcon()),
      bleach: pickupBubble('bleach', bleachIcon()),
      life: pickupBubble('life', lifeIcon()),
    },
    boomS: boomFrames(24),
    boomL: boomFrames(48),
    clouds: [1, 2, 3, 4].map(cloud),
    life: lifeIcon(),
    roll: rollIcon(),
    spreadIcon: spreadIcon(),
    heavyIcon: heavyIcon(),
    igBadge,
    igBadgeOff: off,
    igPortrait: portrait(partner.idle.down[0], 40),
    clPortrait: portrait(hero.idle.down[0], 40),
    hero,
    partner,
    boss: (k) => {
      let b = bosses.get(k);
      if (!b) {
        b = buildBoss(k);
        bosses.set(k, b);
      }
      return b;
    },
    shadow: (img) => {
      let s = shadows.get(img);
      if (!s) {
        s = silhouette(img, '#000814');
        shadows.set(img, s);
      }
      return s;
    },
    white: (img) => {
      let s = whites.get(img);
      if (!s) {
        s = silhouette(img, '#ffffff');
        whites.set(img, s);
      }
      return s;
    },
  };
}

