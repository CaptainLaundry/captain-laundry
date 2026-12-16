// Sock Match art: six original sock designs, lone-sock blockers, the washer special and lint,
// painted in code with the Quest shaded painter.
import { box, canvas, ctx, cyl, flipX, INK, noise2, Painter, R, Ramp, sphere } from '../../quest/src/gfx';
import { buildHero } from '../../quest/src/hero';
import { poof } from '../../quest/src/props';
import { buildPartner } from '../../fold-rush/src/partner';

export const CELL = 28;

const ORANGE: Ramp = ['#4a1e06', '#8a3e10', '#c9621a', '#ec8a2c', '#ffb25c', '#ffd99a'];
const SOCK_WHITE: Ramp = ['#69748a', '#9ba6bb', '#c6cfdd', '#e7ecf4', '#ffffff'];

/** Sock names for goals and the how-to screen. */
export const SOCK_NAMES = ['RED STRIPE', 'BLUE DOT', 'GREEN ARGYLE', 'SUNNY', 'PURPLE ZIG', 'SPORTY'];
/** Bright accent per sock, for particles and goal chips. */
export const SOCK_COL = ['#ff5a5a', '#5d86e8', '#5ab14d', '#f9d23a', '#b27ff0', '#e7ecf4'];

interface Design {
  ramp: Ramp;
  top: number;
  pattern: (p: Painter, body: number) => void;
}

const DESIGNS: Design[] = [
  {
    ramp: R.red,
    top: 2,
    pattern: (p, body) => {
      for (const y of [6, 10, 14, 18]) p.shape(box(0, y, 24, y + 1.6, 0.95), R.white, { clip: body, edge: false });
    },
  },
  {
    ramp: R.navy,
    top: 2,
    pattern: (p, body) => {
      for (const [x, y] of [
        [8, 7],
        [12, 10],
        [8, 13],
        [12, 16],
        [17, 18],
        [9, 19],
      ])
        p.shape(sphere(x, y, 1.3, 1.3, 0.9), R.white, { clip: body, edge: false });
    },
  },
  {
    ramp: R.grass,
    top: 0,
    pattern: (p, body) => {
      p.shape((x, y) => (Math.abs(((x - 10 + y) % 6) + 6) % 6 < 1 || Math.abs(((x - 10 - y) % 6) + 6) % 6 < 1 ? 0.95 : null), R.yellow, { clip: body, edge: false });
      p.shape((x, y) => (Math.abs(x - 10) + Math.abs(y - 9) < 2.5 ? 0.3 : null), R.grass, { clip: body, edge: false });
    },
  },
  {
    ramp: R.yellow,
    top: 3,
    pattern: (p, body) => {
      p.shape(sphere(8, 18, 4, 4, 0.5), ORANGE, { clip: body, edge: false });
      p.shape(sphere(20, 18, 3.6, 4, 0.5), ORANGE, { clip: body, edge: false });
    },
  },
  {
    ramp: R.purple.slice(1),
    top: 2,
    pattern: (p, body) => {
      p.shape((x, y) => (Math.abs(((y + Math.abs(((x % 6) + 6) % 6 - 3)) % 5) - 2.5) < 0.8 ? 0.95 : null), R.pink, { clip: body, edge: false });
    },
  },
  {
    ramp: SOCK_WHITE,
    top: 7,
    pattern: (p, body) => {
      p.shape(box(0, 10, 24, 11.6, 0.8), R.teal, { clip: body, edge: false });
      p.shape(box(0, 12.6, 24, 13.6, 0.5), R.red, { clip: body, edge: false });
      p.shape(sphere(20, 18, 3.4, 4, 0.4), R.stone.slice(2), { clip: body, edge: false });
    },
  },
];

