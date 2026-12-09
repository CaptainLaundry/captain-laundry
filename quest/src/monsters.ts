import { box, cyl, flipX, INK, noise2, Painter, poly, R, sphere, Shader } from './gfx';

const fuzz = (seed: number, amt = 0.08, k = 9) => (a: number) => 1 + amt * Math.sin(a * k + seed) + amt * 0.5 * Math.sin(a * (k + 4) + seed * 2);
const tex = (f: Shader, amt: number, seed: number): Shader => (x, y) => {
  const v = f(x, y);
  return v === null ? null : v + (noise2(Math.floor(x), Math.floor(y), seed) - 0.5) * amt;
};

function eye(p: Painter, x: number, y: number, look = 1, angry = 0) {
  p.shape(sphere(x, y, 2.1, 2.3, 0.75), ['#9aa3b8', '#d8dde8', '#ffffff'], { edge: INK });
  p.px(x - 0.5 + look * 0.5, y + 0.3, INK);
  p.px(x - 0.5 + look * 0.5, y - 0.7, INK);
  if (angry) {
    p.px(x - 2 * angry, y - 3, INK);
    p.px(x - 1 * angry, y - 2.6, INK);
    p.px(x, y - 2.3, INK);
  }
}

/** Lint Lobber: a fuzzy lint ball with a lint-trap snout that spits lint wads. */
export function lintLobber(frame: number): HTMLCanvasElement {
  const p = new Painter(24, 24);
  const b = frame ? 1 : 0;
  for (const [fx, sh] of [
    [6, -1],
    [18, -1],
    [12, 0],
  ])
    p.shape(sphere(fx, 20.5 - (frame && fx === 12 ? 1 : 0), 2.6, 2, 0.2), R.lint, { shift: sh });
  p.shape(tex(sphere(12, 11.5 + b, 9.2, 8.4, 0.2, fuzz(1.3)), 0.14, 3), R.lint, { dither: true });
  p.shape(cyl(9.5, 15 + b, 14.5, 21 + b, 2, 0.3), R.silver);
  p.shape(sphere(12, 20 + b, 2.3, 1.4, 0.1), ['#1a1424', '#3b2f4a'], { edge: false });
  for (let x = 10; x <= 14; x += 2) p.px(x, 16 + b, R.silver[1]);
  eye(p, 8.3, 10 + b, 1, 1);
  eye(p, 15.7, 10 + b, -1, -1);
  p.px(5, 6 + b, '#ffffff');
  p.px(6, 5 + b, R.lint[5]);
  return p.render();
}

export function lintWad(): HTMLCanvasElement {
  const p = new Painter(9, 9);
  p.shape(tex(sphere(4.5, 4.5, 3.6, 3.4, 0.25, fuzz(2, 0.15, 7)), 0.2, 9), R.lint, { dither: true });
  return p.render();
}

/** Hamper Brute: a walking wicker hamper that peeks out from under its lid and flings clothespins. */
export function hamperBrute(frame: number): HTMLCanvasElement {
  const p = new Painter(30, 32);
  const step = frame ? 1 : -1;
  const sock = (x0: number, lift: number) => {
    p.shape(
      cyl(x0, 24 - lift, x0 + 3.5, 29 - lift, 1),
      ['#6b2a2a', '#b24040', '#e8e2d8', '#ffffff'],
      {},
    );
    for (let y = 25; y < 29; y += 2) for (let x = Math.ceil(x0); x <= x0 + 3; x++) p.px(x, y - lift, '#c43c3c');
    p.shape(sphere(x0 + 2, 29.5 - lift, 3, 1.6, 0.25), R.wood);
  };
  sock(7.5, step > 0 ? 1 : 0);
  sock(18, step < 0 ? 1 : 0);
  const weave: Shader = (x, y) => {
    if (x < 4 || x > 25 || y < 11 || y > 26) return null;
    const qx = Math.max(6 - x, x - 23, 0),
      qy = Math.max(y - 24, 0);
    if (qx * qx + qy * qy > 6.25) return null;
    const nx = (x - 14.5) / 11.5;
    const base = 0.25 + 0.6 * Math.max(0, 1 - Math.abs(nx + 0.35)) ** 1.2;
    const band = Math.floor(y) % 4 === 0 ? -0.25 : 0;
    const w = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 0.1 : -0.06;
    return base + band + w;
  };
  p.shape(weave, R.wicker);
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? 1 : 25;
    p.shape(cyl(x0, 14 + (sx < 0 ? step : -step), x0 + 3.5, 21 + (sx < 0 ? step : -step), 1.5), ['#5a1f4a', '#9a3b7f', '#d06bb0', '#f2a6d8']);
  }
  p.shape(cyl(26, 15 - step, 29, 18 - step, 1), R.wood);
  p.shape(box(3, 9.5, 26, 13.5, 0.05), ['#120c18', '#22182c'], { edge: false });
  p.shape(sphere(10.5, 11.6, 1.5, 1.1, 1), R.fire, { edge: false });
  p.shape(sphere(18.5, 11.6, 1.5, 1.1, 1), R.fire, { edge: false });
  p.px(5, 12, '#3d8bfd');
  p.px(6, 13, '#3d8bfd');
  p.px(23, 12, '#f7c948');
  p.shape(
    poly(
      [
        [2, 8],
        [27, 5.5],
        [28, 9],
        [3, 11],
      ],
      (x, y) => 0.75 - (y - 6) * 0.08 - (x - 2) * 0.008,
    ),
    R.wicker,
  );
  p.shape(sphere(15, 5.5, 2.4, 1.6, 0.4), R.wood);
  return p.render();
}

