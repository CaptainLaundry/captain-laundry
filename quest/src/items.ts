import { box, cyl, Painter, poly, R, sphere } from './gfx';

export type ItemId = 'blade' | 'wand' | 'frisbee' | 'pod' | 'spray' | 'line' | 'shield' | 'softener' | 'map' | 'compass' | 'key' | 'bosskey' | 'crystal' | 'quarter' | 'heartbig';

const P = (w: number, h: number, f: (p: Painter) => void) => {
  const p = new Painter(w, h);
  f(p);
  return p.render();
};

export function heart(fill: 0 | 1 | 2): HTMLCanvasElement {
  return P(9, 8, (p) => {
    const shape = (x: number, y: number) => {
      const l = (x - 2.6) ** 2 + (y - 2.6) ** 2 < 6.2;
      const r = (x - 6.4) ** 2 + (y - 2.6) ** 2 < 6.2;
      const v = y > 2.2 && Math.abs(x - 4.5) < 4.6 - (y - 2.2) * 1.05;
      return l || r || v;
    };
    p.shape((x, y) => (shape(x, y) ? 0.2 : null), ['#2a1426', '#3c1d34'], { edge: false });
    if (fill)
      p.shape(
        (x, y) => (shape(x, y) && (fill === 2 || x < 4.5) ? 0.85 - (y / 8) * 0.55 - (x / 9) * 0.25 : null),
        ['#6c1320', '#be2730', '#ef4b4f', '#ff8a7a', '#ffd0c4'],
        { edge: false },
      );
    if (fill) p.px(2, 2, '#ffffff');
  });
}

export function quarter(size: 'sm' | 'lg' = 'sm'): HTMLCanvasElement {
  const r = size === 'sm' ? 4 : 6.5;
  const s = Math.ceil(r * 2 + 1);
  return P(s, s, (p) => {
    p.shape(sphere(s / 2, s / 2, r, r, 0.3), R.silver);
    p.shape(sphere(s / 2, s / 2, r - 1.3, r - 1.3, 0.5), R.silver, { edge: R.silver[2] });
    if (size === 'lg') {
      p.px(s / 2 - 1, s / 2 - 2, R.silver[1]);
      p.px(s / 2, s / 2 - 2, R.silver[1]);
      p.px(s / 2 - 2, s / 2 - 1, R.silver[1]);
      p.px(s / 2 - 1, s / 2, R.silver[1]);
      p.px(s / 2, s / 2 + 1, R.silver[1]);
    }
  });
}

export function smallKey(): HTMLCanvasElement {
  return P(9, 16, (p) => {
    p.shape(sphere(4.5, 4, 4, 4, 0.3), R.gold);
    p.shape(sphere(4.5, 4, 1.6, 1.6, 0), ['#16131f'], { edge: false });
    p.shape(cyl(3.5, 7, 5.6, 15, 0.5, 0.4), R.gold);
    p.shape(box(5.5, 11, 7.5, 12, 0.7), R.gold);
    p.shape(box(5.5, 13.5, 7, 14.5, 0.7), R.gold);
  });
}

