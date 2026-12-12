// Track layouts. A track is a loop of road segments (curve + elevation) with road
// features (boost pads, puddles, conveyors, jump strips), item box rows and roadside props.
import type { Song } from './audio';

export const SEG = 200;
export const RUMBLE = 3;

export type FeatKind = 'boost' | 'rainbow' | 'puddle' | 'conveyor' | 'jump' | 'start' | 'foam';
export type PropKey =
  | 'washer'
  | 'dryer'
  | 'bottle'
  | 'table'
  | 'crowd'
  | 'pole'
  | 'crate'
  | 'crates'
  | 'forklift'
  | 'barrel'
  | 'shelf'
  | 'tree'
  | 'bush'
  | 'wetsign'
  | 'chevL'
  | 'chevR'
  | 'basket'
  | 'neon'
  | 'tower'
  | 'speaker'
  | 'flowers'
  | 'pallet';
export type GateKey = 'arch' | 'clothes' | 'beam' | 'neonarch';

export interface Feat {
  kind: FeatKind;
  x0: number;
  x1: number;
  /** First segment of the feature (jump ramps use it). */
  head: boolean;
}

export interface PropRef {
  k: PropKey;
  x: number;
  s: number;
  solid: boolean;
  flip?: boolean;
}

export interface Seg {
  i: number;
  curve: number;
  y1: number;
  y2: number;
  feats: Feat[];
  props: PropRef[];
  gate: GateKey | null;
}

export interface Box {
  seg: number;
  x: number;
  t: number;
}

export type ThemeId = 'speedway' | 'warehouse' | 'yard' | 'dome';

export interface Theme {
  id: ThemeId;
  sky: [string, string, string];
  fog: string;
  grass: [string, string];
  road: [string, string];
  tile?: [string, string];
  rumble: string[];
  lane: string | null;
  edgeLine: string | null;
  night?: boolean;
}

export const THEMES: Record<ThemeId, Theme> = {
  speedway: {
    id: 'speedway',
    sky: ['#3f8fe8', '#8ccdf6', '#d6f1ff'],
    fog: '#cfeaff',
    grass: ['#5ab14d', '#4ea345'],
    road: ['#dfe8f4', '#d2dcea'],
    tile: ['#f4f8fd', '#9fd8dc'],
    rumble: ['#dc4339', '#ffffff', '#1fb2c6', '#ffffff'],
    lane: null,
    edgeLine: '#ffffff',
  },
  warehouse: {
    id: 'warehouse',
    sky: ['#0d1220', '#1d2a38', '#3a5167'],
    fog: '#2a3c4f',
    grass: ['#4b4f5b', '#444852'],
    road: ['#7d8391', '#757b89'],
    rumble: ['#f2c21a', '#1e2029'],
    lane: '#e7ecf4',
    edgeLine: '#f2c21a',
  },
  yard: {
    id: 'yard',
    sky: ['#2f7fd8', '#7cc2f2', '#e2f5ff'],
    fog: '#d8eefc',
    grass: ['#5ab14d', '#4b9e42'],
    road: ['#c99d63', '#bf935a'],
    rumble: ['#ffffff', '#be2730'],
    lane: null,
    edgeLine: '#e8d2a2',
  },
  dome: {
    id: 'dome',
    sky: ['#05030f', '#140a33', '#2b1460'],
    fog: '#1c0d40',
    grass: ['#1a1238', '#160f30'],
    road: ['#2d2656', '#28224e'],
    rumble: ['#ff3fb4', '#2ef2ff'],
    lane: '#ffe066',
    edgeLine: '#2ef2ff',
    night: true,
  },
};

export interface TrackDef {
  id: number;
  name: string;
  short: string;
  theme: ThemeId;
  song: Song;
  card: string[];
  build: (b: Builder) => void;
}

const ease = (a: number, b: number, t: number) => a + (b - a) * ((-Math.cos(t * Math.PI) / 2) + 0.5);
const easeIn = (a: number, b: number, t: number) => a + (b - a) * t * t;
const easeOut = (a: number, b: number, t: number) => a + (b - a) * (1 - (1 - t) * (1 - t));

/** Layouts below are written short; every road piece is stretched by this much. */
const STRETCH = 1.5;

export class Builder {
  segs: Seg[] = [];
  boxes: Box[] = [];
  private y = 0;

  get here() {
    return this.segs.length;
  }

  private seg(curve: number, y: number) {
    const i = this.segs.length;
    const prev = i ? this.segs[i - 1].y2 : 0;
    this.segs.push({ i, curve, y1: prev, y2: y, feats: [], props: [], gate: null });
  }

