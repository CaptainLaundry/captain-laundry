import { box, canvas, ctx, cyl, drawText, INK, noise2, Painter, poly, R, rng, sphere, Shader } from './gfx';

export const T = 24;
export const COLS = 16;
export const ROWS = 11;
export const RW = T * COLS;
export const RH = T * ROWS;

const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const smooth = (x: number, y: number, s: number) =>
  0.5 + 0.22 * Math.sin(x * 0.071 + y * 0.033 + s) + 0.18 * Math.sin(y * 0.093 - x * 0.047 + s * 2) + 0.1 * Math.sin((x + y) * 0.21 + s);

/**
 * Overworld ground for one screen, painted per pixel so it never tiles visibly.
 * Map chars: '.' grass, ',' dirt path, 'c' cobblestone, '~' water, 'F' flowers. Anything else is grass underneath.
 */
export function paintGround(map: string[], seed = 1): HTMLCanvasElement {
  const c = canvas(RW, RH);
  const g = c.getContext('2d')!;
  const img = g.createImageData(RW, RH);
  const d = img.data;
  const at = (tx: number, ty: number) => map[Math.max(0, Math.min(ROWS - 1, ty))][Math.max(0, Math.min(COLS - 1, tx))] ?? '.';
  const field = (x: number, y: number, set: string) => {
    const fx = x / T - 0.5,
      fy = y / T - 0.5;
    const x0 = Math.floor(fx),
      y0 = Math.floor(fy);
    const tx = fx - x0,
      ty = fy - y0;
    const v = (a: number, b: number) => (set.includes(at(a, b)) ? 1 : 0);
    const sx = tx * tx * (3 - 2 * tx),
      sy = ty * ty * (3 - 2 * ty);
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  };
  const G = R.grass.map(hex),
    D = R.dirt.map(hex),
    S = R.stone.map(hex),
    Wt = R.water.map(hex);
  for (let y = 0; y < RH; y++)
    for (let x = 0; x < RW; x++) {
      const n = noise2(x, y, seed);
      const jit = (noise2(x >> 1, y >> 1, seed + 7) - 0.5) * 0.22;
      const water = field(x, y, '~') + jit * 0.6;
      const cob = field(x, y, 'c') + jit;
      const path = field(x, y, ',c') + jit;
      let col: number[];
      if (water > 0.5) {
        const depth = Math.min(1, (water - 0.5) * 3);
        let i = 2 + Math.round(depth * 1.4);
        const row = Math.floor(y / 7);
        if (y % 7 === 0 && (x + row * 11) % 23 < 5 && depth > 0.3) i = 5;
        else if (y % 7 === 1 && (x + row * 11) % 23 < 5 && (x + row * 11) % 23 > 0 && depth > 0.3) i = 4;
        if (water < 0.58) i = 6;
        col = Wt[Math.min(6, i)];
      } else if (water > 0.42) {
        col = S[n > 0.5 ? 4 : 3];
      } else if (cob > 0.5) {
        const bx = (x + (Math.floor(y / 8) % 2) * 6) % 12,
          by = y % 8;
        const mortar = bx === 0 || by === 0;
        const v = noise2(Math.floor((x + (Math.floor(y / 8) % 2) * 6) / 12), Math.floor(y / 8), seed + 3);
        let i = mortar ? 2 : 4 + (v > 0.6 ? 1 : 0) - (v < 0.25 ? 1 : 0);
        if (!mortar && (bx === 1 || by === 1)) i = Math.min(6, i + 1);
        if (!mortar && (bx === 11 || by === 7)) i = Math.max(2, i - 1);
        col = S[i];
      } else if (path > 0.5) {
        let i = 3 + (smooth(x, y, seed) > 0.68 ? 1 : 0);
        if (path < 0.56) i = 2;
        if (n > 0.985) i = 5;
        else if (n < 0.012) i = 1;
        col = D[i];
      } else {
        const v = smooth(x, y, seed + 1);
        let i = v > 0.74 ? 4 : v < 0.3 ? 2 : 3;
        if (path > 0.38) i = 2;
        if (water > 0.34) i = 2;
        if (n > 0.94) {
          i = Math.min(5, i + 1);
        } else if (noise2(x, y - 1, seed) > 0.94) i = Math.max(1, i - 1);
        col = G[i];
      }
      const o = (y * RW + x) * 4;
      d[o] = col[0];
      d[o + 1] = col[1];
      d[o + 2] = col[2];
      d[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const r = rng(seed * 31);
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      if (at(tx, ty) !== 'F') continue;
      for (let i = 0; i < 5; i++) drawFlower(g, tx * T + 3 + r() * 18, ty * T + 3 + r() * 18, ['#ff7eb6', '#f7c948', '#ffffff', '#b27ff0'][Math.floor(r() * 4)]);
    }
  return c;
}

function drawFlower(g: CanvasRenderingContext2D, x: number, y: number, col: string) {
  x = Math.round(x);
  y = Math.round(y);
  g.fillStyle = R.grass[1];
  g.fillRect(x, y + 2, 1, 2);
  g.fillStyle = col;
  g.fillRect(x - 1, y, 3, 1);
  g.fillRect(x, y - 1, 1, 3);
  g.fillStyle = '#ffe14d';
  g.fillRect(x, y, 1, 1);
}

// ---------------------------------------------------------------------------
// Overworld props
// ---------------------------------------------------------------------------
const leafTex = (f: Shader, seed: number): Shader => (x, y) => {
  const v = f(x, y);
  if (v === null) return null;
  const n = noise2(Math.floor(x / 2), Math.floor(y / 2), seed);
  return v + (n - 0.5) * 0.28;
};

export function tree(seed: number): HTMLCanvasElement {
  const p = new Painter(34, 36);
  p.shape(sphere(17, 32, 13, 3.5, 0), ['#173d1f', '#1f4f27'], { edge: false });
  p.shape(cyl(13.5, 22, 20.5, 33, 2), R.wood);
  const lobes: [number, number, number][] = [
    [9, 18, 8],
    [25, 18, 8],
    [17, 20, 9],
    [11, 10, 8],
    [23, 10, 8],
    [17, 8, 9.5],
  ];
  for (const [x, y, r] of lobes) p.shape(leafTex(sphere(x, y, r, r * 0.92, 0.18), seed + x), R.leaf, { dither: true, edge: R.leaf[1] });
  return p.render();
}

export function bush(seed: number): HTMLCanvasElement {
  const p = new Painter(24, 22);
  p.shape(sphere(12, 19, 10, 2.5, 0), ['#173d1f', '#1f4f27'], { edge: false });
  for (const [x, y, r] of [
    [7, 13, 6],
    [17, 13, 6],
    [12, 9, 7],
  ] as const)
    p.shape(leafTex(sphere(x, y, r, r * 0.9, 0.2), seed + x), R.leaf, { dither: true, edge: R.leaf[1] });
  const fr = rng(seed);
  for (let i = 0; i < 3; i++) p.px(5 + fr() * 14, 6 + fr() * 9, ['#ff7eb6', '#ffffff', '#f7c948'][i]);
  return p.render();
}

export function boulder(seed: number): HTMLCanvasElement {
  const p = new Painter(24, 22);
  p.shape(sphere(12, 18.5, 10, 2.8, 0), ['#173d1f', '#1f4f27'], { edge: false });
  p.shape(
    leafTex(sphere(12, 11, 10, 8.5, 0.15, (a) => 1 + 0.06 * Math.sin(a * 5 + seed)), seed),
    R.stone,
  );
  p.px(8, 6, R.stone[6]);
  p.px(9, 6, R.stone[6]);
  return p.render();
}

export function signPost(): HTMLCanvasElement {
  const p = new Painter(22, 24);
  p.shape(cyl(9, 12, 13, 23, 1), R.wood);
  p.shape(cyl(1, 2, 21, 13, 2, 0.35, -0.3), R.wood);
  p.shape(box(3, 5, 19, 6, 0.25), R.wood, { edge: false });
  p.shape(box(3, 9, 15, 10, 0.25), R.wood, { edge: false });
  return p.render();
}

export function clothesline(seed: number): HTMLCanvasElement {
  const W = 96,
    H = 44;
  const p = new Painter(W, H);
  const r = rng(seed);
  p.shape(cyl(2, 4, 5, 42, 1), R.wood);
  p.shape(cyl(W - 6, 4, W - 3, 42, 1), R.wood);
  p.shape(cyl(0, 4, 7, 6.5, 1), R.wood);
  p.shape(cyl(W - 8, 4, W - 1, 6.5, 1), R.wood);
  const sag = (x: number) => 6 + Math.sin(((x - 5) / (W - 10)) * Math.PI) * 4;
  for (let x = 6; x < W - 6; x++) p.px(x, sag(x), '#efe7d4');
  const ramps = [R.white.concat(['#ffffff']), R.pink, R.water.slice(2), ['#5a4a00', '#a88400', '#f2d22a', '#fff27a'], R.teal.slice(2)];
  let x = 9;
  while (x < W - 20) {
    const w = 10 + Math.floor(r() * 6),
      h = 13 + Math.floor(r() * 7);
    const y = sag(x + w / 2) + 0.5;
    const ramp = ramps[Math.floor(r() * ramps.length)];
    const shirt = r() < 0.5;
    const shape: Shader = shirt
      ? poly(
          [
            [x, y],
            [x + w, y],
            [x + w + 3, y + 4],
            [x + w, y + 6],
            [x + w, y + h],
            [x, y + h],
            [x, y + 6],
            [x - 3, y + 4],
          ],
          (px) => 0.75 - (px - x) * 0.025,
        )
      : box(x, y, x + w, y + h, (px, py) => 0.78 - (px - x) * 0.025 + Math.sin(py * 0.9) * 0.05);
    p.shape(shape, ramp);
    p.px(x + 2, y - 1, R.wood[3]);
    p.px(x + w - 2, y - 1, R.wood[3]);
    x += w + 6 + Math.floor(r() * 3);
  }
  return p.render();
}

export function fountain(t = 0): HTMLCanvasElement {
  const p = new Painter(72, 64);
  p.shape(sphere(36, 40, 34, 20, 0.2), R.stone);
  p.shape(sphere(36, 39, 29, 16, 0.4), R.water, { edge: R.stone[2] });
  p.shape(cyl(31, 14, 41, 38, 2), R.stone);
  p.shape(sphere(36, 15, 9, 4, 0.3), R.stone);
  p.shape(sphere(36, 14, 6.5, 2.6, 0.5), R.water, { edge: R.stone[2] });
  const r = rng(5 + t);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2,
      rr = 6 + r() * 20;
    const bx = 36 + Math.cos(a) * rr,
      by = 40 + Math.sin(a) * rr * 0.5;
    p.px(bx, by, '#d6f1ff');
    if (i % 3 === 0) p.px(bx + 1, by, '#ffffff');
  }
  for (let i = 0; i < 6; i++) p.shape(sphere(30 + i * 2.4, 6 - Math.sin(i + t) * 2, 1.6, 1.6, 0.6), R.water.slice(3), { edge: false });
  return p.render();
}