function sock(d: Design): HTMLCanvasElement {
  const p = new Painter(24, 24);
  const t = d.top;
  const legR = (x: number, y: number) => x > 5 && x < 15 && y > t + 3 && y < 18;
  const foot = (x: number, y: number) => {
    if (y < 13 || y > 22) return false;
    const toe = (x - 18.5) ** 2 / 16 + (y - 17.6) ** 2 / 19 < 1;
    const heel = (x - 9.5) ** 2 / 20 + (y - 17.5) ** 2 / 20 < 1;
    return toe || heel || (x >= 9.5 && x <= 18.5 && y >= 13.2 && y <= 21.8);
  };
  const body = p.shape((x, y) => (legR(x, y) || foot(x, y) ? Math.max(0.15, 0.78 - (x - 5) * 0.022 - (y - t) * 0.012) : null), d.ramp);
  d.pattern(p, body);
  p.shape(cyl(5, t, 15, t + 4.5, 1.5, 0.5, -0.5), d.ramp, { shift: 1 });
  p.shape(box(6, t + 1.2, 14, t + 1.8, 0.2), d.ramp, { edge: false });
  p.px(7, t + 6, '#ffffff');
  return p.render();
}

/** A sock on its own: flipped, faded and patched, waiting for its pair. */
function lone(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(24, 24);
  const g = ctx(c);
  g.drawImage(flipX(src), 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(30,34,60,0.42)';
  g.fillRect(0, 0, 24, 24);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = INK;
  g.fillRect(11, 13, 7, 6);
  g.fillStyle = '#d3ad74';
  g.fillRect(12, 14, 5, 4);
  g.fillStyle = '#93673e';
  g.fillRect(12, 15, 1, 1);
  g.fillRect(14, 15, 1, 1);
  g.fillRect(16, 15, 1, 1);
  return c;
}

function washer(): HTMLCanvasElement {
  const p = new Painter(24, 24);
  p.shape(cyl(1, 1, 23, 23, 2, 0.3, -0.12), R.enamel);
  p.shape(box(3, 3, 10, 5, 0.1), ['#10141f', '#1d2333'], { edge: false });
  p.shape(sphere(19, 4, 1.6, 1.6, 0.5), R.fire.slice(2), { edge: false });
  p.shape(sphere(12, 14.5, 8, 8, 0.3), R.silver);
  p.shape(sphere(12, 14.5, 6, 6, 0.4), ['#0b1020', '#141c33'], { edge: R.silver[1] });
  return p.render();
}

function lint(layers: 1 | 2): HTMLCanvasElement {
  const c = canvas(CELL, CELL);
  const g = ctx(c);
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const n = noise2(x, y, layers * 7);
      const edge = Math.min(x, y, CELL - 1 - x, CELL - 1 - y);
      if (edge < 1 && n < 0.5) continue;
      if (n > 0.28) {
        g.fillStyle = layers === 2 ? (n > 0.7 ? '#9aa0b4' : '#7c8298') : n > 0.7 ? '#d8dce8' : '#b9bfd0';
        g.fillRect(x, y, 1, 1);
      }
    }
  g.fillStyle = layers === 2 ? 'rgba(60,64,84,0.35)' : 'rgba(220,224,236,0.25)';
  g.fillRect(0, 0, CELL, CELL);
  return c;
}

export function background(W: number, H: number): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#3d66d1');
  grad.addColorStop(0.55, '#1c3488');
  grad.addColorStop(1, '#0b1438');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = noise2(i, 1, 3) * W,
      y = noise2(i, 2, 3) * H,
      r = 2 + noise2(i, 3, 3) * 6;
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, r, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(Math.round(x - r * 0.4), Math.round(y - r * 0.4), 1, 1);
  }
  return c;
}

export function buildArt() {
  const socks = DESIGNS.map(sock);
  return {
    socks,
    lone: socks.map(lone),
    washer: washer(),
    lint: [lint(1), lint(2)],
    hero: buildHero(),
    partner: buildPartner(),
    poof: [0, 1, 2, 3].map(poof),
  };
}

export type Art = ReturnType<typeof buildArt>;
