import { box, cyl, cylH, flipX, INK, Painter, poly, R, rotate90, sphere } from './gfx';

export type Dir = 'down' | 'up' | 'left' | 'right';

interface Pose {
  bob: number;
  lLift: number;
  rLift: number;
  lx: number;
  rx: number;
  /** Front/back views: vertical arm swing. Side view: horizontal swing. */
  armL: number;
  armR: number;
  cape: number;
  kind?: 'attack' | 'hit' | 'victory';
}

const P0: Pose = { bob: 0, lLift: 0, rLift: 0, lx: 0, rx: 0, armL: 0, armR: 0, cape: 0 };
const pose = (o: Partial<Pose>): Pose => ({ ...P0, ...o });

const S = 32;
const METAL = R.silver.slice(0, 6);
const LOGO = ['.WWW.', 'W..ww', 'W.WW.', 'W..W.', '.WWW.'];
const LOGO_PAL = { W: '#ffffff', w: '#a8c8ff' };

function capeShade(top: number, sw: number) {
  return (x: number, y: number) => {
    const t = (y - top) / 15;
    return 0.62 + 0.2 * Math.sin((x - sw * t) * 0.95 + 0.4) - 0.3 * t - 0.12 * Math.abs(x - 15.5) / 12;
  };
}

function boot(p: Painter, x0: number, lift: number, toe = 0, shift = 0) {
  const y0 = 26 - lift;
  p.shape(cyl(x0, y0, x0 + 4.6 + toe, y0 + 4.5, 1.5, 0.25, -0.45), R.silver, { shift });
  p.shape(box(x0 + 0.6, y0 + 1, x0 + 4 + toe, y0 + 1.6, 0.3), R.silver, { edge: false, shift });
}

function gauntlet(p: Painter, x0: number, y0: number, w = 4.5, h = 4.6, shift = 0) {
  p.shape(cyl(x0, y0, x0 + w, y0 + h, 1.5, 0.25, -0.35), R.silver, { shift });
  p.shape(box(x0 + 0.6, y0 + 1, x0 + w - 0.6, y0 + 1.6, 0.3), R.silver, { edge: false, shift });
}

function arm(p: Painter, x0: number, y0: number, shift = 0) {
  p.shape(cyl(x0, y0, x0 + 3, y0 + 5, 1), R.navy, { shift });
  gauntlet(p, x0 - 0.7, y0 + 4.2, 4.5, 4.4, shift);
}

function cape(p: Painter, top: number, x0: number, x1: number, bottom: number, spread: number, sw: number) {
  const pts: [number, number][] = [
    [x0, top],
    [x1, top],
  ];
  const l = x0 - spread,
    r = x1 + spread;
  const n = 5;
  pts.push([r + sw, bottom - 2]);
  for (let i = 0; i <= n; i++) {
    const x = r + sw - ((r - l) * i) / n;
    pts.push([x, bottom - (i % 2 ? 1 : 0)]);
  }
  pts.push([l + sw, bottom - 2]);
  p.shape(poly(pts, capeShade(top, sw)), R.red);
}

function helmet(p: Painter, cx: number, b: number) {
  const helm = p.shape(sphere(cx, 7.6 + b, 7.4, 7.0, 0.2), METAL);
  p.px(cx - 4.5, 2 + b, '#ffffff');
  p.px(cx - 3.5, 2 + b, '#ffffff');
  p.px(cx - 4.5, 3 + b, '#ffffff');
  return helm;
}

function faceFront(p: Painter, b: number, kind?: Pose['kind']) {
  const helm = helmet(p, 15.5, b);
  p.shape(sphere(15.5, 9.8 + b, 6.6, 5.6, 0.5), METAL, { clip: helm, edge: false });
  const inHelm = sphere(15.5, 7.6 + b, 7.4, 7.0);
  const face = sphere(15.5, 9.6 + b, 5.6, 4.8, 0.62);
  p.shape((x, y) => (inHelm(x, y) === null ? null : face(x, y)), R.yellow, { edge: R.yellow[0] });
  for (const s of [-1, 1]) p.shape(sphere(15.5 + s * 7.6, 9.5 + b, 1.6, 2.4, 0.2), R.silver);
  const c = INK;
  const pts: [number, number, string?][] = [];
  if (kind === 'hit') {
    pts.push([12, 6], [13, 7], [12, 8], [19, 6], [18, 7], [19, 8], [15, 10], [16, 10], [15, 11], [16, 11]);
  } else {
    pts.push([13, 6], [13, 7], [13, 8], [18, 6], [18, 7], [18, 8]);
    if (kind === 'victory') {
      for (let x = 12; x <= 19; x++) pts.push([x, 10]);
      for (let x = 13; x <= 18; x++) pts.push([x, 11, x === 15 || x === 16 ? '#d8424a' : c]);
    } else {
      pts.push([12, 10], [19, 10]);
      for (let x = 13; x <= 18; x++) pts.push([x, 11]);
    }
  }
  for (const [x, y, col] of pts) p.px(x, y + b, col ?? c);
}

