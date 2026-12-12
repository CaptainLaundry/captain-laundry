// Props, gates, items, trophies and skylines, all painted in code with the quest Painter
// so they share the light direction and ramps of every other Captain Laundry game.
import { box, canvas, ctx, cyl, cylH, drawText, flipX, INK, noise2, Painter, poly, R, rng, sphere } from '../../quest/src/gfx';
import { RacerArt, RACERS, buildRacer } from './racers';
import { BERRY, CORAL, CYAN, ORANGE } from './racers';
import type { ItemId } from './race';
import type { GateKey, PropKey, ThemeId } from './tracks';

const RUBBER = ['#14161e', '#252836', '#3a3e4f', '#555a6e'];
const HAZ = ['#3a2a00', '#7a5800', '#c99a06', '#f2c21a', '#ffe066'];
const GREEN = ['#0e3a1a', '#17602a', '#25883b', '#3fae52', '#6fd27a', '#b4f2b8'];
const NEONP = ['#5a0a3c', '#a01870', '#e030a0', '#ff5cc8', '#ffb0e8'];
const NEONC = ['#064050', '#0a8098', '#14c8e0', '#5cf4ff', '#c8ffff'];
const SOCK = ['#5e5a52', '#9f978a', '#d8d2c4', '#f2eee4', '#ffffff'];
const STRIPE = ['#5c1111', '#a52222', '#d63a3a', '#f05b5b'];

const P = (w: number, h: number, f: (p: Painter) => void, outline: string | false = INK) => {
  const p = new Painter(w, h);
  f(p);
  return p.render(outline);
};

// ===========================================================================
// Roadside props (anchored bottom-centre)
// ===========================================================================
function washer(f: number, dryer: boolean): HTMLCanvasElement {
  return P(34, 40, (p) => {
    p.shape(cyl(2, 3, 32, 39, 2, 0.25, -0.1), R.enamel);
    p.shape(box(3, 3, 31, 9, (x) => 0.55 - (x - 3) * 0.01), dryer ? ORANGE : R.slate, { edge: R.slate[0] });
    for (const x of [8, 14]) p.shape(sphere(x, 6, 1.8, 1.8, 0.4), R.silver);
    p.px(24, 6, '#5ee07a');
    p.px(27, 6, dryer ? '#ffe066' : '#5d86e8');
    p.shape(sphere(17, 24, 11, 11, 0.3), R.silver);
    const glass = p.shape(sphere(17, 24, 8, 8, 0.2), dryer ? ['#14161e', '#2b2f3e', '#454a5e', '#6a6f86'] : ['#0c2348', '#123a72', '#1a5aa0', '#2a7fc6', '#4ea4e0']);
    if (dryer) {
      for (const [x, y, r, ramp] of [
        [13 + f * 2, 27 - f, 3, R.pink],
        [20 - f, 21 + f * 2, 3.2, R.yellow],
        [17, 28 - f * 3, 2.6, R.water],
      ] as const)
        p.shape(sphere(x, y, r, r * 0.8, 0.4), ramp, { clip: glass });
    } else {
      p.shape((x, y) => (Math.sin((x - 17) * 0.7 + (y - 24) * 0.5 + f * 2) > 0.3 ? 0.9 : null), ['#2a7fc6', '#4ea4e0', '#8acdf2'], { clip: glass, edge: false });
      for (const [x, y] of [
        [13 + f, 21],
        [20, 26 - f],
        [15, 28],
      ])
        p.px(x, y, '#ffffff');
    }
    p.px(12, 18, '#ffffff');
    p.px(13, 17, '#ffffff');
  });
}

function bottle(): HTMLCanvasElement {
  return P(18, 30, (p) => {
    p.shape(cyl(2, 8, 16, 29, 3, 0.25, -0.2), CYAN);
    p.shape(cyl(9, 4, 13, 9, 1), CYAN, { shift: -1 });
    p.shape(cylH(10, 5, 16, 9, 2), CYAN);
    p.shape(cyl(3, 1, 9, 6, 1, 0.3, -0.5), ORANGE);
    p.shape(box(4, 14, 14, 23, 0.85), R.white, { edge: CYAN[1] });
    p.shape(sphere(9, 18.5, 3, 3, 0.4), R.water);
    p.px(8, 17, '#ffffff');
  });
}

