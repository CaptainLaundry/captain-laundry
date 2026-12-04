// All art is generated at startup: hand-authored pixel strings for characters,
// small procedural pixel painters for items, props and the boss.

export interface Sprite {
  w: number;
  h: number;
  img: HTMLCanvasElement;
  flip: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  flipFlash: HTMLCanvasElement;
}

const BASE_PAL: Record<string, string> = {
  K: '#151526',
  B: '#0b0b14',
  W: '#ffffff',
  w: '#d6dbe4',
  S: '#c7ccd6',
  s: '#8b93a3',
  Y: '#F5C518',
  y: '#d6a50c',
  N: '#1F3A93',
  n: '#16296b',
  L: '#ffffff',
  G: '#f2c230',
  R: '#C8282E',
  r: '#8e1b20',
};

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return g;
}

export function fromRows(rows: string[], pal: Record<string, string> = {}): HTMLCanvasElement {
  const p = { ...BASE_PAL, ...pal };
  const w = Math.max(...rows.map((r) => r.length));
  const c = canvas(w, rows.length);
  const g = ctx2d(c);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = p[row[x]];
      if (!col || row[x] === '.') continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

function mirror(half: string[]): string[] {
  const w = Math.max(...half.map((r) => r.length));
  return half.map((r) => {
    const p = r.padEnd(w, '.');
    return p + p.split('').reverse().join('');
  });
}

function setPx(rows: string[], pts: [number, number, string][]): string[] {
  const out = rows.map((r) => r.split(''));
  for (const [x, y, ch] of pts) if (out[y] && x < out[y].length) out[y][x] = ch;
  return out.map((r) => r.join(''));
}

function shiftUp(rows: string[], x0: number, x1: number, y0: number, y1: number): string[] {
  const out = rows.map((r) => r.split(''));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      out[y - 1][x] = out[y][x];
      if (y === y1) out[y][x] = '.';
    }
  }
  return out.map((r) => r.join(''));
}

function flipCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const g = ctx2d(c);
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

function silhouette(src: HTMLCanvasElement, color = '#ffffff'): HTMLCanvasElement {
  const c = canvas(src.width, src.height);
  const g = ctx2d(c);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export function toSprite(img: HTMLCanvasElement): Sprite {
  const flip = flipCanvas(img);
  return {
    w: img.width,
    h: img.height,
    img,
    flip,
    flash: silhouette(img),
    flipFlash: silhouette(flip),
  };
}

/** Adds a 1px outline around opaque pixels (canvas grows by 2px each axis). */
function outlined(src: HTMLCanvasElement, color = '#151526'): HTMLCanvasElement {
  const c = canvas(src.width + 2, src.height + 2);
  const g = ctx2d(c);
  const sil = silhouette(src, color);
  for (const [dx, dy] of [
    [0, 1],
    [2, 1],
    [1, 0],
    [1, 2],
  ])
    g.drawImage(sil, dx, dy);
  g.drawImage(src, 1, 1);
  return c;
}

// ---------------------------------------------------------------------------
// Tiny pixel painter
// ---------------------------------------------------------------------------
export class Px {
  g: CanvasRenderingContext2D;
  constructor(public c: HTMLCanvasElement) {
    this.g = ctx2d(c);
  }
  p(x: number, y: number, col: string) {
    this.g.fillStyle = col;
    this.g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  rect(x: number, y: number, w: number, h: number, col: string) {
    this.g.fillStyle = col;
    this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  disc(cx: number, cy: number, r: number, col: string) {
    this.g.fillStyle = col;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) this.g.fillRect(x, y, 1, 1);
      }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, col: string) {
    this.g.fillStyle = col;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx,
          dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.g.fillRect(x, y, 1, 1);
      }
  }
  ring(cx: number, cy: number, r: number, t: number, col: string) {
    this.g.fillStyle = col;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= r && d > r - t) this.g.fillRect(x, y, 1, 1);
      }
  }
  line(x0: number, y0: number, x1: number, y1: number, col: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.p(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, col);
  }
}

