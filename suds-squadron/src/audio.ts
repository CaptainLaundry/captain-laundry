// Original Suds Squadron music and sound effects, synthesized with WebAudio, plus a looping
// wind-rush hum for the flying heroes.
import { _, Chip, COMMON_SFX, o } from '../../src/chip';

const SONGS = {
  title: {
    bpm: 112,
    roots: [50, 46, 48, 45],
    arp: true,
    lead: [
      [74, _, _, 77, 81, _, 79, 77, 76, _, 74, _, 72, _, _, _],
      [70, _, _, 74, 77, _, 76, 74, 72, _, 70, _, 69, _, _, _],
      [72, _, _, 76, 79, _, 77, 76, 74, _, 72, _, 76, _, 79, _],
      [81, _, 79, _, 77, _, 76, _, 74, _, _, _, o, o, o, o],
    ],
  },
  stage: {
    bpm: 140,
    roots: [45, 45, 43, 41, 45, 45, 48, 40],
    drums: true,
    lead: [
      [69, _, 72, 76, _, 72, 74, _, 76, _, 72, _, 69, _, 71, _],
      [72, _, 74, 76, _, 79, 77, _, 76, _, 74, _, 72, _, _, _],
      [67, _, 71, 74, _, 71, 72, _, 74, _, 71, _, 67, _, 69, _],
      [65, _, 69, 72, _, 69, 71, _, 72, _, 74, _, 76, _, _, _],
      [69, 72, 76, 81, _, 79, 77, _, 76, _, 72, _, 74, _, 76, _],
      [77, _, 76, _, 74, _, 72, _, 74, _, 76, _, 69, _, _, _],
      [72, _, 76, 79, _, 76, 77, _, 79, _, 81, _, 84, _, 83, _],
      [81, _, _, _, 79, _, 76, _, 71, _, _, _, o, o, o, o],
    ],
  },
  stage2: {
    bpm: 150,
    roots: [50, 48, 46, 45],
    drums: true,
    arp: true,
    lead: [
      [74, _, 77, _, 81, _, 79, 77, 74, _, 72, _, 74, _, _, _],
      [72, _, 76, _, 79, _, 77, 76, 72, _, 70, _, 72, _, _, _],
      [70, _, 74, _, 77, _, 76, 74, 70, _, 69, _, 70, _, 72, _],
      [69, _, 73, _, 76, _, 79, _, 81, _, _, _, o, o, o, o],
    ],
  },
  boss: {
    bpm: 156,
    roots: [40, 40, 41, 39],
    drums: true,
    arp: true,
    wave: 'sawtooth' as OscillatorType,
    lead: [
      [64, _, 67, 64, 70, _, 67, _, 64, _, 63, _, 64, _, _, _],
      [64, _, 67, 64, 71, _, 70, _, 67, _, 64, _, 67, _, _, _],
      [65, _, 68, 65, 72, _, 68, _, 65, _, 64, _, 65, _, _, _],
      [63, _, 66, 63, 70, _, 69, _, 67, _, 66, _, 63, _, _, _],
    ],
  },
  win: {
    bpm: 120,
    roots: [48, 53, 55, 48],
    arp: true,
    wave: 'triangle' as OscillatorType,
    lead: [
      [72, _, 76, _, 79, _, 84, _, 83, _, 79, _, 76, _, _, _],
      [77, _, 81, _, 84, _, 81, _, 77, _, 76, _, 74, _, _, _],
      [79, _, 83, _, 86, _, 83, _, 79, _, 77, _, 76, _, _, _],
      [72, _, 76, _, 79, _, 76, _, 72, _, _, _, o, o, o, o],
    ],
  },
};

export type Track = keyof typeof SONGS;

