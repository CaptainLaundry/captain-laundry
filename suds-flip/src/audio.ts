// Original Suds Flip sound effects, synthesized with WebAudio through the shared chip engine.
import { Chip, COMMON_SFX, o } from '../../src/chip';

export type Sfx = 'select' | 'back' | 'place' | 'corner' | 'big' | 'pass' | 'invalid' | 'undo' | 'turn' | 'victory' | 'lose' | 'draw' | 'preview';

export const sound = new Chip(
  {},
  {
    ...COMMON_SFX,
    place: (c) => {
      c.tone('sine', 420, 180, 0.09, 0.22);
      c.noiseBurst(0.04, 0.1, 2400, 0, undefined, 2);
      c.tone('triangle', 1250, 1700, 0.05, 0.03, 0.02);
    },
    corner: (c) => {
      c.seq([84, 88, 91, 96], 0.055, 'square', 0.045, 1.3);
      c.seq([72, 76, 79, 84], 0.055, 'triangle', 0.08, 1.3);
      c.noiseBurst(0.3, 0.03, 7000, 0.2, undefined, 0.8);
    },
    big: (c) => {
      c.noiseBurst(0.35, 0.06, 1400, 0, undefined, 0.7);
      c.tone('sine', 260, 900, 0.32, 0.06);
      c.seq([79, 83, 86, 91], 0.06, 'triangle', 0.07, 1.4);
    },
    pass: (c) => {
      c.tone('triangle', 660, 520, 0.14, 0.08);
      c.tone('triangle', 520, 392, 0.22, 0.08, 0.14);
    },
    invalid: (c) => c.tone('square', 190, 150, 0.12, 0.04),
    undo: (c) => c.seq([79, 74, 67], 0.05, 'triangle', 0.07),
    turn: (c) => c.tone('sine', 880, 1320, 0.08, 0.035),
    preview: (c) => c.tone('sine', 1500, 1500, 0.025, 0.012),
    victory: (c) => {
      c.seq([72, 76, 79, 84, o, 79, 84, 88, 91, o, 88, 96], 0.11, 'square', 0.06, 1.4);
      c.seq([60, 64, 67, 72, o, 67, 72, 76, 79, o, 76, 84], 0.11, 'triangle', 0.1, 1.4);
      c.noiseBurst(0.6, 0.05, 6000, 0.9, undefined, 0.6);
    },
    lose: COMMON_SFX.gameover,
    draw: (c) => c.seq([72, 76, 79, 76, 72], 0.12, 'triangle', 0.08, 1.2),
  },
  'suds-flip-muted',
  { preview: 0.05 },
);

export function sfx(name: Sfx) {
  sound.play(name);
}

/** One soft coin "tick" per flipped disc, timed to the cascade (delays in seconds). */
export function flipTicks(delays: number[]) {
  const c = sound.ctx;
  if (!c || sound.muted || c.state !== 'running') return;
  delays.forEach((d, k) => {
    const f = 900 + k * 70;
    sound.tone('triangle', f, f * 1.5, 0.06, 0.05, d);
    sound.noiseBurst(0.03, 0.035, 5200, d, undefined, 3);
  });
}
