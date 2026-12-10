// Original chiptune music and sound effects, synthesized with WebAudio.

export type Track = 'title' | 'map' | 'field' | 'cellar' | 'sky' | 'fort' | 'boss' | 'charge' | 'ending';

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
  /** Bass offsets (semitones from the root, one per 8th note); defaults to root/octave. */
  bass?: number[];
}

const SONGS: Record<Track, Song> = {
  title: {
    bpm: 128,
    roots: [41, 46, 48, 41],
    drums: true,
    lead: [
      [77, _, 72, _, 77, _, 81, _, 79, _, 77, _, 76, _, 72, _],
      [74, _, 77, _, 82, _, _, 81, _, 79, _, 77, _, _, _, _],
      [72, _, 76, _, 79, _, 84, _, 82, _, 81, _, 79, _, 76, _],
      [77, _, 81, _, 84, _, _, _, 81, _, _, _, o, o, o, o],
    ],
  },
  map: {
    bpm: 104,
    roots: [48, 43, 45, 43],
    wave: 'triangle',
    arp: true,
    lead: [
      [72, _, _, 74, 76, _, 79, _, 77, _, 76, _, 74, _, _, _],
      [71, _, _, 72, 74, _, 77, _, 76, _, 74, _, 72, _, _, _],
      [72, _, _, 74, 76, _, 81, _, 79, _, 77, _, 76, _, _, _],
      [74, _, 76, _, 77, _, 74, _, 71, _, _, _, o, o, o, o],
    ],
  },
  field: {
    bpm: 150,
    roots: [48, 53, 50, 55, 48, 53, 52, 55],
    drums: true,
    bass: [0, 12, 7, 12, 0, 12, 7, 10],
    lead: [
      [72, _, 76, _, 79, _, 76, 77, _, 76, 74, _, 72, _, _, _],
      [69, _, 72, _, 77, _, 76, 74, _, 72, 74, _, 76, _, _, _],
      [74, _, 77, _, 81, _, 79, 77, _, 76, 77, _, 79, _, _, _],
      [79, _, _, 84, _, 83, _, 81, 79, _, 77, _, 76, _, 74, _],
      [72, _, 76, _, 79, _, 76, 77, _, 76, 74, _, 72, _, _, _],
      [69, _, 72, _, 77, _, 81, 79, _, 77, 76, _, 74, _, _, _],
      [76, _, 74, _, 72, _, 74, 76, _, 77, 79, _, 81, _, 83, _],
      [84, _, 79, _, 76, _, 72, _, 74, _, 79, _, 72, _, o, o],
    ],
  },
  cellar: {
    bpm: 120,
    roots: [45, 41, 43, 40],
    wave: 'triangle',
    bass: [0, 0, 12, 0, 7, 0, 12, 10],
    drums: true,
    lead: [
      [69, o, o, 72, o, o, 76, o, 75, o, 76, o, o, o, o, o],
      [69, o, o, 72, o, o, 77, o, 76, o, 72, o, o, o, o, o],
      [67, o, o, 71, o, o, 74, o, 73, o, 74, o, o, o, o, o],
      [64, o, 67, o, 71, o, 74, o, 72, o, 71, o, 68, o, o, o],
    ],
  },
  sky: {
    bpm: 126,
    roots: [43, 48, 50, 43],
    wave: 'triangle',
    arp: true,
    drums: true,
    lead: [
      [79, _, _, 81, 83, _, 86, _, 83, _, 81, _, 79, _, _, _],
      [76, _, _, 79, 81, _, 84, _, 83, _, 79, _, 81, _, _, _],
      [74, _, _, 78, 81, _, 86, _, 84, _, 83, _, 81, _, _, _],
      [79, _, 83, _, 86, _, 91, _, 90, _, 86, _, 83, _, o, o],
    ],
  },
  fort: {
    bpm: 136,
    roots: [38, 38, 34, 33],
    drums: true,
    bass: [0, 0, 12, 0, 0, 0, 12, 13],
    lead: [
      [62, _, 65, _, 62, _, 69, _, 68, _, 69, _, 65, _, 62, _],
      [62, _, 65, _, 62, _, 70, _, 69, _, 65, _, 64, _, _, _],
      [58, _, 62, _, 58, _, 65, _, 64, _, 65, _, 62, _, 58, _],
      [61, _, 64, _, 67, _, 70, _, 69, _, 67, _, 64, _, 61, _],
    ],
  },
  boss: {
    bpm: 164,
    roots: [40, 36, 38, 35],
    drums: true,
    arp: true,
    lead: [
      [76, _, 71, _, 76, _, 79, 78, _, 76, 74, _, 71, _, _, _],
      [72, _, 67, _, 72, _, 76, 74, _, 72, 71, _, 67, _, _, _],
      [74, _, 69, _, 74, _, 78, 76, _, 74, 72, _, 69, _, _, _],
      [71, _, 75, _, 78, _, 83, _, 81, _, 78, _, 75, _, 71, _],
    ],
  },
  charge: {
    bpm: 184,
    roots: [48, 50, 48, 53],
    drums: true,
    lead: [
      [72, 76, 79, 76, 72, 76, 79, 84, 83, 79, 76, 79, 83, 79, 76, 71],
      [74, 77, 81, 77, 74, 77, 81, 86, 84, 81, 77, 81, 84, 81, 77, 72],
    ],
  },
  ending: {
    bpm: 112,
    roots: [48, 53, 55, 48],
    drums: true,
    lead: [
      [79, _, _, _, 76, _, 77, _, 79, _, 84, _, 83, _, _, _],
      [81, _, _, _, 77, _, 79, _, 81, _, 86, _, 84, _, _, _],
      [83, _, _, _, 79, _, 81, _, 83, _, 88, _, 86, _, 84, _],
      [84, _, _, _, _, _, _, _, o, o, o, o, o, o, o, o],
    ],
  },
};