export function clothespinShot(): HTMLCanvasElement {
  const p = new Painter(6, 13);
  p.shape(cyl(0.5, 0.5, 2.6, 12.5, 1), R.wood);
  p.shape(cyl(3.4, 0.5, 5.5, 12.5, 1), R.wood);
  p.shape(box(0, 5, 6, 6.6, 0.7), R.silver, { edge: false });
  return p.render();
}

/** Lint Moth: a dusty moth that flutters in bursts. */
export function moth(frame: number): HTMLCanvasElement {
  const p = new Painter(22, 16);
  const up = frame === 0;
  for (const s of [-1, 1]) {
    const pts: [number, number][] = up
      ? [
          [11, 7],
          [11 + s * 10, 1],
          [11 + s * 9.5, 8],
          [11 + s * 5, 12],
        ]
      : [
          [11, 6],
          [11 + s * 10, 9],
          [11 + s * 7, 14.5],
          [11 + s * 3, 12],
        ];
    p.shape(
      poly(pts, (x, y) => 0.75 - Math.abs(x - 11) * 0.03 - (noise2(Math.floor(x), Math.floor(y), 4) - 0.5) * 0.25),
      R.moth,
      { dither: true },
    );
    const ex = 11 + s * (up ? 6 : 6.5),
      ey = up ? 5.5 : 10;
    p.shape(sphere(ex, ey, 1.6, 1.6, 1), ['#3d2a1d', '#7a5638', '#f2e2c4'], { edge: '#3d2a1d' });
  }
  p.shape(tex(sphere(11, 8, 2.4, 4.2, 0.25), 0.15, 7), R.moth.slice(0, 5));
  p.px(10, 5, '#ff4f4f');
  p.px(12, 5, '#ff4f4f');
  p.px(9, 2, R.moth[1]);
  p.px(8, 1, R.moth[1]);
  p.px(13, 2, R.moth[1]);
  p.px(14, 1, R.moth[1]);
  return p.render();
}

/** Sock Skeleton: a rattling skeleton in a striped sock cap, armed with a bent coat hanger. */
export function sockSkeleton(frame: number): HTMLCanvasElement {
  const p = new Painter(26, 30);
  const s = frame ? 1 : 0;
  const bone = (x0: number, y0: number, x1: number, y1: number, shift = 0) => p.shape(cyl(x0, y0, x1, y1, 1, 0.3), R.bone, { shift });
  bone(9 - s, 21, 11 - s, 27);
  bone(15 + s, 21, 17 + s, 27);
  p.shape(sphere(9.5 - s, 27.8, 2.6, 1.4, 0.3), R.bone);
  p.shape(sphere(16.5 + s, 27.8, 2.6, 1.4, 0.3), R.bone);
  p.shape(sphere(13, 20.5, 4.5, 2, 0.3), R.bone);
  bone(12, 12, 14, 20);
  for (const y of [13, 15.5, 18]) p.shape(cyl(8.5 + (y - 13) * 0.3, y, 17.5 - (y - 13) * 0.3, y + 1.4, 0.7, 0.35), R.bone);
  bone(5, 13 + s, 7, 20 + s);
  bone(19, 13 - s, 21, 20 - s);
  p.shape(sphere(6, 21 + s, 1.8, 1.6, 0.3), R.bone);
  p.shape(sphere(20, 20 - s, 1.8, 1.6, 0.3), R.bone);
  // coat hanger
  const hc = R.silver[4];
  for (let i = 0; i <= 6; i++) {
    p.px(20 + i * 0.5, 19 - s - i, hc);
    p.px(20 - i * 0.2, 19 - s - i, hc);
  }
  for (let x = 18; x <= 23; x++) p.px(x, 13 - s, hc);
  p.px(23, 12 - s, hc);
  p.px(22, 11 - s, hc);
  const skull = p.shape(sphere(13, 7.5, 6.2, 5.6, 0.3), R.bone);
  p.shape(cyl(9.5, 10, 16.5, 13, 1, 0.3), R.bone);
  for (const ex of [10.3, 15.7]) p.shape(sphere(ex, 8, 1.8, 2, 0.05), ['#120d16', '#2a2030'], { clip: skull, edge: false });
  p.px(10, 8, '#5ff0ff');
  p.px(15, 8, '#5ff0ff');
  for (let x = 10; x <= 16; x += 2) p.px(x, 11.5, R.bone[1]);
  p.px(13, 10, R.bone[1]);
  // striped sock cap with a floppy toe
  p.shape(
    poly(
      [
        [6.5, 6],
        [19.5, 6],
        [21, 1],
        [24, 3.5],
        [22.5, 5],
        [19, 0.2],
        [8, 0.2],
      ],
      (x, y) => 0.7 - y * 0.05 - (x - 7) * 0.012,
    ),
    ['#5c1111', '#a52222', '#d63a3a', '#f05b5b'],
  );
  for (let x = 7; x <= 20; x++) p.px(x, 5, x % 2 ? '#f4f0e6' : '#ffffff');
  for (let x = 8; x <= 19; x++) p.px(x, 2.5, '#f4f0e6');
  return p.render();
}