function paint(w: number, h: number, fn: (p: Px) => void, outline = true): HTMLCanvasElement {
  const c = canvas(w, h);
  fn(new Px(c));
  return outline ? outlined(c) : c;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

// ---------------------------------------------------------------------------
// Captain Laundry
// ---------------------------------------------------------------------------
const HERO_HALF = [
  '.......KKKK',
  '.....KKSSSS',
  '....KSSSSSW',
  '...KSSSSSSS',
  '..KSSSSSSSS',
  '..KSSSKKKKK',
  '.KSSSKYYYYY',
  '.KSSKYYYYYY',
  '.KSSKYYYBYY',
  '.KSSKYYYBYY',
  '.KSSKYYYYYY',
  '.KssKYYBYYY',
  '..KsKYYYBBB',
  '..KssKYYYYY',
  '...KKKKyyyy',
  '..RKKKKKKNN',
  '.RKSSSWSKNN',
  '.RKSSSSSKNN',
  '.RRKsssKNNN',
  '.RRKNNKNNNN',
  '.RRKNNKNNNN',
  '.RRKSSKGGGG',
  '.RRKSSKnNNN',
  '.RRRKKKNNNK',
  '..RRRKSSSSK',
  '...RRKKKKKK',
];

function heroRows(): string[] {
  let rows = mirror(HERO_HALF);
  // chest swirl logo + helmet shine (asymmetric details)
  rows = setPx(rows, [
    [10, 17, 'L'],
    [11, 17, 'L'],
    [12, 17, 'L'],
    [9, 18, 'L'],
    [9, 19, 'L'],
    [11, 19, 'L'],
    [12, 19, 'L'],
    [10, 20, 'L'],
    [11, 20, 'L'],
    [7, 2, 'W'],
    [6, 3, 'W'],
    [12, 2, 'S'],
    [11, 2, 'W'],
  ]);
  return rows;
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------
const SOCK = [
  '.KKKKK......',
  'KWWWWWK.....',
  'KaaaaaK.....',
  'KbbbbbK.....',
  'KaaaaaK.....',
  'KbbbbbKKKK..',
  'KaaaaaaaaaK.',
  'KbbbbbWBbWBK',
  'KaaaaaaaaaaK',
  '.KbbbbbbbpbK',
  '..KKKKKKKKK.',
];

export const SOCK_COLORS: [string, string][] = [
  ['#e8443a', '#f7c948'],
  ['#3d8bfd', '#9fd3ff'],
  ['#38b24a', '#c6f06a'],
  ['#ff7eb6', '#ffd6e8'],
  ['#ff9636', '#ffe08a'],
  ['#9b5de5', '#e0c3ff'],
];

const UNDIE_A = [
  'K.KKKKKKKK',
  'KKKppppppp',
  '.KKPPWPPPP',
  '...KPPPPWP',
  '....KPPPPP',
  '.....KPWPP',
  '......KPPP',
  '.......KKK',
];
const UNDIE_B = [
  '..KKKKKKKK',
  '..Kppppppp',
  'KKKPPWPPPP',
  'KK.KPPPPWP',
  'K...KPPPPP',
  '.....KPWPP',
  '......KPPP',
  '.......KKK',
];

const TEE = [
  '...KKKK.',
  '..KWWWWK',
  '.KWWWWWW',
  'KWWWWWWW',
  'KwWWWWWW',
  'KKKWWWWW',
  '..KwWWWW',
  '..KwBBWW',
  '..KwBBWW',
  '..KwWWWW',
  '..KwWWWB',
  '..KwWWWW',
  '..KwwWWW',
  '..KwWWWW',
  '..KwKKWW',
  '...K..KK',
];

const PANTS_HALF = [
  'KKKKKKK',
  'Kjjjjjj',
  'KJJJJJJ',
  'KJJJJJJ',
  'KJYJJJJ',
  'KJJYJJJ',
  'KJJJJJJ',
  'KJJJJJK',
  'KJJJJK.',
  'KJjJJK.',
  'KJJJJK.',
  'KJjJJK.',
  'KJJJJK.',
  'KJjJJK.',
  'KJJJJK.',
  'KjjjjK.',
  'KOOOOK.',
  'KKKKKK.',
];

const LINT_HALF = [
  '..K.K.K.',
  '.KgKgKgK',
  '.KgggGgg',
  'KggGgggg',
  'KgGggggg',
  'KgggWBgg',
  'KgggWBgg',
  'KggggggG',
  'Kgdggggg',
  'KgdgggKK',
  '.Kgdgggg',
  '..KddGdd',
  '...KKKKK',
];

const HOODIE_HALF = [
  '........KKKK',
  '......KKhhhh',
  '.....KhhHHHH',
  '....KhHHHHHH',
  '...KhHHHKKKK',
  '...KhHHKffff',
  '...KhHKFFFFF',
  '..KhHHKFKKFF',
  '..KhHHKFFBFF',
  '..KhHHKFFFFF',
  '..KhHHKFFFKK',
  '..KhHHHKffff',
  '.KHHHHHHKKHH',
  'KhHHHHHHHWHH',
  'KhHHKHHHHWHH',
  'KhHHKHHHHHHH',
  'KhHHKHHhhhhh',
  'KFFKKHHhHHHH',
  'KFFKKHHhHHHH',
  '.KKKKHHhhhhh',
  '....KhhhhhhK',
  '....KDDDDDK.',
  '....KDDDDDK.',
  '...KKKKKKKK.',
];

function laundryMountain(mouthOpen: boolean): HTMLCanvasElement {
  const W = 64,
    H = 50;
  const c = canvas(W, H);
  const p = new Px(c);
  const r = rng(77);
  const cloth = ['#e8443a', '#3d8bfd', '#38b24a', '#ff7eb6', '#ff9636', '#9b5de5', '#f7f7f7', '#2bb3b1', '#f7c948', '#7d5a3c', '#5468d4'];
  const pts: [number, number, string][] = [];
  for (let i = 0; i < 60; i++) pts.push([r() * W, 10 + r() * (H - 10), cloth[Math.floor(r() * cloth.length)]]);
  const inside = (x: number, y: number) => {
    const cx = W / 2,
      by = H - 1;
    const dx = (x - cx) / (W / 2 - 1);
    const top = 12 + Math.pow(Math.abs(dx), 1.6) * 30 + Math.sin(x * 0.9) * 1.5;
    return y >= top && y <= by && Math.abs(dx) <= 1;
  };
  const owner: number[] = new Array(W * H).fill(-1);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      let best = 0,
        bd = 1e9;
      for (let i = 0; i < pts.length; i++) {
        const dx = x - pts[i][0],
          dy = (y - pts[i][1]) * 1.6;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      owner[y * W + x] = best;
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = owner[y * W + x];
      if (o < 0) continue;
      const edge =
        x === 0 || y === 0 || owner[y * W + x - 1] < 0 || owner[(y - 1) * W + x] < 0 || owner[y * W + x + 1] < 0 || owner[(y + 1) * W + x] < 0;
      if (edge) {
        p.p(x, y, '#151526');
        continue;
      }
      const seam = owner[y * W + x - 1] !== o || owner[(y - 1) * W + x] !== o;
      p.p(x, y, seam ? 'rgba(20,20,40,0.55)' : pts[o][2]);
      if (!seam && (x + y) % 7 === 0) p.p(x, y, 'rgba(255,255,255,0.25)');
    }
  // shade bottom
  for (let y = H - 10; y < H; y++)
    for (let x = 0; x < W; x++) if (owner[y * W + x] >= 0) p.p(x, y, 'rgba(0,0,0,0.18)');
  // face plate
  const fx = W / 2,
    fy = 30;
  p.ellipse(fx, fy, 15, 11, '#4a3f6b');
  p.ellipse(fx, fy + 1, 14, 9, '#3a3158');
  // eyes
  for (const s of [-1, 1]) {
    p.ellipse(fx + s * 7, fy - 3, 3.6, 2.6, '#ffe14d');
    p.rect(fx + s * 7 - 1, fy - 4, 2, 3, '#151526');
    p.line(fx + s * 3, fy - 6, fx + s * 10, fy - 8, '#151526');
    p.line(fx + s * 3, fy - 7, fx + s * 10, fy - 9, '#151526');
  }
  // mouth with teeth
  const mh = mouthOpen ? 6 : 3;
  p.rect(fx - 9, fy + 3, 18, mh, '#1a0f1f');
  p.rect(fx - 9, fy + 3 + mh - 1, 18, 1, '#5c1424');
  for (let i = 0; i < 6; i++) {
    const tx = fx - 9 + i * 3;
    p.rect(tx, fy + 3, 2, 2, '#ffffff');
    p.p(tx + 1, fy + 5, '#ffffff');
    if (mouthOpen) {
      p.rect(tx + 1, fy + 3 + mh - 2, 2, 2, '#ffffff');
    }
  }
  // crown
  const cy = 3;
  p.rect(fx - 9, cy + 6, 18, 5, '#f2c230');
  for (const dx of [-9, -3, 3, 8]) {
    p.rect(fx + dx, cy, 2, 7, '#f2c230');
    p.p(fx + dx, cy - 1, '#ffe98a');
  }
  p.rect(fx - 9, cy + 10, 18, 1, '#b8860b');
  p.rect(fx - 1, cy + 7, 2, 2, '#e8443a');
  p.rect(fx - 6, cy + 7, 2, 2, '#3d8bfd');
  p.rect(fx + 4, cy + 7, 2, 2, '#38b24a');
  return outlined(c);
}

// ---------------------------------------------------------------------------
// Items, projectiles & icons
// ---------------------------------------------------------------------------
function bubbleGem(col: string, hi: string): HTMLCanvasElement {
  return paint(8, 8, (p) => {
    p.disc(4, 4, 4, col);
    p.disc(4, 4.5, 3, hi);
    p.disc(4, 4, 2.4, col);
    p.rect(2, 2, 2, 1, '#ffffff');
    p.p(2, 3, '#ffffff');
    p.p(5, 6, 'rgba(255,255,255,0.6)');
  });
}

function pod(col: string): HTMLCanvasElement {
  return paint(7, 7, (p) => {
    p.disc(3.5, 3.5, 3.5, col);
    p.rect(1, 3, 5, 1, '#ffffff');
    p.p(2, 4, '#ffffff');
    p.rect(1, 1, 2, 1, 'rgba(255,255,255,0.8)');
  });
}

function dryerSheet(): HTMLCanvasElement {
  return paint(10, 8, (p) => {
    p.rect(0, 1, 10, 6, '#f4f6fb');
    p.rect(1, 0, 8, 1, '#f4f6fb');
    p.rect(0, 5, 10, 2, '#d6dbe4');
    p.p(3, 3, '#9fd3ff');
    p.p(6, 2, '#9fd3ff');
  });
}

function clothespin(): HTMLCanvasElement {
  return paint(12, 4, (p) => {
    p.rect(0, 0, 12, 4, '#c98f4a');
    p.rect(0, 0, 12, 1, '#e8b46a');
    p.rect(0, 2, 7, 1, '#8a5a2b');
    p.rect(5, 0, 2, 4, '#aab1bd');
  });
}

function bubble(): HTMLCanvasElement {
  const c = canvas(12, 12);
  const p = new Px(c);
  p.disc(6, 6, 6, 'rgba(150,215,255,0.35)');
  p.ring(6, 6, 6, 1, '#9fd8ff');
  p.rect(3, 3, 2, 1, '#ffffff');
  p.p(3, 4, '#ffffff');
  return c;
}

function bottle(): HTMLCanvasElement {
  return paint(7, 10, (p) => {
    p.rect(2, 0, 3, 2, '#e0c3ff');
    p.rect(0, 2, 7, 8, '#8e44c9');
    p.rect(1, 4, 5, 3, '#e0c3ff');
    p.p(1, 3, '#b77ee0');
  });
}

function iron(): HTMLCanvasElement {
  return paint(18, 12, (p) => {
    p.rect(4, 0, 10, 2, '#2a3a63');
    p.rect(4, 0, 2, 5, '#2a3a63');
    p.rect(12, 0, 2, 5, '#2a3a63');
    for (let y = 4; y < 10; y++) {
      const x0 = Math.max(0, 6 - (y - 4) * 1.2);
      p.rect(x0, y, 18 - x0, 1, '#3d6bd4');
    }
    p.rect(0, 10, 18, 2, '#c7ccd6');
    p.rect(8, 6, 6, 1, '#9fd3ff');
  });
}

function basket(): HTMLCanvasElement {
  return paint(16, 13, (p) => {
    p.disc(4, 4, 3, '#ff7eb6');
    p.disc(9, 3, 3.5, '#3d8bfd');
    p.disc(13, 5, 2.5, '#f7c948');
    p.rect(0, 5, 16, 8, '#c98f4a');
    for (let x = 1; x < 16; x += 3) p.rect(x, 6, 1, 7, '#8a5a2b');
    p.rect(0, 5, 16, 1, '#e8b46a');
    p.rect(0, 9, 16, 1, '#8a5a2b');
  });
}

function towel(): HTMLCanvasElement {
  return paint(12, 9, (p) => {
    p.rect(0, 0, 12, 9, '#ff9fc4');
    p.rect(0, 2, 12, 1, '#ffffff');
    p.rect(0, 6, 12, 1, '#ffffff');
    p.rect(0, 8, 12, 1, '#e86e9c');
    p.rect(5, 3, 2, 3, '#ff5a6e');
    p.rect(4, 4, 4, 1, '#ff5a6e');
  });
}

function magnet(): HTMLCanvasElement {
  return paint(11, 11, (p) => {
    p.ring(5.5, 5.5, 5.5, 3, '#e8443a');
    p.rect(0, 5, 11, 6, 'rgba(0,0,0,0)');
    p.g.clearRect(0, 6, 11, 5);
    p.rect(0, 6, 3, 5, '#e8443a');
    p.rect(8, 6, 3, 5, '#e8443a');
    p.rect(0, 9, 3, 2, '#d6dbe4');
    p.rect(8, 9, 3, 2, '#d6dbe4');
  });
}

function sockProjectile(): HTMLCanvasElement {
  return fromRows(SOCK, { a: '#8b93a3', b: '#5f6675', p: '#ff7eb6' });
}

// Icons (16x16 source, outlined to 18x18)
type IconPainter = (p: Px) => void;
const ICONS: Record<string, IconPainter> = {
  pod: (p) => {
    p.disc(5, 6, 3.5, '#3d8bfd');
    p.disc(11, 6, 3.5, '#38b24a');
    p.disc(5, 11.5, 3.5, '#ff9636');
    p.disc(11, 11.5, 3.5, '#f4f6fb');
    for (const [x, y] of [
      [3, 4],
      [9, 4],
      [3, 10],
      [9, 10],
    ])
      p.rect(x, y, 2, 1, '#ffffff');
  },
  sheet: (p) => {
    p.disc(8, 8, 2, '#5fd3ff');
    p.rect(1, 1, 5, 4, '#f4f6fb');
    p.rect(10, 1, 5, 4, '#f4f6fb');
    p.rect(1, 11, 5, 4, '#f4f6fb');
    p.rect(10, 11, 5, 4, '#f4f6fb');
    p.rect(1, 4, 5, 1, '#c7ccd6');
    p.rect(10, 14, 5, 1, '#c7ccd6');
  },
  softener: (p) => {
    p.ellipse(8, 12, 7.5, 3.5, '#8e44c9');
    p.ellipse(8, 12, 5, 2, '#c38bff');
    p.rect(5, 1, 6, 2, '#e0c3ff');
    p.rect(4, 3, 8, 8, '#8e44c9');
    p.rect(5, 5, 6, 3, '#e0c3ff');
    p.p(14, 4, '#e0c3ff');
    p.p(2, 6, '#e0c3ff');
  },
  bleach: (p) => {
    p.rect(0, 7, 16, 2, '#9ff3ff');
    p.rect(4, 7.5, 12, 1, '#ffffff');
    p.disc(12, 8, 3.5, '#d8fbff');
    p.disc(12, 8, 2, '#ffffff');
    p.line(12, 1, 12, 15, '#9ff3ff');
    p.line(8, 4, 15, 12, '#c8f8ff');
    p.line(15, 4, 8, 12, '#c8f8ff');
  },
  iron: (p) => {
    p.rect(5, 2, 8, 2, '#2a3a63');
    p.rect(5, 2, 2, 4, '#2a3a63');
    p.rect(11, 2, 2, 4, '#2a3a63');
    for (let y = 6; y < 12; y++) {
      const x0 = Math.max(1, 6 - (y - 6));
      p.rect(x0, y, 15 - x0, 1, '#3d6bd4');
    }
    p.rect(1, 12, 14, 2, '#c7ccd6');
    p.disc(3, 3, 1.5, '#e8eef7');
    p.disc(14, 1.5, 1.3, '#e8eef7');
  },
  pin: (p) => {
    p.g.save();
    p.rect(2, 3, 12, 3, '#c98f4a');
    p.rect(2, 3, 12, 1, '#e8b46a');
    p.rect(2, 10, 12, 3, '#c98f4a');
    p.rect(2, 10, 12, 1, '#e8b46a');
    p.rect(7, 2, 3, 12, '#aab1bd');
    p.rect(8, 2, 1, 12, '#e8eef7');
    p.g.restore();
  },
  static: (p) => {
    p.rect(3, 4, 10, 10, '#c7ccd6');
    p.rect(3, 4, 10, 2, '#8b93a3');
    p.disc(8, 10, 3, '#3d6bd4');
    p.disc(8, 10, 1.5, '#9fd3ff');
    p.line(1, 0, 3, 3, '#ffe14d');
    p.line(3, 3, 1, 4, '#ffe14d');
    p.line(14, 0, 12, 3, '#ffe14d');
    p.line(12, 3, 15, 4, '#ffe14d');
  },
  bubble: (p) => {
    p.ring(5, 5, 4.5, 1, '#9fd8ff');
    p.ring(11, 6, 4, 1, '#9fd8ff');
    p.ring(8, 12, 3.5, 1, '#9fd8ff');
    p.disc(5, 5, 3.5, 'rgba(150,215,255,0.5)');
    p.disc(11, 6, 3, 'rgba(150,215,255,0.5)');
    p.disc(8, 12, 2.5, 'rgba(150,215,255,0.5)');
    p.p(3, 3, '#fff');
    p.p(9, 4, '#fff');
    p.p(7, 11, '#fff');
  },
  stain: (p) => {
    p.rect(3, 6, 7, 9, '#f4f6fb');
    p.rect(4, 8, 5, 3, '#e8443a');
    p.rect(4, 3, 5, 3, '#d6dbe4');
    p.rect(1, 3, 3, 2, '#d6dbe4');
    p.rect(8, 1, 2, 2, '#8b93a3');
    p.line(12, 2, 15, 0, '#ff9636');
    p.line(12, 4, 15, 4, '#ffe14d');
    p.line(12, 6, 15, 8, '#ff9636');
  },
  spin: (p) => {
    p.rect(1, 1, 14, 14, '#f4f6fb');
    p.rect(1, 1, 14, 3, '#c7ccd6');
    p.p(3, 2, '#38b24a');
    p.p(5, 2, '#e8443a');
    p.disc(8, 9.5, 5, '#8b93a3');
    p.disc(8, 9.5, 4, '#3d8bfd');
    p.line(6, 8, 10, 11, '#9fd3ff');
    p.p(7, 7, '#ffffff');
  },
  luck: (p) => {
    p.disc(8, 8, 7.5, '#d6a50c');
    p.disc(8, 8, 6.3, '#f7c948');
    p.rect(6, 4, 4, 1, '#7a5600');
    p.rect(9, 5, 1, 3, '#7a5600');
    p.rect(7, 8, 2, 2, '#7a5600');
    p.rect(7, 11, 2, 1, '#7a5600');
    p.p(4, 4, '#fff6c8');
  },
  guard: (p) => {
    p.rect(2, 1, 12, 9, '#3d8bfd');
    for (let y = 10; y < 15; y++) p.rect(2 + (y - 10) * 1.2, y, 12 - (y - 10) * 2.4, 1, '#3d8bfd');
    p.rect(4, 3, 8, 6, '#9fd3ff');
    p.rect(7, 3, 2, 10, '#ffffff');
    p.rect(4, 6, 8, 1, '#ffffff');
  },
  starch: (p) => {
    p.rect(4, 4, 8, 11, '#f4f6fb');
    p.rect(4, 7, 8, 4, '#3d8bfd');
    p.rect(6, 1, 4, 3, '#c7ccd6');
    p.rect(9, 0, 3, 2, '#8b93a3');
    p.p(14, 0, '#ffffff');
    p.p(13, 2, '#ffffff');
    p.p(15, 3, '#ffffff');
    p.rect(5, 8, 2, 2, '#ffffff');
  },
  clothesline: (p) => {
    p.rect(0, 2, 2, 14, '#8a5a2b');
    p.rect(14, 2, 2, 14, '#8a5a2b');
    p.line(2, 3, 13, 3, '#e9e2d0');
    p.rect(3, 4, 4, 6, '#ff9fc4');
    p.rect(8, 4, 5, 8, '#7fb3ff');
    p.rect(4, 3, 1, 2, '#c98f4a');
    p.rect(10, 3, 1, 2, '#c98f4a');
  },
  wool: (p) => {
    p.rect(4, 1, 6, 9, '#e8443a');
    p.rect(4, 3, 6, 2, '#f4f6fb');
    p.rect(4, 7, 6, 1, '#f4f6fb');
    p.rect(4, 10, 10, 4, '#e8443a');
    p.rect(11, 10, 3, 4, '#f4f6fb');
    p.rect(4, 1, 6, 1, '#f4f6fb');
    p.line(13, 2, 15, 4, '#ffe14d');
    p.line(15, 4, 13, 6, '#ffe14d');
  },
  scent: (p) => {
    p.disc(8, 6, 3, '#ff9fc4');
    p.disc(5, 8, 3, '#c38bff');
    p.disc(11, 8, 3, '#c38bff');
    p.disc(8, 10, 3, '#ff9fc4');
    p.disc(8, 8, 1.6, '#f7c948');
    p.rect(7, 12, 2, 4, '#38b24a');
    p.p(2, 2, '#ffffff');
    p.p(14, 3, '#ffffff');
    p.p(13, 1, '#ffffff');
  },
  heal: (p) => {
    p.rect(1, 3, 14, 10, '#ff9fc4');
    p.rect(1, 5, 14, 1, '#fff');
    p.rect(1, 10, 14, 1, '#fff');
    p.rect(7, 5, 2, 6, '#ff5a6e');
    p.rect(5, 7, 6, 2, '#ff5a6e');
  },
  coin: (p) => {
    p.disc(8, 8, 6, '#d6a50c');
    p.disc(8, 8, 4.8, '#f7c948');
    p.rect(7, 5, 2, 6, '#7a5600');
  },
  skull: (p) => {
    p.disc(8, 7, 6, '#f4f6fb');
    p.rect(5, 11, 6, 4, '#f4f6fb');
    p.disc(5.5, 7, 1.8, '#151526');
    p.disc(10.5, 7, 1.8, '#151526');
    p.rect(6, 13, 1, 2, '#151526');
    p.rect(9, 13, 1, 2, '#151526');
  },
};

// ---------------------------------------------------------------------------
// Map tiles & props
// ---------------------------------------------------------------------------
function washer(dryer: boolean, accent: string): HTMLCanvasElement {
  return paint(22, 26, (p) => {
    p.rect(0, 0, 22, 26, '#e9edf3');
    p.rect(0, 0, 22, 6, '#c7ccd6');
    p.rect(0, 5, 22, 1, '#8b93a3');
    p.rect(2, 2, 6, 2, '#2d3a4f');
    p.p(3, 2, '#5ee07a');
    p.disc(15, 3, 1.3, '#8b93a3');
    p.disc(19, 3, 1.3, '#8b93a3');
    p.disc(11, 15, 8, dryer ? accent : '#8b93a3');
    p.disc(11, 15, 6.5, '#2d3a4f');
    p.disc(11, 15, 5.5, dryer ? '#3c2f3a' : '#3d8bfd');
    if (!dryer) {
      p.ellipse(11, 17, 5, 2.5, '#9fd3ff');
      p.p(9, 16, '#ffffff');
      p.p(13, 18, '#ffffff');
    } else {
      p.disc(10, 15, 2, '#ff9636');
      p.disc(13, 16, 2, '#9b5de5');
    }
    p.rect(7, 11, 2, 2, 'rgba(255,255,255,0.7)');
    p.rect(0, 24, 22, 2, '#a9b0bd');
  });
}

function washerRow(n: number, seed: number): HTMLCanvasElement {
  const r = rng(seed);
  const parts = Array.from({ length: n }, () => washer(r() < 0.35, r() < 0.5 ? '#e8443a' : '#c7ccd6'));
  const c = canvas(parts[0].width * n - (n - 1) * 2, parts[0].height);
  const g = ctx2d(c);
  parts.forEach((pt, i) => g.drawImage(pt, i * (pt.width - 2), 0));
  return c;
}

function table(): HTMLCanvasElement {
  return paint(36, 22, (p) => {
    p.rect(0, 0, 36, 12, '#e4cfa2');
    p.rect(0, 10, 36, 3, '#b89a64');
    p.rect(4, 2, 8, 4, '#ffffff');
    p.rect(5, 3, 8, 4, '#9fd3ff');
    p.rect(22, 3, 9, 3, '#ff9fc4');
    p.rect(2, 13, 3, 9, '#7d6a4a');
    p.rect(31, 13, 3, 9, '#7d6a4a');
  });
}

function stool(): HTMLCanvasElement {
  return paint(8, 9, (p) => {
    p.rect(0, 0, 8, 3, '#7d5a3c');
    p.rect(1, 3, 1, 6, '#4b3a28');
    p.rect(6, 3, 1, 6, '#4b3a28');
  });
}

function vending(): HTMLCanvasElement {
  return paint(18, 30, (p) => {
    p.rect(0, 0, 18, 30, '#d93a3a');
    p.rect(2, 2, 14, 7, '#f7f7f7');
    p.rect(3, 4, 12, 3, '#d93a3a');
    for (let x = 3; x < 15; x += 3) p.rect(x, 5, 2, 1, '#ffffff');
    p.rect(2, 11, 9, 13, '#2d3a4f');
    for (let y = 12; y < 23; y += 3) for (let x = 3; x < 10; x += 3) p.rect(x, y, 2, 2, ['#f7c948', '#38b24a', '#3d8bfd'][(x + y) % 3]);
    p.rect(12, 11, 4, 4, '#f7c948');
    p.rect(12, 17, 4, 2, '#151526');
    p.rect(3, 26, 12, 2, '#151526');
  });
}

function plant(): HTMLCanvasElement {
  return paint(14, 20, (p) => {
    p.disc(7, 6, 5, '#2f8f3a');
    p.disc(3, 8, 3.5, '#38b24a');
    p.disc(11, 8, 3.5, '#38b24a');
    p.disc(7, 3, 3, '#56c95e');
    p.rect(3, 12, 8, 8, '#b5651d');
    p.rect(2, 12, 10, 2, '#cf7a2a');
  });
}

function cart(): HTMLCanvasElement {
  return paint(16, 16, (p) => {
    p.disc(5, 4, 3.5, '#ff7eb6');
    p.disc(11, 4, 3.5, '#f7f7f7');
    p.rect(0, 5, 16, 8, '#8b93a3');
    for (let x = 1; x < 16; x += 3) p.rect(x, 6, 1, 6, '#c7ccd6');
    p.rect(0, 5, 16, 1, '#c7ccd6');
    p.disc(3, 14, 1.5, '#151526');
    p.disc(13, 14, 1.5, '#151526');
  });
}

function wetFloor(): HTMLCanvasElement {
  return paint(10, 12, (p) => {
    p.rect(1, 0, 8, 10, '#f7c948');
    p.rect(3, 3, 4, 4, '#151526');
    p.rect(4, 4, 2, 2, '#f7c948');
    p.rect(0, 10, 10, 2, '#d6a50c');
  });
}

function portal(col: string, phase: number): HTMLCanvasElement {
  const c = canvas(32, 32);
  const p = new Px(c);
  p.disc(16, 16, 15, '#3a3f4f');
  p.disc(16, 16, 13, '#151526');
  p.ring(16, 16, 12, 2, col);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + phase;
    p.rect(16 + Math.cos(a) * 14 - 1, 16 + Math.sin(a) * 14 - 1, 2, 2, '#8b93a3');
  }
  for (let i = 0; i < 30; i++) {
    const a = i * 0.6 + phase * 2;
    const rr = i * 0.35;
    p.p(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr, col);
  }
  return outlined(c);
}

function crystal(col: string, hi: string, seed: number): HTMLCanvasElement {
  const r = rng(seed);
  return paint(22, 22, (p) => {
    p.ellipse(11, 19, 10, 3, '#3a3445');
    const n = 3 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      const x = 3 + r() * 14,
        h = 8 + r() * 10,
        w = 3 + r() * 2;
      for (let y = 0; y < h; y++) {
        const ww = y < 3 ? (w * (y + 1)) / 3 : w;
        p.rect(x - ww / 2, 19 - h + y, ww, 1, y < 3 ? hi : col);
      }
      p.rect(x - 1, 19 - h + 3, 1, h - 4, hi);
    }
  });
}

