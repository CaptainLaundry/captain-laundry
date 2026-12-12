// Original chiptune music, engine hum, drift screech and sound effects, synthesized with WebAudio.

export type Song = 'title' | 'select' | 'speedway' | 'warehouse' | 'yard' | 'dome' | 'podium' | 'results';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const _ = -1;
const o = 0;

interface Tune {
  bpm: number;
  roots: number[];
  lead: number[][];
  wave?: OscillatorType;
  drums?: boolean;
  arp?: boolean;
}

const SONGS: Record<Song, Tune> = {
  title: {
    bpm: 138,
    roots: [45, 41, 43, 40],
    drums: true,
    arp: true,
    lead: [
      [76, _, 79, _, 81, _, 84, _, 83, _, 81, _, 79, _, 76, _],
      [77, _, 81, _, 84, _, 86, _, 84, _, 81, _, 77, _, _, _],
      [79, _, 83, _, 86, _, 91, _, 89, _, 88, _, 86, _, 83, _],
      [84, _, _, _, 83, _, 81, _, 80, _, _, _, o, o, o, o],
    ],
  },
  select: {
    bpm: 120,
    roots: [48, 45, 41, 43],
    arp: true,
    lead: [
      [72, _, 76, _, 79, _, 76, _, 77, _, 76, _, 74, _, _, _],
      [69, _, 72, _, 76, _, 72, _, 74, _, 72, _, 69, _, _, _],
      [65, _, 69, _, 72, _, 77, _, 76, _, 74, _, 72, _, 69, _],
      [67, _, 71, _, 74, _, 79, _, 77, _, _, _, o, o, o, o],
    ],
  },
  speedway: {
    bpm: 150,
    roots: [48, 43, 45, 41],
    drums: true,
    arp: true,
    lead: [
      [72, 74, 76, _, 79, _, 76, _, 81, _, 79, _, 76, _, 74, _],
      [71, 72, 74, _, 79, _, 74, _, 78, _, 79, _, 74, _, _, _],
      [72, 74, 76, _, 81, _, 79, _, 84, _, 83, _, 81, _, 79, _],
      [77, _, 76, _, 74, _, 72, _, 74, _, _, _, 79, _, _, _],
    ],
  },
  warehouse: {
    bpm: 146,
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
    bpm: 140,
    roots: [43, 48, 45, 50],
    wave: 'triangle',
    drums: true,
    arp: true,
    lead: [
      [79, _, _, 76, _, _, 74, _, 76, _, 79, _, 81, _, _, _],
      [84, _, _, 81, _, _, 79, _, 76, _, _, _, 72, _, _, _],
      [76, _, _, 79, _, _, 81, _, 79, _, 76, _, 74, _, _, _],
      [74, _, 76, _, 78, _, 81, _, 79, _, _, _, o, o, o, o],
    ],
  },
  dome: {
    bpm: 156,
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
  podium: {
    bpm: 116,
    roots: [48, 45, 41, 43],
    drums: true,
    lead: [
      [76, _, 79, _, 84, _, _, _, 83, _, 79, _, 76, _, _, _],
      [77, _, 81, _, 84, _, _, _, 81, _, 77, _, 72, _, _, _],
      [74, _, 77, _, 81, _, 79, _, 77, _, 76, _, 74, _, 72, _],
      [71, _, 74, _, 79, _, _, _, 84, _, _, _, o, o, o, o],
    ],
  },
  results: {
    bpm: 108,
    roots: [41, 43, 45, 48],
    wave: 'triangle',
    arp: true,
    lead: [
      [72, _, _, _, 76, _, 74, _, 72, _, _, _, 69, _, _, _],
      [71, _, _, _, 74, _, 72, _, 71, _, _, _, 67, _, _, _],
      [69, _, _, _, 72, _, 76, _, 79, _, _, _, 77, _, _, _],
      [76, _, 74, _, 72, _, 71, _, 72, _, _, _, o, o, o, o],
    ],
  },
};

const GAP: Record<string, number> = { bump: 0.15, hop: 0.08, boost: 0.25, pop: 0.05, roll: 0.05, land: 0.12, cursor: 0.04, spark1: 0.2, spark2: 0.2 };

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted = localStorage.getItem('clsk-muted') === '1';
  track: Song | null = null;
  tempo = 1;
  private last: Record<string, number> = {};
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private eng: { a: OscillatorNode; b: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
  private drift: { f: BiquadFilterNode; g: GainNode } | null = null;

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
      this.music.gain.value = 0.22;
      this.music.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.loops();
      if (this.track) {
        const t = this.track;
        this.track = null;
        this.startMusic(t);
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  /** Engine hum and drift screech run all the time; their gains follow the player's kart. */
  private loops() {
    const c = this.ctx!;
    const a = c.createOscillator(),
      b = c.createOscillator();
    a.type = 'sawtooth';
    b.type = 'square';
    a.frequency.value = 50;
    b.frequency.value = 50.7;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 400;
    f.Q.value = 3;
    const g = c.createGain();
    g.gain.value = 0;
    const bg = c.createGain();
    bg.gain.value = 0.5;
    a.connect(f);
    b.connect(bg);
    bg.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    a.start();
    b.start();
    this.eng = { a, b, f, g };
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const df = c.createBiquadFilter();
    df.type = 'bandpass';
    df.frequency.value = 2400;
    df.Q.value = 6;
    const dg = c.createGain();
    dg.gain.value = 0;
    s.connect(df);
    df.connect(dg);
    dg.connect(this.sfx);
    s.start();
    this.drift = { f: df, g: dg };
  }

  /** speed 0..~1.3; drift 0 off, 1 sparks, 2 blue, 3 orange. */
  engine(on: boolean, speed: number, boost: boolean, drift: number, air: boolean) {
    if (!this.ctx || !this.eng || !this.drift) return;
    const t = this.ctx.currentTime;
    const f = 48 + Math.max(0, speed) * 95 + (boost ? 30 : 0) + (air ? 25 : 0);
    this.eng.a.frequency.setTargetAtTime(f, t, 0.05);
    this.eng.b.frequency.setTargetAtTime(f * 1.012, t, 0.05);
    this.eng.f.frequency.setTargetAtTime(280 + speed * 900 + (boost ? 600 : 0), t, 0.08);
    this.eng.g.gain.setTargetAtTime(on ? 0.045 + Math.min(1, speed) * 0.035 : 0, t, 0.06);
    this.drift.g.gain.setTargetAtTime(on && drift ? 0.03 + drift * 0.008 : 0, t, 0.04);
    this.drift.f.frequency.setTargetAtTime(1800 + drift * 600, t, 0.05);
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem('clsk-muted', m ? '1' : '0');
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
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  private seq(notes: number[], step: number, type: OscillatorType = 'square', vol = 0.06, len = 1.2) {
    notes.forEach((n, i) => n > 0 && this.tone(type, midi(n), midi(n), step * len, vol, i * step));
  }

  play(name: string) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < (GAP[name] ?? 0.03)) return;
    this.last[name] = now;
    switch (name) {
      case 'select':
        this.tone('square', 880, 1320, 0.06, 0.05);
        break;
      case 'cursor':
        this.tone('square', 660, 660, 0.04, 0.035);
        break;
      case 'back':
        this.tone('square', 660, 440, 0.07, 0.04);
        break;
      case 'deny':
        this.tone('square', 200, 160, 0.14, 0.05);
        break;
      case 'pause':
        this.seq([84, 79, 84, 79], 0.06, 'square', 0.04);
        break;
      case 'count':
        this.tone('square', 440, 440, 0.18, 0.07);
        break;
      case 'go':
        this.tone('square', 880, 880, 0.45, 0.08);
        this.tone('square', 1320, 1320, 0.45, 0.04);
        break;
      case 'hop':
        this.tone('square', 300, 600, 0.07, 0.035);
        break;
      case 'land':
        this.tone('sine', 140, 60, 0.12, 0.12);
        this.noiseBurst(0.1, 0.06, 500);
        break;
      case 'jump':
        this.tone('triangle', 300, 900, 0.25, 0.08);
        break;
      case 'spark1':
        this.tone('square', 1200, 1600, 0.06, 0.03);
        break;
      case 'spark2':
        this.tone('square', 1600, 2200, 0.08, 0.035);
        break;
      case 'turbo':
        this.noiseBurst(0.35, 0.1, 1200, 0, undefined, 0.6);
        this.tone('sawtooth', 200, 600, 0.3, 0.05);
        break;
      case 'turbo2':
        this.noiseBurst(0.5, 0.12, 1500, 0, undefined, 0.6);
        this.tone('sawtooth', 200, 900, 0.4, 0.06);
        break;
      case 'boost':
        this.seq([72, 79, 84], 0.04, 'square', 0.04);
        this.noiseBurst(0.3, 0.08, 1800, 0, undefined, 0.7);
        break;
      case 'stall':
        for (let i = 0; i < 4; i++) this.tone('square', 90, 60, 0.08, 0.06, i * 0.12);
        this.noiseBurst(0.4, 0.06, 300);
        break;
      case 'bump':
        this.tone('square', 160, 80, 0.12, 0.07);
        this.noiseBurst(0.1, 0.07, 700);
        break;
      case 'box':
        this.noiseBurst(0.12, 0.06, 4000);
        this.tone('triangle', 900, 1600, 0.12, 0.05);
        break;
      case 'pop':
        this.tone('sine', 700, 1400, 0.06, 0.05);
        break;
      case 'roll':
        this.tone('square', 1000 + Math.random() * 400, 1000, 0.025, 0.025);
        break;
      case 'got':
        this.seq([79, 84, 88], 0.05, 'square', 0.05);
        break;
      case 'drop':
        this.tone('sine', 500, 200, 0.15, 0.08);
        this.tone('sine', 700, 300, 0.1, 0.04, 0.06);
        break;
      case 'throw':
        this.tone('triangle', 400, 900, 0.15, 0.08);
        this.noiseBurst(0.12, 0.05, 2500);
        break;
      case 'shock':
        this.tone('sawtooth', 1800, 200, 0.3, 0.06);
        this.noiseBurst(0.35, 0.1, 5000, 0, undefined, 0.6);
        break;
      case 'zapped':
        this.tone('sawtooth', 900, 100, 0.4, 0.07);
        this.noiseBurst(0.3, 0.08, 3000);
        break;
      case 'shield':
        this.seq([76, 81, 88], 0.05, 'triangle', 0.07);
        break;
      case 'shieldpop':
        this.noiseBurst(0.15, 0.08, 4000);
        this.tone('sine', 1500, 500, 0.12, 0.05);
        break;
      case 'star':
        this.seq([72, 76, 79, 84, 88, 91, 96], 0.04, 'square', 0.045);
        break;
      case 'spin':
        this.tone('sawtooth', 600, 120, 0.6, 0.06);
        this.noiseBurst(0.3, 0.08, 900, 0, undefined, 0.7);
        break;
      case 'hitother':
        this.noiseBurst(0.18, 0.07, 700, 0, undefined, 0.8);
        this.tone('sine', 400, 150, 0.15, 0.06);
        break;
      case 'lap':
        this.seq([76, 79, 84], 0.08, 'square', 0.05);
        break;
      case 'final':
        this.seq([72, 76, 79, 84, o, 84, 88], 0.08, 'square', 0.06);
        this.seq([60, 64, 67, 72, o, 72, 76], 0.08, 'triangle', 0.09);
        break;
      case 'finish':
        this.seq([72, 76, 79, 84, o, 79, 84, 88, o, 91], 0.09, 'square', 0.06, 1.3);
        this.seq([60, 64, 67, 72, o, 67, 72, 76, o, 79], 0.09, 'triangle', 0.1, 1.3);
        break;
      case 'win':
        this.seq([79, 84, 88, 91, o, 88, 91, 96], 0.1, 'square', 0.06, 1.3);
        this.seq([67, 72, 76, 79, o, 76, 79, 84], 0.1, 'triangle', 0.1, 1.3);
        break;
      case 'lose':
        this.seq([72, 67, 64, 60, 59, 60], 0.18, 'triangle', 0.1, 1.2);
        break;
      case 'points':
        this.tone('square', 1320, 1320, 0.03, 0.03);
        break;
      case 'trophy':
        this.seq([79, 83, 86, 91, 95], 0.07, 'square', 0.05);
        this.seq([67, 71, 74, 79], 0.07, 'triangle', 0.08);
        break;
      case 'cheer':
        this.noiseBurst(1.2, 0.08, 2200, 0, undefined, 0.3);
        break;
    }
  }

  startMusic(track: Song) {
    if (this.track === track && this.timer !== null) return;
    this.stopMusic();
    this.track = track;
    this.tempo = 1;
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

  private schedule() {
    const c = this.ctx;
    if (!c || !this.track) return;
    if (c.state !== 'running') {
      this.nextTime = c.currentTime + 0.1;
      return;
    }
    const s = SONGS[this.track];
    const stepDur = 60 / (s.bpm * this.tempo) / 4;
    const total = s.lead.length * 16;
    while (this.nextTime < c.currentTime + 0.12) {
      const st = this.step;
      const bar = Math.floor(st / 16),
        i = st % 16;
      const t0 = this.nextTime - c.currentTime;
      const root = s.roots[bar % s.roots.length];
      if (s.arp) {
        const n = root + 12 + [0, 7, 12, 16][i % 4];
        this.tone('square', midi(n), midi(n), stepDur * 0.9, 0.016, t0, this.music);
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
        this.tone(s.wave ?? 'square', midi(ln), midi(ln), stepDur * len * 0.95, s.wave === 'triangle' ? 0.11 : 0.042, t0, this.music);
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