function table(): HTMLCanvasElement {
  return P(34, 22, (p) => {
    for (const x of [4, 29]) p.shape(cyl(x, 12, x + 2, 21, 0), R.silver);
    p.shape(cyl(1, 9, 33, 13, 1, 0.3, -0.6), R.wood);
    const stacks: [number, string[]][] = [
      [4, R.pink],
      [12, R.water],
      [20, R.yellow],
      [26, R.leaf],
    ];
    stacks.forEach(([x, ramp], i) => {
      for (let j = 0; j < 2 + (i % 2); j++) p.shape(cyl(x, 6 - j * 2.5, x + 6, 9 - j * 2.5, 1, 0.3, -0.4), ramp);
    });
  });
}

function crowd(f: number, theme: 'day' | 'night'): HTMLCanvasElement {
  return P(50, 32, (p) => {
    p.shape(box(1, 20, 49, 31, (x, y) => 0.6 - (y - 20) * 0.02), theme === 'night' ? R.purple : R.slate);
    p.shape(box(1, 25, 49, 26, 0.85), theme === 'night' ? NEONC : R.silver, { edge: false });
    const r = rng(7);
    const fans = [R.red, R.navy, R.yellow, R.pink, R.leaf, SOCK, R.lint, CORAL];
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 6; i++) {
        const x = 5 + i * 8 + row * 4,
          y = 14 + row * 7;
        const ramp = fans[Math.floor(r() * fans.length)];
        const up = (i + row + f) % 2 === 0;
        p.shape(cyl(x - 3, y - 3, x + 3, y + 5, 2), ramp);
        p.shape(sphere(x, y - 5, 3, 3, 0.4), ramp === SOCK || ramp === R.lint ? ramp : R.skin);
        p.px(x - 1, y - 5, INK);
        p.px(x + 1, y - 5, INK);
        if (up) {
          p.shape(cyl(x - 5, y - 9, x - 3.5, y - 2, 0.6), ramp, { shift: 1 });
          p.shape(cyl(x + 3.5, y - 9, x + 5, y - 2, 0.6), ramp, { shift: 1 });
        }
      }
  });
}

function crate(): HTMLCanvasElement {
  return P(22, 22, (p) => {
    p.shape(box(1, 1, 21, 21, (x, y) => 0.7 - (x + y) * 0.008), R.wood);
    p.shape(box(1, 1, 21, 3, 0.85), R.wood, { shift: 1 });
    p.shape(box(1, 19, 21, 21, 0.4), R.wood);
    p.shape(poly([[2, 18], [5, 18], [20, 4], [17, 4]], () => 0.8), R.wood);
    p.px(5, 7, R.wood[1]);
    p.px(16, 15, R.wood[1]);
  });
}

function crates(): HTMLCanvasElement {
  const c = canvas(34, 34);
  const g = ctx(c);
  const a = crate();
  g.drawImage(a, 0, 12);
  g.drawImage(a, 12, 12);
  g.drawImage(a, 6, 0);
  return c;
}

function forklift(): HTMLCanvasElement {
  return P(32, 32, (p) => {
    p.shape(cyl(1, 2, 3, 30, 0), R.slate);
    p.shape(cyl(1, 27, 9, 29, 0), R.silver);
    p.shape(cyl(6, 12, 28, 26, 2, 0.25, -0.2), HAZ);
    p.shape(box(12, 4, 26, 14, 0.2), ['#0c2348', '#1a5aa0'], { edge: R.slate[0] });
    p.shape(cylH(10, 3, 28, 5, 1), R.slate);
    p.shape(sphere(11, 27, 4, 4, 0.3), RUBBER);
    p.shape(sphere(24, 27, 4, 4, 0.3), RUBBER);
    p.px(26, 18, '#ef4b4f');
  });
}

function barrel(): HTMLCanvasElement {
  return P(16, 20, (p) => {
    p.shape(cyl(1, 2, 15, 19, 2, 0.25, -0.2), R.navy);
    for (const y of [6, 13]) p.shape(box(1, y, 15, y + 1, 0.7), R.silver, { edge: false });
    p.shape(cyl(2, 1, 14, 3, 1, 0.4, -0.7), R.navy, { shift: 1 });
    p.px(7, 9, '#ffe066');
    p.px(8, 9, '#ffe066');
  });
}

function shelf(): HTMLCanvasElement {
  return P(44, 50, (p) => {
    for (const x of [2, 40]) p.shape(cyl(x, 2, x + 2.5, 49, 0), ORANGE);
    for (const y of [16, 32, 47]) p.shape(box(2, y, 42, y + 2, 0.6), R.slate);
    const r = rng(3);
    for (const y of [4, 20, 35])
      for (let x = 5; x < 38; ) {
        const w = 6 + Math.floor(r() * 6);
        if (x + w > 39) break;
        p.shape(box(x, y + (12 - Math.min(11, w + 2)), x + w, y + 11, (xx) => 0.75 - (xx - x) * 0.02), r() < 0.5 ? R.wood : R.wicker);
        x += w + 1;
      }
  });
}