function rock(seed: number, col: string, hi: string): HTMLCanvasElement {
  const r = rng(seed);
  return paint(18, 13, (p) => {
    p.ellipse(9, 7, 8.5, 6, col);
    p.ellipse(7 + r() * 2, 5, 5, 3, hi);
    p.p(12, 9, 'rgba(0,0,0,0.25)');
  });
}

function pipe(): HTMLCanvasElement {
  return paint(48, 12, (p) => {
    p.rect(0, 2, 48, 8, '#7d8595');
    p.rect(0, 3, 48, 2, '#b0b7c4');
    p.rect(0, 8, 48, 2, '#585f6d');
    for (const x of [0, 22, 44]) {
      p.rect(x, 0, 4, 12, '#8b93a3');
      p.rect(x, 1, 4, 1, '#c7ccd6');
    }
  });
}

function vent(): HTMLCanvasElement {
  return paint(14, 10, (p) => {
    p.rect(0, 0, 14, 10, '#3b3f4a');
    for (let y = 2; y < 9; y += 2) p.rect(1, y, 12, 1, '#151526');
  });
}

function lintPile(): HTMLCanvasElement {
  return paint(14, 7, (p) => {
    p.ellipse(7, 4, 6.5, 3, '#8a8a94');
    p.ellipse(5, 3, 3, 1.5, '#b1b1bb');
  });
}

