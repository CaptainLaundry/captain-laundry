// Four original stage layouts. All y values are the walking surface (where feet rest).
import type { Track } from './audio';

export type Theme = 'steel' | 'fold' | 'bubble' | 'control';
export type HazardKind = 'bottle' | 'basket' | 'sock' | 'spark';
export type BonusKind = 'sock' | 'quarter' | 'pod';

export interface PlatDef {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Conveyor speed in px/s (+ = right). */
  belt?: number;
  /** Seconds between conveyor reversals. */
  flip?: number;
  /** Direction rolling hazards take on landing here (flat floors only). */
  roll?: -1 | 1;
}

export interface LadderDef {
  x: number;
  /** Approximate floor heights; snapped to the platforms at x. */
  bottom: number;
  top: number;
}

export interface LiftDef {
  x: number;
  w: number;
  from: number;
  to: number;
  speed: number;
  count: number;
  tint: 'blue' | 'pink';
}

export interface SinkDef {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  art: 'dryer' | 'hamper' | 'grate';
}

export interface StageDef {
  name: string;
  hint: string;
  theme: Theme;
  music: Track;
  plats: PlatDef[];
  ladders: LadderDef[];
  lifts?: LiftDef[];
  start: { x: number; y: number };
  boss: { x: number; y: number };
  pip: { x: number; y: number };
  goal?: { x0: number; x1: number; y: number };
  switches?: { x: number; y: number }[];
  powerups: { x: number; y: number }[];
  bonuses: { x: number; y: number; kind: BonusKind }[];
  throws: { kind: HazardKind; w: number }[];
  /** Throw direction: -1 left, 1 right, 0 random. */
  side: -1 | 0 | 1;
  toss: { vx: number; vy: number };
  sinks: SinkDef[];
  pit?: { x0: number; x1: number };
  sparks: { x: number; y: number }[];
  sparkMax: number;
  throwEvery: number;
}

