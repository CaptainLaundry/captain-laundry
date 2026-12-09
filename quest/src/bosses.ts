import { box, cyl, INK, noise2, Painter, poly, R, sphere, Shader } from './gfx';

const tex = (f: Shader, amt: number, seed: number): Shader => (x, y) => {
  const v = f(x, y);
  return v === null ? null : v + (noise2(Math.floor(x / 2), Math.floor(y / 2), seed) - 0.5) * amt;
};
const fuzz = (seed: number) => (a: number) => 1 + 0.06 * Math.sin(a * 11 + seed) + 0.04 * Math.sin(a * 17 + seed);

/** Lint Trap Dragon body: a hulking mound of dryer lint with a lint-screen belly and stubby claws. */
export function dragonBody(frame: number): HTMLCanvasElement {
  const p = new Painter(80, 56);
  const s = frame ? 1 : 0;
  for (const [x, sh] of [
    [14, -1],
    [66, -1],
  ])
    p.shape(tex(sphere(x, 46 + s, 9, 7, 0.2, fuzz(x)), 0.2, x), R.lint, { shift: sh, dither: true });
  for (const x of [8, 18, 62, 72]) p.shape(poly([[x - 2, 50 + s], [x + 2, 50 + s], [x, 55 + s]], () => 0.8), R.bone);
  // wings: folded fuzzy sheets
  for (const sd of [-1, 1]) {
    const cx = 40 + sd * 30;
    p.shape(
      poly(
        [
          [40 + sd * 14, 14],
          [cx + sd * 8, 2],
          [cx + sd * 10, 18],
          [cx + sd * 4, 30],
          [40 + sd * 18, 30],
        ],
        (x, y) => 0.55 - y * 0.008 + (Math.floor(x) % 4 === 0 ? -0.15 : 0),
      ),
      R.purple,
      { shift: -1 },
    );
  }
  p.shape(tex(sphere(40, 30, 27, 21, 0.2, fuzz(3)), 0.22, 5), R.lint, { dither: true });
  // lint-trap screen belly
  const belly = p.shape(cyl(29, 24, 51, 46, 5, 0.3), R.silver);
  for (let y = 27; y < 45; y += 3) for (let x = 31; x < 50; x++) p.px(x, y, R.silver[1], belly);
  for (let x = 33; x < 50; x += 4) for (let y = 26; y < 45; y++) if (p.get(x, y)) p.px(x, y, R.silver[2], belly);
  p.shape(sphere(40, 35, 4, 4, 0.5), R.fire, { edge: false, clip: belly });
  return p.render();
}

/** Dragon head on a long neck: open or closed jaws. */
export function dragonHead(open: boolean, hurt = false): HTMLCanvasElement {
  const p = new Painter(40, 34);
  const ramp = hurt ? R.pink : R.lint;
  for (const sd of [-1, 1]) p.shape(poly([[20 + sd * 6, 8], [20 + sd * 15, -1], [20 + sd * 10, 10]], (x, y) => 0.8 - y * 0.02), R.bone);
  p.shape(tex(sphere(20, 14, 13, 11, 0.2, fuzz(9)), 0.2, 9), ramp, { dither: true });
  // snout with a silver lint-trap muzzle
  p.shape(cyl(9, 16, 31, 28 + (open ? 2 : 0), 5, 0.3), R.silver);
  if (open) {
    p.shape(cyl(11, 22, 29, 30, 4, 0.1), ['#1a0b14', '#3b1020', '#6a1a2c'], { edge: R.silver[1] });
    p.shape(sphere(20, 27, 6, 3, 0.8), R.fire, { edge: false });
    for (let x = 12; x <= 27; x += 3) {
      p.px(x, 22, '#ffffff');
      p.px(x + 1, 22, '#ffffff');
    }
  } else {
    for (let x = 11; x <= 29; x += 2) p.px(x, 23, R.silver[1]);
  }
  for (let y = 18; y < 22; y++) for (let x = 12; x < 29; x += 3) p.px(x, y, R.silver[2]);
  for (const ex of [13, 27]) {
    p.shape(sphere(ex, 11, 3.2, 2.6, 0.9), R.fire, { edge: INK });
    p.px(ex, 11, INK);
    p.px(ex, 10, INK);
  }
  p.px(10, 7, INK);
  p.px(11, 8, INK);
  p.px(30, 7, INK);
  p.px(29, 8, INK);
  return p.render();
}

