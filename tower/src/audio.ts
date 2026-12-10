// Original chiptune music and sound effects, synthesized with WebAudio.

export type Track = 'title' | 'rinse' | 'belts' | 'bubbles' | 'shutdown' | 'power' | 'ending';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const _ = -1; // hold the previous note
const o = 0; // rest

interface Song {
  bpm: number;
  roots: number[];
  lead: number[][];
  wave?: OscillatorType;
  drums?: boolean;
  arp?: boolean;
}

const SONGS: Record<Track, Song> = {
  title: {
    bpm: 120,
    roots: [48, 53, 55, 48],
    drums: true,
    lead: [
      [72, _, 74, _, 76, _, 79, _, 77, _, 76, _, 74, _, 72, _],
      [69, _, 72, _, 77, _, _, _, 76, _, 74, _, 72, _, 69, _],
      [71, _, 74, _, 79, _, _, _, 77, _, 74, _, 71, _, 67, _],
      [72, _, _, _, 79, _, 76, _, 72, _, _, _, o, o, o, o],
    ],
  },
  rinse: {
    bpm: 140,
    roots: [41, 41, 46, 48],
    drums: true,
    arp: true,
    lead: [
      [65, _, 69, _, 72, _, 69, _, 70, _, 74, _, 72, _, _, _],
      [65, _, 69, _, 72, _, 77, _, 76, _, 72, _, 74, _, _, _],
      [70, _, 74, _, 77, _, 74, _, 72, _, 76, _, 79, _, 77, _],
      [76, _, 74, _, 72, _, 70, _, 69, _, 67, _, 65, _, _, _],
    ],
  },
  belts: {
    bpm: 132,
    roots: [38, 38, 43, 45],
    drums: true,
    lead: [
      [62, _, 65, 69, _, 65, 67, _, 69, _, 72, _, 71, _, 69, _],
      [67, _, 65, _, 64, _, 62, _, 64, _, 65, _, 67, _, _, _],
      [62, _, 65, 69, _, 65, 67, _, 69, _, 74, _, 72, _, 71, _],
      [69, _, 67, _, 65, _, 64, _, 62, _, _, _, o, o, o, o],
    ],
  },
  bubbles: {
    bpm: 116,
    roots: [43, 47, 48, 50],
    wave: 'triangle',
    arp: true,
    lead: [
      [79, _, _, 83, _, _, 86, _, 84, _, 83, _, 81, _, _, _],
      [79, _, _, 81, _, _, 83, _, 76, _, _, _, 74, _, _, _],
      [76, _, _, 79, _, _, 84, _, 83, _, 81, _, 79, _, _, _],
      [81, _, 79, _, 78, _, 76, _, 74, _, _, _, o, o, o, o],
    ],
  },
  shutdown: {
    bpm: 152,
    roots: [45, 45, 41, 40],
    drums: true,
    lead: [
      [69, 69, _, 72, _, 69, 76, _, 75, _, 72, _, 69, _, 68, _],
      [69, 69, _, 72, _, 69, 77, _, 76, _, 72, _, 71, _, 72, _],
      [65, 65, _, 69, _, 65, 72, _, 71, _, 69, _, 65, _, 64, _],
      [64, _, 68, _, 71, _, 76, _, 75, _, 71, _, 68, _, 64, _],
    ],
  },
  power: {
    bpm: 176,
    roots: [48, 48, 50, 47],
    drums: true,
    lead: [
      [72, _, 76, _, 79, _, 76, _, 72, _, 76, _, 79, _, 84, _],
      [74, _, 77, _, 81, _, 77, _, 74, _, 77, _, 81, _, 86, _],
    ],
  },
  ending: {
    bpm: 120,
    roots: [48, 45, 41, 43],
    drums: true,
    lead: [
      [76, _, 79, _, 84, _, _, _, 83, _, 79, _, 76, _, _, _],
      [77, _, 81, _, 84, _, _, _, 81, _, 77, _, 72, _, _, _],
      [74, _, 77, _, 81, _, 79, _, 77, _, 76, _, 74, _, 72, _],
      [71, _, 74, _, 79, _, _, _, 84, _, _, _, o, o, o, o],
    ],
  },
};

