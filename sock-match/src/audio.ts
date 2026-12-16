// Original Sock Match music and sound effects.
import { _, Chip, COMMON_SFX, midi, o } from '../../src/chip';

const SONGS = {
  title: {
    bpm: 104,
    roots: [53, 48, 50, 46],
    wave: 'triangle' as OscillatorType,
    arp: true,
    lead: [
      [77, _, 76, 77, 81, _, 79, _, 77, _, 74, _, 72, _, _, _],
      [72, _, 71, 72, 76, _, 74, _, 72, _, 69, _, 67, _, _, _],
      [74, _, 72, 74, 77, _, 76, _, 74, _, 77, _, 81, _, _, _],
      [79, _, 77, _, 76, _, 74, _, 72, _, _, _, o, o, o, o],
    ],
  },
  play: {
    bpm: 118,
    roots: [48, 45, 41, 43],
    drums: true,
    lead: [
      [72, _, 76, _, 79, 81, 79, _, 76, _, 72, _, 74, _, _, _],
      [69, _, 72, _, 76, 77, 76, _, 72, _, 69, _, 71, _, _, _],
      [65, _, 69, _, 72, 74, 72, _, 69, _, 65, _, 67, _, 69, _],
      [71, _, 74, _, 79, _, 77, _, 74, _, _, _, o, o, o, o],
    ],
  },
  play2: {
    bpm: 128,
    roots: [50, 46, 43, 45],
    drums: true,
    arp: true,
    lead: [
      [74, 77, 81, _, 79, _, 77, _, 76, 77, 79, _, 77, _, _, _],
      [70, 74, 77, _, 76, _, 74, _, 72, 74, 76, _, 74, _, _, _],
      [67, 71, 74, _, 72, _, 71, _, 69, 71, 72, _, 74, _, 76, _],
      [69, 73, 76, _, 79, _, 81, _, 79, _, _, _, o, o, o, o],
    ],
  },
};

export type Track = keyof typeof SONGS;

/** Rising pitch for each cascade step. */
export function matchSound(level: number) {
  const c = sound.ctx;
  if (!c || sound.muted || c.state !== 'running') return;
  const base = 72 + Math.min(12, level * 2);
  sound.seq([base, base + 4, base + 7], 0.045, 'square', 0.05);
  sound.tone('triangle', midi(base - 12), midi(base - 12), 0.12, 0.07);
}

export const sound = new Chip(
  SONGS,
  {
    ...COMMON_SFX,
    swap: (c) => c.tone('triangle', 520, 700, 0.08, 0.06),
    bad: (c) => {
      c.tone('square', 220, 180, 0.08, 0.05);
      c.tone('square', 180, 220, 0.08, 0.05, 0.09);
    },
    make: (c) => c.seq([84, 88, 91, 96], 0.04, 'square', 0.05),
    line: (c) => {
      c.tone('sawtooth', 300, 1200, 0.25, 0.05);
      c.noiseBurst(0.25, 0.05, 3000, 0, undefined, 0.6);
    },
    bomb: (c) => {
      c.tone('sine', 180, 40, 0.35, 0.25);
      c.noiseBurst(0.35, 0.09, 700, 0, undefined, 0.5);
    },
    color: (c) => {
      for (let i = 0; i < 6; i++) c.tone('square', 600 + i * 150, 900 + i * 150, 0.08, 0.035, i * 0.05);
      c.noiseBurst(0.5, 0.05, 1800, 0.1);
    },
    pair: (c) => c.seq([79, 84, 88, 91, 96], 0.05, 'triangle', 0.09),
    lint: (c) => c.noiseBurst(0.12, 0.05, 4000, 0, undefined, 1.2),
    star: (c) => c.seq([88, 93], 0.07, 'square', 0.05),
    win: (c) => {
      c.seq([72, 76, 79, 84, o, 79, 84, 88], 0.09, 'square', 0.06);
      c.seq([60, 64, 67, 72, o, 67, 72, 76], 0.09, 'triangle', 0.09);
    },
    lose: (c) => c.seq([67, 66, 65, 64], 0.16, 'triangle', 0.08),
    shuffle: (c) => c.noiseBurst(0.4, 0.05, 1500, 0, undefined, 0.7),
    tick: (c) => c.tone('square', 1200, 1200, 0.03, 0.03),
  },
  'clsm-muted',
  { tick: 0.04 },
);