function roofShingles(x0: number, y0: number, x1: number, y1: number, ramp: string[]): Shader {
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    const row = Math.floor((y - y0) / 5);
    const off = row % 2 ? 4 : 0;
    const inRow = (y - y0) % 5;
    const seam = Math.floor(x + off) % 8 === 0;
    let v = 0.75 - (y - y0) / (y1 - y0) * 0.35 - (x - x0) / (x1 - x0) * 0.12;
    if (inRow > 3.6) v -= 0.35;
    else if (inRow < 1) v += 0.12;
    if (seam) v -= 0.2;
    return v + (ramp === R.roof ? 0 : 0);
  };
}

function brickWall(x0: number, y0: number, x1: number, y1: number): Shader {
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    const row = Math.floor((y - y0) / 4);
    const off = row % 2 ? 4 : 0;
    const mortar = Math.floor(y - y0) % 4 === 3 || Math.floor(x + off) % 8 === 7;
    return mortar ? 0.92 : 0.5 + (noise2(Math.floor((x + off) / 8), row, 4) - 0.5) * 0.25 - (x - x0) / (x1 - x0) * 0.08;
  };
}

/** The Curbside Laundromat: Granny Gloria's shop and the start of the adventure. */
export function laundromat(): HTMLCanvasElement {
  const W = 168,
    H = 112;
  const p = new Painter(W, H);
  p.shape(roofShingles(2, 8, W - 3, 50, R.roof), R.roof);
  p.shape(box(2, 46, W - 3, 50, 0.15), R.roof, { edge: false });
  p.shape(cyl(124, 0, 136, 22, 1), R.brick);
  p.shape(box(122, 0, 138, 3, 0.7), R.stone);
  const brickR = R.brick.slice(0, 5).concat(['#d9c2a8']);
  p.shape(brickWall(4, 50, W - 5, H - 3), brickR, { edge: R.brick[0] });
  // big front window with washers inside
  const win = p.shape(box(10, 62, 96, 100, 0.2), ['#0f1a33', '#1b2c52', '#2a4478'], { edge: R.silver[1] });
  for (let i = 0; i < 4; i++) {
    const wx = 21 + i * 21;
    p.shape(cyl(wx - 9, 70, wx + 9, 99, 1, 0.3), R.enamel, { clip: win, edge: R.enamel[0] });
    p.shape(sphere(wx, 86, 6.5, 6.5, 0.25), R.silver, { edge: R.enamel[0] });
    p.shape(sphere(wx, 86, 4.8, 4.8, 0.4), i % 2 ? R.water : R.pink, { edge: R.silver[1] });
  }
  for (let y = 63; y < 80; y++) for (let x = 11; x < 96; x++) if ((x - y + 400) % 31 === 0) p.px(x, y, '#c9e4ff');
  p.shape(box(9, 100, 97, 102, 0.6), R.stone);
  // glass door
  p.shape(box(108, 62, 132, H - 3, 0.25), R.silver);
  p.shape(box(111, 65, 129, H - 4, 0.3), ['#0f1a33', '#1b2c52', '#2a4478'], { edge: R.silver[1] });
  for (let y = 66; y < H - 4; y++) if (y % 9 < 2) for (let x = 112; x < 129; x++) if ((x + y) % 7 === 0) p.px(x, y, '#c9e4ff');
  p.shape(box(126, 84, 127, 90, 0.9), R.gold, { edge: false });
  p.shape(box(140, 66, 160, 90, 0.2), ['#0f1a33', '#1b2c52', '#2a4478'], { edge: R.silver[1] });
  p.shape(box(139, 90, 161, 92, 0.6), R.stone);
  // striped awning
  p.shape(
    (x, y) => {
      if (x < 6 || x > W - 7 || y < 52 || y > 61) return null;
      const scallop = y > 58 && Math.abs(((x - 6) % 10) - 5) > 3.5 - (61 - y);
      if (scallop) return null;
      return (Math.floor((x - 6) / 10) % 2 ? 0.95 : 0.35) - (y - 52) * 0.04;
    },
    ['#0b1438', '#1c3488', '#3d66d1', '#c9d6f2', '#ffffff'],
  );
  // sign board
  p.shape(cyl(42, 28, 126, 46, 3, 0.35, -0.3), ['#0b1438', '#132463', '#1c3488', '#2848ad', '#3d66d1'], { edge: R.gold[1] });
  const c = p.render();
  const g = ctx(c);
  drawText(g, 'CURBSIDE', 84 + 8, 34, '#ffe066', 8, 'center');
  swirl(g, 52, 32);
  return c;
}