function tree(seed: number): HTMLCanvasElement {
  return P(40, 52, (p) => {
    p.shape(cyl(17, 30, 23, 51, 1), R.wood);
    const bump = (a: number) => 1 + 0.07 * Math.sin(a * 7 + seed);
    p.shape(sphere(20, 20, 17, 16, 0.25, bump), R.leaf, { dither: true });
    p.shape(sphere(12, 28, 9, 7, 0.25, bump), R.leaf, { shift: -1 });
    p.shape(sphere(29, 27, 9, 7, 0.25, bump), R.leaf, { shift: -1 });
    p.shape(sphere(17, 13, 7, 6, 0.5, bump), R.leaf, { shift: 1 });
  });
}

function bush(): HTMLCanvasElement {
  return P(26, 16, (p) => {
    const bump = (a: number) => 1 + 0.1 * Math.sin(a * 6);
    p.shape(sphere(13, 10, 12, 6, 0.3, bump), R.leaf);
    p.shape(sphere(9, 8, 5, 4, 0.5), R.leaf, { shift: 1 });
    p.px(18, 7, '#ff8ad8');
    p.px(6, 11, '#ffe066');
  });
}

function wetSign(): HTMLCanvasElement {
  return P(16, 22, (p) => {
    p.shape(poly([[2, 21], [8, 1], [14, 21]], (x) => 0.85 - (x - 2) * 0.03), HAZ);
    p.shape(box(5, 10, 11, 12, 0.2), RUBBER, { edge: false });
    p.px(8, 15, INK);
    p.px(8, 17, INK);
    p.px(8, 6, INK);
    p.px(7, 7, INK);
    p.px(9, 7, INK);
  });
}

function chevron(dir: 1 | -1): HTMLCanvasElement {
  const c = P(24, 20, (p) => {
    for (const x of [5, 18]) p.shape(cyl(x, 10, x + 1.6, 19, 0), R.silver);
    p.shape(box(1, 1, 23, 11, (x) => 0.75 - x * 0.01), R.red);
    for (const ox of [3, 10, 17]) {
      for (let i = 0; i < 4; i++) {
        p.px(ox + i, 2 + i, '#ffffff');
        p.px(ox + i, 9 - i, '#ffffff');
        p.px(ox + i + 1, 2 + i, '#ffffff');
        p.px(ox + i + 1, 9 - i, '#ffffff');
      }
    }
  });
  return dir > 0 ? c : flipX(c);
}

function basket(): HTMLCanvasElement {
  return P(26, 20, (p) => {
    const weave = (x: number, y: number) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 0.45 : 0.75);
    p.shape(poly([[2, 7], [24, 7], [21, 19], [5, 19]], weave), R.wicker);
    p.shape(cylH(1, 5, 25, 8, 1.5), R.wicker, { shift: 1 });
    p.shape(sphere(9, 5, 5, 3, 0.4), R.pink);
    p.shape(sphere(16, 4, 4, 3, 0.4), R.water);
    p.shape(sphere(20, 6, 3, 2, 0.4), R.yellow);
  });
}

function neon(f: number): HTMLCanvasElement {
  return P(22, 30, (p) => {
    p.shape(cyl(10, 14, 12, 29, 0), R.slate);
    p.shape(cyl(1, 1, 21, 15, 3, 0.3, -0.2), R.purple, { shift: -2 });
    const ramp = f ? NEONC : NEONP;
    p.shape(sphere(7, 8, 4, 4, 0.9), ramp, { edge: false });
    p.shape(sphere(14, 6, 3, 3, 0.9), f ? NEONP : NEONC, { edge: false });
    p.shape(sphere(15, 11, 2, 2, 0.9), ramp, { edge: false });
  });
}

function lightTower(): HTMLCanvasElement {
  return P(22, 64, (p) => {
    p.shape(cyl(9, 14, 13, 63, 0), R.slate);
    for (let y = 20; y < 60; y += 6) p.px(11, y, R.slate[4]);
    p.shape(cyl(1, 1, 21, 14, 1, 0.3, -0.2), R.slate);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) p.shape(sphere(4 + i * 4.6, 4.5 + r * 5, 2, 2, 0.95), ['#c9a406', '#fff27a', '#ffffff'], { edge: false });
  });
}