function bush(seed: number): HTMLCanvasElement {
  const r = rng(seed);
  const flowers = ['#ff7eb6', '#f7c948', '#ffffff', '#9b5de5'];
  return paint(20, 16, (p) => {
    p.disc(6, 9, 6, '#2f8f3a');
    p.disc(14, 9, 6, '#2f8f3a');
    p.disc(10, 6, 6, '#38b24a');
    p.disc(8, 4, 2.5, '#56c95e');
    for (let i = 0; i < 5; i++) p.rect(3 + r() * 14, 3 + r() * 9, 2, 2, flowers[Math.floor(r() * 4)]);
  });
}

function clothesline(seed: number): HTMLCanvasElement {
  const r = rng(seed);
  const W = 90,
    H = 40;
  const c = canvas(W, H);
  const p = new Px(c);
  const cols = ['#f4f6fb', '#7fb3ff', '#ff9fc4', '#f7e08a', '#a8e6cf', '#c7b8ff'];
  p.rect(2, 4, 3, 36, '#8a5a2b');
  p.rect(W - 5, 4, 3, 36, '#8a5a2b');
  p.rect(0, 4, 7, 2, '#6b4423');
  p.rect(W - 7, 4, 7, 2, '#6b4423');
  for (let x = 5; x < W - 5; x++) p.p(x, 6 + Math.sin(((x - 5) / (W - 10)) * Math.PI) * 3, '#e9e2d0');
  let x = 8;
  while (x < W - 18) {
    const w = 9 + Math.floor(r() * 6),
      h = 12 + Math.floor(r() * 8);
    const col = cols[Math.floor(r() * cols.length)];
    const y = 7 + Math.sin(((x + w / 2 - 5) / (W - 10)) * Math.PI) * 3;
    p.rect(x, y, w, h, col);
    p.rect(x, y + h - 2, w, 1, 'rgba(255,255,255,0.6)');
    p.rect(x + w - 1, y, 1, h, 'rgba(0,0,0,0.12)');
    p.rect(x + 1, y - 1, 2, 3, '#c98f4a');
    x += w + 3 + Math.floor(r() * 3);
  }
  return outlined(c);
}