export const sound = new Chip(
  SONGS,
  {
    ...COMMON_SFX,
    shot: (c) => c.tone('sine', 620, 1500, 0.05, 0.05),
    heavy: (c) => {
      c.tone('square', 320, 900, 0.05, 0.025);
      c.tone('sine', 500, 1700, 0.06, 0.05);
    },
    steam: (c) => c.noiseBurst(0.06, 0.03, 5200, 0, undefined, 1.4),
    hit: (c) => c.tone('square', 1700, 1100, 0.025, 0.02),
    tink: (c) => c.tone('triangle', 2600, 2300, 0.03, 0.025),
    boom: (c) => {
      c.tone('sine', 220, 40, 0.28, 0.22);
      c.noiseBurst(0.3, 0.12, 900, 0, undefined, 0.6);
    },
    bigboom: (c) => {
      c.tone('sine', 150, 28, 0.8, 0.35);
      c.noiseBurst(0.9, 0.2, 500, 0, undefined, 0.5);
      c.noiseBurst(0.6, 0.12, 1400, 0.15, undefined, 0.6);
    },
    power: (c) => {
      c.seq([72, 76, 79, 84, 88], 0.05, 'square', 0.05);
      c.seq([60, 64, 67, 72, 76], 0.05, 'triangle', 0.08);
    },
    wingman: (c) => {
      c.seq([79, 83, 86, 91, o, 91], 0.07, 'triangle', 0.1);
      c.seq([67, 71, 74, 79], 0.07, 'square', 0.04);
    },
    wingLost: (c) => {
      c.tone('sawtooth', 700, 140, 0.5, 0.04);
      c.noiseBurst(0.3, 0.06, 1200, 0.05);
    },
    roll: (c) => {
      c.tone('sine', 280, 900, 0.4, 0.06);
      c.tone('sine', 900, 300, 0.45, 0.05, 0.4);
      c.noiseBurst(0.8, 0.07, 1600, 0, undefined, 0.5);
    },
    bleach: (c) => {
      c.tone('sawtooth', 110, 1900, 0.45, 0.05);
      c.tone('sine', 90, 30, 0.9, 0.3);
      c.noiseBurst(0.9, 0.16, 2600, 0, undefined, 0.4);
    },
    oneup: (c) => c.seq([76, 79, 88, 84, 86, 91], 0.07, 'square', 0.06),
    die: (c) => {
      c.seq([72, 69, 65, 62, 57], 0.08, 'square', 0.05);
      c.noiseBurst(0.8, 0.16, 700, 0, undefined, 0.5);
      c.tone('sine', 180, 30, 0.8, 0.3);
    },
    warn: (c) => {
      for (let i = 0; i < 4; i++) {
        c.tone('square', 880, 880, 0.16, 0.05, i * 0.36);
        c.tone('square', 660, 660, 0.16, 0.05, i * 0.36 + 0.18);
      }
    },
    land: (c) => {
      c.tone('triangle', 220, 110, 0.4, 0.09);
      c.noiseBurst(0.25, 0.05, 600, 0.1);
    },
    takeoff: (c) => c.tone('sawtooth', 70, 240, 1.6, 0.035),
    tally: (c) => c.tone('square', 1320, 1320, 0.03, 0.03),
    squad: (c) => c.seq([84, 88, 91], 0.05, 'square', 0.05),
  },
  'clss-muted',
  { shot: 0.075, heavy: 0.065, steam: 0.12, hit: 0.04, tink: 0.06, boom: 0.05, tally: 0.04 },
);

let hum: { amp: GainNode; vol: GainNode; osc: OscillatorNode[] } | null = null;
let humLevel = -1;

/** Propeller drone: 0 is silent, 1 is cruising, higher is full throttle. */
export function engine(level: number) {
  const c = sound.ctx;
  if (!c || level === humLevel) return;
  humLevel = level;
  if (!hum) {
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 420;
    const amp = c.createGain();
    amp.gain.value = 0.6;
    const vol = c.createGain();
    vol.gain.value = 0;
    const lfo = c.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 3.4;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.25;
    lfo.connect(lfoGain);
    lfoGain.connect(amp.gain);
    const osc = [c.createOscillator(), c.createOscillator()];
    osc[0].type = 'sawtooth';
    osc[1].type = 'triangle';
    osc[0].frequency.value = 62;
    osc[1].frequency.value = 93;
    const mix = c.createGain();
    mix.gain.value = 0.5;
    for (const os of osc) {
      os.connect(mix);
      os.start();
    }
    mix.connect(filt);
    filt.connect(amp);
    amp.connect(vol);
    vol.connect(sound.sfx);
    lfo.start();
    hum = { amp, vol, osc };
  }
  const now = c.currentTime;
  hum.vol.gain.setTargetAtTime(level > 0 ? 0.045 + level * 0.02 : 0, now, 0.15);
  hum.osc[0].frequency.setTargetAtTime(56 + level * 10, now, 0.3);
  hum.osc[1].frequency.setTargetAtTime(84 + level * 15, now, 0.3);
}