function speaker(): HTMLCanvasElement {
  return P(20, 28, (p) => {
    p.shape(cyl(1, 1, 19, 27, 2, 0.25, -0.2), RUBBER);
    p.shape(sphere(10, 8, 5, 5, 0.3), R.slate);
    p.shape(sphere(10, 8, 2.4, 2.4, 0.2), RUBBER);
    p.shape(sphere(10, 20, 6, 6, 0.3), R.slate);
    p.shape(sphere(10, 20, 3, 3, 0.2), NEONP, { edge: false });
  });
}

function flowers(): HTMLCanvasElement {
  return P(22, 12, (p) => {
    p.shape(sphere(11, 9, 10, 4, 0.3), R.leaf);
    const cols = ['#ff8ad8', '#ffe066', '#ffffff', '#ff6b6b', '#8acdf2'];
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 3.2,
        y = 4 + (i % 2) * 2;
      p.px(x, y, cols[i % cols.length]);
      p.px(x + 1, y, cols[i % cols.length]);
      p.px(x, y + 1, '#ffe066');
    }
  });
}

function pallet(): HTMLCanvasElement {
  return P(28, 18, (p) => {
    p.shape(box(1, 13, 27, 17, (x) => (x % 6 < 2 ? 0.3 : 0.7)), R.wood);
    for (const [x, ramp] of [
      [2, R.white],
      [10, R.water],
      [18, R.white],
    ] as const)
      p.shape(cyl(x, 4, x + 8, 13, 2, 0.3, -0.3), ramp);
    p.shape(cyl(6, 1, 14, 6, 2, 0.3, -0.3), CYAN);
  });
}

// ===========================================================================
// Gates over the road (drawn across the full road width)
// ===========================================================================
function gate(k: GateKey, f: number): HTMLCanvasElement {
  const w = 140,
    h = 56;
  const c = canvas(w, h);
  const g = ctx(c);
  const poleRamp = k === 'beam' ? HAZ : k === 'neonarch' ? R.slate : k === 'clothes' ? R.wood : R.silver;
  const poleL = P(8, h, (p) => p.shape(cyl(1, 2, 7, h - 1, 1), poleRamp));
  g.drawImage(poleL, 2, 0);
  g.drawImage(poleL, w - 10, 0);
  if (k === 'arch') {
    const banner = P(w - 16, 22, (p) => {
      p.shape(box(1, 1, w - 17, 21, (x, y) => 0.7 - y * 0.01), R.navy);
      p.shape(box(1, 1, w - 17, 4, (x) => (Math.floor(x / 3) % 2 ? 0.95 : 0.05)), ['#16131f', '#ffffff'], { edge: false });
      p.shape(box(1, 18, w - 17, 21, (x) => (Math.floor(x / 3 + 1) % 2 ? 0.95 : 0.05)), ['#16131f', '#ffffff'], { edge: false });
    });
    g.drawImage(banner, 8, 4);
    drawText(g, 'SUDS KART', w / 2, 11, '#ffe066', 8, 'center');
    g.fillStyle = '#1fb2c6';
    for (let i = 0; i < 6; i++) g.fillRect(16 + i * 21, 28, 6, 4 + ((i + f) % 2) * 2);
  } else if (k === 'clothes') {
    g.strokeStyle = '#e7ecf4';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(6, 6);
    g.quadraticCurveTo(w / 2, 16, w - 6, 6);
    g.stroke();
    const items: [number, string[], 'shirt' | 'sock' | 'sheet'][] = [
      [16, R.pink, 'shirt'],
      [34, SOCK, 'sock'],
      [48, R.water, 'sheet'],
      [74, R.yellow, 'shirt'],
      [92, STRIPE, 'sock'],
      [104, R.white, 'sheet'],
      [124, CORAL, 'shirt'],
    ];
    for (const [x, ramp, kind] of items) {
      const y = 6 + Math.sin((x / w) * Math.PI) * 9;
      const sw = (f ? 1 : -1) * (x % 3);
      const im = P(18, 22, (p) => {
        if (kind === 'shirt') {
          p.shape(poly([[3, 1], [15, 1], [17, 6], [14, 7], [14, 18 + sw * 0.3], [4, 18 - sw * 0.3], [4, 7], [1, 6]], (xx, yy) => 0.75 - yy * 0.02), ramp);
        } else if (kind === 'sock') {
          p.shape(cyl(6, 1, 11, 14, 2), ramp);
          p.shape(cylH(6 + sw * 0.4, 11, 16 + sw * 0.4, 16, 2.5), ramp);
        } else {
          p.shape(poly([[1, 1], [17, 1], [17 + sw, 20], [1 + sw, 19]], (xx, yy) => 0.8 - yy * 0.015 + Math.sin(xx * 0.8) * 0.05), ramp);
        }
      });
      g.drawImage(im, x - 9, y - 1);
      g.fillStyle = R.wood[3];
      g.fillRect(x - 1, y - 2, 2, 3);
    }
  } else if (k === 'beam') {
    const beam = P(w - 4, 12, (p) => {
      p.shape(box(1, 1, w - 6, 11, (x, y) => 0.65 - y * 0.02), R.slate);
      for (let x = 4; x < w - 8; x += 10) {
        p.shape(poly([[x, 2], [x + 2, 2], [x + 8, 10], [x + 6, 10]], () => 0.8), R.slate);
      }
    });
    g.drawImage(beam, 2, 0);
    for (let x = 24; x < w - 20; x += 30) {
      g.fillStyle = '#4b4f5b';
      g.fillRect(x, 12, 1, 8);
      const lamp = P(12, 8, (p) => {
        p.shape(poly([[1, 7], [3, 1], [9, 1], [11, 7]], (xx) => 0.75 - xx * 0.03), R.slate);
        p.shape(box(3, 6, 9, 7, 0.95), ['#c9a406', '#fff27a', '#ffffff'], { edge: false });
      });
      g.drawImage(lamp, x - 6, 18);
    }
  } else {
    const cols = ['#ff3fb4', '#ffa431', '#ffe066', '#7dff8a', '#2ef2ff', '#8e4fd2'];
    for (let i = 0; i < cols.length; i++) {
      g.strokeStyle = cols[(i + f) % cols.length];
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(w / 2, h, w / 2 - 6 - i * 2, h - 4 - i * 2, 0, Math.PI, 2 * Math.PI);
      g.stroke();
    }
    drawText(g, 'SPIN CYCLE', w / 2, 14, cols[f % cols.length], 8, 'center');
  }
  return c;
}