const ICON: Record<ItemId, (p: Painter) => void> = {
  blade: (p) => {
    p.shape(cyl(6.5, 11, 9.5, 15.5, 1), R.wood);
    p.shape(cyl(3, 9.5, 13, 11.5, 1, 0.3, -0.5), R.gold);
    p.shape(cyl(6.8, 4, 9.2, 9.5, 0, 0.25, 0), R.silver);
    p.shape(sphere(8, 4, 4.4, 3.3, 0.25), R.red);
    p.px(6, 2, '#ffd0c4');
  },
  wand: (p) => {
    p.shape(cyl(7, 7, 9, 15.5, 1), R.purple);
    p.shape(sphere(8, 4.5, 3.8, 3.8, 0.4), R.water);
    p.px(6, 3, '#ffffff');
  },
  frisbee: (p) => {
    p.shape(sphere(8, 8.5, 7.4, 5.6, 0.35), ['#7c8eb0', '#b9c6dd', '#e6ecf6', '#ffffff']);
    p.shape(sphere(8, 8.5, 4.5, 3.2, 0.5), ['#2a7fc6', '#4ea4e0', '#8acdf2'], { edge: '#7c8eb0' });
    p.px(6, 7, '#ffffff');
  },
  pod: (p) => {
    p.shape(sphere(8, 9.5, 6.5, 5.8, 0.3), R.water);
    p.shape((x, y) => ((x - 8) ** 2 / 30 + (y - 9.5) ** 2 / 26 < 1 && x > 8 && y > 8 ? 0.8 : null), R.grass, { edge: false });
    p.shape((x, y) => ((x - 8) ** 2 / 30 + (y - 9.5) ** 2 / 26 < 1 && x < 8 && y > 10 ? 0.8 : null), R.fire, { edge: false });
    p.shape(cyl(7, 1, 9, 4.5, 0.5), R.silver);
    p.px(9, 0, '#ffe14d');
    p.px(10, 0, '#ff9636');
    p.px(5, 6, '#ffffff');
    p.px(5, 7, '#ffffff');
  },
  spray: (p) => {
    p.shape(cyl(4, 7, 12, 15.5, 2, 0.3), R.water);
    p.shape(box(5, 10, 11, 13, 0.85), R.white, { edge: false });
    p.shape(cyl(6, 3, 11, 7, 1), R.white);
    p.shape(cyl(1.5, 2.5, 7, 4.5, 1), R.white);
    p.shape(cyl(9, 5, 11, 9.5, 0.5), R.red);
  },
  line: (p) => {
    p.shape(sphere(6.5, 9, 5.8, 5.8, 0.3), R.red);
    p.shape(sphere(6.5, 9, 3, 3, 0.4), R.silver, { edge: R.red[1] });
    p.shape(sphere(6.5, 9, 1, 1, 0), ['#16131f'], { edge: false });
    for (let x = 11; x <= 14; x++) p.px(x, 7 - (x - 11) * 1.2, '#efe7d4');
    p.shape(cyl(12.5, 0.5, 15, 4, 0.5), R.wood);
  },
  shield: (p) => {
    const sh = poly(
      [
        [8, 0.5],
        [13, 4],
        [13.5, 14],
        [8, 15.5],
        [2.5, 14],
        [3, 4],
      ],
      (x, y) => 0.75 - (x - 3) * 0.035 - y * 0.012,
    );
    p.shape(sh, R.silver);
    p.shape(
      poly(
        [
          [8, 2.5],
          [11.5, 5],
          [11.8, 13],
          [8, 14],
          [4.2, 13],
          [4.5, 5],
        ],
        (x, y) => 0.7 - (x - 4) * 0.03 - y * 0.01,
      ),
      R.water,
      { edge: R.silver[1] },
    );
    for (const [x, y] of [
      [6, 6],
      [10, 8],
      [7, 11],
      [9, 4],
    ]) {
      p.px(x, y, '#ffffff');
      p.px(x + 1, y, '#ff9fc4');
    }
  },
  softener: (p) => {
    p.shape(cyl(6, 0.5, 10, 3.5, 0.5), R.white);
    p.shape(sphere(8, 10, 6.4, 5.8, 0.3), R.purple);
    p.shape(cyl(6.5, 3, 9.5, 6, 0), R.purple);
    p.shape(box(4.5, 9, 11.5, 12.5, 0.9), R.white, { edge: false });
    p.px(7, 10, '#ef4b4f');
    p.px(9, 10, '#ef4b4f');
    p.px(8, 11, '#ef4b4f');
    p.px(5, 7, '#ffffff');
  },
  map: (p) => {
    p.shape(box(1, 2, 15, 14, (x) => 0.75 - (Math.floor(x / 5) % 2) * 0.2), R.dirt);
    p.shape(box(4, 5, 7, 7, 0.3), R.teal, { edge: false });
    p.shape(box(8, 8, 12, 11, 0.3), R.teal, { edge: false });
    p.px(10, 9, '#ef4b4f');
  },
  compass: (p) => {
    p.shape(sphere(8, 8, 7, 7, 0.3), R.gold);
    p.shape(sphere(8, 8, 5, 5, 0.6), R.white, { edge: R.gold[1] });
    p.px(8, 4, '#ef4b4f');
    p.px(8, 5, '#ef4b4f');
    p.px(8, 6, '#ef4b4f');
    p.px(8, 9, R.silver[2]);
    p.px(8, 10, R.silver[2]);
  },
  key: (p) => {
    p.shape(sphere(8, 4, 3.6, 3.6, 0.3), R.gold);
    p.shape(sphere(8, 4, 1.4, 1.4, 0), ['#16131f'], { edge: false });
    p.shape(cyl(7, 7, 9, 15, 0.5, 0.4), R.gold);
    p.shape(box(9, 11, 11, 12, 0.7), R.gold);
  },
  bosskey: (p) => {
    p.shape(sphere(8, 4.5, 4.4, 4.4, 0.3), R.purple);
    p.shape(sphere(8, 4.5, 1.8, 1.8, 0), ['#16131f'], { edge: false });
    p.shape(cyl(6.8, 8, 9.2, 15.5, 0.5, 0.4), R.gold);
    p.shape(box(9, 11, 12, 13, 0.7), R.gold);
  },
  crystal: (p) => {
    p.shape(
      poly(
        [
          [8, 0.5],
          [14, 6],
          [8, 15.5],
          [2, 6],
        ],
        (x, y) => (x < 8 ? 0.85 - y * 0.03 : 0.55 - y * 0.03),
      ),
      R.water,
    );
    p.shape(box(2, 5.6, 14, 6.4, 0.95), R.water, { edge: false });
    p.px(5, 4, '#ffffff');
  },
  quarter: (p) => {
    p.shape(sphere(8, 8, 6.5, 6.5, 0.3), R.silver);
    p.shape(sphere(8, 8, 5, 5, 0.5), R.silver, { edge: R.silver[2] });
    p.px(7, 6, R.silver[1]);
    p.px(8, 6, R.silver[1]);
    p.px(7, 8, R.silver[1]);
    p.px(8, 10, R.silver[1]);
  },
  heartbig: (p) => {
    const shape = (x: number, y: number) => {
      const l = (x - 4.8) ** 2 + (y - 5) ** 2 < 17;
      const r = (x - 11.2) ** 2 + (y - 5) ** 2 < 17;
      const v = y > 4.5 && Math.abs(x - 8) < 8 - (y - 4.5) * 0.85;
      return l || r || v;
    };
    p.shape((x, y) => (shape(x, y) ? 0.9 - y * 0.04 - x * 0.02 : null), ['#6c1320', '#be2730', '#ef4b4f', '#ff8a7a', '#ffd0c4'], { edge: R.gold[2] });
    p.px(4, 3, '#ffffff');
    p.px(5, 3, '#ffffff');
    p.px(4, 4, '#ffffff');
  },
};

export function buildIcons(): Record<ItemId, HTMLCanvasElement> {
  const out = {} as Record<ItemId, HTMLCanvasElement>;
  for (const k of Object.keys(ICON) as ItemId[]) out[k] = P(16, 16, ICON[k]);
  return out;
}

export const ITEM_NAMES: Record<ItemId, string> = {
  blade: 'PLUNGER BLADE',
  wand: 'WASH WAND',
  frisbee: 'FRISBEE SHEET',
  pod: 'POD BOMBS',
  spray: 'SPRAY BOTTLE',
  line: 'CLOTHESLINE',
  shield: 'IRONING BOARD',
  softener: 'SOFTENER',
  map: 'MAP',
  compass: 'LINT COMPASS',
  key: 'SMALL KEY',
  bosskey: 'BIG KEY',
  crystal: 'FRESH CRYSTAL',
  quarter: 'QUARTER',
  heartbig: 'HEART CONTAINER',
};