export function swirl(g: CanvasRenderingContext2D, x: number, y: number, col = '#ffffff') {
  const rows = ['..WWW..', '.W...W.', 'W..WW..', 'W.W..W.', 'W..W.W.', '.W...W.', '..WWW..'];
  g.fillStyle = col;
  rows.forEach((r, yy) => {
    for (let xx = 0; xx < r.length; xx++) if (r[xx] === 'W') g.fillRect(x + xx, y + yy, 1, 1);
  });
}

/** The Quarter Shop. */
export function shop(): HTMLCanvasElement {
  const W = 96,
    H = 92;
  const p = new Painter(W, H);
  p.shape(roofShingles(2, 6, W - 3, 40, R.red), R.red);
  p.shape(box(2, 37, W - 3, 40, 0.15), R.red, { edge: false });
  const wall = ['#5a4636', '#8a7158', '#b89c7c', '#dcc3a0', '#f1dfc0'];
  p.shape(
    (x, y) => (x < 4 || x > W - 5 || y < 40 || y > H - 3 ? null : 0.62 - (x - 4) * 0.004 + (Math.floor(x) % 12 === 0 ? -0.3 : 0)),
    wall,
    { edge: wall[0] },
  );
  p.shape(box(36, 56, 60, H - 3, 0.25), R.wood);
  p.shape(box(39, 59, 57, H - 3, 0.12), ['#1a0f08', '#2e1a0c'], { edge: R.wood[1] });
  p.shape(sphere(54, 76, 1.2, 1.2, 0.8), R.gold, { edge: false });
  for (const wx of [10, 68]) {
    p.shape(box(wx, 54, wx + 18, 72, 0.2), ['#0f1a33', '#1b2c52', '#2a4478'], { edge: R.wood[1] });
    p.shape(box(wx + 8.5, 54, wx + 9.5, 72, 0.6), R.wood, { edge: false });
    p.shape(box(wx - 1, 72, wx + 19, 74, 0.6), R.wood);
  }
  p.shape(cyl(26, 22, 70, 36, 3, 0.4, -0.3), R.wood, { edge: R.wood[0] });
  const c = p.render();
  const g = ctx(c);
  drawText(g, 'SHOP', 51, 25, '#ffe066', 8, 'center');
  return c;
}

