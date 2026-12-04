// Tiny WebAudio synth: sound effects + a lookahead chiptune sequencer.

type Track = 'stage' | 'boss';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const _ = 0;

const TRACKS: Record<Track, { bpm: number; chords: number[]; lead: number[][] }> = {
  stage: {
    bpm: 128,
    chords: [48, 45, 41, 43],
    lead: [
      [72, _, 76, _, 79, _, 76, _, 77, 76, 74, _, 72, _, _, _],
      [69, _, 72, _, 76, _, 72, _, 74, 72, 71, _, 69, _, _, _],
      [65, _, 69, _, 72, _, 74, _, 76, _, 74, _, 72, _, 69, _],
      [67, _, 71, _, 74, _, 77, _, 76, _, 74, _, 71, _, 67, 71],
      [72, 74, 76, _, 79, _, 81, _, 79, _, 76, _, 72, _, 76, _],
      [69, 71, 72, _, 76, _, 77, _, 76, _, 72, _, 69, _, 72, _],
      [65, _, 69, _, 72, _, 69, _, 77, _, 76, _, 74, _, 72, _],
      [74, _, 71, _, 67, _, 71, _, 74, _, 79, _, 77, _, 74, _],
    ],
  },
  boss: {
    bpm: 150,
    chords: [45, 41, 43, 40],
    lead: [
      [69, _, 72, 69, 76, _, 72, _, 69, _, 72, 76, 77, _, 76, _],
      [65, _, 69, 65, 72, _, 69, _, 77, _, 76, _, 72, _, 69, _],
      [67, _, 71, 67, 74, _, 71, _, 79, _, 77, _, 74, _, 71, _],
      [68, _, 71, 68, 76, _, 71, _, 80, _, 76, _, 74, _, 71, _],
    ],
  },
};

const SFX_GAP: Record<string, number> = {
  shoot: 0.07,
  pop: 0.045,
  hit: 0.035,
  gem: 0.03,
  zap: 0.08,
  beam: 0.1,
  boom: 0.08,
  hurt: 0.25,
  swoosh: 0.1,
  bubble: 0.1,
};

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted: boolean;
  last: Record<string, number> = {};
  track: Track | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  gemPitch = 0;
  gemPitchT = 0;

  constructor() {
    this.muted = localStorage.getItem('cl-muted') === '1';
  }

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
      this.music.gain.value = 0.32;
      this.music.connect(this.master);
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    localStorage.setItem('cl-muted', m ? '1' : '0');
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
    const t = c.currentTime + t0;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, freq: number, t0 = 0, dest?: AudioNode, q = 1) {
    const c = this.ctx!;
    const t = c.currentTime + t0;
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

  play(name: string) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const gap = SFX_GAP[name] ?? 0.05;
    if (now - (this.last[name] ?? -1) < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'shoot':
        this.tone('square', 520, 260, 0.07, 0.05);
        break;
      case 'pop':
        this.tone('sine', 380 + Math.random() * 200, 900, 0.07, 0.09);
        this.noiseBurst(0.05, 0.05, 2500);
        break;
      case 'hit':
        this.noiseBurst(0.04, 0.04, 1600);
        break;
      case 'gem': {
        if (now - this.gemPitchT > 0.6) this.gemPitch = 0;
        this.gemPitchT = now;
        this.gemPitch = Math.min(this.gemPitch + 1, 14);
        const f = midi(76 + this.gemPitch);
        this.tone('triangle', f, f * 1.02, 0.06, 0.06);
        break;
      }
      case 'levelup':
        [72, 76, 79, 84].forEach((n, i) => this.tone('square', midi(n), midi(n), 0.12, 0.07, i * 0.07));
        break;
      case 'chest':
        [67, 71, 74, 79, 83, 86].forEach((n, i) => this.tone('triangle', midi(n), midi(n), 0.14, 0.1, i * 0.06));
        break;
      case 'evolve':
        [60, 64, 67, 72, 76, 79, 84, 88, 91].forEach((n, i) => {
          this.tone('square', midi(n), midi(n), 0.18, 0.07, i * 0.07);
          this.tone('triangle', midi(n - 12), midi(n - 12), 0.2, 0.08, i * 0.07);
        });
        this.noiseBurst(0.6, 0.06, 6000, 0.6);
        break;
      case 'select':
        this.tone('square', 880, 1320, 0.06, 0.05);
        break;
      case 'hurt':
        this.tone('sawtooth', 240, 80, 0.18, 0.08);
        break;
      case 'boom':
        this.noiseBurst(0.3, 0.16, 300, 0, undefined, 0.6);
        this.tone('sine', 140, 40, 0.25, 0.12);
        break;
      case 'zap':
        this.tone('square', 1400, 300, 0.1, 0.035);
        this.noiseBurst(0.08, 0.05, 5000);
        break;
      case 'beam':
        this.tone('sawtooth', 1500, 300, 0.22, 0.04);
        break;
      case 'swoosh':
        this.noiseBurst(0.15, 0.06, 900, 0, undefined, 2);
        break;
      case 'bubble':
        for (let i = 0; i < 3; i++) this.tone('sine', 500 + Math.random() * 400, 1200, 0.06, 0.05, i * 0.03);
        break;
      case 'heal':
        [76, 79, 84].forEach((n, i) => this.tone('sine', midi(n), midi(n), 0.15, 0.08, i * 0.08));
        break;
      case 'roar':
        this.tone('sawtooth', 110, 45, 1.0, 0.14);
        this.tone('square', 82, 40, 1.0, 0.06);
        this.noiseBurst(0.9, 0.08, 400);
        break;
      case 'win':
        [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => this.tone('square', midi(n), midi(n), 0.2, 0.07, i * 0.12));
        break;
      case 'lose':
        [72, 67, 64, 60].forEach((n, i) => this.tone('triangle', midi(n), midi(n) * 0.97, 0.3, 0.1, i * 0.22));
        break;
    }
  }

  startMusic(track: Track) {
    if (!this.ctx) return;
    if (this.track === track && this.timer !== null) return;
    this.stopMusic();
    this.track = track;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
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
    const tr = TRACKS[this.track];
    const stepDur = 60 / tr.bpm / 4;
    while (this.nextTime < c.currentTime + 0.12) {
      const s = this.step;
      const bar = Math.floor(s / 16);
      const i = s % 16;
      const t0 = this.nextTime - c.currentTime;
      const root = tr.chords[bar % tr.chords.length];
      if (i % 2 === 0) {
        const n = root + (i % 4 === 2 ? 12 : 0);
        this.tone('triangle', midi(n), midi(n), stepDur * 1.8, 0.22, t0, this.music);
      }
      const ln = tr.lead[bar % tr.lead.length][i];
      if (ln) this.tone('square', midi(ln), midi(ln), stepDur * 1.6, 0.06, t0, this.music);
      if (i % 2 === 0) this.noiseBurst(0.03, 0.05, 8000, t0, this.music);
      if (i % 8 === 0) this.tone('sine', 150, 45, 0.14, 0.35, t0, this.music);
      if (i % 8 === 4) this.noiseBurst(0.1, 0.12, 1800, t0, this.music);
      this.nextTime += stepDur;
      this.step = (s + 1) % (tr.lead.length * 16);
    }
  }
}

export const sound = new Sound();
