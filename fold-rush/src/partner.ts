// Ironing Girl as a 32x32 walking sprite, drawn with the Quest shaded painter so she sits next to
// Captain Laundry's sprite (quest/src/hero.ts). Her look follows DESIGN.md: shaded red hair with a
// ponytail, a silver visor band with a gold crest and cyan gem, a coral suit with cyan accents
// and a white steam cape.
import { cyl, flipX, INK, Painter, poly, R, Ramp, Shader, sphere } from '../../quest/src/gfx';

export type PDir = 'down' | 'up' | 'left' | 'right';

export const CYAN: Ramp = ['#06303e', '#0b5266', '#11809a', '#1fb2c6', '#4fdae6', '#a8f4f8'];
export const CORAL: Ramp = ['#4a0f14', '#86202a', '#c2363a', '#e85a52', '#ff8a74', '#ffc2ab'];
export const STEAM: Ramp = ['#6f7fa0', '#97a8c6', '#c2cee2', '#e2e9f5', '#ffffff'];
/** Same red-hair ramp as Ironing Girl's kart model: auburn shadows, copper mids, ginger highlights. */
export const HAIR: Ramp = ['#2a0705', '#4f0f09', '#7c1c0c', '#a8310f', '#d14f16', '#ee7a2a', '#ffad5e'];
const CHEEK = '#ff9f8a';
const EMBLEM = ['..W..', '.WWW.', 'ccccc'];
const EMBLEM_PAL = { W: '#ffffff', c: '#a8f4f8' };

interface Pose {
  bob: number;
  lLift: number;
  rLift: number;
  lx: number;
  rx: number;
  armL: number;
  armR: number;
  cape: number;
  tail: number;
  kind?: 'carry' | 'foldOpen' | 'foldShut' | 'toss' | 'hit' | 'victory';
}

const P0: Pose = { bob: 0, lLift: 0, rLift: 0, lx: 0, rx: 0, armL: 0, armR: 0, cape: 0, tail: 0 };
const pose = (o: Partial<Pose>): Pose => ({ ...P0, ...o });
const S = 32;

/** Strand shading: darker streaks follow the hair flow. */
function strands(f: Shader, k = 1.9): Shader {
  return (x, y) => {
    const v = f(x, y);
    if (v === null) return null;
    return v - (Math.sin(x * k + y * 0.35) > 0.72 ? 0.16 : 0);
  };
}

function capeShade(top: number, sw: number) {
  return (x: number, y: number) => {
    const t = (y - top) / 15;
    return 0.72 + 0.18 * Math.sin((x - sw * t) * 0.95 + 0.4) - 0.28 * t - (0.1 * Math.abs(x - 15.5)) / 12;
  };
}

function cape(p: Painter, top: number, x0: number, x1: number, bottom: number, spread: number, sw: number) {
  const pts: [number, number][] = [
    [x0, top],
    [x1, top],
  ];
  const l = x0 - spread,
    r = x1 + spread;
  pts.push([r + sw, bottom - 2]);
  for (let i = 0; i <= 4; i++) pts.push([r + sw - ((r - l) * i) / 4, bottom - (i % 2 ? 1 : 0)]);
  pts.push([l + sw, bottom - 2]);
  p.shape(poly(pts, capeShade(top, sw)), STEAM);
}

function boot(p: Painter, x0: number, lift: number, toe = 0, shift = 0) {
  const y0 = 26.5 - lift;
  p.shape(cyl(x0, y0, x0 + 3.8 + toe, y0 + 4, 1.4, 0.25, -0.45), CYAN, { shift });
}

function glove(p: Painter, x: number, y: number, shift = 0) {
  p.shape(sphere(x, y, 2, 2, 0.3), CYAN, { shift });
}

function arm(p: Painter, x0: number, y0: number, shift = 0) {
  p.shape(cyl(x0, y0, x0 + 2.6, y0 + 5.5, 1), CORAL, { shift });
  glove(p, x0 + 1.3, y0 + 6.2, shift);
}

