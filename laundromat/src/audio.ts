// Original Laundromat music and sound effects.
import { _, Chip, COMMON_SFX, o } from '../../src/chip';

const SONGS = {
  title: {
    bpm: 116,
    roots: [48, 45, 41, 43],
    wave: 'triangle' as OscillatorType,
    arp: true,
    lead: [
      [72, _, 76, 79, _, 76, 77, _, 76, _, 74, _, 72, _, _, _],
      [69, _, 72, 76, _, 72, 74, _, 72, _, 71, _, 69, _, _, _],
      [65, _, 69, 72, _, 74, 76, _, 77, _, 76, _, 74, _, 72, _],
      [67, _, 71, _, 74, _, 79, _, 77, _, _, _, o, o, o, o],
    ],
  },
  shop: {
    bpm: 96,
    roots: [53, 50, 55, 48],
    wave: 'triangle' as OscillatorType,
    lead: [
      [77, _, _, 76, 74, _, 72, _, 74, _, _, _, o, o, o, o],
      [74, _, _, 72, 71, _, 69, _, 71, _, _, _, o, o, o, o],
      [79, _, _, 77, 76, _, 74, _, 76, _, 77, _, 79, _, _, _],
      [72, _, 74, _, 76, _, 79, _, 77, _, _, _, o, o, o, o],
    ],
  },
  day: {
    bpm: 132,
    roots: [43, 48, 45, 50],
    drums: true,
    lead: [
      [71, _, 74, _, 79, _, 78, 76, 74, _, 71, _, 72, _, 74, _],
      [76, _, 79, _, 84, _, 83, 81, 79, _, 76, _, 77, _, 79, _],
      [72, _, 76, _, 81, _, 79, 77, 76, _, 72, _, 74, _, 76, _],
      [74, _, 78, _, 81, _, 79, _, 78, _, _, _, o, o, 74, _],
    ],
  },
  rush: {
    bpm: 158,
    roots: [45, 45, 41, 43],
    drums: true,
    arp: true,
    lead: [
      [76, 79, 81, _, 79, 76, 74, 76, 79, _, 81, _, 84, _, 81, _],
      [77, 81, 84, _, 81, 77, 76, 77, 79, _, 83, _, 86, _, 83, _],
    ],
  },
};

export type Track = keyof typeof SONGS;

export const sound = new Chip(
  SONGS,
  {
    ...COMMON_SFX,
    bell: (c) => {
      c.tone('sine', 1568, 1568, 0.5, 0.08);
      c.tone('sine', 2093, 2093, 0.6, 0.05, 0.08);
    },
    pick: (c) => c.seq([67, 72], 0.04, 'square', 0.05),
    drop: (c) => c.seq([72, 67], 0.04, 'square', 0.05),
    start: (c) => {
      c.tone('sawtooth', 90, 220, 0.35, 0.05);
      c.noiseBurst(0.3, 0.03, 600);
    },
    ding: (c) => c.seq([84, 88], 0.08, 'triangle', 0.09),
    fold: (c) => c.noiseBurst(0.12, 0.05, 2200, 0, undefined, 0.8),
    cash: (c) => {
      c.seq([88, 91, 96], 0.05, 'square', 0.05);
      c.noiseBurst(0.08, 0.05, 5000, 0.12);
    },
    chain: (c) => c.seq([79, 83, 86, 91], 0.04, 'square', 0.05),
    angry: (c) => {
      c.tone('sawtooth', 220, 110, 0.3, 0.07);
      c.tone('sawtooth', 208, 104, 0.3, 0.05, 0.05);
    },
    nope: (c) => c.tone('square', 180, 150, 0.1, 0.05),
    buy: (c) => c.seq([72, 76, 79, 84], 0.05, 'square', 0.055),
    queue: (c) => c.tone('triangle', 880, 990, 0.05, 0.04),
    honk: (c) => {
      c.tone('square', 392, 392, 0.12, 0.06);
      c.tone('square', 392, 392, 0.16, 0.06, 0.16);
    },
  },
  'cllm-muted',
  { queue: 0.03 },
);