function flowers(seed: number): HTMLCanvasElement {
  const r = rng(seed);
  const c = canvas(16, 10);
  const p = new Px(c);
  const cols = ['#ff7eb6', '#f7c948', '#ffffff', '#9b5de5', '#ff9636'];
  for (let i = 0; i < 5; i++) {
    const x = 2 + r() * 12,
      y = 2 + r() * 6;
    p.rect(x, y + 1, 1, 2, '#2f8f3a');
    p.rect(x - 1, y, 3, 1, cols[i % cols.length]);
    p.rect(x, y - 1, 1, 3, cols[i % cols.length]);
    p.p(x, y, '#f7c948');
  }
  return c;
}

function tile(kind: string, variant: number): HTMLCanvasElement {
  const S = 64;
  const c = canvas(S, S);
  const p = new Px(c);
  const r = rng(1234 + variant * 97 + kind.length * 13);
  if (kind === 'suds') {
    for (let ty = 0; ty < 4; ty++)
      for (let tx = 0; tx < 4; tx++) {
        const dark = (tx + ty) % 2 === 0;
        p.rect(tx * 16, ty * 16, 16, 16, dark ? '#3a3e4b' : '#565c6b');
        p.rect(tx * 16, ty * 16, 16, 1, dark ? '#434857' : '#636a7a');
      }
    if (variant === 1) p.ellipse(20 + r() * 24, 20 + r() * 24, 7, 4, 'rgba(120,190,255,0.18)');
    if (variant === 2) {
      p.rect(10 + r() * 40, 10 + r() * 40, 2, 2, 'rgba(255,255,255,0.18)');
      p.rect(10 + r() * 40, 10 + r() * 40, 1, 1, 'rgba(255,255,255,0.25)');
    }
  } else if (kind === 'sock') {
    p.rect(0, 0, S, S, '#2a1745');
    for (let i = 0; i < 70; i++) p.rect(r() * S, r() * S, 2 + r() * 3, 2, ['#341d57', '#3c2266', '#25133c'][i % 3]);
    for (let i = 0; i < 40; i++) {
      const a = i * 0.25 + variant;
      p.p(32 + Math.cos(a) * (8 + i * 0.6), 32 + Math.sin(a) * (8 + i * 0.6), '#4b2c80');
    }
    for (let i = 0; i < 3; i++) p.p(r() * S, r() * S, '#e0c3ff');
  } else if (kind === 'country') {
    p.rect(0, 0, S, S, '#4f9a3c');
    for (let i = 0; i < 90; i++) {
      const x = r() * S,
        y = r() * S;
      p.rect(x, y, 1, 2, ['#5db347', '#3f8530', '#67c24f'][i % 3]);
    }
    if (variant === 1) {
      const fc = ['#ff7eb6', '#f7c948', '#ffffff'];
      for (let i = 0; i < 4; i++) p.rect(r() * S, r() * S, 2, 2, fc[i % 3]);
    }
    if (variant === 2) p.ellipse(32, 32, 14, 8, 'rgba(120,90,50,0.25)');
  } else {
    p.rect(0, 0, S, S, '#2b2a33');
    for (let i = 0; i < 26; i++) p.ellipse(r() * S, r() * S, 4 + r() * 6, 3 + r() * 4, ['#33323d', '#26252d', '#38363f'][i % 3]);
    for (let i = 0; i < 3; i++) {
      let x = r() * S,
        y = r() * S;
      for (let k = 0; k < 8; k++) {
        p.p(x, y, '#1b1a21');
        x += r() * 2 - 0.5;
        y += r() * 2 - 1;
      }
    }
    if (variant === 2) p.rect(r() * S, r() * S, 2, 2, 'rgba(200,140,255,0.35)');
  }
  return c;
}

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------
export interface SpriteLib {
  hero: Sprite[]; // idle, stepA, stepB
  socks: Sprite[];
  undie: Sprite[];
  tee: Sprite;
  pants: Sprite[];
  lint: Sprite;
  hoodie: Sprite;
  boss: Sprite[];
  gems: Sprite[];
  pods: Sprite[];
  sheet: Sprite;
  pin: Sprite;
  bubble: Sprite;
  bottle: Sprite;
  iron: Sprite;
  basket: Sprite;
  towel: Sprite;
  magnet: Sprite;
  sockShot: Sprite;
  icons: Record<string, HTMLCanvasElement>;
  tiles: Record<string, HTMLCanvasElement[]>;
  props: Record<string, HTMLCanvasElement>;
  glow: Record<string, HTMLCanvasElement>;
}