function emblem(p: Painter, x: number, y: number) {
  p.rows(x, y, EMBLEM, EMBLEM_PAL);
}

function legsFB(p: Painter, o: Pose) {
  const b = o.bob;
  p.shape(cyl(12 + o.lx, 21.5 + b, 15 + o.lx, 28 - o.lLift, 1), CORAL, { shift: -1 });
  p.shape(cyl(16 + o.rx, 21.5 + b, 19 + o.rx, 28 - o.rLift, 1), CORAL, { shift: -1 });
  boot(p, 11.6 + o.lx, o.lLift);
  boot(p, 15.6 + o.rx, o.rLift);
}

function torsoFB(p: Painter, b: number, front: boolean) {
  p.shape(cyl(11.5, 14 + b, 19.5, 22.5 + b, 2.2), CORAL);
  p.shape(cyl(11.5, 20 + b, 19.5, 21.8 + b, 0, 0.45, 0), CYAN, { edge: false });
  if (front) emblem(p, 13.5, 15.5 + b);
}

function shoulders(p: Painter, b: number, x0 = 10.5, x1 = 20.5) {
  p.shape(sphere(x0, 15 + b, 2.4, 1.9, 0.2), CYAN);
  p.shape(sphere(x1, 15 + b, 2.4, 1.9, 0.2), CYAN);
}

/** Silver visor band across the hair with a gold steam-iron crest and a cyan gem. */
function band(p: Painter, cx: number, y: number, r: number, crestX: number | null) {
  p.shape((x, yy) => (Math.abs(x - cx) <= r && yy >= y && yy <= y + 1.6 ? 0.55 + 0.35 * (1 - Math.abs(x - cx + 2) / r) : null), R.silver, { edge: false });
  if (crestX !== null) {
    p.px(crestX - 1, y, R.gold[3]);
    p.px(crestX, y - 1, R.gold[4]);
    p.px(crestX + 1, y, R.gold[3]);
    p.px(crestX, y, '#4fdae6');
    p.px(crestX - 1, y + 1, R.gold[2]);
    p.px(crestX + 1, y + 1, R.gold[2]);
  }
}

function headFront(p: Painter, o: Pose) {
  const b = o.bob;
  // ponytail peeking out behind the head
  p.shape(strands(sphere(22.2 + o.tail, 10 + b, 2.6, 4.4, 0.2)), HAIR, { shift: -1 });
  p.shape(strands(sphere(23 + o.tail * 1.6, 14.5 + b, 1.9, 2.8, 0.2)), HAIR, { shift: -1 });
  p.shape(strands(sphere(15.5, 8 + b, 7, 6.8, 0.2)), HAIR);
  p.shape(sphere(15.5, 9.6 + b, 5.2, 5, 0.55), R.skin, { edge: R.skin[1] });
  // bangs and side locks
  p.shape(
    strands(
      poly(
        [
          [9.5, 6 + b],
          [21.5, 6 + b],
          [20.5, 8 + b],
          [18.5, 7 + b],
          [17, 8.2 + b],
          [15, 7 + b],
          [13, 8.2 + b],
          [11, 7.4 + b],
        ],
        (x, y) => 0.75 - (y - 6 - b) * 0.08 - Math.abs(x - 13) * 0.012,
      ),
    ),
    HAIR,
    { edge: HAIR[1] },
  );
  for (const s of [-1, 1]) p.shape(strands(sphere(15.5 + s * 5.6, 11 + b, 1.7, 4.3, 0.25), 2.4), HAIR, { shift: s > 0 ? -1 : 0 });
  band(p, 15.5, 4 + b, 6.6, 15.5);
  if (o.kind === 'hit') {
    for (const [x, y] of [
      [12, 9],
      [13, 10],
      [12, 11],
      [19, 9],
      [18, 10],
      [19, 11],
    ])
      p.px(x, y + b, INK);
    p.px(15, 13 + b, INK);
    p.px(16, 13 + b, INK);
  } else {
    for (const x of [13, 18]) {
      p.px(x, 9 + b, INK);
      p.px(x, 10 + b, INK);
    }
    p.px(14, 12 + b, INK);
    p.px(17, 12 + b, INK);
    p.px(15, 13 + b, '#ffffff');
    p.px(16, 13 + b, '#ffffff');
    if (o.kind === 'victory') {
      p.px(15, 12 + b, '#ffffff');
      p.px(16, 12 + b, '#ffffff');
    }
  }
  p.px(12, 11 + b, CHEEK);
  p.px(19, 11 + b, CHEEK);
}