// ---------------------------------------------------------------------------
// Dungeon
// ---------------------------------------------------------------------------
export interface DungeonTheme {
  wall: string[];
  floor: string[];
  accent: string[];
}

export const LINT_LAIR: DungeonTheme = { wall: R.teal, floor: R.slate, accent: R.lint };

export type DoorKind = 'open' | 'locked' | 'shut' | 'wall' | 'boss';

/** Room frame: bevelled perspective walls with a doorway in the middle of each side. */
export function dungeonFrame(th: DungeonTheme, doors: { n: DoorKind; s: DoorKind; e: DoorKind; w: DoorKind }): HTMLCanvasElement {
  const p = new Painter(RW, RH);
  const B = 2 * T;
  const wallShade = (side: 'n' | 's' | 'e' | 'w') => (x: number, y: number) => {
    const along = side === 'n' || side === 's' ? x : y;
    const across = side === 'n' ? y : side === 's' ? RH - y : side === 'w' ? x : RW - x;
    const course = Math.floor(across / 8);
    const brick = Math.floor((along + (course % 2) * 8) / 16);
    const mortar = Math.floor(across) % 8 === 0 || Math.floor(along + (course % 2) * 8) % 16 === 0;
    const base = { n: 0.62, w: 0.5, e: 0.32, s: 0.26 }[side];
    const v = base + (noise2(brick, course, 11) - 0.5) * 0.18 + (across / B) * 0.12;
    return mortar ? v - 0.22 : v;
  };
  p.shape(poly([[0, 0], [RW, 0], [RW - B, B], [B, B]], wallShade('n')), th.wall, { edge: false });
  p.shape(poly([[0, RH], [RW, RH], [RW - B, RH - B], [B, RH - B]], wallShade('s')), th.wall, { edge: false });
  p.shape(poly([[0, 0], [B, B], [B, RH - B], [0, RH]], wallShade('w')), th.wall, { edge: false });
  p.shape(poly([[RW, 0], [RW - B, B], [RW - B, RH - B], [RW, RH]], wallShade('e')), th.wall, { edge: false });
  p.shape(box(0, 0, RW, 3, 0.1), th.wall, { edge: false });
  p.shape(box(0, RH - 4, RW, RH, 0.05), th.wall, { edge: false });
  p.shape(box(0, 0, 3, RH, 0.1), th.wall, { edge: false });
  p.shape(box(RW - 4, 0, RW, RH, 0.05), th.wall, { edge: false });
  p.shape(box(B - 3, B - 3, RW - B + 2, B - 1, 0.95), th.wall, { edge: false });
  // floor
  p.shape(
    (x, y) => {
      if (x < B || y < B || x >= RW - B || y >= RH - B) return null;
      const lx = (x - B) % T,
        ly = (y - B) % T;
      const tx = Math.floor((x - B) / T),
        ty = Math.floor((y - B) / T);
      let v = 0.45 + (noise2(tx, ty, 21) - 0.5) * 0.12;
      if (lx < 1 || ly < 1) v = 0.15;
      else if (lx < 2.5 || ly < 2.5) v += 0.22;
      else if (lx > T - 2.5 || ly > T - 2.5) v -= 0.15;
      else if ((lx > 6 && lx < 18 && ly > 6 && ly < 18) && ((lx + ly) % 6 < 1)) v -= 0.06;
      if (y < B + 6) v -= (B + 6 - y) * 0.05;
      return v;
    },
    th.floor,
    { edge: false },
  );
  const c = p.render(false);
  const g = ctx(c);
  const cx = RW / 2,
    cy = RH / 2;
  door(g, th, cx - T, 0, 'n', doors.n);
  door(g, th, cx - T, RH - B, 's', doors.s);
  door(g, th, 0, cy - T, 'w', doors.w);
  door(g, th, RW - B, cy - T, 'e', doors.e);
  return c;
}

