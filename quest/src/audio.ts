// Original chiptune music and sound effects, synthesized with WebAudio.

export type Track = 'title' | 'over' | 'dungeon' | 'boss' | 'house' | 'win';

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
    bpm: 100,
    roots: [41, 41, 46, 48],
    lead: [
      [65, _, _, _, 72, _, _, _, 70, _, 69, _, 67, _, 69, _],
      [65, _, _, _, _, _, 60, _, 65, _, 67, _, 69, _, 70, _],
      [72, _, _, _, 74, _, 72, _, 70, _, _, _, 69, _, 67, _],
      [69, _, _, _, _, _, _, _, 67, _, _, _, o, o, o, o],
    ],
  },
  over: {
    bpm: 132,
    roots: [48, 45, 41, 43, 48, 43, 41, 48],
    drums: true,
    lead: [
      [67, _, _, 72, _, _, 76, _, 74, _, 72, _, 71, _, 72, _],
      [69, _, _, _, 67, _, 65, _, 64, _, _, _, _, _, o, o],
      [65, _, _, 69, _, _, 72, _, 71, _, 69, _, 67, _, 65, _],
      [67, _, _, _, 72, _, 74, _, 76, _, _, _, 74, _, _, _],
      [76, _, _, 77, _, _, 79, _, 77, _, 76, _, 74, _, 72, _],
      [74, _, _, 72, _, _, 71, _, 69, _, _, _, 67, _, _, _],
      [65, _, 69, _, 72, _, 77, _, 76, _, 74, _, 72, _, 71, _],
      [72, _, _, _, _, _, 67, _, 72, _, _, _, o, o, o, o],
    ],
  },
  dungeon: {
    bpm: 108,
    roots: [45, 45, 41, 40],
    wave: 'triangle',
    arp: true,
    lead: [
      [69, _, 72, _, 76, _, 72, _, 75, _, 72, _, 69, _, 68, _],
      [69, _, _, _, 64, _, _, _, 65, _, 64, _, 62, _, 64, _],
      [65, _, 69, _, 72, _, 69, _, 71, _, 68, _, 64, _, 62, _],
      [64, _, _, _, _, _, _, _, 63, _, 64, _, 65, _, 68, _],
    ],
  },
  boss: {
    bpm: 160,
    roots: [38, 38, 43, 45],
    drums: true,
    lead: [
      [62, 62, _, 65, _, 62, 69, _, 68, _, 65, _, 62, _, 61, _],
      [62, 62, _, 65, _, 62, 70, _, 69, _, 65, _, 64, _, 65, _],
      [67, 67, _, 70, _, 67, 74, _, 73, _, 70, _, 67, _, 66, _],
      [69, _, 68, _, 67, _, 66, _, 65, _, 64, _, 61, _, 64, _],
    ],
  },
  house: {
    bpm: 112,
    roots: [43, 48, 43, 50],
    wave: 'triangle',
    lead: [
      [71, _, 74, _, 79, _, 78, _, 76, _, 74, _, 76, _, _, _],
      [72, _, 76, _, 79, _, 76, _, 74, _, _, _, 71, _, _, _],
      [71, _, 74, _, 79, _, 81, _, 79, _, 78, _, 76, _, _, _],
      [74, _, 72, _, 71, _, 69, _, 67, _, _, _, o, o, o, o],
    ],
  },
  win: {
    bpm: 120,
    roots: [48, 45, 41, 48],
    drums: true,
    lead: [
      [72, _, 76, _, 79, _, 84, _, _, _, 83, _, 84, _, _, _],
      [81, _, _, _, 79, _, _, _, 77, _, 76, _, 74, _, 76, _],
      [77, _, 81, _, 84, _, 81, _, 79, _, 76, _, 72, _, 74, _],
      [72, _, _, _, _, _, _, _, o, o, o, o, o, o, o, o],
    ],
  },
};