function drawFront(o: Pose): HTMLCanvasElement {
  const p = new Painter(S, S);
  const b = o.bob;
  cape(p, 14 + b, 11, 20, 29, 4.5, o.cape);
  legsFB(p, o);
  torsoFB(p, b, true);
  if (o.kind === 'carry' || o.kind === 'foldShut') {
    p.shape(cyl(9.5, 15 + b, 12, 20 + b, 1), CORAL);
    p.shape(cyl(19, 15 + b, 21.5, 20 + b, 1), CORAL);
    glove(p, 13, 20.5 + b);
    glove(p, 18, 20.5 + b);
  } else if (o.kind === 'foldOpen') {
    p.shape(cyl(5, 14.5 + b, 11, 17 + b, 1), CORAL);
    p.shape(cyl(20, 14.5 + b, 26, 17 + b, 1), CORAL);
    glove(p, 4.5, 15.5 + b);
    glove(p, 26.5, 15.5 + b);
  } else if (o.kind === 'victory') {
    arm(p, 8.4, 15 + b);
    p.shape(cyl(20, 6 + b, 22.6, 15 + b, 1), CORAL);
    glove(p, 21.3, 5 + b);
  } else if (o.kind === 'hit') {
    glove(p, 7, 13 + b);
    glove(p, 24, 13 + b);
  } else {
    arm(p, 8.4, 15 + b + o.armL);
    arm(p, 20, 15 + b + o.armR);
  }
  shoulders(p, b);
  headFront(p, o);
  return p.render();
}

function drawBack(o: Pose): HTMLCanvasElement {
  const p = new Painter(S, S);
  const b = o.bob;
  legsFB(p, o);
  torsoFB(p, b, false);
  arm(p, 8.4, 15 + b + o.armL);
  arm(p, 20, 15 + b + o.armR);
  shoulders(p, b);
  cape(p, 14 + b, 11, 20, 29, 3.5, o.cape);
  p.shape(strands(sphere(15.5, 8 + b, 7, 6.8, 0.2)), HAIR);
  for (const s of [-1, 1]) p.shape(strands(sphere(15.5 + s * 5.6, 11 + b, 1.7, 4, 0.25), 2.4), HAIR, { shift: -1 });
  // ponytail swinging down the back
  p.shape(strands(sphere(15.5 + o.tail * 0.6, 12 + b, 2.6, 3.2, 0.3)), HAIR, { shift: 1 });
  p.shape(strands(sphere(15.5 + o.tail * 1.2, 16.5 + b, 2.1, 3, 0.3)), HAIR);
  p.shape(strands(sphere(15.5 + o.tail * 1.8, 20 + b, 1.5, 2, 0.3)), HAIR, { shift: -1 });
  p.shape(sphere(15.5 + o.tail * 0.5, 10 + b, 1.6, 1, 0.5), R.silver);
  band(p, 15.5, 4 + b, 6.6, null);
  return p.render();
}