/** Static Wizard: a fuzzy sweater-robed wizard crackling with static, teleports and zaps. */
export function staticWizard(frame: number): HTMLCanvasElement {
  const p = new Painter(26, 30);
  const robe: Shader = poly(
    [
      [8, 12],
      [18, 12],
      [22, 28],
      [4, 28],
    ],
    (x, y) => 0.65 - Math.abs(x - 11.5) * 0.045 + (Math.floor(x) % 2 ? 0.07 : -0.04) - (y - 12) * 0.01,
  );
  p.shape(robe, R.purple, { dither: true });
  for (let x = 5; x <= 21; x += 3) p.px(x, 28 + (x % 2), R.purple[2]);
  p.shape(cyl(9, 19, 17, 21, 0, 0.5, 0), R.gold, { edge: false });
  for (const [hx, hy] of [
    [4, 17],
    [22, 17],
  ]) {
    p.shape(cyl(hx - 2.5, 13, hx + 2.5, 19, 1.5), R.purple, { shift: -1 });
    p.shape(sphere(hx, 19.5, 1.8, 1.6, 0.5), R.skin);
    if (frame) for (let i = 0; i < 4; i++) p.px(hx + (i % 2 ? 2 : -2) + (i > 1 ? 1 : 0), hy - 1 + i * 2, i % 2 ? '#fff27a' : '#ffffff');
  }
  p.shape(sphere(13, 10.5, 4.6, 3.9, 0.05), ['#08060f', '#1b1230'], { edge: false });
  p.shape(sphere(11.3, 10.6, 0.9, 0.8, 1), R.zap, { edge: false });
  p.shape(sphere(14.7, 10.6, 0.9, 0.8, 1), R.zap, { edge: false });
  p.px(11, 10, '#ffffff');
  p.px(14, 10, '#ffffff');
  p.shape(
    poly(
      [
        [5, 9],
        [21, 9],
        [16, 4],
        [17, -0.5],
        [11, 2],
        [9.5, 4],
      ],
      (x, y) => 0.75 - (x - 5) * 0.03 - y * 0.02,
    ),
    R.purple,
  );
  p.shape(box(5, 7.5, 21, 9.5, (x) => 0.85 - (x - 5) * 0.03), R.purple, { edge: R.purple[1] });
  const bolt = [
    [13, 3],
    [12, 4],
    [13, 5],
    [12, 6],
  ];
  for (const [x, y] of bolt) p.px(x, y, '#fff27a');
  return p.render();
}