// ===========================================================================
// Items
// ===========================================================================
function icon(id: ItemId): HTMLCanvasElement {
  return P(18, 18, (p) => {
    switch (id) {
      case 'slick':
        p.shape(sphere(9, 12, 8, 4.5, 0.4, (a) => 1 + 0.12 * Math.sin(a * 5)), R.water);
        for (const [x, y, r] of [
          [6, 7, 2.6],
          [11, 5, 2],
          [13, 9, 1.8],
        ] as const)
          p.shape(sphere(x, y, r, r, 0.6), R.white.concat(['#ffffff']));
        break;
      case 'pod':
        p.shape(sphere(9, 9, 7.5, 6.5, 0.3), R.water);
        p.shape((x, y) => (Math.sin((x - 9) * 0.6 + (y - 9) * 0.4) > 0.2 ? 0.9 : null), R.white.concat(['#ffffff']), { clip: 1, edge: false });
        p.px(6, 5, '#ffffff');
        break;
      case 'bleach':
        p.shape(sphere(9, 9, 7.5, 6.5, 0.3), GREEN);
        p.shape((x, y) => (Math.abs(x - y) < 1.6 || Math.abs(x + y - 18) < 1.6 ? 0.9 : null), R.white.concat(['#ffffff']), { clip: 1, edge: false });
        p.shape(sphere(9, 9, 2.2, 2.2, 0.8), R.red, { edge: INK });
        break;
      case 'turbo':
        p.shape(sphere(9, 9, 8, 8, 0.3), R.silver);
        p.shape(sphere(9, 9, 6, 6, 0.2), CYAN);
        p.shape((x, y) => {
          const a = Math.atan2(y - 9, x - 9),
            r = Math.hypot(x - 9, y - 9);
          return r < 5.6 && Math.sin(a * 3 + r * 0.9) > 0.3 ? 0.95 : null;
        }, R.white.concat(['#ffffff']), { edge: false });
        p.shape(poly([[13, 2], [18, 6], [13, 9]], () => 0.9), ORANGE);
        break;
      case 'shock':
        p.shape(poly([[11, 1], [3, 10], [8, 10], [5, 17], [15, 7], [10, 7], [13, 1]], (x, y) => 0.95 - y * 0.03), ['#4a3800', '#a88400', '#f2d22a', '#fff27a', '#ffffff']);
        break;
      case 'shield':
        p.shape(sphere(9, 9, 8, 8, 0.6), ['#5a7aa8', '#8fb2dc', '#c4dcf5', '#eaf4ff', '#ffffff']);
        p.shape(sphere(9, 9, 5.5, 5.5, 0.5), R.pink, { clip: 1 });
        p.px(5, 5, '#ffffff');
        p.px(6, 4, '#ffffff');
        break;
      case 'star': {
        const pts: [number, number][] = [];
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2,
            r = i % 2 ? 3.6 : 8.4;
          pts.push([9 + Math.cos(a) * r, 9.5 + Math.sin(a) * r]);
        }
        p.shape(poly(pts, (x, y) => 0.95 - (x + y) * 0.02), R.gold);
        p.shape((x, y) => (Math.floor((x + y) / 3) % 3 === 0 ? 0.9 : null), ['#ff5cc8', '#ff8ad8'], { clip: 1, edge: false });
        p.shape((x, y) => (Math.floor((x + y) / 3) % 3 === 1 ? 0.9 : null), NEONC, { clip: 1, edge: false });
        p.px(7, 8, INK);
        p.px(11, 8, INK);
        break;
      }
    }
  });
}