const GAP: Record<string, number> = { coin: 0.04, tick: 0.03, stomp: 0.05, bump: 0.08, shoot: 0.08, kick: 0.08 };

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted = (() => {
    try {
      return localStorage.getItem('clr-muted') === '1';
    } catch {
      return false;
    }
  })();
  track: Track | null = null;
  /** Tempo multiplier; the timer's "hurry up" speeds the music up. */
  rate = 1;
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
      this.music.gain.value = 0.26;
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
      localStorage.setItem('clr-muted', m ? '1' : '0');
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
        this.tone('square', 260, 620, 0.16, 0.045);
        this.tone('triangle', 180, 420, 0.16, 0.06);
        break;
      case 'jumpBig':
        this.tone('square', 200, 520, 0.2, 0.045);
        this.tone('triangle', 130, 340, 0.2, 0.07);
        break;
      case 'stomp':
        this.tone('square', 520, 160, 0.09, 0.06);
        this.noiseBurst(0.07, 0.06, 900);
        break;
      case 'bump':
        this.tone('triangle', 170, 90, 0.09, 0.14);
        break;
      case 'break':
        this.noiseBurst(0.22, 0.14, 700, 0, undefined, 0.6);
        this.tone('square', 300, 70, 0.18, 0.04);
        break;
      case 'coin':
        this.tone('square', midi(88), midi(88), 0.05, 0.045);
        this.tone('square', midi(95), midi(95), 0.22, 0.045, 0.05);
        break;
      case 'sprout':
        this.seq([60, 64, 67, 72, 62, 65, 69, 74], 0.035, 'square', 0.04);
        break;
      case 'grow':
        this.seq([67, 71, 74, 79, 69, 73, 76, 81, 71, 75, 78, 83], 0.04, 'square', 0.05);
        break;
      case 'shrink':
        this.seq([83, 78, 75, 71, 79, 74, 71, 67], 0.05, 'square', 0.05);
        break;
      case 'blaster':
        this.seq([72, 79, 84, 91, 84, 91, 96], 0.045, 'square', 0.05);
        this.tone('sine', 300, 1200, 0.3, 0.05);
        break;
      case 'shoot':
        this.tone('sine', 500, 1400, 0.09, 0.07);
        this.tone('triangle', 900, 1800, 0.06, 0.04);
        break;
      case 'pop':
        this.tone('sine', 1100, 1800, 0.05, 0.07);
        this.noiseBurst(0.04, 0.04, 4000);
        break;
      case 'kick':
        this.tone('square', 180, 360, 0.06, 0.08);
        this.noiseBurst(0.06, 0.06, 1500);
        break;
      case 'oneup':
        this.seq([76, 79, 88, 84, 86, 91], 0.07, 'square', 0.055);
        break;
      case 'charge':
        this.tone('sawtooth', 200, 1600, 0.3, 0.04);
        this.seq([84, 88, 91, 96], 0.05, 'square', 0.04, 1);
        break;
      case 'die':
        this.seq([71, 72, 73, o, 69, 66, 62, 59, 55], 0.09, 'square', 0.06, 1.1);
        this.seq([47, 48, 49, o, 45, 42, 38, 35, 31], 0.09, 'triangle', 0.12, 1.1);
        break;
      case 'chute':
        this.tone('square', 600, 120, 0.4, 0.045);
        this.tone('square', 450, 90, 0.4, 0.035, 0.12);
        break;
      case 'checkpoint':
        this.seq([72, 76, 79, 84], 0.06, 'square', 0.05);
        this.seq([60, 64, 67, 72], 0.06, 'triangle', 0.09);
        break;
      case 'line':
        this.tone('square', 1200, 300, 0.9, 0.035);
        this.tone('triangle', 900, 200, 0.9, 0.05);
        break;
      case 'clear':
        this.seq([67, 72, 76, 79, 84, 88, o, 84, _, 88, 91], 0.11, 'square', 0.055, 1.2);
        this.seq([55, 60, 64, 67, 72, 76, o, 72, _, 76, 79], 0.11, 'triangle', 0.1, 1.2);
        break;
      case 'worldclear':
        this.seq([72, 76, 79, 84, 79, 84, 88, 91, o, 88, 91, 96], 0.12, 'square', 0.055, 1.3);
        this.seq([48, 52, 55, 60, 55, 60, 64, 67, o, 64, 67, 72], 0.12, 'triangle', 0.12, 1.3);
        break;
      case 'tick':
        this.tone('square', 1320, 1320, 0.025, 0.03);
        break;
      case 'hurry':
        this.seq([84, 86, 88, o, 84, 86, 88, o, 84, 86, 88], 0.06, 'square', 0.045, 0.9);
        break;
      case 'bossHit':
        this.tone('sawtooth', 300, 60, 0.3, 0.07);
        this.noiseBurst(0.25, 0.12, 500, 0, undefined, 0.7);
        break;
      case 'bossJump':
        this.tone('sine', 90, 40, 0.3, 0.25);
        this.noiseBurst(0.25, 0.1, 250, 0, undefined, 0.6);
        break;
      case 'bossDown':
        this.tone('sawtooth', 400, 30, 1.4, 0.08);
        for (let i = 0; i < 6; i++) this.noiseBurst(0.25, 0.12, 300 + i * 160, i * 0.2, undefined, 0.6);
        break;
      case 'spit':
        this.noiseBurst(0.12, 0.08, 600, 0, undefined, 0.8);
        this.tone('triangle', 400, 200, 0.1, 0.06);
        break;
      case 'steam':
        this.noiseBurst(0.35, 0.08, 3500, 0, undefined, 0.5);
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
        this.seq([60, 55, 52, 48, 47, 48], 0.22, 'square', 0.03, 1.2);
        break;
    }
  }

  startMusic(track: Track) {
    if (this.track === track && this.timer !== null) return;
    this.stopMusic();
    this.track = track;
    this.rate = 1;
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
      this.music.gain.setTargetAtTime(0.26, c.currentTime, 0.2);
    }
    const s = SONGS[this.track];
    const stepDur = 60 / (s.bpm * this.rate) / 4;
    const total = s.lead.length * 16;
    while (this.nextTime < c.currentTime + 0.12) {
      const st = this.step;
      const bar = Math.floor(st / 16),
        i = st % 16;
      const t0 = this.nextTime - c.currentTime;
      const root = s.roots[bar % s.roots.length];
      if (s.arp) {
        const n = root + [0, 7, 12, 16][i % 4];
        this.tone('square', midi(n), midi(n), stepDur * 0.9, 0.02, t0, this.music);
      }
      if (i % 2 === 0) {
        const off = s.bass ? s.bass[(i / 2) % s.bass.length] : i % 4 === 2 ? 12 : 0;
        const n = root - 12 + off;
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
        if (i % 2 === 0) this.noiseBurst(0.03, 0.03, 8000, t0, this.music);
        if (i % 8 === 0) this.tone('sine', 150, 45, 0.14, 0.3, t0, this.music);
        if (i % 8 === 4) this.noiseBurst(0.1, 0.08, 1800, t0, this.music);
      }
      this.nextTime += stepDur;
      this.step = (st + 1) % total;
    }
  }
}

export const sound = new Sound();