function legsFB(p: Painter, o: Pose) {
  const b = o.bob;
  p.shape(cyl(11 + o.lx, 22 + b, 14.4 + o.lx, 28 - o.lLift, 1), R.navy);
  p.shape(cyl(16.6 + o.rx, 22 + b, 20 + o.rx, 28 - o.rLift, 1), R.navy);
  boot(p, 10.2 + o.lx, o.lLift);
  boot(p, 16.2 + o.rx, o.rLift);
}

function torsoFB(p: Painter, b: number, logo: boolean) {
  p.shape(cyl(10.5, 14 + b, 20.5, 22.6 + b, 2), R.navy);
  p.shape(cyl(11, 21.5 + b, 20, 23.6 + b, 1, 0.3), R.silver);
  p.shape(cyl(10.5, 20 + b, 20.5, 21.9 + b, 0, 0.45, 0), R.gold, { edge: false });
  p.shape(box(14, 20 + b, 17, 21.9 + b, 0.8), R.gold, { edge: false });
  p.px(15, 21 + b, R.gold[1]);
  p.px(16, 21 + b, R.gold[1]);
  if (logo) p.rows(13, 15 + b, LOGO, LOGO_PAL);
}

function drawFront(o: Pose): HTMLCanvasElement {
  const p = new Painter(S, S);
  const b = o.bob;
  cape(p, 14 + b, 9.5, 21.5, 30, 6.5, o.cape);
  legsFB(p, o);
  torsoFB(p, b, true);
  if (o.kind === 'hit') {
    gauntlet(p, 4.5, 12 + b);
    gauntlet(p, 22, 12 + b);
  } else if (o.kind === 'attack') {
    arm(p, 7, 15 + b + o.armL);
    p.shape(cyl(18.5, 16 + b, 21.5, 22 + b, 1), R.navy);
    gauntlet(p, 17.2, 21 + b);
  } else {
    arm(p, 7, 15 + b + o.armL);
    if (o.kind !== 'victory') arm(p, 21, 15 + b + o.armR);
  }
  p.shape(sphere(9, 15.3 + b, 3.2, 2.2, 0.12), METAL);
  p.shape(sphere(22, 15.3 + b, 3.2, 2.2, 0.12), METAL);
  faceFront(p, b, o.kind);
  if (o.kind === 'victory') {
    p.shape(cyl(21.6, 5, 24.6, 15 + b, 1), R.navy);
    p.shape(sphere(23.2, 3.4, 2.7, 2.9, 0.25), R.silver);
  }
  return p.render();
}

function drawBack(o: Pose): HTMLCanvasElement {
  const p = new Painter(S, S);
  const b = o.bob;
  legsFB(p, o);
  torsoFB(p, b, false);
  const attack = o.kind === 'attack';
  arm(p, 7, 15 + b + o.armL);
  if (!attack) arm(p, 21, 15 + b + o.armR);
  p.shape(sphere(9, 15.3 + b, 3.2, 2.2, 0.12), METAL);
  p.shape(sphere(22, 15.3 + b, 3.2, 2.2, 0.12), METAL);
  cape(p, 14 + b, 10, 21, 29, 5, o.cape);
  const helm = helmet(p, 15.5, b);
  p.shape(box(15, 1 + b, 16, 10 + b, 0.9), R.silver, { clip: helm, edge: false });
  p.shape(box(8, 13 + b, 23, 15 + b, 0.12), R.silver, { clip: helm, edge: false });
  for (const s of [-1, 1]) p.shape(sphere(15.5 + s * 7.5, 9.2 + b, 1.6, 2.3, 0.3), R.silver);
  if (attack) {
    p.shape(cyl(21.2, 7 + b, 24.2, 15 + b, 1), R.navy);
    gauntlet(p, 20.5, 3 + b);
  }
  return p.render();
}