function door(g: CanvasRenderingContext2D, th: DungeonTheme, x: number, y: number, side: 'n' | 's' | 'e' | 'w', kind: DoorKind) {
  if (kind === 'wall') return;
  const horiz = side === 'n' || side === 's';
  const w = horiz ? 2 * T : 2 * T,
    h = 2 * T;
  const p = new Painter(w, h);
  // stone arch frame drawn as if on the north wall, then rotated
  p.shape(cyl(0, 0, 47, 47, 6, 0.3, -0.4), th.wall, { edge: th.wall[0] });
  p.shape(box(9, 10, 38, 47, 0.1), ['#05060b', '#0c0f18'], { edge: false });
  p.shape(sphere(23.5, 13, 14.5, 7, 0.1), ['#05060b', '#0c0f18'], { edge: false });
  if (kind === 'locked' || kind === 'boss') {
    const wood = kind === 'boss' ? R.purple : R.wood;
    p.shape(box(9, 8, 38, 47, (xx, yy) => 0.55 - (xx - 9) * 0.008 + (Math.floor(xx) % 6 === 0 ? -0.25 : 0) - (yy > 44 ? 0.2 : 0)), wood, { edge: wood[0] });
    p.shape(box(9, 18, 38, 20, 0.7), R.silver, { edge: false });
    p.shape(box(9, 36, 38, 38, 0.7), R.silver, { edge: false });
    p.shape(cyl(17, 22, 30, 35, 3, 0.3, -0.3), R.gold, { edge: R.gold[0] });
    p.shape(sphere(23.5, 22, 4.5, 4.5, 0.3), R.silver, { edge: false });
    p.shape(sphere(23.5, 22, 2.4, 2.4, 0), ['#1a1424'], { edge: false });
    p.px(23, 27, INK);
    p.px(24, 27, INK);
    p.px(23, 28, INK);
    p.px(24, 28, INK);
    p.px(23, 29, INK);
    p.px(24, 29, INK);
  } else if (kind === 'shut') {
    for (let bx = 12; bx <= 35; bx += 5) p.shape(cyl(bx, 8, bx + 2.5, 47, 1), R.silver);
    p.shape(box(9, 26, 38, 28, 0.6), R.silver);
  }
  const img = p.render(false);
  const turns = { n: 0, e: 1, s: 2, w: 3 }[side];
  g.save();
  g.translate(x + w / 2, y + h / 2);
  g.rotate((turns * Math.PI) / 2);
  g.drawImage(img, -w / 2, -h / 2);
  g.restore();
}