/** Washer Mimic: a front-loader that bites. Its door is the mouth. */
export function washerMimic(frame: number): HTMLCanvasElement {
  const p = new Painter(28, 30);
  const open = frame ? 1.6 : 0;
  p.shape(sphere(6, 27.5, 2.5, 1.6, 0.2), R.stone);
  p.shape(sphere(22, 27.5, 2.5, 1.6, 0.2), R.stone);
  p.shape(cyl(2, 2, 26, 27, 3, 0.25, -0.15), R.enamel);
  p.shape(box(2.5, 7.5, 25.5, 8.2, 0.2), R.enamel, { edge: false });
  p.shape(box(4, 3.5, 11, 6, 0.1), ['#10141f', '#1d2333'], { edge: false });
  p.shape(sphere(6, 4.8, 1.3, 0.9, 1), R.fire, { edge: false });
  p.shape(sphere(9.4, 4.8, 1.3, 0.9, 1), R.fire, { edge: false });
  p.shape(sphere(20.5, 5, 2.2, 2, 0.3), R.silver);
  p.px(16, 4, '#5ee07a');
  const door = p.shape(sphere(14, 17.5, 9.2, 8.6, 0.3), R.silver);
  p.shape(sphere(14, 17.5, 7.2, 6.6 + open * 0.3, 0.1), ['#1a0b14', '#2b1020', '#4a1a2c'], { clip: door, edge: R.silver[1] });
  p.shape(sphere(14, 21.5 + open, 4.5, 2.2, 0.5), R.pink, { edge: false });
  for (let i = 0; i < 6; i++) {
    const tx = 8.5 + i * 2.2;
    const ty = 11.8 + Math.abs(i - 2.5) * 0.6;
    p.px(tx, ty, '#ffffff');
    p.px(tx + 1, ty, '#ffffff');
    p.px(tx + 0.5, ty + 1, '#e6e0d8');
    const by = 23.2 + open - Math.abs(i - 2.5) * 0.6;
    p.px(tx, by, '#ffffff');
    p.px(tx + 1, by, '#ffffff');
    p.px(tx + 0.5, by - 1, '#e6e0d8');
  }
  p.px(8, 14, '#9fd3ff');
  return p.render();
}

/** Granny Gloria, the laundromat owner who hands out the first weapon. */
export function granny(): HTMLCanvasElement {
  const p = new Painter(24, 30);
  p.shape(sphere(9, 28, 2.4, 1.3, 0.3), R.wood);
  p.shape(sphere(15, 28, 2.4, 1.3, 0.3), R.wood);
  p.shape(
    poly(
      [
        [7, 18],
        [17, 18],
        [19, 27.5],
        [5, 27.5],
      ],
      (x) => 0.65 - Math.abs(x - 11) * 0.04,
    ),
    R.purple,
  );
  p.shape(cyl(6.5, 12, 17.5, 21, 3), R.pink);
  p.shape(cyl(8.5, 14, 15.5, 25, 1.5, 0.6), R.white);
  p.shape(box(10, 19, 14, 21, 0.4), R.white);
  for (const sx of [4, 17]) p.shape(cyl(sx, 13, sx + 3, 20, 1.5), R.pink, { shift: -1 });
  p.shape(sphere(5.5, 20.5, 1.6, 1.5, 0.5), R.skin);
  p.shape(sphere(18.5, 20.5, 1.6, 1.5, 0.5), R.skin);
  p.shape(sphere(12, 8, 4.8, 4.6, 0.5), R.skin);
  const hair = ['#5b5a68', '#8f8e9e', '#c3c2cf', '#e9e8f1', '#ffffff'];
  p.shape(sphere(12, 1.8, 3, 2.4, 0.3), hair);
  p.shape(
    (x, y) => {
      const v = sphere(12, 6.6, 5.6, 4.4, 0.3)(x, y);
      return v === null || y > 6.5 + Math.abs(x - 12) * 0.5 ? null : v;
    },
    hair,
  );
  for (const gx of [10, 14]) {
    p.px(gx - 1, 8, INK);
    p.px(gx, 8, '#bfe6ff');
    p.px(gx + 1, 8, INK);
    p.px(gx, 9, INK);
  }
  p.px(12, 8, INK);
  p.px(11, 11, '#8a3b2a');
  p.px(12, 11, '#8a3b2a');
  p.px(13, 11, '#8a3b2a');
  p.px(9, 10, '#f29a9a');
  p.px(15, 10, '#f29a9a');
  return p.render();
}

export interface MonsterLib {
  lobber: HTMLCanvasElement[];
  brute: HTMLCanvasElement[];
  bruteL: HTMLCanvasElement[];
  moth: HTMLCanvasElement[];
  skeleton: HTMLCanvasElement[];
  wizard: HTMLCanvasElement[];
  mimic: HTMLCanvasElement[];
  granny: HTMLCanvasElement;
  lintWad: HTMLCanvasElement;
  pin: HTMLCanvasElement;
}

export function buildMonsters(): MonsterLib {
  const brute = [hamperBrute(0), hamperBrute(1)];
  return {
    lobber: [lintLobber(0), lintLobber(1)],
    brute,
    bruteL: brute.map(flipX),
    moth: [moth(0), moth(1)],
    skeleton: [sockSkeleton(0), sockSkeleton(1)],
    wizard: [staticWizard(0), staticWizard(1)],
    mimic: [washerMimic(0), washerMimic(1)],
    granny: granny(),
    lintWad: lintWad(),
    pin: clothespinShot(),
  };
}