function itemBox(f: number): HTMLCanvasElement {
  return P(20, 20, (p) => {
    const a = (f / 4) * Math.PI * 0.5;
    const s = Math.cos(a),
      cx = 10;
    const hw = 7 * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) * 0.82;
    p.shape(box(cx - hw, 2, cx + hw, 18, (x, y) => 0.55 + 0.25 * Math.sin((x - cx) * 0.3 + a * 2) - (y - 2) * 0.01), NEONC);
    p.shape(box(cx - hw + 2, 4, cx + hw - 2, 16, 0.5), ['#0a8098', '#14c8e0', '#5cf4ff'], { edge: false });
    const off = Math.round(s * 1);
    const q = ['.WWW.', 'W...W', '...W.', '..W..', '.....', '..W..'];
    p.rows(8 + off, 6, q, { W: '#ffffff' });
  });
}

function slickWorld(): HTMLCanvasElement {
  return P(26, 10, (p) => {
    p.shape(sphere(13, 6, 12, 3.8, 0.5, (a) => 1 + 0.12 * Math.sin(a * 6)), ['#5d86e8', '#8acdf2', '#c4e8ff', '#ffffff']);
    for (const [x, y] of [
      [8, 3],
      [15, 2],
      [19, 4],
    ])
      p.shape(sphere(x, y, 1.8, 1.8, 0.7), R.white.concat(['#ffffff']));
  });
}

function trophy(tier: number): HTMLCanvasElement {
  const ramp = tier === 1 ? R.gold : tier === 2 ? R.silver : ['#3a1a06', '#6e3810', '#a8601e', '#d48a3c', '#f2b46a'];
  return P(26, 30, (p) => {
    p.shape(cyl(6, 24, 20, 29, 1, 0.3, -0.5), R.wood);
    p.shape(cyl(11, 17, 15, 25, 0), ramp);
    for (const s of [-1, 1]) p.shape(sphere(13 + s * 9, 8, 3.5, 4, 0.3), ramp);
    p.shape(sphere(13, 6, 9, 11, 0.3), ramp, { clip: undefined });
    p.shape(box(3, 1, 23, 4, 0.9), ramp);
    p.shape(sphere(13, 9, 3, 3, 0.6), ['#0a8098', '#14c8e0', '#5cf4ff', '#c8ffff']);
    p.px(8, 6, '#ffffff');
    p.px(8, 7, '#ffffff');
  });
}

// ===========================================================================
// Skylines: a far and a near strip per theme, tiling horizontally
// ===========================================================================
export const BG_W = 640;