  /** Classic road piece: ease into the curve, hold it, ease out, while climbing by dy. */
  road(enter: number, hold: number, leave: number, curve: number, dy = 0) {
    enter = Math.round(enter * STRETCH);
    hold = Math.round(hold * STRETCH);
    leave = Math.round(leave * STRETCH);
    const y0 = this.y,
      y1 = this.y + dy;
    const n = enter + hold + leave;
    for (let i = 0; i < enter; i++) this.seg(easeIn(0, curve, i / enter), ease(y0, y1, (i + 1) / n));
    for (let i = 0; i < hold; i++) this.seg(curve, ease(y0, y1, (enter + i + 1) / n));
    for (let i = 0; i < leave; i++) this.seg(easeOut(curve, 0, i / leave), ease(y0, y1, (enter + hold + i + 1) / n));
    this.y = y1;
    return this;
  }
  st(n: number, dy = 0) {
    return this.road(0, n, 0, 0, dy);
  }
  turn(n: number, c: number, dy = 0) {
    const e = Math.round(n * 0.25);
    return this.road(e, n - e * 2, e, c, dy);
  }
  /** Back to ground level so the loop joins up. */
  close(n: number) {
    return this.road(0, n, 0, 0, -this.y);
  }

  feat(kind: FeatKind, at: number, len: number, x0: number, x1: number) {
    for (let i = 0; i < len; i++) {
      const s = this.segs[(at + i) % this.segs.length];
      if (s) s.feats.push({ kind, x0, x1, head: i === 0 });
    }
  }
  boxRow(at: number, xs = [-0.6, -0.2, 0.2, 0.6]) {
    for (const x of xs) this.boxes.push({ seg: at, x, t: 0 });
  }
  prop(at: number, k: PropKey, x: number, s = 1, solid = true) {
    const seg = this.segs[at % this.segs.length];
    if (seg) seg.props.push({ k, x, s, solid, flip: x < 0 });
  }
  /** A prop every `every` segments on one or both sides. */
  props(from: number, to: number, every: number, k: PropKey, x: number, s = 1, both = true, solid = true) {
    for (let i = from; i < to; i += every) {
      this.prop(i, k, x, s, solid);
      if (both) this.prop(i + Math.floor(every / 2), k, -x, s, solid);
    }
  }
  gate(at: number, k: GateKey) {
    const s = this.segs[at % this.segs.length];
    if (s) s.gate = k;
  }
  /** Chevron signs on the outside of every sharp corner. */
  chevrons(min = 3.5) {
    for (let i = 0; i < this.segs.length; i += 6) {
      const c = this.segs[(i + 12) % this.segs.length].curve;
      if (Math.abs(c) >= min) this.prop(i, c > 0 ? 'chevR' : 'chevL', c > 0 ? -1.35 : 1.35, 0.9, true);
    }
  }
}

