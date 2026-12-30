import { _, Chip, COMMON_SFX, o } from '../../src/chip';

export const sound = new Chip(
  {
    title: {
      bpm: 108,
      roots: [48, 53, 55, 50],
      drums: true,
      lead: [
        [72, _, 76, _, 79, _, 76, 74, _, 72, _, 69, _, 72, _, _],
        [74, _, 77, _, 81, _, 77, _, 76, _, 74, _, 72, _, _, _],
      ],
    },
    sneak: {
      bpm: 124,
      roots: [45, 45, 48, 43],
      drums: true,
      arp: true,
      lead: [
        [69, _, 72, _, 76, 74, _, 72, _, 69, _, 67, _, 69, _, _],
        [71, _, 74, _, 77, _, 74, _, 72, _, 71, _, 69, o, o, o],
      ],
    },
    boss: {
      bpm: 142,
      roots: [41, 41, 46, 44],
      drums: true,
      arp: true,
      lead: [
        [65, 68, 72, _, 68, 72, 77, _, 75, _, 72, _, 70, _, 68, _],
        [67, 70, 74, _, 70, 74, 79, _, 77, _, 74, _, 72, _, 70, _],
      ],
    },
  },
  {
    ...COMMON_SFX,
    jump: (c) => c.tone('triangle', 280, 520, 0.08, 0.07),
    zoom: (c) => {
      c.tone('sawtooth', 180, 420, 0.16, 0.05);
      c.noiseBurst(0.12, 0.04, 1800);
    },
    shove: (c) => c.tone('square', 140, 90, 0.08, 0.06),
    swap: (c) => c.seq([76, 81], 0.05, 'square', 0.04),
    pickup: (c) => c.seq([84, 88, 91], 0.05, 'triangle', 0.06),
    gate: (c) => c.tone('square', 220, 440, 0.12, 0.05),
    spot: (c) => c.tone('sawtooth', 420, 140, 0.22, 0.06),
    bolt: (c) => c.seq([72, 68, 64], 0.07, 'square', 0.05),
    win: (c) => c.seq([72, 76, 79, 84, 88], 0.09, 'square', 0.05, 1.2),
  },
  'clps-muted',
  { jump: 0.04, shove: 0.08 },
);
