// Original Fold Rush music and sound effects.
import { _, Chip, COMMON_SFX, o } from '../../src/chip';

const SONGS = {
  title: {
    bpm: 126,
    roots: [50, 55, 57, 50],
    drums: true,
    lead: [
      [74, _, 78, _, 81, _, 78, 76, _, 74, _, 71, _, 74, _, _],
      [79, _, 78, _, 76, _, 74, _, 76, _, 78, _, 79, _, _, _],
      [81, _, 83, _, 81, _, 78, _, 76, _, 78, _, 74, _, _, _],
      [76, _, 74, _, 71, _, 73, _, 74, _, _, _, o, o, o, o],
    ],
  },
  shift: {
    bpm: 148,
    roots: [45, 45, 50, 52],
    drums: true,
    arp: true,
    lead: [
      [69, _, 72, 76, _, 72, 74, _, 76, _, 79, _, 77, _, 76, _],
      [74, _, 72, _, 71, _, 69, _, 71, _, 72, _, 74, _, _, _],
      [69, _, 72, 76, _, 72, 74, _, 76, _, 81, _, 79, _, 77, _],
      [76, _, 74, _, 72, _, 71, _, 69, _, _, _, o, o, 64, _],
    ],
  },
  rush: {
    bpm: 168,
    roots: [47, 47, 52, 54],
    drums: true,
    arp: true,
    lead: [
      [71, 74, 78, _, 74, 78, 83, _, 81, _, 78, _, 76, _, 74, _],
      [76, 79, 83, _, 79, 83, 86, _, 85, _, 83, _, 81, _, 78, _],
    ],
  },
  van: {
    bpm: 112,
    roots: [48, 53, 55, 48],
    wave: 'triangle' as OscillatorType,
    arp: true,
    lead: [
      [72, _, 76, _, 79, _, 84, _, 83, _, 79, _, 76, _, _, _],
      [77, _, 81, _, 84, _, 81, _, 79, _, 76, _, 72, _, _, _],
    ],
  },
};

export type Track = keyof typeof SONGS;

export const sound = new Chip(
  SONGS,
  {
    ...COMMON_SFX,
    grab: (c) => {
      c.tone('square', 420, 640, 0.06, 0.05);
      c.noiseBurst(0.05, 0.04, 3000);
    },
    key: (c) => c.tone('square', 780, 980, 0.04, 0.045),
    miss: (c) => {
      c.tone('sawtooth', 220, 140, 0.12, 0.05);
      c.noiseBurst(0.08, 0.05, 600);
    },
    folded: (c) => c.seq([79, 84, 88], 0.045, 'square', 0.05),
    toss: (c) => {
      c.noiseBurst(0.12, 0.06, 1400, 0, undefined, 0.8);
      c.tone('triangle', 500, 900, 0.1, 0.05);
    },
    stack: (c) => {
      c.tone('triangle', 300, 200, 0.06, 0.1);
      c.tone('square', 990, 990, 0.04, 0.03, 0.03);
    },
    order: (c) => {
      c.seq([76, 79, 84, 88, 91], 0.06, 'square', 0.05);
      c.seq([64, 67, 72, 76, 79], 0.06, 'triangle', 0.08);
    },
    wrong: (c) => {
      c.tone('square', 300, 300, 0.1, 0.05);
      c.tone('square', 220, 220, 0.16, 0.05, 0.1);
    },
    drop: (c) => {
      c.tone('square', 700, 120, 0.4, 0.06);
      c.noiseBurst(0.18, 0.08, 500, 0.32, undefined, 0.6);
    },
    pair: (c) => c.seq([84, 88, 84, 91], 0.05, 'square', 0.05),
    power: (c) => c.seq([67, 72, 76, 79, 84, 88], 0.05, 'square', 0.055),
    pink: (c) => {
      c.tone('sawtooth', 500, 90, 0.5, 0.06);
      c.seq([72, 71, 70, 69], 0.09, 'square', 0.04);
    },
    reject: (c) => {
      c.noiseBurst(0.1, 0.06, 900);
      c.seq([72, 79], 0.06, 'square', 0.05);
    },
    hop: (c) => c.tone('triangle', 260, 520, 0.06, 0.06),
    spit: (c) => c.noiseBurst(0.08, 0.03, 2200, 0, undefined, 0.7),
    horn: (c) => {
      c.tone('square', 392, 392, 0.14, 0.05);
      c.tone('square', 330, 330, 0.2, 0.05, 0.16);
    },
    tip: (c) => c.tone('square', 1320, 1760, 0.05, 0.035),
    life: (c) => c.seq([60, 59, 58, 57], 0.08, 'triangle', 0.1),
  },
  'clfr-muted',
  { key: 0.02, spit: 0.08, tip: 0.04 },
);
