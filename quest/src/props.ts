import { box, canvas, ctx, cyl, INK, noise2, Painter, poly, R, rng, sphere } from './gfx';
import { T } from './tiles';

/** Generic villager painter for shop and cave NPCs. */
export function villager(o: { top: string[]; hair: string[]; hat?: string[]; beard?: boolean; apron?: boolean }): HTMLCanvasElement {
  const p = new Painter(24, 30);
  p.shape(sphere(9, 28, 2.4, 1.3, 0.3), R.wood);
  p.shape(sphere(15, 28, 2.4, 1.3, 0.3), R.wood);
  p.shape(cyl(7.5, 20, 16.5, 28, 1), R.navy);
  p.shape(cyl(6, 12, 18, 22, 3), o.top);
  if (o.apron) p.shape(cyl(8.5, 14, 15.5, 24, 1.5, 0.6), R.white);
  for (const sx of [3.5, 17.5]) p.shape(cyl(sx, 13, sx + 3, 20, 1.5), o.top, { shift: -1 });
  p.shape(sphere(5, 20.5, 1.6, 1.5, 0.5), R.skin);
  p.shape(sphere(19, 20.5, 1.6, 1.5, 0.5), R.skin);
  p.shape(sphere(12, 8, 4.8, 4.6, 0.5), R.skin);
  if (o.beard) p.shape(poly([[7.5, 9], [16.5, 9], [14, 16], [12, 18], [10, 16]], (x, y) => 0.8 - y * 0.02), o.hair);
  if (o.hat) {
    p.shape(cyl(6, 1, 18, 5.5, 2, 0.3, -0.4), o.hat);
    p.shape(box(5, 4.5, 19, 6, 0.3), o.hat, { edge: false });
  } else
    p.shape(
      (x, y) => {
        const v = sphere(12, 6.6, 5.6, 4.4, 0.3)(x, y);
        return v === null || y > 6 + Math.abs(x - 12) * 0.5 ? null : v;
      },
      o.hair,
    );
  p.px(10, 8, INK);
  p.px(14, 8, INK);
  if (!o.beard) {
    p.px(11, 11, '#8a3b2a');
    p.px(12, 11, '#8a3b2a');
    p.px(13, 11, '#8a3b2a');
  }
  return p.render();
}

export function washerProp(dryer = false): HTMLCanvasElement {
  const p = new Painter(T, 30);
  p.shape(cyl(1, 1, 23, 29, 2, 0.3, -0.1), R.enamel);
  p.shape(box(2, 7, 22, 7.6, 0.2), R.enamel, { edge: false });
  p.shape(box(3, 3, 9, 5, 0.1), ['#10141f', '#1d2333'], { edge: false });
  p.px(4, 4, '#5ee07a');
  p.shape(sphere(12, 18, 8, 8, 0.3), R.silver);
  p.shape(sphere(12, 18, 5.8, 5.8, 0.45), dryer ? R.fire.slice(0, 4) : R.water, { edge: R.silver[1] });
  return p.render();
}

export function counter(w: number): HTMLCanvasElement {
  const p = new Painter(w, 20);
  p.shape(cyl(0, 6, w - 1, 19, 1, 0.3, -0.1), R.wood);
  p.shape(cyl(0, 0, w - 1, 7, 1, 0.5, -0.6), R.wood);
  return p.render();
}

/** Cave mouth in a rocky outcrop, 2 tiles wide. */
export function caveMouth(): HTMLCanvasElement {
  const p = new Painter(56, 40);
  p.shape(sphere(28, 24, 28, 18, 0.2, (a) => 1 + 0.07 * Math.sin(a * 6)), R.stone);
  p.shape((x, y) => (y > 18 && y < 40 && Math.abs(x - 28) < 11 - Math.max(0, 24 - y) * 0.6 ? 0.1 : null), ['#05060b', '#0c0f18'], { edge: false });
  return p.render();
}