export const STAGES: StageDef[] = [
  {
    name: 'RINSE RAMPS',
    hint: 'CLIMB TO PIP!',
    theme: 'steel',
    music: 'rinse',
    plats: [
      { x0: 0, y0: 404, x1: 384, y1: 404, roll: 1 },
      { x0: 32, y0: 352, x1: 384, y1: 344 },
      { x0: 0, y0: 288, x1: 352, y1: 296 },
      { x0: 32, y0: 240, x1: 384, y1: 232 },
      { x0: 0, y0: 176, x1: 352, y1: 184 },
      { x0: 32, y0: 128, x1: 384, y1: 120 },
      { x0: 104, y0: 76, x1: 184, y1: 76 },
    ],
    ladders: [
      { x: 96, bottom: 404, top: 348 },
      { x: 280, bottom: 404, top: 348 },
      { x: 64, bottom: 348, top: 292 },
      { x: 232, bottom: 348, top: 292 },
      { x: 160, bottom: 292, top: 236 },
      { x: 312, bottom: 292, top: 236 },
      { x: 88, bottom: 236, top: 180 },
      { x: 256, bottom: 236, top: 180 },
      { x: 136, bottom: 180, top: 124 },
      { x: 264, bottom: 180, top: 124 },
      { x: 168, bottom: 124, top: 76 },
    ],
    start: { x: 28, y: 404 },
    boss: { x: 336, y: 120 },
    pip: { x: 132, y: 76 },
    goal: { x0: 104, x1: 184, y: 76 },
    powerups: [
      { x: 300, y: 294 },
      { x: 44, y: 177 },
    ],
    bonuses: [
      { x: 204, y: 236, kind: 'sock' },
      { x: 160, y: 348, kind: 'quarter' },
      { x: 220, y: 180, kind: 'pod' },
    ],
    throws: [
      { kind: 'bottle', w: 8 },
      { kind: 'basket', w: 2 },
    ],
    side: -1,
    toss: { vx: -50, vy: -40 },
    sinks: [{ x0: 350, x1: 384, y0: 366, y1: 404, art: 'dryer' }],
    sparks: [],
    sparkMax: 2,
    throwEvery: 2.5,
  },
  {
    name: 'FOLDING FLOOR',
    hint: 'MIND THE BELTS!',
    theme: 'fold',
    music: 'belts',
    plats: [
      { x0: 0, y0: 404, x1: 384, y1: 404 },
      { x0: 0, y0: 348, x1: 168, y1: 348, belt: 30 },
      { x0: 216, y0: 348, x1: 384, y1: 348, belt: -30 },
      { x0: 32, y0: 292, x1: 352, y1: 292, belt: 36, flip: 6 },
      { x0: 24, y0: 236, x1: 168, y1: 236, belt: -30 },
      { x0: 216, y0: 236, x1: 360, y1: 236, belt: 30 },
      { x0: 48, y0: 180, x1: 336, y1: 180 },
      { x0: 144, y0: 124, x1: 240, y1: 124 },
      { x0: 0, y0: 124, x1: 96, y1: 124 },
      { x0: 288, y0: 124, x1: 384, y1: 124 },
    ],
    ladders: [
      { x: 40, bottom: 404, top: 348 },
      { x: 344, bottom: 404, top: 348 },
      { x: 136, bottom: 348, top: 292 },
      { x: 248, bottom: 348, top: 292 },
      { x: 64, bottom: 292, top: 236 },
      { x: 320, bottom: 292, top: 236 },
      { x: 152, bottom: 236, top: 180 },
      { x: 232, bottom: 236, top: 180 },
      { x: 72, bottom: 180, top: 124 },
      { x: 312, bottom: 180, top: 124 },
    ],
    start: { x: 96, y: 404 },
    boss: { x: 192, y: 124 },
    pip: { x: 30, y: 124 },
    goal: { x0: 0, x1: 96, y: 124 },
    powerups: [
      { x: 352, y: 124 },
      { x: 192, y: 292 },
    ],
    bonuses: [
      { x: 100, y: 236, kind: 'pod' },
      { x: 290, y: 348, kind: 'sock' },
      { x: 280, y: 180, kind: 'quarter' },
    ],
    throws: [
      { kind: 'basket', w: 6 },
      { kind: 'bottle', w: 2 },
      { kind: 'sock', w: 2 },
    ],
    side: 0,
    toss: { vx: 60, vy: -60 },
    sinks: [{ x0: 170, x1: 214, y0: 372, y1: 404, art: 'hamper' }],
    sparks: [{ x: 300, y: 404 }],
    sparkMax: 3,
    throwEvery: 2.6,
  },
  {
    name: 'BUBBLE LIFTS',
    hint: 'RIDE THE SUDS!',
    theme: 'bubble',
    music: 'bubbles',
    plats: [
      { x0: 0, y0: 404, x1: 112, y1: 404 },
      { x0: 0, y0: 340, x1: 96, y1: 340 },
      { x0: 0, y0: 276, x1: 104, y1: 276 },
      { x0: 176, y0: 228, x1: 208, y1: 228 },
      { x0: 280, y0: 252, x1: 384, y1: 252 },
      { x0: 280, y0: 188, x1: 384, y1: 188 },
      { x0: 296, y0: 124, x1: 384, y1: 124 },
      { x0: 0, y0: 116, x1: 104, y1: 116 },
    ],
    lifts: [
      { x: 140, w: 36, from: 432, to: 150, speed: -28, count: 4, tint: 'blue' },
      { x: 244, w: 36, from: 150, to: 432, speed: 28, count: 4, tint: 'pink' },
    ],
    ladders: [
      { x: 72, bottom: 404, top: 340 },
      { x: 24, bottom: 340, top: 276 },
      { x: 360, bottom: 252, top: 188 },
      { x: 312, bottom: 188, top: 124 },
    ],
    start: { x: 24, y: 404 },
    boss: { x: 52, y: 116 },
    pip: { x: 356, y: 124 },
    goal: { x0: 296, x1: 384, y: 124 },
    powerups: [{ x: 192, y: 228 }],
    bonuses: [
      { x: 56, y: 276, kind: 'quarter' },
      { x: 330, y: 252, kind: 'sock' },
      { x: 300, y: 188, kind: 'pod' },
    ],
    throws: [{ kind: 'sock', w: 1 }],
    side: 1,
    toss: { vx: 72, vy: -80 },
    sinks: [],
    pit: { x0: 112, x1: 384 },
    sparks: [{ x: 340, y: 252 }],
    sparkMax: 2,
    throwEvery: 2.4,
  },
  {
    name: 'SHUTDOWN SWITCHES',
    hint: 'HIT ALL 4 OFF SWITCHES!',
    theme: 'control',
    music: 'shutdown',
    plats: [
      { x0: 0, y0: 404, x1: 384, y1: 404 },
      { x0: 0, y0: 348, x1: 168, y1: 348 },
      { x0: 200, y0: 348, x1: 384, y1: 348 },
      { x0: 0, y0: 292, x1: 80, y1: 292 },
      { x0: 112, y0: 292, x1: 272, y1: 292 },
      { x0: 304, y0: 292, x1: 384, y1: 292 },
      { x0: 0, y0: 236, x1: 168, y1: 236 },
      { x0: 200, y0: 236, x1: 384, y1: 236 },
      { x0: 0, y0: 180, x1: 80, y1: 180 },
      { x0: 112, y0: 180, x1: 272, y1: 180 },
      { x0: 304, y0: 180, x1: 384, y1: 180 },
      { x0: 96, y0: 124, x1: 288, y1: 124 },
      { x0: 0, y0: 100, x1: 56, y1: 100 },
    ],
    ladders: [
      { x: 24, bottom: 404, top: 348 },
      { x: 360, bottom: 404, top: 348 },
      { x: 144, bottom: 348, top: 292 },
      { x: 232, bottom: 348, top: 292 },
      { x: 56, bottom: 292, top: 236 },
      { x: 328, bottom: 292, top: 236 },
      { x: 152, bottom: 236, top: 180 },
      { x: 240, bottom: 236, top: 180 },
    ],
    start: { x: 192, y: 404 },
    boss: { x: 192, y: 124 },
    pip: { x: 28, y: 100 },
    switches: [
      { x: 280, y: 348 },
      { x: 36, y: 292 },
      { x: 100, y: 236 },
      { x: 348, y: 180 },
    ],
    powerups: [
      { x: 192, y: 292 },
      { x: 36, y: 180 },
    ],
    bonuses: [
      { x: 320, y: 236, kind: 'pod' },
      { x: 64, y: 348, kind: 'sock' },
      { x: 200, y: 180, kind: 'quarter' },
    ],
    throws: [
      { kind: 'bottle', w: 6 },
      { kind: 'sock', w: 2 },
    ],
    side: 0,
    toss: { vx: 40, vy: -30 },
    sinks: [
      { x0: 0, x1: 18, y0: 390, y1: 404, art: 'grate' },
      { x0: 366, x1: 384, y0: 390, y1: 404, art: 'grate' },
    ],
    sparks: [{ x: 300, y: 236 }],
    sparkMax: 3,
    throwEvery: 2.5,
  },
];