function skyline(theme: ThemeId): { far: HTMLCanvasElement; near: HTMLCanvasElement } {
  const far = canvas(BG_W, 90),
    near = canvas(BG_W, 60);
  const gf = ctx(far),
    gn = ctx(near);
  const r = rng(theme.length * 31);
  if (theme === 'speedway' || theme === 'yard') {
    // clouds and hills
    for (let i = 0; i < 9; i++) {
      const x = r() * BG_W,
        y = 8 + r() * 30;
      const cl = P(48, 18, (p) => {
        p.shape(sphere(24, 12, 20, 6, 0.6), R.white.concat(['#ffffff']), { edge: '#b8d2ee' });
        p.shape(sphere(17, 9, 9, 7, 0.6), R.white.concat(['#ffffff']), { edge: '#b8d2ee' });
        p.shape(sphere(29, 8, 8, 6, 0.6), R.white.concat(['#ffffff']), { edge: '#b8d2ee' });
      }, false);
      gf.drawImage(cl, x, y);
      gf.drawImage(cl, x - BG_W, y);
    }
    gf.fillStyle = theme === 'yard' ? '#6aa8d8' : '#7fb4e4';
    for (let x = 0; x < BG_W; x++) {
      const h = 62 + Math.sin((x / BG_W) * Math.PI * 6) * 8 + Math.sin((x / BG_W) * Math.PI * 14) * 4;
      gf.fillRect(x, h, 1, 90 - h);
    }
    if (theme === 'speedway') {
      // laundromat buildings with big signs
      const signs = ['LAUNDRY', 'WASH', 'SUDS', 'DRY', 'FOLD'];
      let x = 6;
      let i = 0;
      while (x < BG_W - 60) {
        const bw = 60 + Math.floor(r() * 50),
          bh = 26 + Math.floor(r() * 22);
        const b = P(bw, bh, (p) => {
          p.shape(box(1, 4, bw - 1, bh, (xx, yy) => 0.7 - yy * 0.008), i % 2 ? R.enamel : R.bone);
          p.shape(box(1, 1, bw - 1, 6, 0.5), i % 3 === 0 ? R.red : i % 3 === 1 ? CYAN : R.navy);
          for (let wx = 6; wx < bw - 10; wx += 14) p.shape(box(wx, 14, wx + 9, bh - 4, 0.4), ['#123a72', '#2a7fc6', '#8acdf2'], { edge: R.slate[1] });
        });
        gn.drawImage(b, x, 60 - bh);
        drawText(gn, signs[i % signs.length], x + bw / 2, 60 - bh + 9, i % 2 ? '#ffe066' : '#ffffff', 8, 'center');
        x += bw + 10 + Math.floor(r() * 30);
        i++;
      }
    } else {
      // fence, rooftops and trees
      for (let x = 0; x < BG_W; x += 80) {
        const hw = 50,
          hh = 34;
        const house = P(hw, hh, (p) => {
          p.shape(poly([[1, 14], [hw / 2, 1], [hw - 1, 14]], (xx) => 0.75 - xx * 0.005), R.roof);
          p.shape(box(5, 14, hw - 5, hh, (xx, yy) => 0.7 - yy * 0.01), x % 160 ? R.bone : R.pink);
          p.shape(box(10, 18, 18, 26, 0.4), ['#123a72', '#2a7fc6', '#8acdf2'], { edge: R.slate[1] });
          p.shape(box(30, 20, 38, hh, 0.5), R.wood);
        });
        gn.drawImage(house, x + 10, 60 - hh - 8);
        const t = P(30, 34, (p) => p.shape(sphere(15, 15, 14, 14, 0.3, (a) => 1 + 0.08 * Math.sin(a * 7)), R.leaf, { dither: true }));
        gn.drawImage(t, x + 56, 60 - 40);
      }
      gn.fillStyle = '#9c6633';
      gn.fillRect(0, 48, BG_W, 12);
      gn.fillStyle = '#c08a4c';
      for (let x = 0; x < BG_W; x += 8) {
        gn.fillRect(x, 44, 6, 16);
        gn.fillStyle = '#764822';
        gn.fillRect(x + 6, 44, 2, 16);
        gn.fillStyle = '#c08a4c';
      }
    }
  } else if (theme === 'warehouse') {
    gf.fillStyle = '#2a3c4f';
    gf.fillRect(0, 30, BG_W, 60);
    for (let x = 0; x < BG_W; x += 40) {
      gf.fillStyle = '#1d2a38';
      gf.fillRect(x, 0, 4, 90);
      gf.fillStyle = '#3a5167';
      for (let y = 6; y < 30; y += 12) {
        gf.fillRect(x, y, 40, 2);
      }
    }
    for (let x = 20; x < BG_W; x += 80) {
      gf.fillStyle = '#fff27a';
      gf.fillRect(x - 6, 26, 12, 2);
      gf.fillStyle = 'rgba(255,242,122,0.12)';
      gf.beginPath();
      gf.moveTo(x - 6, 28);
      gf.lineTo(x + 6, 28);
      gf.lineTo(x + 22, 90);
      gf.lineTo(x - 22, 90);
      gf.fill();
    }
    const sh = shelf();
    for (let x = 0; x < BG_W; x += 46) gn.drawImage(sh, x, 10);
    gn.fillStyle = 'rgba(29,42,56,0.35)';
    gn.fillRect(0, 0, BG_W, 60);
    drawText(gf, 'BAY 7', 120, 40, '#f2c21a', 8, 'center');
    drawText(gf, 'CURBSIDE LAUNDRIES', 420, 40, '#e7ecf4', 8, 'center');
  } else {
    for (let i = 0; i < 70; i++) {
      gf.fillStyle = r() < 0.7 ? '#ffffff' : '#ffe066';
      gf.fillRect(Math.floor(r() * BG_W), Math.floor(r() * 40), 1, 1);
    }
    gf.fillStyle = '#1a0f3a';
    for (let x = 0; x < BG_W; x++) {
      const h = 46 + Math.sin((x / BG_W) * Math.PI * 2) * 4;
      gf.fillRect(x, h, 1, 90 - h);
    }
    const cols = ['#ff3fb4', '#2ef2ff', '#ffe066', '#7dff8a', '#ffffff', '#ff8a5c'];
    for (let y = 50; y < 88; y += 4)
      for (let x = 0; x < BG_W; x += 3) if (noise2(x, y, 4) < 0.45) {
        gf.fillStyle = cols[Math.floor(noise2(x, y, 9) * cols.length)];
        gf.fillRect(x, y, 1, 1);
      }
    for (let x = 60; x < BG_W; x += 160) {
      gf.fillStyle = 'rgba(46,242,255,0.1)';
      gf.beginPath();
      gf.moveTo(x, 50);
      gf.lineTo(x - 40, 0);
      gf.lineTo(x - 20, 0);
      gf.fill();
      gf.fillStyle = 'rgba(255,63,180,0.1)';
      gf.beginPath();
      gf.moveTo(x + 40, 50);
      gf.lineTo(x + 80, 0);
      gf.lineTo(x + 60, 0);
      gf.fill();
    }
    gn.fillStyle = '#100828';
    gn.fillRect(0, 34, BG_W, 26);
    for (let x = 0; x < BG_W; x += 160) {
      const sb = P(70, 30, (p) => {
        p.shape(box(1, 1, 69, 24, 0.3), RUBBER);
        p.shape(cyl(33, 24, 37, 29, 0), R.slate);
      });
      gn.drawImage(sb, x + 40, 4);
      drawText(gn, 'SPIN', x + 75, 9, '#ff3fb4', 8, 'center');
      drawText(gn, 'CYCLE', x + 75, 18, '#2ef2ff', 8, 'center');
    }
    gn.fillStyle = '#2ef2ff';
    gn.fillRect(0, 34, BG_W, 1);
  }
  return { far, near };
}