export function pushBlock(th: DungeonTheme): HTMLCanvasElement {
  const p = new Painter(T, T);
  p.shape(box(0, 0, 23.9, 23.9, (x, y) => {
    const e = Math.min(x, y, 23.9 - x, 23.9 - y);
    if (e < 3) return x + y < 24 ? 0.95 - e * 0.05 : 0.2;
    return 0.55 + (noise2(Math.floor(x / 3), Math.floor(y / 3), 5) - 0.5) * 0.1;
  }), th.wall, { edge: false });
  for (let i = 3; i < 21; i++) p.px(i, i, th.wall[4]);
  return p.render(false);
}

export function floorSwitch(pressed: boolean): HTMLCanvasElement {
  const p = new Painter(T, T);
  p.shape(cyl(3, 3, 21, 21, 3, 0.25, -0.4), R.stone);
  p.shape(sphere(12, pressed ? 13 : 11.5, 5.5, pressed ? 3.5 : 5, 0.25), pressed ? R.teal : R.red);
  return p.render();
}

/** A gargoyle carved like a washing machine. */
export function statue(th: DungeonTheme): HTMLCanvasElement {
  const p = new Painter(T, 30);
  p.shape(sphere(12, 27, 10, 2.5, 0), ['#0c0f18', '#121825'], { edge: false });
  p.shape(cyl(2, 12, 22, 28, 2, 0.25), th.wall);
  p.shape(sphere(12, 20.5, 6, 6, 0.25), th.wall, { edge: th.wall[0] });
  p.shape(sphere(12, 20.5, 4, 4, 0.1), th.wall.slice(0, 3), { edge: false });
  p.shape(sphere(12, 8, 8.5, 7.5, 0.2), th.wall);
  p.shape(sphere(8.5, 8, 1.5, 1.2, 1), R.fire, { edge: false });
  p.shape(sphere(15.5, 8, 1.5, 1.2, 1), R.fire, { edge: false });
  p.shape(poly([[4, 4], [2, -1], [7, 2]], () => 0.6), th.wall);
  p.shape(poly([[20, 4], [22, -1], [17, 2]], () => 0.6), th.wall);
  for (let x = 8; x <= 16; x += 2) p.px(x, 12, th.wall[0]);
  return p.render();
}