const GAP: Record<string, number> = { hit: 0.04, coin: 0.04, step: 0.1, text: 0.035, tink: 0.06, zap: 0.08 };

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted = localStorage.getItem('clq-muted') === '1';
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
      this.music.gain.value = 0.3;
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
    localStorage.setItem('clq-muted', m ? '1' : '0');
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
      case 'swing':
        this.noiseBurst(0.09, 0.08, 2400, 0, undefined, 1.5);
        this.tone('square', 900, 500, 0.06, 0.025);
        break;
      case 'beam':
        this.tone('square', 1200, 1800, 0.12, 0.04);
        this.tone('triangle', 600, 900, 0.14, 0.05);
        break;
      case 'hit':
        this.tone('square', 220, 90, 0.08, 0.08);
        this.noiseBurst(0.05, 0.06, 1800);
        break;
      case 'kill':
        this.noiseBurst(0.18, 0.1, 900, 0, undefined, 0.8);
        this.tone('square', 600, 120, 0.16, 0.05);
        break;
      case 'hurt':
        this.tone('sawtooth', 300, 90, 0.2, 0.09);
        this.tone('square', 150, 70, 0.2, 0.05);
        break;
      case 'tink':
        this.tone('triangle', 1800, 1700, 0.07, 0.07);
        break;
      case 'coin':
        this.tone('square', midi(83), midi(83), 0.05, 0.05);
        this.tone('square', midi(88), midi(88), 0.12, 0.05, 0.05);
        break;
      case 'coins':
        this.seq([83, 88, 91, 95], 0.045, 'square', 0.05);
        break;
      case 'heart':
        this.seq([76, 81, 88], 0.06, 'triangle', 0.09);
        break;
      case 'key':
        this.seq([79, 86, 91], 0.07, 'square', 0.05);
        break;
      case 'item':
        this.seq([67, 71, 74, 79, o, 76, 79, 84], 0.1, 'square', 0.06, 1.3);
        this.seq([55, 59, 62, 67, o, 64, 67, 72], 0.1, 'triangle', 0.1, 1.3);
        break;
      case 'fanfare':
        this.seq([72, 72, 72, 76, o, 74, 76, 79, 84], 0.12, 'square', 0.07, 1.4);
        this.seq([60, 60, 60, 64, o, 62, 64, 67, 72], 0.12, 'triangle', 0.12, 1.4);
        break;
      case 'secret':
        this.seq([70, 74, 77, 82, 81, 77, 86], 0.08, 'square', 0.05);
        break;
      case 'door':
        this.tone('square', 140, 70, 0.18, 0.08);
        this.noiseBurst(0.15, 0.08, 500);
        break;
      case 'unlock':
        this.seq([72, 79], 0.06, 'square', 0.06);
        this.noiseBurst(0.12, 0.06, 3000, 0.1);
        break;
      case 'push':
        this.noiseBurst(0.3, 0.07, 300, 0, undefined, 0.7);
        break;
      case 'switch':
        this.tone('square', 500, 1000, 0.08, 0.06);
        this.tone('square', 1000, 1000, 0.1, 0.05, 0.09);
        break;
      case 'bomb':
        this.tone('triangle', 400, 380, 0.06, 0.06);
        break;
      case 'boom':
        this.noiseBurst(0.45, 0.2, 260, 0, undefined, 0.5);
        this.tone('sine', 120, 35, 0.4, 0.2);
        break;
      case 'frisbee':
        this.tone('triangle', 700, 900, 0.1, 0.05);
        break;
      case 'spray':
        this.noiseBurst(0.14, 0.09, 4500, 0, undefined, 0.8);
        break;
      case 'hook':
        for (let i = 0; i < 5; i++) this.tone('square', 1300 - i * 80, 1250 - i * 80, 0.03, 0.03, i * 0.035);
        break;
      case 'zap':
        this.tone('sawtooth', 1600, 300, 0.12, 0.04);
        this.noiseBurst(0.1, 0.05, 5000);
        break;
      case 'shoot':
        this.tone('square', 500, 260, 0.08, 0.04);
        break;
      case 'fire':
        this.noiseBurst(0.25, 0.1, 700, 0, undefined, 0.6);
        this.tone('sawtooth', 200, 90, 0.25, 0.05);
        break;
      case 'warp':
        for (let i = 0; i < 8; i++) this.tone('triangle', 400 + i * 120, 500 + i * 120, 0.06, 0.05, i * 0.04);
        break;
      case 'fall':
        this.tone('square', 800, 120, 0.5, 0.06);
        break;
      case 'text':
        this.tone('square', 1100, 1100, 0.02, 0.025);
        break;
      case 'select':
        this.tone('square', 880, 1320, 0.06, 0.05);
        break;
      case 'cursor':
        this.tone('square', 660, 660, 0.04, 0.04);
        break;
      case 'low':
        this.tone('square', 1500, 1500, 0.05, 0.03);
        this.tone('square', 1200, 1200, 0.05, 0.03, 0.08);
        break;
      case 'cut':
        this.noiseBurst(0.12, 0.08, 3000, 0, undefined, 2);
        break;
      case 'roar':
        this.tone('sawtooth', 110, 45, 0.9, 0.14);
        this.noiseBurst(0.8, 0.08, 400);
        break;
      case 'bossdie':
        for (let i = 0; i < 6; i++) this.noiseBurst(0.3, 0.14, 300 + i * 100, i * 0.18, undefined, 0.6);
        break;
      case 'gameover':
        this.seq([72, 67, 64, 60, 59, 60], 0.22, 'triangle', 0.1, 1.2);
        break;
      case 'eat':
        this.noiseBurst(0.2, 0.08, 200);
        this.tone('square', 180, 120, 0.2, 0.05);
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

  /** Briefly lower the music, e.g. under an item fanfare. */
  duckFor(sec: number) {
    if (!this.ctx) return;
    this.duck = this.ctx.currentTime + sec;
    this.music.gain.setTargetAtTime(0.04, this.ctx.currentTime, 0.03);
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
      this.music.gain.setTargetAtTime(0.3, c.currentTime, 0.2);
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
        const n = root + [0, 7, 12, 15][i % 4] - 12;
        this.tone('square', midi(n + 12), midi(n + 12), stepDur * 0.9, 0.025, t0, this.music);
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
        this.tone(s.wave ?? 'square', midi(ln), midi(ln), stepDur * len * 0.95, s.wave === 'triangle' ? 0.12 : 0.055, t0, this.music);
      }
      if (s.drums) {
        if (i % 2 === 0) this.noiseBurst(0.03, 0.04, 8000, t0, this.music);
        if (i % 8 === 0) this.tone('sine', 150, 45, 0.14, 0.3, t0, this.music);
        if (i % 8 === 4) this.noiseBurst(0.1, 0.1, 1800, t0, this.music);
      }
      this.nextTime += stepDur;
      this.step = (st + 1) % total;
    }
  }
}

export const sound = new Sound();