export const TRACKS: TrackDef[] = [
  {
    id: 1,
    name: 'LAUNDROMAT SPEEDWAY',
    short: 'SPEEDWAY',
    theme: 'speedway',
    song: 'speedway',
    card: ['Checkered tiles,', 'giant washers,', 'wide sweepers.'],
    build(b) {
      b.st(70);
      b.turn(110, 2.6);
      const s1 = b.here;
      b.st(70);
      b.turn(90, -2.2, 900);
      b.st(40);
      const s2 = b.here;
      b.turn(120, 3.6);
      b.st(60, -900);
      const s3 = b.here;
      b.turn(70, 2.8);
      b.turn(70, -2.4);
      b.st(50);
      const s4 = b.here;
      b.turn(130, 3.4);
      b.st(40, 600);
      b.turn(80, 2.2);
      const s5 = b.here;
      b.close(80);
      const n = b.here;
      b.feat('start', 0, 2, -1, 1);
      b.gate(4, 'arch');
      b.feat('boost', s1 + 20, 4, -0.15, 0.25);
      b.feat('boost', s2 - 25, 4, -0.5, -0.1);
      b.feat('boost', s3 + 10, 4, 0.1, 0.5);
      b.feat('boost', s4 + 30, 4, -0.2, 0.2);
      b.feat('boost', s5 + 30, 4, -0.55, -0.15);
      b.feat('boost', s5 + 30, 4, 0.15, 0.55);
      b.boxRow(s1 + 45);
      b.boxRow(s3 - 15);
      b.boxRow(s4 + 60);
      b.boxRow(s5 + 5);
      b.props(16, 64, 16, 'crowd', 1.6, 1.15, true, false);
      b.props(80, s1, 18, 'washer', 1.55, 3);
      b.props(s1, s2, 22, 'dryer', 1.6, 3);
      b.props(s1 + 6, s2, 22, 'bottle', 2.4, 2.2, false);
      b.props(s2, s3, 20, 'washer', 1.55, 3);
      b.props(s3, s4, 16, 'table', 1.5, 1.6);
      b.props(s4, s4 + 120, 20, 'dryer', 1.6, 3);
      b.props(s4 + 130, n - 30, 26, 'bottle', 1.6, 2.2);
      b.props(n - 70, n - 4, 14, 'crowd', 1.6, 1.15, true, false);
      b.props(s2 + 10, s3, 30, 'wetsign', 1.3, 1, false);
      b.chevrons(3.2);
    },
  },
  {
    id: 2,
    name: 'COMMERCIAL WAREHOUSE',
    short: 'WAREHOUSE',
    theme: 'warehouse',
    song: 'warehouse',
    card: ['Conveyor lanes,', 'tight hairpins,', 'crate barriers.'],
    build(b) {
      b.st(60);
      const c1 = b.here;
      b.st(70);
      b.turn(60, 5.5);
      b.st(30);
      b.turn(56, 5.8);
      const c2 = b.here;
      b.st(90);
      b.turn(50, -4.5);
      b.st(20);
      b.turn(50, 4.5);
      const c3 = b.here;
      b.st(60, 500);
      b.turn(70, 6);
      b.st(40, -500);
      const c4 = b.here;
      b.st(80);
      b.turn(46, -5);
      b.turn(46, 5);
      b.st(30);
      b.turn(64, 5.8);
      const c5 = b.here;
      b.st(60);
      b.turn(50, 3.5);
      b.close(60);
      const n = b.here;
      b.feat('start', 0, 2, -1, 1);
      b.gate(4, 'arch');
      b.feat('conveyor', c1, 70, -0.95, -0.45);
      b.feat('conveyor', c2 + 10, 75, 0.45, 0.95);
      b.feat('conveyor', c4, 80, -0.25, 0.25);
      b.feat('conveyor', c5, 55, -0.95, -0.45);
      b.feat('boost', c3 + 20, 4, -0.2, 0.2);
      b.boxRow(c1 + 40);
      b.boxRow(c2 + 50);
      b.boxRow(c4 + 30);
      b.boxRow(c5 + 30);
      for (let i = 30; i < n; i += 55) b.gate(i, 'beam');
      b.props(10, n - 10, 9, 'crates', 1.3, 1.3);
      b.props(15, n, 40, 'shelf', 2.3, 3, true, false);
      b.props(c2 + 4, c3, 26, 'forklift', 1.7, 1.6);
      b.props(c3, c4, 14, 'barrel', 1.28, 1.1);
      b.props(c4, c5, 30, 'pallet', 1.9, 1.5);
      b.chevrons(4);
    },
  },
  {
    id: 3,
    name: 'OUTDOOR DRYING YARD',
    short: 'DRYING YARD',
    theme: 'yard',
    song: 'yard',
    card: ['Sunny dirt & grass,', 'puddles, jumps,', 'clotheslines.'],
    build(b) {
      b.st(60);
      b.turn(80, 3, 700);
      const y1 = b.here;
      b.st(60, -700);
      b.turn(70, -3.5);
      b.turn(90, 4.2, 1200);
      const y2 = b.here;
      b.st(80, -1200);
      b.turn(60, 3);
      b.st(30);
      b.turn(60, -2.8, 500);
      const y3 = b.here;
      b.st(70, -500);
      b.turn(110, 3.8);
      const y4 = b.here;
      b.st(60, 800);
      b.turn(70, 2.4, -800);
      b.close(60);
      const n = b.here;
      b.feat('start', 0, 2, -1, 1);
      b.gate(4, 'arch');
      b.feat('jump', y1 + 30, 3, -0.45, 0.45);
      b.feat('jump', y2 + 40, 3, -0.45, 0.45);
      b.feat('jump', y4 + 28, 3, -0.6, 0.6);
      b.feat('boost', y1 + 33, 3, -0.45, 0.45);
      b.feat('boost', y4 + 31, 3, -0.6, 0.6);
      b.feat('puddle', y1 + 60, 22, -0.75, -0.15);
      b.feat('puddle', y2 - 40, 26, 0.1, 0.7);
      b.feat('puddle', y3 + 20, 20, -0.3, 0.35);
      b.feat('puddle', y4 - 50, 24, -0.8, -0.2);
      b.boxRow(y1 + 10);
      b.boxRow(y2 + 10);
      b.boxRow(y3 + 40);
      b.boxRow(y4 + 5);
      for (const at of [24, y1 + 80, y2 - 20, y3 + 10, y4 + 60, n - 40]) b.gate(at, 'clothes');
      b.props(8, n - 8, 22, 'tree', 2.2, 2.6, true, true);
      b.props(18, n - 8, 22, 'bush', 1.4, 1.4, true, true);
      b.props(30, n, 44, 'basket', 1.5, 1.3);
      b.props(40, n, 60, 'flowers', 1.35, 1.2, true, false);
      b.props(10, 60, 16, 'crowd', 1.7, 1.1, true, false);
      b.chevrons(3.4);
    },
  },
  {
    id: 4,
    name: 'SPIN-CYCLE SUPERDOME',
    short: 'SUPERDOME',
    theme: 'dome',
    song: 'dome',
    card: ['Neon night stadium,', 'rainbow-suds boosts,', 'tricky chicanes.'],
    build(b) {
      b.st(70);
      b.turn(70, 4);
      const d1 = b.here;
      b.turn(36, -5);
      b.turn(36, 5);
      b.turn(36, -5);
      b.st(50);
      const d2 = b.here;
      b.turn(100, 4.5, 900);
      b.st(60, -900);
      const d3 = b.here;
      b.turn(40, 5.5);
      b.st(20);
      b.turn(40, 5.5);
      b.st(40);
      const d4 = b.here;
      b.turn(34, -5);
      b.turn(34, 5);
      b.st(60);
      b.turn(80, 3.6, 600);
      const d5 = b.here;
      b.st(50, -600);
      b.turn(60, -3);
      b.turn(70, 4.2);
      b.close(60);
      const n = b.here;
      b.feat('start', 0, 2, -1, 1);
      b.gate(4, 'neonarch');
      b.feat('rainbow', d1 - 30, 5, -0.25, 0.25);
      b.feat('rainbow', d2 + 5, 5, -0.6, -0.2);
      b.feat('rainbow', d3 - 20, 5, 0.15, 0.55);
      b.feat('rainbow', d4 + 70, 5, -0.25, 0.25);
      b.feat('rainbow', d5 + 20, 5, -0.55, -0.1);
      b.feat('rainbow', d5 + 20, 5, 0.1, 0.55);
      b.boxRow(d1 + 115);
      b.boxRow(d2 + 120);
      b.boxRow(d4 - 25);
      b.boxRow(d5 + 40);
      for (const at of [d2 + 40, d4 + 90, n - 50]) b.gate(at, 'neonarch');
      b.props(10, n - 10, 20, 'crowd', 1.65, 1.15, true, false);
      b.props(20, n - 10, 30, 'tower', 2.4, 3, true, false);
      b.props(5, n, 24, 'neon', 1.35, 1.3, true, true);
      b.props(d2, d3, 30, 'speaker', 1.7, 1.6);
      b.chevrons(4);
    },
  },
];

