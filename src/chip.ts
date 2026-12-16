// Small WebAudio chiptune engine shared by the arcade games: a step sequencer for looping songs
// (bass, optional arpeggio, lead, drums) and helpers for one-shot sound effects.

export const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
/** Hold the previous lead note. */
export const _ = -1;
/** Rest. */
export const o = 0;

export interface Song {
  bpm: number;
  roots: number[];
  lead: number[][];
  wave?: OscillatorType;
  drums?: boolean;
  arp?: boolean;
}

export type SfxTable = Record<string, (c: Chip) => void>;

export class Chip {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted: boolean;
  track: string | null = null;
  private last: Record<string, number> = {};
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private duck = 0;

  constructor(
    private songs: Record<string, Song>,
    private effects: SfxTable,
    private muteKey: string,
    private gaps: Record<string, number> = {},
  ) {
    let m = false;
    try {
      m = localStorage.getItem(muteKey) === '1';
    } catch {
      /* storage blocked */
    }
    this.muted = m;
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
      localStorage.setItem(this.muteKey, m ? '1' : '0');
    } catch {
      /* storage blocked */
    }
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  toggleMute() {
    this.unlock();
    this.setMuted(!this.muted);
  }

  suspend() {
    this.ctx?.suspend();
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, t0 = 0, dest?: AudioNode) {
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

  noiseBurst(dur: number, vol: number, freq: number, t0 = 0, dest?: AudioNode, q = 1) {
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

  seq(notes: number[], step: number, type: OscillatorType = 'square', vol = 0.06, len = 1.2) {
    notes.forEach((n, i) => n > 0 && this.tone(type, midi(n), midi(n), step * len, vol, i * step));
  }

  play(name: string) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < (this.gaps[name] ?? 0.03)) return;
    this.last[name] = now;
    this.effects[name]?.(this);
  }

  startMusic(track: string) {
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
      this.music.gain.setTargetAtTime(0.26, c.currentTime, 0.2);
    }
    const s = this.songs[this.track];
    if (!s) return;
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
        this.tone('square', midi(n), midi(n), stepDur * 0.9, 0.02, t0, this.music);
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
        if (i % 2 === 0) this.noiseBurst(0.03, 0.03, 8000, t0, this.music);
        if (i % 8 === 0) this.tone('sine', 150, 45, 0.14, 0.3, t0, this.music);
        if (i % 8 === 4) this.noiseBurst(0.1, 0.08, 1800, t0, this.music);
      }
      this.nextTime += stepDur;
      this.step = (st + 1) % total;
    }
  }
}

/** Effects most games share; spread into a game's own table. */
export const COMMON_SFX: SfxTable = {
  select: (c) => c.tone('square', 880, 1320, 0.06, 0.05),
  cursor: (c) => c.tone('square', 660, 660, 0.04, 0.04),
  pause: (c) => c.seq([84, 79, 84, 79], 0.06, 'square', 0.04),
  back: (c) => c.tone('square', 660, 440, 0.07, 0.04),
  gameover: (c) => c.seq([72, 67, 64, 60, 59, 60], 0.22, 'triangle', 0.1, 1.2),
  fanfare: (c) => {
    c.seq([72, 76, 79, 84, o, 79, 84, 88], 0.1, 'square', 0.06, 1.3);
    c.seq([60, 64, 67, 72, o, 67, 72, 76], 0.1, 'triangle', 0.1, 1.3);
  },
};