export function dragonNeck(): HTMLCanvasElement {
  const p = new Painter(16, 14);
  p.shape(tex(sphere(8, 7, 7, 6, 0.2, fuzz(4)), 0.2, 4), R.lint, { dither: true });
  return p.render();
}

/** Spin Cycle King: a royal washing machine. The drum spins; when dizzy the door hangs open. */
export function spinKing(frame: number, mode: 'spin' | 'dizzy' | 'hurt'): HTMLCanvasElement {
  const p = new Painter(64, 66);
  const enamel = mode === 'hurt' ? R.pink : R.enamel;
  p.shape(sphere(14, 62, 6, 3, 0.2), R.stone);
  p.shape(sphere(50, 62, 6, 3, 0.2), R.stone);
  // arms
  for (const sd of [-1, 1]) {
    const ax = 32 + sd * 30;
    p.shape(cyl(ax - 4, 26 + (frame % 2) * 2 * sd, ax + 4, 44 + (frame % 2) * 2 * sd, 3), R.silver);
    p.shape(sphere(ax, 46 + (frame % 2) * 2 * sd, 5, 4.5, 0.3), R.purple);
  }
  p.shape(cyl(6, 12, 58, 62, 5, 0.25, -0.15), enamel);
  p.shape(box(6.5, 23, 57.5, 24, 0.2), enamel, { edge: false });
  // control panel with angry eyes
  p.shape(box(10, 15, 36, 21, 0.1), ['#10141f', '#1d2333'], { edge: false });
  for (const ex of [16, 30]) p.shape(sphere(ex, 18, 3, 1.8, 1), mode === 'dizzy' ? R.zap : R.fire, { edge: false });
  if (mode === 'dizzy') {
    p.px(15, 18, INK);
    p.px(17, 18, INK);
    p.px(29, 18, INK);
    p.px(31, 18, INK);
  }
  p.shape(sphere(48, 18, 4, 3.5, 0.3), R.gold);
  p.px(48, 15, INK);
  // drum door
  const door = p.shape(sphere(32, 42, 18, 16, 0.3), R.gold);
  if (mode === 'dizzy') {
    p.shape(sphere(32, 42, 14, 12, 0.1), ['#120a18', '#2a1030', '#4a1a40'], { clip: door, edge: R.gold[1] });
    p.shape(sphere(32, 44, 7, 6, 0.7), R.pink, { edge: false });
  } else {
    p.shape(sphere(32, 42, 14, 12, 0.5), R.water, { clip: door, edge: R.gold[1] });
    for (let i = 0; i < 3; i++) {
      const a = frame * 0.9 + (i * Math.PI * 2) / 3;
      for (let r = 2; r < 11; r++) p.px(32 + Math.cos(a + r * 0.18) * r, 42 + Math.sin(a + r * 0.18) * r * 0.86, i === 0 ? '#ffffff' : R.water[5]);
    }
    for (let i = 0; i < 5; i++) {
      const a = frame * 0.5 + i * 1.3;
      p.px(32 + Math.cos(a) * 7, 42 + Math.sin(a) * 6, '#ff7eb6');
    }
  }
  // crown
  p.shape(
    poly(
      [
        [16, 13],
        [48, 13],
        [50, 0],
        [42, 6],
        [32, -1],
        [22, 6],
        [14, 0],
      ],
      (x, y) => 0.85 - y * 0.03 - (x - 14) * 0.006,
    ),
    R.gold,
  );
  for (const [x, c] of [
    [22, '#ef4b4f'],
    [32, '#3d8bfd'],
    [42, '#38b24a'],
  ] as const)
    p.shape(sphere(x, 10, 2, 2, 0.8), [c, c, '#ffffff'], { edge: false });
  return p.render();
}