/** Gold-outlined, sparkly version of an icon for evolved weapons. */
function evoIcon(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = canvas(src.width + 2, src.height + 2);
  const g = ctx2d(c);
  const sil = silhouette(src, '#ffd23f');
  for (const [dx, dy] of [
    [0, 1],
    [2, 1],
    [1, 0],
    [1, 2],
  ])
    g.drawImage(sil, dx, dy);
  g.drawImage(src, 1, 1);
  const p = new Px(c);
  for (const [x, y] of [
    [1, 1],
    [c.width - 3, 2],
    [2, c.height - 3],
  ]) {
    p.p(x + 1, y, '#ffffff');
    p.p(x, y + 1, '#ffffff');
    p.p(x + 1, y + 1, '#fff6a8');
    p.p(x + 2, y + 1, '#ffffff');
    p.p(x + 1, y + 2, '#ffffff');
  }
  return c;
}

function glowCanvas(col: string, size = 64): HTMLCanvasElement {
  const c = canvas(size, size);
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, col);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

export function buildSprites(): SpriteLib {
  const hr = heroRows();
  const stepA = shiftUp(hr, 6, 10, 23, 25);
  const stepB = shiftUp(hr, 11, 15, 23, 25);
  const hero = [hr, stepA, stepB].map((r) => toSprite(fromRows(r)));

  const socks = SOCK_COLORS.map(([a, b]) => toSprite(fromRows(SOCK, { a, b, p: '#ff5a6e' })));
  const undiePal = { P: '#8e44c9', p: '#b77ee0' };
  const eyes: [number, number, string][] = [
    [8, 3, 'B'],
    [11, 3, 'B'],
    [9, 5, 'K'],
    [10, 5, 'K'],
  ];
  const undie = [UNDIE_A, UNDIE_B].map((h) => toSprite(fromRows(setPx(mirror(h), eyes), undiePal)));
  const tee = toSprite(fromRows(mirror(TEE)));
  const pantsPal = { J: '#3b6fb6', j: '#2a4f86', Y: '#e8b46a', O: '#6b4423' };
  const pantsRows = mirror(PANTS_HALF);
  const pants = [pantsRows, shiftUp(pantsRows, 7, 13, 10, 17)].map((r) => toSprite(fromRows(r, pantsPal)));
  const lint = toSprite(fromRows(mirror(LINT_HALF), { g: '#9a9aa2', G: '#c4c4cc', d: '#6c6c75', W: '#ffffff', B: '#151526' }));
  const hoodie = toSprite(
    fromRows(mirror(HOODIE_HALF), { H: '#6a35a8', h: '#4c2380', F: '#e8b48a', f: '#c98f63', D: '#33334a' }),
  );
  const boss = [laundryMountain(false), laundryMountain(true)].map(toSprite);

  const icons: Record<string, HTMLCanvasElement> = {};
  for (const k of Object.keys(ICONS)) icons[k] = paint(16, 16, ICONS[k]);
  for (const k of ['pod', 'sheet', 'softener', 'bleach', 'iron', 'pin', 'static', 'bubble']) icons[k + '_evo'] = evoIcon(icons[k]);

  const tiles: Record<string, HTMLCanvasElement[]> = {};
  for (const k of ['suds', 'sock', 'country', 'cave']) tiles[k] = [0, 1, 2, 3].map((v) => tile(k, v));

  const props: Record<string, HTMLCanvasElement> = {
    washers3: washerRow(3, 5),
    washers2: washerRow(2, 9),
    washers4: washerRow(4, 13),
    table: table(),
    stool: stool(),
    vending: vending(),
    plant: plant(),
    cart: cart(),
    wet: wetFloor(),
    portal0: portal('#c77dff', 0),
    portal1: portal('#ff9636', 1),
    portal2: portal('#2bd9d9', 2),
    portal3: portal('#ff7eb6', 3),
    crystalP: crystal('#a64dff', '#e9c6ff', 3),
    crystalO: crystal('#ff9a1f', '#ffe08a', 5),
    crystalB: crystal('#2bb3ff', '#c6f0ff', 8),
    rockC: rock(4, '#55525f', '#77737f'),
    rockG: rock(6, '#8b93a3', '#b0b7c4'),
    pipe: pipe(),
    vent: vent(),
    lint: lintPile(),
    bush0: bush(1),
    bush1: bush(2),
    line0: clothesline(3),
    line1: clothesline(7),
    flowers0: flowers(1),
    flowers1: flowers(2),
    basketP: basket(),
  };

  return {
    hero,
    socks,
    undie,
    tee,
    pants,
    lint,
    hoodie,
    boss,
    gems: [bubbleGem('#3fb6ff', '#9fe0ff'), bubbleGem('#3fd26a', '#a6f5b9'), bubbleGem('#ff4f7b', '#ffb0c4')].map(toSprite),
    pods: ['#3d8bfd', '#38b24a', '#ff9636'].map((c) => toSprite(pod(c))),
    sheet: toSprite(dryerSheet()),
    pin: toSprite(clothespin()),
    bubble: toSprite(bubble()),
    bottle: toSprite(bottle()),
    iron: toSprite(iron()),
    basket: toSprite(basket()),
    towel: toSprite(towel()),
    magnet: toSprite(magnet()),
    sockShot: toSprite(sockProjectile()),
    icons,
    tiles,
    props,
    glow: {
      green: glowCanvas('rgba(90,255,150,0.45)'),
      purple: glowCanvas('rgba(190,110,255,0.55)'),
      orange: glowCanvas('rgba(255,170,60,0.55)'),
      blue: glowCanvas('rgba(80,200,255,0.55)'),
      pink: glowCanvas('rgba(255,120,190,0.5)'),
      white: glowCanvas('rgba(255,255,255,0.6)'),
      gold: glowCanvas('rgba(255,215,80,0.6)'),
    },
  };
}

/** Upscaled copy (nearest-neighbour) for DOM display. */
export function scaled(src: HTMLCanvasElement, s: number): HTMLCanvasElement {
  const c = canvas(src.width * s, src.height * s);
  const g = ctx2d(c);
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