function drawSide(o: Pose): HTMLCanvasElement {
  // Faces right; the left-facing frames are mirrors.
  const p = new Painter(S, S);
  const b = o.bob;
  const hip = 15.5;
  const leg = (fx: number, lift: number, shift: number) => {
    const fy = 28 - lift;
    p.shape(
      poly(
        [
          [hip - 1.6, 21 + b],
          [hip + 1.6, 21 + b],
          [fx + 1.5, fy],
          [fx - 1.4, fy],
        ],
        (x, y) => 0.5 + 0.25 * (1 - Math.abs(x - (hip + ((fx - hip) * (y - 22)) / 6)) / 2.5),
      ),
      CORAL,
      { shift: shift - 1 },
    );
    boot(p, fx - 1.8, lift, 1, shift);
  };
  // ponytail streaming behind
  p.shape(strands(sphere(9.4 - o.tail * 0.4, 8.6 + b, 2.8, 2.4, 0.25)), HAIR, { shift: -1 });
  p.shape(strands(sphere(7.6 - o.tail * 0.9, 12 + b, 2.2, 3.2, 0.25)), HAIR, { shift: -1 });
  p.shape(strands(sphere(6.8 - o.tail * 1.6, 16 + b, 1.6, 2.2, 0.25)), HAIR, { shift: -1 });
  cape(p, 14 + b, 11.5, 15.5, 29, 3.5, o.cape - 3);
  const k = o.kind;
  if (k !== 'carry' && k !== 'toss' && k !== 'foldOpen' && k !== 'foldShut') {
    p.shape(cyl(14 - o.armR, 15 + b, 16.6 - o.armR, 20.5 + b, 1), CORAL, { shift: -1 });
    glove(p, 15.3 - o.armR, 21.2 + b, -1);
  }
  leg(hip - o.lx, o.rLift, -1);
  p.shape(cyl(12.5, 14 + b, 18.5, 22.5 + b, 2), CORAL);
  p.shape(cyl(12.5, 20 + b, 18.5, 21.8 + b, 0, 0.45, 0), CYAN, { edge: false });
  p.rows(16, 16 + b, ['.W', 'WW', 'cc'], EMBLEM_PAL);
  leg(hip + o.lx, o.lLift, 0);
  if (k === 'carry') {
    p.shape(cyl(15, 16 + b, 22.5, 18.6 + b, 1), CORAL);
    glove(p, 23, 17.4 + b);
  } else if (k === 'foldOpen') {
    p.shape(cyl(15, 13.5 + b, 23, 16 + b, 1), CORAL);
    glove(p, 24, 13.5 + b);
  } else if (k === 'foldShut') {
    p.shape(cyl(15, 17.5 + b, 21, 20 + b, 1), CORAL);
    glove(p, 21.5, 19.5 + b);
  } else if (k === 'toss') {
    p.shape(
      poly(
        [
          [14.5, 15 + b],
          [17.5, 15 + b],
          [26, 10 + b],
          [24.5, 8 + b],
        ],
        () => 0.6,
      ),
      CORAL,
    );
    glove(p, 26, 8.6 + b);
  } else {
    p.shape(cyl(13.8 + o.armL, 15 + b, 16.4 + o.armL, 20.5 + b, 1), CORAL);
    glove(p, 15.1 + o.armL, 21.2 + b);
  }
  p.shape(sphere(15.5, 15 + b, 2.4, 1.9, 0.2), CYAN);
  // head
  p.shape(strands(sphere(15, 8 + b, 6.6, 6.6, 0.2)), HAIR);
  const head = sphere(15, 8 + b, 6.6, 6.6);
  const face = sphere(18.6, 9.8 + b, 4.4, 4.6, 0.6);
  p.shape((x, y) => (head(x, y) === null || x < 15.5 ? null : face(x, y)), R.skin, { edge: R.skin[1] });
  p.shape(
    strands(
      poly(
        [
          [12, 3 + b],
          [21.6, 6.2 + b],
          [21.4, 7.6 + b],
          [19.4, 7 + b],
          [17.6, 8 + b],
          [16, 7.2 + b],
          [15.6, 12.5 + b],
          [13, 12 + b],
        ],
        (x, y) => 0.78 - (y - 3 - b) * 0.05,
      ),
    ),
    HAIR,
    { edge: HAIR[1] },
  );
  band(p, 15, 4 + b, 6.4, 21);
  if (k === 'hit') {
    p.px(19, 9 + b, INK);
    p.px(20, 10 + b, INK);
    p.px(19, 11 + b, INK);
  } else {
    p.px(19.5, 9 + b, INK);
    p.px(19.5, 10 + b, INK);
  }
  p.px(20, 12.5 + b, INK);
  p.px(21, 12.5 + b, '#ffffff');
  p.px(18, 11.5 + b, CHEEK);
  return p.render();
}

