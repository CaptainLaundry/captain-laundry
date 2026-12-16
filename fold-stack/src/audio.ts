// Original Fold Stack music and sound effects.
import { _, Chip, COMMON_SFX, o } from '../../src/chip';

const SONGS = {
  title: {
    bpm: 110,
    roots: [53, 50, 46, 48],
    wave: 'triangle' as OscillatorType,
    arp: true,
    lead: [
      [77, _, 81, _, 84, _, 81, _, 79, _, 77, _, 76, _, _, _],
      [74, _, 77, _, 81, _, 79, _, 77, _, 74, _, 72, _, _, _],
      [70, _, 74, _, 77, _, 79, _, 81, _, 79, _, 77, _, 74, _],
      [72, _, 76, _, 79, _, _, _, 77, _, _, _, o, o, o, o],
    ],
  },
  calm: {
    bpm: 124,
    roots: [45, 41, 43, 40],
    drums: true,
    lead: [
      [69, _, 72, _, 76, _, 74, 72, 71, _, 72, _, 74, _, _, _],
      [65, _, 69, _, 72, _, 71, 69, 67, _, 69, _, 71, _, _, _],
      [67, _, 71, _, 74, _, 72, 71, 69, _, 71, _, 72, _, 74, _],
      [76, _, 74, _, 72, _, 71, _, 69, _, _, _, o, o, o, o],
    ],
  },
  busy: {
    bpm: 144,
    roots: [50, 46, 48, 45],
    drums: true,
    arp: true,
    lead: [
      [74, 77, 81, _, 79, 77, 76, _, 77, _, 74, _, 72, _, 74, _],
      [70, 74, 77, _, 76, 74, 72, _, 74, _, 70, _, 69, _, 70, _],
      [72, 76, 79, _, 77, 76, 74, _, 76, _, 72, _, 71, _, 72, _],
      [69, _, 73, _, 76, _, 79, _, 81, _, _, _, o, o, 76, _],
    ],
  },
  frantic: {
    bpm: 170,
    roots: [52, 52, 48, 50],
    drums: true,
    arp: true,
    lead: [
      [76, 79, 83, 79, 84, 83, 79, 76, 77, _, 76, _, 74, _, 72, _],
      [76, 79, 83, 79, 86, 84, 83, 79, 81, _, 79, _, 77, _, 76, _],
    ],
  },
};

export type Track = keyof typeof SONGS;

export const sound = new Chip(
  SONGS,
  {
    ...COMMON_SFX,
    move: (c) => c.tone('square', 520, 520, 0.025, 0.025),
    rotate: (c) => c.tone('square', 660, 880, 0.04, 0.035),
    soft: (c) => c.tone('triangle', 200, 200, 0.02, 0.03),
    lock: (c) => {
      c.tone('triangle', 180, 90, 0.08, 0.12);
      c.noiseBurst(0.05, 0.04, 900);
    },
    hard: (c) => {
      c.tone('sine', 160, 40, 0.18, 0.25);
      c.noiseBurst(0.12, 0.08, 500, 0, undefined, 0.6);
    },
    hold: (c) => c.seq([72, 76], 0.04, 'square', 0.04),
    clear1: (c) => c.seq([79, 84], 0.06, 'square', 0.05),
    clear2: (c) => c.seq([79, 84, 88], 0.06, 'square', 0.05),
    clear3: (c) => c.seq([79, 84, 88, 91], 0.06, 'square', 0.05),
    full: (c) => {
      c.seq([72, 76, 79, 84, 88, 91, 96], 0.05, 'square', 0.055);
      c.seq([60, 64, 67, 72, 76, 79, 84], 0.05, 'triangle', 0.09);
    },
    cinch: (c) => c.noiseBurst(0.2, 0.05, 2400, 0, undefined, 0.8),
    level: (c) => {
      c.seq([67, 71, 74, 79, o, 74, 79, 83], 0.08, 'square', 0.055);
    },
    overflow: (c) => {
      c.tone('sawtooth', 400, 60, 1, 0.07);
      c.noiseBurst(0.6, 0.06, 300, 0.2, undefined, 0.5);
    },
  },
  'clfs-muted',
  { move: 0.03, soft: 0.03 },
);