export function brazier(t: number): HTMLCanvasElement {
  const p = new Painter(20, 28);
  p.shape(cyl(4, 16, 16, 26, 2, 0.25), R.stone);
  p.shape(sphere(10, 16, 7.5, 2.8, 0.3), R.stone);
  const f = (x: number, y: number) => {
    const w = 5.5 * (1 - (16 - y) / 15) + Math.sin(y * 0.9 + t * 7) * 0.8;
    if (y > 16 || y < 1 || Math.abs(x - 10 - Math.sin(y * 0.5 + t * 5) * 1.2) > w) return null;
    return 0.25 + (16 - y) / 18 + (1 - Math.abs(x - 10) / 6) * 0.3;
  };
  p.shape(f, R.fire, { edge: false });
  return p.render();
}

export function lintPile(seed: number): HTMLCanvasElement {
  const p = new Painter(18, 10);
  const r = rng(seed);
  p.shape(sphere(9, 6, 8, 3.5, 0.3, (a) => 1 + 0.1 * Math.sin(a * 7 + r() * 6)), R.lint, { dither: true });
  return p.render();
}

export function chest(open = false): HTMLCanvasElement {
  const p = new Painter(T, 22);
  p.shape(cyl(1, 8, 23, 21, 2, 0.3), R.wood);
  if (!open) p.shape(cyl(1, 1, 23, 10, 3, 0.35, -0.5), R.wood);
  p.shape(box(1, 8, 23, 10, 0.6), R.gold, { edge: false });
  p.shape(box(10, 7, 14, 13, 0.7), R.gold);
  p.px(12, 11, INK);
  return p.render();
}