const GAP: Record<string, number> = { step: 0.12, climb: 0.14, tick: 0.03, score: 0.05, throw: 0.1 };

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted = localStorage.getItem('clt-muted') === '1';
  track: Track | null = null;
  private last: Record<string, number> = {};
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private duck = 0;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.9;
      this.sfx.connect(this.master);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.28;
      this.music.connect(this.master);
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (this.track) {
        const t = this.track;
        this.track = null;
        this.startMusic(t);
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem('clt-muted', m ? '1' : '0');
    } catch {
      /* storage blocked */
    }
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  suspend() {
    this.ctx?.suspend();
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, t0 = 0, dest?: AudioNode) {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, t0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || this.sfx);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, freq: number, t0 = 0, dest?: AudioNode, q = 1) {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, t0);
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest || this.sfx);
    s.start(t, Math.random() * 0.3);
    s.stop(t + dur + 0.02);
  }

  private seq(notes: number[], step: number, type: OscillatorType = 'square', vol = 0.07, len = 1.2) {
    notes.forEach((n, i) => n > 0 && this.tone(type, midi(n), midi(n), step * len, vol, i * step));
  }

  play(name: string) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < (GAP[name] ?? 0.03)) return;
    this.last[name] = now;
    switch (name) {
      case 'jump':
        this.tone('square', 300, 720, 0.14, 0.05);
        this.tone('triangle', 200, 480, 0.14, 0.06);
        break;
      case 'land':
        this.tone('triangle', 160, 90, 0.05, 0.07);
        break;
      case 'step':
        this.tone('triangle', 140 + Math.random() * 30, 100, 0.04, 0.05);
        break;
      case 'climb':
        this.tone('square', 520, 520, 0.03, 0.018);
        break;
      case 'score':
        this.seq([84, 91], 0.05, 'square', 0.045);
        break;
      case 'combo':
        this.seq([84, 88, 91, 96], 0.045, 'square', 0.05);
        break;
      case 'smash':
        this.noiseBurst(0.16, 0.12, 1200, 0, undefined, 0.8);
        this.tone('square', 700, 140, 0.14, 0.06);
        break;
      case 'swing':
        this.noiseBurst(0.06, 0.04, 2600, 0, undefined, 1.5);
        break;
      case 'power':
        this.seq([67, 72, 76, 79, 84], 0.06, 'square', 0.06);
        break;
      case 'item':
        this.seq([79, 83, 86, 91], 0.05, 'square', 0.05);
        this.seq([67, 71, 74, 79], 0.05, 'triangle', 0.08);
        break;
      case 'throw':
        this.noiseBurst(0.18, 0.08, 500, 0, undefined, 0.7);
        this.tone('sawtooth', 220, 110, 0.16, 0.04);
        break;
      case 'stomp':
        this.tone('sine', 110, 40, 0.25, 0.22);
        this.noiseBurst(0.2, 0.1, 300, 0, undefined, 0.6);
        break;
      case 'spark':
        this.tone('sawtooth', 1600, 400, 0.12, 0.035);
        this.noiseBurst(0.1, 0.05, 5000);
        break;
      case 'pop':
        this.tone('sine', 900, 1500, 0.06, 0.06);
        break;
      case 'switch':
        this.tone('square', 400, 800, 0.08, 0.06);
        this.seq([76, 83], 0.08, 'square', 0.05);
        break;
      case 'die':
        this.tone('sawtooth', 440, 80, 0.35, 0.08);
        this.seq([72, 71, 70, 69, 68, 67, 66, 65], 0.07, 'square', 0.05);
        break;
      case 'fall':
        this.tone('square', 900, 150, 0.55, 0.05);
        break;
      case 'clear':
        this.seq([72, 76, 79, 84, o, 79, 84, 88], 0.1, 'square', 0.06, 1.3);
        this.seq([60, 64, 67, 72, o, 67, 72, 76], 0.1, 'triangle', 0.1, 1.3);
        break;
      case 'tick':
        this.tone('square', 1320, 1320, 0.025, 0.03);
        break;
      case 'oneup':
        this.seq([76, 79, 88, 84, 86, 91], 0.07, 'square', 0.055);
        break;
      case 'hurry':
        this.tone('square', 1400, 1400, 0.05, 0.03);
        this.tone('square', 1100, 1100, 0.05, 0.03, 0.08);
        break;
      case 'shutdown':
        this.tone('sawtooth', 300, 40, 1.4, 0.1);
        for (let i = 0; i < 5; i++) this.noiseBurst(0.25, 0.12, 300 + i * 120, i * 0.22, undefined, 0.6);
        break;
      case 'mew':
        this.tone('triangle', 900, 1300, 0.08, 0.05);
        this.tone('triangle', 1300, 800, 0.12, 0.05, 0.08);
        break;
      case 'select':
        this.tone('square', 880, 1320, 0.06, 0.05);
        break;
      case 'cursor':
        this.tone('square', 660, 660, 0.04, 0.04);
        break;
      case 'pause':
        this.seq([84, 79, 84, 79], 0.06, 'square', 0.04);
        break;
      case 'gameover':
        this.seq([72, 67, 64, 60, 59, 60], 0.22, 'triangle', 0.1, 1.2);
        break;
    }
  }

  startMusic(track: Track) {
    if (this.track === track && this.timer !== null) return;
    this.stopMusic();
    this.track = track;
    if (!this.ctx) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.12;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stopMusic() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.track = null;
  }

  /** Briefly lower the music, e.g. under a fanfare. */
  duckFor(sec: number) {
    if (!this.ctx) return;
    this.duck = this.ctx.currentTime + sec;
    this.music.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.03);
  }

  private schedule() {
    const c = this.ctx;
    if (!c || !this.track) return;
    if (c.state !== 'running') {
      this.nextTime = c.currentTime + 0.1;
      return;
    }
    if (this.duck && c.currentTime > this.duck) {
      this.duck = 0;
      this.music.gain.setTargetAtTime(0.28, c.currentTime, 0.2);
    }
    const s = SONGS[this.track];
    const stepDur = 60 / s.bpm / 4;
    const total = s.lead.length * 16;
    while (this.nextTime < c.currentTime + 0.12) {
      const st = this.step;
      const bar = Math.floor(st / 16),
        i = st % 16;
      const t0 = this.nextTime - c.currentTime;
      const root = s.roots[bar % s.roots.length];
      if (s.arp) {
        const n = root + [0, 7, 12, 16][i % 4] - 12;
        this.tone('square', midi(n + 12), midi(n + 12), stepDur * 0.9, 0.022, t0, this.music);
      }
      if (i % 2 === 0) {
        const n = root - 12 + (i % 4 === 2 ? 12 : 0);
        this.tone('triangle', midi(n), midi(n), stepDur * 1.8, 0.24, t0, this.music);
      }
      const line = s.lead[bar % s.lead.length];
      const ln = line[i];
      if (ln > 0) {
        let len = 1;
        while (i + len < 16 && line[i + len] === _) len++;
        this.tone(s.wave ?? 'square', midi(ln), midi(ln), stepDur * len * 0.95, s.wave === 'triangle' ? 0.12 : 0.05, t0, this.music);
      }
      if (s.drums) {
        if (i % 2 === 0) this.noiseBurst(0.03, 0.035, 8000, t0, this.music);
        if (i % 8 === 0) this.tone('sine', 150, 45, 0.14, 0.3, t0, this.music);
        if (i % 8 === 4) this.noiseBurst(0.1, 0.09, 1800, t0, this.music);
      }
      this.nextTime += stepDur;
      this.step = (st + 1) % total;
    }
  }
}

export const sound = new Sound();
