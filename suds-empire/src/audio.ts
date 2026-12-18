// Original Suds Empire sound effects, synthesized with WebAudio through the shared chip engine.
import { Chip, COMMON_SFX, midi, o } from '../../src/chip';

export type Sfx =
  | 'select'
  | 'back'
  | 'dice'
  | 'hop'
  | 'cash'
  | 'pay'
  | 'build'
  | 'sell'
  | 'card'
  | 'jail'
  | 'free'
  | 'gavel'
  | 'bid'
  | 'bad'
  | 'turn'
  | 'victory'
  | 'trade';

export const sound = new Chip(
  {},
  {
    ...COMMON_SFX,
    dice: (c) => {
      for (let i = 0; i < 7; i++) {
        const t = i * 0.045 + Math.random() * 0.02;
        c.noiseBurst(0.035, 0.11 - i * 0.01, 1800 + Math.random() * 2200, t, undefined, 2.5);
        c.tone('triangle', 900 + Math.random() * 500, 500, 0.03, 0.03, t);
      }
    },
    hop: (c) => {
      c.tone('sine', 520, 880, 0.07, 0.07);
      c.noiseBurst(0.03, 0.03, 3000, 0.05, undefined, 3);
    },
    cash: (c) => {
      c.noiseBurst(0.05, 0.08, 5000, 0, undefined, 1.5);
      c.tone('square', midi(88), midi(88), 0.09, 0.05, 0.05);
      c.tone('square', midi(93), midi(93), 0.28, 0.05, 0.12);
      c.tone('triangle', midi(100), midi(100), 0.3, 0.05, 0.12);
    },
    pay: (c) => {
      c.tone('triangle', midi(76), midi(76), 0.08, 0.07);
      c.tone('triangle', midi(72), midi(72), 0.14, 0.07, 0.08);
      c.noiseBurst(0.06, 0.04, 4500, 0.02, undefined, 2);
    },
    build: (c) => {
      c.tone('sine', 160, 70, 0.16, 0.22);
      c.noiseBurst(0.08, 0.1, 900, 0, undefined, 1);
      c.seq([79, 84, 88, 91], 0.05, 'triangle', 0.07);
    },
    sell: (c) => c.seq([84, 79, 74], 0.06, 'triangle', 0.06),
    card: (c) => {
      c.noiseBurst(0.18, 0.07, 2400, 0, undefined, 0.8);
      c.tone('sine', 300, 900, 0.16, 0.04, 0.02);
    },
    jail: (c) => {
      c.tone('sawtooth', 140, 120, 0.32, 0.09);
      c.tone('sawtooth', 147, 126, 0.32, 0.07);
      c.tone('sawtooth', 140, 110, 0.36, 0.09, 0.38);
      c.tone('sawtooth', 147, 116, 0.36, 0.07, 0.38);
    },
    free: (c) => c.seq([72, 76, 79, 84], 0.06, 'square', 0.05),
    gavel: (c) => {
      c.tone('sine', 300, 90, 0.09, 0.25);
      c.noiseBurst(0.05, 0.12, 1200, 0, undefined, 1.5);
      c.tone('sine', 300, 90, 0.09, 0.25, 0.16);
      c.noiseBurst(0.05, 0.12, 1200, 0.16, undefined, 1.5);
    },
    bid: (c) => c.tone('square', 700, 980, 0.06, 0.04),
    bad: (c) => {
      c.tone('square', 330, 200, 0.18, 0.05);
      c.tone('square', 250, 150, 0.24, 0.05, 0.16);
    },
    turn: (c) => c.seq([79, 84], 0.07, 'triangle', 0.06),
    trade: (c) => c.seq([76, 81, 76, 84], 0.06, 'triangle', 0.07),
    victory: (c) => {
      c.seq([72, 76, 79, 84, o, 79, 84, 88, 91, o, 88, 96], 0.11, 'square', 0.06, 1.4);
      c.seq([60, 64, 67, 72, o, 67, 72, 76, 79, o, 76, 84], 0.11, 'triangle', 0.1, 1.4);
      c.noiseBurst(0.6, 0.05, 6000, 0.9, undefined, 0.6);
    },
  },
  'suds-empire-muted',
  { hop: 0.03, dice: 0.2, cash: 0.08 },
);

export function sfx(name: Sfx) {
  sound.play(name);
}