export interface BuiltTrack {
  def: TrackDef;
  theme: Theme;
  segs: Seg[];
  boxes: Box[];
  length: number;
  /** Minimap polyline in 0..1 space, one point per segment. */
  path: [number, number][];
  aspect: number;
}

const cache = new Map<number, BuiltTrack>();

export function buildTrack(i: number): BuiltTrack {
  const hit = cache.get(i);
  if (hit) {
    for (const b of hit.boxes) b.t = 0;
    return hit;
  }
  const def = TRACKS[i];
  const b = new Builder();
  def.build(b);
  const segs = b.segs;
  const N = segs.length;
  let total = 0;
  for (const s of segs) total += s.curve;
  const k = (2 * Math.PI) / (total || 1);
  let h = 0,
    x = 0,
    y = 0;
  const pts: [number, number][] = [];
  for (const s of segs) {
    pts.push([x, y]);
    h += s.curve * k;
    x += Math.sin(h);
    y -= Math.cos(h);
  }
  for (let j = 0; j < N; j++) {
    pts[j][0] -= (x * j) / N;
    pts[j][1] -= (y * j) / N;
  }
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (const [px, py] of pts) {
    x0 = Math.min(x0, px);
    x1 = Math.max(x1, px);
    y0 = Math.min(y0, py);
    y1 = Math.max(y1, py);
  }
  const span = Math.max(x1 - x0, y1 - y0) || 1;
  const path = pts.map(([px, py]) => [(px - x0) / span, (py - y0) / span] as [number, number]);
  const built: BuiltTrack = { def, theme: THEMES[def.theme], segs, boxes: b.boxes, length: N * SEG, path, aspect: (x1 - x0) / (y1 - y0 || 1) };
  cache.set(i, built);
  return built;
}