/** Lint Lair entrance: a giant dryer vent hood in the hillside. */
export function ventEntrance(): HTMLCanvasElement {
  const p = new Painter(100, 52);
  p.shape(sphere(50, 34, 50, 22, 0.2, (a) => 1 + 0.05 * Math.sin(a * 7)), R.stone);
  p.shape(cyl(20, 8, 80, 50, 6, 0.25, -0.3), R.silver);
  for (let y = 12; y < 48; y += 4) p.shape(box(22, y, 78, y + 0.8, 0.1), R.silver, { edge: false });
  p.shape(cyl(30, 22, 70, 52, 4, 0.05), ['#05060b', '#0c0f18', '#151a28'], { edge: R.silver[1] });
  const r = rng(4);
  for (let i = 0; i < 18; i++) p.px(32 + r() * 36, 22 + r() * 6, R.lint[4]);
  return p.render();
}

/** Spin Cycle Keep: a fortress gate shaped like a giant washer door. */
export function keepGate(): HTMLCanvasElement {
  const p = new Painter(130, 56);
  p.shape(box(0, 14, 129, 55, (x, y) => 0.5 + (noise2(Math.floor(x / 10), Math.floor(y / 6), 3) - 0.5) * 0.2 - (Math.floor(y) % 6 === 0 ? 0.25 : 0)), R.purple);
  for (let x = 0; x < 130; x += 16) p.shape(box(x, 6, x + 9, 15, 0.6), R.purple);
  p.shape(sphere(65, 38, 24, 20, 0.3), R.gold);
  p.shape(sphere(65, 38, 18, 15, 0.15), ['#05060b', '#0c0f18', '#1a1430'], { edge: R.gold[1] });
  return p.render();
}

export function crackedRock(): HTMLCanvasElement {
  const p = new Painter(T, T);
  p.shape(sphere(12, 12, 11.5, 11, 0.2), R.stone);
  const c = [
    [12, 3],
    [11, 5],
    [13, 7],
    [11, 9],
    [12, 11],
    [10, 13],
    [14, 12],
    [16, 14],
    [8, 15],
  ];
  for (const [x, y] of c) p.px(x, y, INK);
  return p.render();
}

export function crackedWall(th: string[]): HTMLCanvasElement {
  const p = new Painter(T * 2, T * 2);
  p.shape(box(0, 0, 47, 47, (x, y) => 0.5 + (noise2(Math.floor(x / 8), Math.floor(y / 8), 7) - 0.5) * 0.2), th, { edge: false });
  for (const [x, y] of [
    [24, 8],
    [23, 10],
    [25, 12],
    [22, 14],
    [26, 16],
    [24, 18],
    [20, 17],
    [28, 20],
    [23, 22],
  ])
    p.px(x, y, INK);
  return p.render(false);
}

export function stairsHole(): HTMLCanvasElement {
  const p = new Painter(T, T);
  p.shape(box(2, 2, 21, 21, 0.4), R.stone);
  for (let i = 0; i < 4; i++) p.shape(box(4, 4 + i * 4, 19, 6 + i * 4, 0.5 - i * 0.12), R.stone, { edge: false });
  return p.render();
}

export function pitTile(): HTMLCanvasElement {
  const c = canvas(T, T);
  const g = ctx(c);
  g.fillStyle = '#04050a';
  g.fillRect(0, 0, T, T);
  g.fillStyle = '#121826';
  g.fillRect(0, 0, T, 4);
  g.fillStyle = '#0a0d16';
  g.fillRect(0, 4, T, 3);
  return c;
}

export function hookPost(): HTMLCanvasElement {
  const p = new Painter(T, T);
  p.shape(cyl(4, 6, 20, 22, 3, 0.3), R.stone);
  p.shape(sphere(12, 8, 6, 4.5, 0.3), R.gold);
  p.shape(sphere(12, 8, 2.5, 1.8, 0), [INK], { edge: false });
  return p.render();
}

export function orbSwitch(on: boolean): HTMLCanvasElement {
  const p = new Painter(T, T);
  p.shape(cyl(5, 14, 19, 23, 2, 0.3), R.stone);
  p.shape(sphere(12, 10, 7, 7, 0.4), on ? R.teal : R.red);
  p.px(9, 6, '#ffffff');
  return p.render();
}

export function shopkeeper(): HTMLCanvasElement {
  return villager({ top: R.teal, hair: R.wood, hat: R.red, apron: true });
}
export function sage(): HTMLCanvasElement {
  return villager({ top: R.purple, hair: ['#5b5a68', '#8f8e9e', '#c3c2cf', '#e9e8f1', '#ffffff'], beard: true });
}
export function mopKid(): HTMLCanvasElement {
  return villager({ top: R.grass, hair: ['#3a2a10', '#6b4a1c', '#a8762c', '#d8a648'], hat: R.water.slice(1) });
}