function drawSide(o: Pose): HTMLCanvasElement {
  // Faces right; the left-facing frames are mirrors.
  const p = new Painter(S, S);
  const b = o.bob;
  const hip = 15;
  const leg = (fx: number, lift: number, shift: number) => {
    const fy = 28 - lift;
    p.shape(
      poly(
        [
          [hip - 1.9, 21.5 + b],
          [hip + 1.9, 21.5 + b],
          [fx + 1.8, fy],
          [fx - 1.6, fy],
        ],
        (x, y) => 0.5 + 0.25 * (1 - Math.abs(x - (hip + ((fx - hip) * (y - 22)) / 6)) / 2.5),
      ),
      R.navy,
      { shift },
    );
    boot(p, fx - 2, lift, 1, shift);
  };
  cape(p, 14 + b, 10.5, 15, 29.5, 4.5, o.cape - 3);
  if (o.kind !== 'attack') arm(p, 14 - o.armR, 15 + b, -1);
  leg(hip - o.lx, o.rLift, -1);
  p.shape(cyl(11.5, 14 + b, 18.5, 22.6 + b, 2), R.navy);
  p.shape(cyl(12, 21.5 + b, 18.5, 23.6 + b, 1, 0.3), R.silver);
  p.shape(cyl(11.5, 20 + b, 18.5, 21.9 + b, 0, 0.45, 0), R.gold, { edge: false });
  p.rows(15, 15 + b, ['WWw', 'W..', 'W.W', '.WW'], LOGO_PAL);
  leg(hip + o.lx, o.lLift, 0);
  if (o.kind === 'attack') {
    p.shape(cylH(15, 16 + b, 22, 19 + b, 1), R.navy);
    gauntlet(p, 21, 15.2 + b);
  } else arm(p, 13.5 + o.armL, 15 + b);
  p.shape(sphere(15, 15.3 + b, 3.1, 2.2, 0.12), METAL);
  const helm = helmet(p, 15, b);
  p.shape(sphere(19.8, 9.8 + b, 4.6, 4.8, 0.62), R.yellow, { clip: helm, edge: R.yellow[0] });
  p.shape(sphere(11.6, 9.6 + b, 2.2, 2.7, 0.2), R.silver);
  for (const [x, y] of [
    [20, 6],
    [20, 7],
    [20, 8],
    [18, 10],
    [19, 11],
    [20, 11],
    [21, 11],
  ])
    p.px(x, y + b, INK);
  return p.render();
}

export interface HeroFrames {
  idle: Record<Dir, HTMLCanvasElement[]>;
  walk: Record<Dir, HTMLCanvasElement[]>;
  attack: Record<Dir, HTMLCanvasElement>;
  hit: HTMLCanvasElement;
  victory: HTMLCanvasElement;
}

const WALK_FB: Partial<Pose>[] = [
  { lLift: 2, armL: 1, armR: -1, cape: -1 },
  { bob: 1 },
  { rLift: 2, armL: -1, armR: 1, cape: 1 },
  { bob: 1 },
];
const WALK_SIDE: Partial<Pose>[] = [
  { lx: 3, armL: 2, armR: 2, cape: -1, bob: 1 },
  { rLift: 2 },
  { lx: -3, armL: -2, armR: -2, cape: 1, bob: 1 },
  { lLift: 2 },
];

export function buildHero(): HeroFrames {
  const down = WALK_FB.map((w) => drawFront(pose(w)));
  const up = WALK_FB.map((w) => drawBack(pose(w)));
  const right = WALK_SIDE.map((w) => drawSide(pose(w)));
  const idleSide = [drawSide(pose({})), drawSide(pose({ cape: 1 }))];
  const atkSide = drawSide(pose({ kind: 'attack', lx: 4, bob: 1, cape: -2 }));
  return {
    idle: {
      down: [drawFront(pose({})), drawFront(pose({ cape: 1 }))],
      up: [drawBack(pose({})), drawBack(pose({ cape: 1 }))],
      right: idleSide,
      left: idleSide.map(flipX),
    },
    walk: { down, up, right, left: right.map(flipX) },
    attack: {
      down: drawFront(pose({ kind: 'attack', bob: 1, lx: -1, rx: 1, cape: 1 })),
      up: drawBack(pose({ kind: 'attack', lx: -1, rx: 1 })),
      right: atkSide,
      left: flipX(atkSide),
    },
    hit: drawFront(pose({ kind: 'hit', cape: 2, rLift: 1 })),
    victory: drawFront(pose({ kind: 'victory', cape: 2 })),
  };
}

/** Plunger Blade, pointing up: rubber cup tip, steel shaft, gold guard, wooden grip. */
export function plungerBlade(): Record<Dir, HTMLCanvasElement> {
  const p = new Painter(11, 24);
  p.shape(cyl(4, 15, 7, 22, 1), R.wood);
  p.shape(cyl(1, 13, 10, 15, 1, 0.3, -0.5), R.gold);
  p.shape(cyl(4.2, 4, 6.8, 13, 0, 0.25, 0), R.silver);
  p.shape(sphere(5.5, 4.5, 4.8, 3.8, 0.25), R.red);
  p.shape(box(1, 5, 10, 5, 0.1), R.red, { edge: false });
  p.px(3, 2, '#ffd0c4');
  p.px(4, 2, '#ffd0c4');
  const up = p.render();
  return { up, right: rotate90(up, 1), down: rotate90(up, 2), left: rotate90(up, 3) };
}
