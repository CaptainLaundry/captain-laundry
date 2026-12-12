// Original chiptune music and sound effects, synthesized with WebAudio.

export type Track = 'title' | 'floor' | 'warehouse' | 'yard' | 'mall' | 'boss' | 'endless' | 'victory';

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
    bpm: 112,
    roots: [45, 41, 43, 40],
    drums: true,
    arp: true,
    lead: [
      [69, _, 72, _, 76, _, 74, _, 72, _, 69, _, 71, _, _, _],
      [65, _, 69, _, 72, _, 74, _, 76, _, 74, _, 72, _, _, _],
      [67, _, 71, _, 74, _, 79, _, 77, _, 76, _, 74, _, 71, _],
      [72, _, _, _, 71, _, 69, _, 68, _, _, _, o, o, o, o],
    ],
  },
  floor: {
    bpm: 126,
    roots: [48, 45, 41, 43],
    drums: true,
    lead: [
      [72, _, 76, _, 79, _, 76, _, 77, _, 76, _, 74, _, _, _],
      [69, _, 72, _, 76, _, 72, _, 74, _, 72, _, 69, _, _, _],
      [65, _, 69, _, 72, _, 77, _, 76, _, 74, _, 72, _, 69, _],
      [67, _, 71, _, 74, _, 79, _, 77, _, _, _, o, o, o, o],
    ],
  },
  warehouse: {
    bpm: 134,
    roots: [40, 40, 43, 38],
    drums: true,
    arp: true,
    lead: [
      [64, _, 64, 67, _, 69, _, 71, _, 69, _, 67, _, 64, _, _],
      [64, _, 64, 67, _, 69, _, 74, _, 72, _, 71, _, 69, _, _],
      [67, _, 67, 71, _, 74, _, 76, _, 74, _, 71, _, 67, _, _],
      [62, _, 66, _, 69, _, 74, _, 72, _, 71, _, 69, _, 66, _],
    ],
  },
  yard: {
    bpm: 118,
    roots: [43, 48, 45, 50],
    wave: 'triangle',
    arp: true,
    lead: [
      [79, _, _, 76, _, _, 74, _, 76, _, 79, _, 81, _, _, _],
      [84, _, _, 81, _, _, 79, _, 76, _, _, _, 72, _, _, _],
      [76, _, _, 79, _, _, 81, _, 79, _, 76, _, 74, _, _, _],
      [74, _, 76, _, 78, _, 81, _, 79, _, _, _, o, o, o, o],
    ],
  },
  mall: {
    bpm: 122,
    roots: [41, 46, 48, 45],
    drums: true,
    lead: [
      [77, _, 81, 84, _, 81, 79, _, 77, _, 74, _, 72, _, _, _],
      [70, _, 74, 77, _, 74, 72, _, 74, _, 77, _, 79, _, _, _],
      [72, _, 76, 79, _, 76, 84, _, 83, _, 79, _, 76, _, _, _],
      [81, _, 79, _, 77, _, 76, _, 77, _, _, _, o, o, o, o],
    ],
  },
  boss: {
    bpm: 150,
    roots: [45, 45, 41, 44],
    drums: true,
    lead: [
      [69, 69, _, 72, _, 69, 75, _, 74, _, 72, _, 69, _, 68, _],
      [69, 69, _, 72, _, 69, 76, _, 75, _, 72, _, 71, _, 72, _],
      [65, 65, _, 69, _, 65, 72, _, 71, _, 69, _, 65, _, 64, _],
      [68, _, 71, _, 74, _, 77, _, 76, _, 74, _, 71, _, 68, _],
    ],
  },
  endless: {
    bpm: 144,
    roots: [38, 41, 43, 36],
    drums: true,
    arp: true,
    lead: [
      [74, _, 77, _, 81, _, 79, _, 77, _, 74, _, 72, _, 74, _],
      [77, _, 81, _, 84, _, 82, _, 81, _, 79, _, 77, _, _, _],
      [79, _, 83, _, 86, _, 84, _, 83, _, 79, _, 76, _, 79, _],
      [72, _, 76, _, 79, _, 84, _, 83, _, _, _, o, o, o, o],
    ],
  },
  victory: {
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

const GAP: Record<string, number> = {
  squirt: 0.06,
  jet: 0.07,
  hydro: 0.08,
  steam: 0.1,
  spritz: 0.07,
  zap: 0.08,
  strike: 0.07,
  pop: 0.04,
  popsm: 0.035,
  hop: 0.1,
  lob: 0.1,
  puddle: 0.12,
  shield: 0.2,
  shieldpop: 0.1,
  leak: 0.12,
  cling: 0.2,
  coin: 0.05,
};

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted = localStorage.getItem('clwd-muted') === '1';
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
      this.sfx.gain.value = 0.8;
      this.sfx.connect(this.master);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.24;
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
      localStorage.setItem('clwd-muted', m ? '1' : '0');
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

  private noiseBurst(dur: number, vol: number, freq: number, t0 = 0, dest?: AudioNode, q = 1, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, t0);
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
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
      case 'squirt':
        this.noiseBurst(0.06, 0.035, 3200, 0, undefined, 2);
        this.tone('sine', 900, 1400, 0.05, 0.025);
        break;
      case 'jet':
        this.noiseBurst(0.1, 0.05, 2400, 0, undefined, 1.2);
        break;
      case 'hydro':
        this.noiseBurst(0.14, 0.07, 1600, 0, undefined, 0.9);
        this.tone('sine', 300, 600, 0.08, 0.03);
        break;
      case 'foam':
        this.tone('sine', 220, 120, 0.15, 0.06);
        this.noiseBurst(0.12, 0.04, 900);
        break;
      case 'steam':
        this.noiseBurst(0.28, 0.06, 5000, 0, undefined, 0.6, 'highpass');
        break;
      case 'boiler':
        this.noiseBurst(0.4, 0.09, 1200, 0, undefined, 0.5);
        this.tone('sine', 180, 60, 0.3, 0.12);
        break;
      case 'press':
        this.tone('square', 160, 50, 0.18, 0.08);
        this.noiseBurst(0.18, 0.12, 400, 0, undefined, 0.6);
        break;
      case 'spritz':
        this.noiseBurst(0.05, 0.03, 6000, 0, undefined, 2);
        break;
      case 'lob':
        this.tone('triangle', 300, 600, 0.12, 0.05);
        break;
      case 'puddle':
        this.tone('sine', 500, 200, 0.12, 0.05);
        this.tone('sine', 700, 300, 0.1, 0.03, 0.05);
        break;
      case 'mist':
        this.noiseBurst(0.5, 0.05, 3000, 0, undefined, 0.5);
        break;
      case 'zap':
        this.tone('sawtooth', 1800, 300, 0.1, 0.03);
        this.noiseBurst(0.08, 0.05, 6000);
        break;
      case 'thunder':
        this.tone('sawtooth', 900, 60, 0.35, 0.06);
        this.noiseBurst(0.4, 0.12, 700, 0, undefined, 0.5);
        break;
      case 'strike':
        this.tone('sawtooth', 1400, 200, 0.08, 0.03);
        this.noiseBurst(0.12, 0.06, 2000);
        break;
      case 'storm':
        this.noiseBurst(0.5, 0.06, 400, 0, undefined, 0.6);
        break;
      case 'popsm':
        this.tone('sine', 1100 + Math.random() * 300, 1800, 0.05, 0.04);
        break;
      case 'pop':
        this.tone('sine', 700, 1500, 0.07, 0.06);
        this.noiseBurst(0.05, 0.03, 3000);
        break;
      case 'split':
        this.tone('square', 300, 150, 0.12, 0.04);
        this.tone('square', 450, 200, 0.12, 0.03, 0.06);
        break;
      case 'hop':
        this.tone('square', 500, 900, 0.07, 0.025);
        break;
      case 'shield':
        this.seq([76, 81, 88], 0.04, 'triangle', 0.06);
        break;
      case 'shieldpop':
        this.noiseBurst(0.12, 0.06, 4000);
        this.tone('sine', 1500, 600, 0.1, 0.04);
        break;
      case 'leak':
        this.tone('square', 400, 160, 0.2, 0.06);
        break;
      case 'build':
        this.tone('square', 220, 220, 0.05, 0.05);
        this.tone('square', 330, 330, 0.05, 0.05, 0.06);
        this.noiseBurst(0.08, 0.06, 800, 0.1);
        break;
      case 'upgrade':
        this.seq([72, 76, 79, 84], 0.05, 'square', 0.05);
        break;
      case 'evolve':
        this.seq([67, 72, 76, 79, 84, 88, 91], 0.05, 'square', 0.05);
        this.seq([55, 60, 64, 67], 0.09, 'triangle', 0.09);
        break;
      case 'sell':
        this.seq([84, 79, 76], 0.05, 'square', 0.05);
        break;
      case 'deny':
        this.tone('square', 200, 160, 0.14, 0.05);
        break;
      case 'select':
        this.tone('square', 880, 1320, 0.06, 0.05);
        break;
      case 'cursor':
        this.tone('square', 660, 660, 0.04, 0.035);
        break;
      case 'pause':
        this.seq([84, 79, 84, 79], 0.06, 'square', 0.04);
        break;
      case 'switch':
        this.tone('square', 300, 600, 0.06, 0.05);
        this.noiseBurst(0.06, 0.05, 1500, 0.05);
        break;
      case 'wave':
        this.seq([72, 76, 79, 76, 84], 0.08, 'square', 0.05);
        break;
      case 'bosswave':
        this.seq([57, 57, 60, 57, 63, 62], 0.12, 'sawtooth', 0.05);
        break;
      case 'roar':
        this.tone('sawtooth', 160, 50, 0.9, 0.12);
        this.noiseBurst(0.8, 0.1, 300, 0, undefined, 0.5);
        break;
      case 'tag':
        this.seq([64, 67, 64, 71], 0.06, 'sawtooth', 0.04);
        break;
      case 'splat':
        this.noiseBurst(0.18, 0.08, 500, 0, undefined, 0.7);
        this.tone('sine', 200, 70, 0.15, 0.07);
        break;
      case 'slick':
        this.tone('sine', 120, 80, 0.3, 0.06);
        break;
      case 'stomp':
        this.tone('sine', 110, 35, 0.4, 0.25);
        this.noiseBurst(0.3, 0.12, 250, 0, undefined, 0.6);
        break;
      case 'cling':
        this.tone('triangle', 1200, 1800, 0.08, 0.04);
        break;
      case 'spill':
        this.seq([60, 59, 58, 57], 0.06, 'square', 0.04);
        this.noiseBurst(0.3, 0.06, 900);
        break;
      case 'splash':
        this.noiseBurst(0.45, 0.12, 1400, 0, undefined, 0.6);
        this.seq([72, 79, 84], 0.05, 'triangle', 0.08);
        break;
      case 'throw':
        this.tone('triangle', 400, 800, 0.15, 0.06);
        break;
      case 'boom':
        this.tone('sine', 140, 30, 0.5, 0.3);
        this.noiseBurst(0.5, 0.18, 600, 0, undefined, 0.5);
        break;
      case 'bossdie':
        this.tone('sawtooth', 300, 40, 1.2, 0.1);
        for (let i = 0; i < 6; i++) this.noiseBurst(0.25, 0.1, 400 + i * 200, i * 0.15, undefined, 0.6);
        break;
      case 'token':
        this.seq([79, 83, 86, 91, 95], 0.06, 'square', 0.05);
        this.seq([67, 71, 74, 79], 0.06, 'triangle', 0.08);
        break;
      case 'clear':
        this.seq([72, 76, 79, 84, o, 79, 84], 0.09, 'square', 0.05);
        this.seq([60, 64, 67, 72, o, 67, 72], 0.09, 'triangle', 0.08);
        break;
      case 'win':
        this.seq([72, 76, 79, 84, o, 79, 84, 88, o, 91], 0.1, 'square', 0.06, 1.3);
        this.seq([60, 64, 67, 72, o, 67, 72, 76, o, 79], 0.1, 'triangle', 0.1, 1.3);
        break;
      case 'lose':
        this.seq([72, 67, 64, 60, 59, 60], 0.2, 'triangle', 0.1, 1.2);
        break;
      case 'speed':
        this.tone('square', 600, 1200, 0.07, 0.04);
        break;
      case 'ready':
        this.tone('square', 1320, 1320, 0.05, 0.035);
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
      this.music.gain.setTargetAtTime(0.24, c.currentTime, 0.2);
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
        const n = root + [0, 7, 12, 16][i % 4];
        this.tone('square', midi(n), midi(n), stepDur * 0.9, 0.018, t0, this.music);
      }
      if (i % 2 === 0) {
        const n = root - 12 + (i % 4 === 2 ? 12 : 0);
        this.tone('triangle', midi(n), midi(n), stepDur * 1.8, 0.22, t0, this.music);
      }
      const line = s.lead[bar % s.lead.length];
      const ln = line[i];
      if (ln > 0) {
        let len = 1;
        while (i + len < 16 && line[i + len] === _) len++;
        this.tone(s.wave ?? 'square', midi(ln), midi(ln), stepDur * len * 0.95, s.wave === 'triangle' ? 0.11 : 0.045, t0, this.music);
      }
      if (s.drums) {
        if (i % 2 === 0) this.noiseBurst(0.03, 0.03, 8000, t0, this.music);
        if (i % 8 === 0) this.tone('sine', 150, 45, 0.14, 0.28, t0, this.music);
        if (i % 8 === 4) this.noiseBurst(0.1, 0.08, 1800, t0, this.music);
      }
      this.nextTime += stepDur;
      this.step = (st + 1) % total;
    }
  }
}

export const sound = new Sound();