// ---------------------------------------------------------------------------
// Projectiles and effects
// ---------------------------------------------------------------------------
export function zapBolt(): HTMLCanvasElement {
  const p = new Painter(10, 14);
  p.shape(poly([[6, 0], [1, 7], [5, 7], [3, 14], [9, 5], [5, 5]], (x, y) => 0.9 - y * 0.03), R.zap);
  return p.render();
}

export function fireball(f: number): HTMLCanvasElement {
  const p = new Painter(14, 14);
  p.shape(sphere(7, 7, 5.5 + f * 0.5, 5.5 + f * 0.5, 0.6, (a) => 1 + 0.12 * Math.sin(a * 5 + f * 2)), R.fire);
  return p.render();
}

export function sockShot(): HTMLCanvasElement {
  const p = new Painter(12, 12);
  p.shape(cyl(3, 0, 8, 8, 2), ['#5c1111', '#a52222', '#d63a3a', '#f05b5b']);
  p.shape(cyl(3, 6, 11, 11, 2), ['#5c1111', '#a52222', '#d63a3a', '#f05b5b']);
  p.shape(box(3, 2, 8, 3, 0.95), R.white, { edge: false });
  return p.render();
}

export function sudsBeam(): HTMLCanvasElement {
  const p = new Painter(10, 22);
  for (let i = 0; i < 4; i++) p.shape(sphere(5, 4 + i * 5, 4 - i * 0.4, 3.4 - i * 0.3, 0.6), R.water.slice(3));
  p.px(3, 2, '#ffffff');
  return p.render();
}

export function sprayJet(): HTMLCanvasElement {
  const p = new Painter(8, 16);
  p.shape(cyl(2, 0, 6, 15, 2, 0.5), R.water.slice(2));
  p.px(3, 1, '#ffffff');
  return p.render();
}

export function poof(f: number): HTMLCanvasElement {
  const p = new Painter(24, 24);
  const r = rng(f + 3);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + f;
    const d = 3 + f * 3;
    const s = 5 - f * 1.1;
    if (s > 0.8) p.shape(sphere(12 + Math.cos(a) * d, 12 + Math.sin(a) * d, s, s, 0.6), ['#9aa3b8', '#d8dde8', '#ffffff'], { edge: false });
  }
  if (f < 2) p.shape(sphere(12, 12, 4 - f * 2 + r(), 4 - f * 2, 0.7), ['#d8dde8', '#ffffff'], { edge: false });
  return p.render(f < 3 ? INK : false);
}

export function blast(f: number): HTMLCanvasElement {
  const p = new Painter(48, 48);
  const rr = 8 + f * 6;
  p.shape(sphere(24, 24, rr, rr, 0.7, (a) => 1 + 0.15 * Math.sin(a * 7 + f)), f < 2 ? R.fire : ['#5a5f70', '#8a92a3', '#c7ccd6', '#f4f6fb']);
  if (f < 3) p.shape(sphere(24, 24, rr * 0.5, rr * 0.5, 0.9), R.fire.slice(3), { edge: false });
  return p.render(false);
}

export function smallShield(): HTMLCanvasElement {
  const p = new Painter(11, 14);
  p.shape(poly([[5.5, 0], [10.5, 3], [10.5, 12], [5.5, 14], [0.5, 12], [0.5, 3]], (x, y) => 0.75 - x * 0.04 - y * 0.01), R.silver);
  p.shape(poly([[5.5, 2], [9, 4], [9, 11], [5.5, 12], [2, 11], [2, 4]], (x, y) => 0.7 - x * 0.04 - y * 0.01), R.water, { edge: R.silver[1] });
  p.px(4, 5, '#ffffff');
  p.px(7, 8, '#ff9fc4');
  return p.render();
}

export function bigQuarter(): HTMLCanvasElement {
  const p = new Painter(16, 14);
  for (let i = 0; i < 3; i++) p.shape(cyl(2, 2 + i * 3, 14, 6 + i * 3, 2, 0.4, -0.3), R.silver);
  return p.render();
}