// ===========================================================================
export type Art = ReturnType<typeof buildArt>;

export function buildArt() {
  const props: Record<PropKey, HTMLCanvasElement[]> = {
    washer: [washer(0, false), washer(1, false)],
    dryer: [washer(0, true), washer(1, true)],
    bottle: [bottle()],
    table: [table()],
    crowd: [crowd(0, 'day'), crowd(1, 'day')],
    pole: [P(8, 40, (p) => p.shape(cyl(1, 2, 7, 39, 1), R.wood))],
    crate: [crate()],
    crates: [crates()],
    forklift: [forklift()],
    barrel: [barrel()],
    shelf: [shelf()],
    tree: [tree(1), tree(2)],
    bush: [bush()],
    wetsign: [wetSign()],
    chevL: [chevron(-1)],
    chevR: [chevron(1)],
    basket: [basket()],
    neon: [neon(0), neon(1)],
    tower: [lightTower()],
    speaker: [speaker()],
    flowers: [flowers()],
    pallet: [pallet()],
  };
  const nightCrowd = [crowd(0, 'night'), crowd(1, 'night')];
  const gates: Record<GateKey, HTMLCanvasElement[]> = {
    arch: [gate('arch', 0), gate('arch', 1)],
    clothes: [gate('clothes', 0), gate('clothes', 1)],
    beam: [gate('beam', 0)],
    neonarch: [gate('neonarch', 0), gate('neonarch', 1), gate('neonarch', 2)],
  };
  const items = {} as Record<ItemId, HTMLCanvasElement>;
  for (const id of ['slick', 'pod', 'bleach', 'turbo', 'shock', 'shield', 'star'] as ItemId[]) items[id] = icon(id);
  const skies = {} as Record<ThemeId, { far: HTMLCanvasElement; near: HTMLCanvasElement }>;
  for (const t of ['speedway', 'warehouse', 'yard', 'dome'] as ThemeId[]) skies[t] = skyline(t);
  return {
    props,
    nightCrowd,
    gates,
    items,
    box: [0, 1, 2, 3].map(itemBox),
    slick: slickWorld(),
    trophies: [trophy(1), trophy(2), trophy(3)],
    skies,
    racers: [] as RacerArt[],
    berry: BERRY,
  };
}

/** Racer frames are the slow part, so they are built after the first frame is shown. */
export function buildRacers(art: Art) {
  art.racers = RACERS.map(buildRacer);
}