export interface PartnerFrames {
  idle: Record<PDir, HTMLCanvasElement[]>;
  walk: Record<PDir, HTMLCanvasElement[]>;
  /** Arms out in front holding something (draw the held item at `HOLD`). */
  carry: Record<PDir, HTMLCanvasElement[]>;
  /** Two-frame folding motion: arms wide, then arms together. */
  fold: Record<'down' | 'left' | 'right', HTMLCanvasElement[]>;
  toss: Record<'left' | 'right', HTMLCanvasElement>;
  hit: HTMLCanvasElement;
  victory: HTMLCanvasElement;
}

/** Where a carried item sits on the 32x32 frame (its centre), per facing. */
export const HOLD: Record<PDir, [number, number]> = { down: [15.5, 19], up: [15.5, 13], right: [24, 16], left: [7, 16] };

const WALK_FB: Partial<Pose>[] = [
  { lLift: 2, armL: 1, armR: -1, cape: -1, tail: -1 },
  { bob: 1 },
  { rLift: 2, armL: -1, armR: 1, cape: 1, tail: 1 },
  { bob: 1 },
];
const WALK_SIDE: Partial<Pose>[] = [
  { lx: 3, armL: 2, armR: 2, cape: -1, bob: 1, tail: 1 },
  { rLift: 2 },
  { lx: -3, armL: -2, armR: -2, cape: 1, bob: 1, tail: 2 },
  { lLift: 2, tail: 1 },
];

export function buildPartner(): PartnerFrames {
  const right = WALK_SIDE.map((w) => drawSide(pose(w)));
  const idleSide = [drawSide(pose({})), drawSide(pose({ cape: 1, tail: 1 }))];
  const carrySide = WALK_SIDE.map((w) => drawSide(pose({ ...w, kind: 'carry' })));
  const carryFront = WALK_FB.map((w) => drawFront(pose({ ...w, kind: 'carry' })));
  const carryBack = WALK_FB.map((w) => drawBack(pose(w)));
  const foldSide = [drawSide(pose({ kind: 'foldOpen' })), drawSide(pose({ kind: 'foldShut', bob: 1 }))];
  const toss = drawSide(pose({ kind: 'toss', lx: 3, cape: -2, tail: 2 }));
  return {
    idle: {
      down: [drawFront(pose({})), drawFront(pose({ cape: 1, tail: 1 }))],
      up: [drawBack(pose({})), drawBack(pose({ cape: 1, tail: 1 }))],
      right: idleSide,
      left: idleSide.map(flipX),
    },
    walk: {
      down: WALK_FB.map((w) => drawFront(pose(w))),
      up: WALK_FB.map((w) => drawBack(pose(w))),
      right,
      left: right.map(flipX),
    },
    carry: { down: carryFront, up: carryBack, right: carrySide, left: carrySide.map(flipX) },
    fold: {
      down: [drawFront(pose({ kind: 'foldOpen' })), drawFront(pose({ kind: 'foldShut', bob: 1 }))],
      right: foldSide,
      left: foldSide.map(flipX),
    },
    toss: { right: toss, left: flipX(toss) },
    hit: drawFront(pose({ kind: 'hit', cape: 2, rLift: 1, tail: 2 })),
    victory: drawFront(pose({ kind: 'victory', cape: 2, tail: 2 })),
  };
}

/** Small head-and-shoulders icon for lives and HUD badges. */
export function partnerIcon(frames: PartnerFrames, size = 12): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(frames.idle.down[0], 6, 0, 20, 20, 0, 0, size, size);
  return c;
}
