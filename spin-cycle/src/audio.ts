// Original synth music and sound effects, generated with WebAudio.

export type Track = 'title' | 'lvl1' | 'lvl2' | 'lvl3' | 'lvl4' | 'boss' | 'tally' | 'victory';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const _ = -1; // hold the previous note
const o = 0; // rest
const x = null; // bass rest

interface Song {
  bpm: number;
  roots: number[];
  lead: number[][];
  /** Bass riff as semitone offsets from the bar root, one per 16th. */
  riff?: (number | null)[];
  wave?: OscillatorType;
  drums?: 'rock' | 'half' | 'none';
  arp?: boolean;
}

const SONGS: Record<Track, Song> = {
  title: {
    bpm: 100,
    roots: [45, 41, 43, 40],
    drums: 'half',
    arp: true,
    lead: [
      [69, _, _, 72, _, _, 76, _, 74, _, 72, _, 71, _, _, _],
      [69, _, _, 72, _, _, 77, _, 76, _, 74, _, 72, _, _, _],
      [67, _, _, 71, _, _, 74, _, 72, _, 71, _, 67, _, _, _],
      [68, _, 71, _, 76, _, _, _, 75, _, _, _, o, o, o, o],
    ],
    riff: [0, x, x, x, 12, x, x, x, 0, x, x, x, 12, x, 7, x],
  },
  lvl1: {
    bpm: 138,
    roots: [40, 40, 36, 38],
    drums: 'rock',
    lead: [
      [76, _, 74, _, 71, _, 74, _, 76, _, 79, _, 78, _, 74, _],
      [76, _, 74, _, 71, _, 69, _, 67, _, 69, _, 71, _, _, _],
      [79, _, 78, _, 76, _, 74, _, 76, _, 78, _, 79, _, 83, _],
      [81, _, 79, _, 78, _, 76, _, 74, _, 71, _, 76, _, _, _],
    ],
    riff: [0, x, 0, 12, 0, x, 10, x, 0, x, 0, 7, 0, x, 12, 10],
  },
  lvl2: {
    bpm: 120,
    roots: [38, 38, 46, 45],
    drums: 'half',
    arp: true,
    lead: [
      [62, _, _, _, 65, _, _, _, 69, _, 67, _, 65, _, 64, _],
      [62, _, _, _, 65, _, _, _, 70, _, 69, _, 67, _, _, _],
      [70, _, _, _, 69, _, _, _, 67, _, 65, _, 64, _, 62, _],
      [61, _, 64, _, 69, _, _, _, 67, _, _, _, o, o, o, o],
    ],
    riff: [0, x, x, 0, x, x, 0, x, 12, x, x, 0, 1, x, 0, x],
  },
  lvl3: {
    bpm: 150,
    roots: [43, 43, 39, 41],
    drums: 'rock',
    lead: [
      [67, 70, 74, _, 72, _, 70, _, 69, 70, 72, _, 74, _, _, _],
      [67, 70, 74, _, 75, _, 74, _, 72, _, 70, _, 69, _, _, _],
      [63, 67, 70, _, 72, _, 70, _, 74, _, 72, _, 70, _, 67, _],
      [65, 69, 72, _, 74, _, 77, _, 74, _, _, _, o, o, o, o],
    ],
    riff: [0, 0, 12, 0, 0, 10, 0, 0, 0, 0, 12, 0, 7, 0, 10, 0],
  },
  lvl4: {
    bpm: 112,
    roots: [36, 36, 32, 31],
    wave: 'triangle',
    drums: 'half',
    arp: true,
    lead: [
      [72, _, _, 75, _, _, 74, _, _, _, 71, _, _, _, _, _],
      [72, _, _, 75, _, _, 79, _, _, _, 78, _, _, _, _, _],
      [68, _, _, 72, _, _, 75, _, _, _, 74, _, 72, _, _, _],
      [67, _, 71, _, 74, _, _, _, 77, _, _, _, o, o, o, o],
    ],
    riff: [0, x, x, x, 0, x, 1, x, 0, x, x, x, 6, x, 5, x],
  },
  boss: {
    bpm: 168,
    roots: [45, 45, 41, 43],
    drums: 'rock',
    lead: [
      [81, _, 81, _, 79, _, 81, _, 84, _, 83, _, 81, _, 79, _],
      [81, _, 81, _, 79, _, 76, _, 77, _, 76, _, 74, _, _, _],
      [77, _, 77, _, 76, _, 77, _, 81, _, 79, _, 77, _, 76, _],
      [79, _, 79, _, 83, _, 86, _, 84, _, 83, _, 80, _, _, _],
    ],
    riff: [0, 0, 12, 0, 0, 0, 10, 0, 0, 0, 12, 0, 1, 0, 13, 0],
  },
  tally: {
    bpm: 110,
    roots: [48, 45, 41, 43],
    drums: 'half',
    lead: [
      [72, _, 76, _, 79, _, 76, _, 77, _, _, _, 76, _, 74, _],
      [72, _, 76, _, 81, _, 79, _, 77, _, 76, _, 74, _, _, _],
    ],
  },
  victory: {
    bpm: 126,
    roots: [48, 53, 55, 48],
    drums: 'rock',
    arp: true,
    lead: [
      [72, _, 72, 76, _, 79, _, _, 84, _, _, _, 79, _, _, _],
      [77, _, 77, 81, _, 84, _, _, 81, _, _, _, 77, _, _, _],
      [79, _, 79, 83, _, 86, _, _, 84, _, 83, _, 81, _, 79, _],
      [84, _, _, _, 79, _, 76, _, 72, _, _, _, o, o, o, o],
    ],
  },
};

const GAP: Record<string, number> = { iron: 0.05, tick: 0.03, item: 0.05, ePain: 0.08, hurt: 0.15, claw: 0.1, step: 0.2 };
const MUSIC_VOL = 0.26;

export class Sound {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise!: AudioBuffer;
  muted = localStorage.getItem('clsc-muted') === '1';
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
      this.music.gain.value = MUSIC_VOL;
      this.music.connect(this.master);
      const len = this.ctx.sampleRate * 0.6;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (this.track) {
        const t = this.track;
        this.track = null;
        this.startMusic(t);
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem('clsc-muted', m ? '1' : '0');
    } catch {
      /* storage blocked */
    }
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  suspend() {
    this.ctx?.suspend().catch(() => {});
  }
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, t0 = 0, dest?: AudioNode, lp = 0) {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, t0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      osc.connect(f);
      f.connect(g);
    } else osc.connect(g);
    g.connect(dest || this.sfx);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, freq: number, t0 = 0, dest?: AudioNode, q = 1, type: BiquadFilterType = 'bandpass', sweep = 0) {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, t0);
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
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

  /** `vol` scales the effect, e.g. for distant monsters. */
  play(name: string, vol = 1) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running' || vol <= 0.02) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < (GAP[name] ?? 0.03)) return;
    this.last[name] = now;
    const v = Math.min(1, vol);
    switch (name) {
      // ---- player weapons
      case 'pistol':
        this.tone('sine', 260, 900, 0.09, 0.16 * v);
        this.tone('square', 520, 1400, 0.05, 0.03 * v);
        this.noiseBurst(0.05, 0.05 * v, 4000);
        break;
      case 'spray':
        this.noiseBurst(0.38, 0.16 * v, 3200, 0, undefined, 0.7, 'bandpass', 1400);
        this.tone('sawtooth', 140, 70, 0.18, 0.05 * v);
        break;
      case 'iron':
        this.tone('square', 1300, 520, 0.06, 0.045 * v);
        this.noiseBurst(0.07, 0.07 * v, 6000, 0, undefined, 1.2);
        break;
      case 'pod':
        this.tone('sine', 180, 60, 0.2, 0.25 * v);
        this.noiseBurst(0.15, 0.1 * v, 500, 0, undefined, 0.8);
        break;
      case 'boom':
        this.noiseBurst(0.6, 0.3 * v, 900, 0, undefined, 0.6, 'lowpass', 120);
        this.tone('sine', 110, 30, 0.45, 0.32 * v);
        for (let i = 0; i < 4; i++) this.tone('sine', 600 + Math.random() * 900, 1600, 0.05, 0.04 * v, 0.08 + i * 0.06);
        break;
      case 'agiCharge':
        this.tone('sawtooth', 90, 900, 0.6, 0.06 * v, 0, undefined, 2200);
        this.tone('square', 180, 1800, 0.6, 0.025 * v);
        break;
      case 'agiFire':
        this.noiseBurst(0.7, 0.26 * v, 2400, 0, undefined, 0.5, 'bandpass', 200);
        this.tone('square', 900, 80, 0.6, 0.07 * v);
        this.tone('sine', 140, 40, 0.6, 0.3 * v);
        break;
      case 'vortex':
        this.noiseBurst(0.9, 0.3 * v, 300, 0, undefined, 0.5, 'lowpass', 2400);
        this.seq([96, 91, 88, 84, 79, 76], 0.06, 'triangle', 0.08 * v);
        break;
      case 'empty':
        this.tone('square', 220, 200, 0.04, 0.05 * v);
        break;
      case 'swap':
        this.tone('triangle', 300, 500, 0.08, 0.08 * v);
        this.noiseBurst(0.05, 0.05 * v, 2200, 0.05);
        break;
      // ---- pickups and world
      case 'item':
        this.tone('square', 990, 1480, 0.07, 0.05 * v);
        break;
      case 'health':
        this.seq([76, 83], 0.06, 'square', 0.05 * v);
        this.seq([64, 71], 0.06, 'triangle', 0.09 * v);
        break;
      case 'wpnup':
        this.seq([67, 71, 74, 79, 83, 86], 0.055, 'square', 0.06 * v);
        this.seq([55, 59, 62, 67], 0.08, 'triangle', 0.1 * v);
        break;
      case 'key':
        this.seq([84, 88, 91, 96, 91, 96], 0.05, 'square', 0.05 * v);
        break;
      case 'door':
        this.noiseBurst(0.5, 0.12 * v, 240, 0, undefined, 0.8, 'lowpass', 120);
        this.tone('sawtooth', 70, 55, 0.5, 0.05 * v, 0, undefined, 400);
        break;
      case 'locked':
        this.tone('square', 130, 120, 0.12, 0.07 * v);
        this.tone('square', 130, 110, 0.14, 0.07 * v, 0.16);
        break;
      case 'switch':
        this.tone('square', 200, 120, 0.06, 0.1 * v);
        this.seq([72, 79, 84], 0.09, 'square', 0.06 * v);
        break;
      case 'secret':
        this.seq([72, 76, 79, 84, 88, 91, 96], 0.05, 'triangle', 0.12 * v);
        this.seq([84, 88, 91, 96], 0.07, 'square', 0.03 * v);
        break;
      case 'barrel':
        this.play('boom', v);
        break;
      // ---- player
      case 'hurt':
        this.tone('square', 330, 160, 0.14, 0.08 * v);
        this.tone('triangle', 220, 110, 0.16, 0.12 * v);
        break;
      case 'die':
        this.tone('sawtooth', 400, 60, 0.9, 0.08 * v);
        this.seq([71, 70, 69, 68, 67, 66, 65, 64], 0.09, 'square', 0.05 * v);
        break;
      case 'grunt':
        this.tone('triangle', 160, 120, 0.08, 0.08 * v);
        break;
      // ---- monsters
      case 'zSight':
        this.tone('triangle', 210, 150, 0.5, 0.14 * v, 0, undefined);
        this.tone('sawtooth', 105, 80, 0.5, 0.04 * v, 0, undefined, 600);
        break;
      case 'iSight':
        this.tone('square', 700, 1100, 0.08, 0.05 * v);
        this.tone('square', 1100, 600, 0.14, 0.05 * v, 0.08);
        break;
      case 'gSight':
        this.tone('sine', 500, 820, 0.25, 0.1 * v);
        this.tone('sine', 820, 380, 0.45, 0.1 * v, 0.25);
        break;
      case 'hSight':
        this.tone('sawtooth', 95, 70, 0.6, 0.12 * v, 0, undefined, 500);
        this.noiseBurst(0.5, 0.06 * v, 300, 0, undefined, 1.5);
        break;
      case 'bossSight':
        this.tone('sawtooth', 70, 40, 1.4, 0.2 * v, 0, undefined, 700);
        this.noiseBurst(1.2, 0.12 * v, 400, 0, undefined, 0.6, 'lowpass', 90);
        this.seq([57, 56, 55, 54], 0.25, 'square', 0.05 * v);
        break;
      case 'ePain':
        this.tone('square', 520, 340, 0.08, 0.05 * v);
        break;
      case 'eDie':
        this.noiseBurst(0.3, 0.12 * v, 2400, 0, undefined, 0.6, 'bandpass', 600);
        this.tone('sine', 400, 1400, 0.12, 0.1 * v);
        this.tone('sine', 900, 1800, 0.08, 0.05 * v, 0.1);
        break;
      case 'bossDie':
        for (let i = 0; i < 8; i++) this.noiseBurst(0.5, 0.2 * v, 300 + i * 200, i * 0.25, undefined, 0.6, 'lowpass', 100);
        this.tone('sawtooth', 300, 30, 2.4, 0.12 * v, 0, undefined, 900);
        break;
      case 'goo':
        this.noiseBurst(0.18, 0.1 * v, 900, 0, undefined, 2, 'bandpass', 300);
        this.tone('sine', 300, 120, 0.15, 0.08 * v);
        break;
      case 'claw':
        this.noiseBurst(0.1, 0.1 * v, 3000, 0, undefined, 1.2, 'bandpass', 1200);
        break;
      case 'thud':
        this.tone('sine', 120, 50, 0.2, 0.25 * v);
        this.noiseBurst(0.15, 0.1 * v, 400);
        break;
      case 'charge':
        this.tone('sawtooth', 80, 160, 0.5, 0.1 * v, 0, undefined, 700);
        break;
      case 'bossAtk':
        this.tone('square', 300, 900, 0.2, 0.06 * v);
        this.noiseBurst(0.25, 0.1 * v, 1500, 0, undefined, 0.8);
        break;
      case 'bossSpin':
        this.tone('sawtooth', 60, 400, 1.0, 0.1 * v, 0, undefined, 1500);
        this.noiseBurst(1.0, 0.12 * v, 500, 0, undefined, 0.6, 'bandpass', 3000);
        break;
      case 'summon':
        this.seq([60, 63, 66, 69, 72], 0.06, 'sawtooth', 0.05 * v);
        break;
      case 'pop':
        this.tone('sine', 700 + Math.random() * 300, 1500, 0.05, 0.05 * v);
        break;
      // ---- menus
      case 'cursor':
        this.tone('square', 660, 660, 0.04, 0.04 * v);
        break;
      case 'select':
        this.tone('square', 880, 1320, 0.06, 0.05 * v);
        break;
      case 'back':
        this.tone('square', 660, 440, 0.06, 0.05 * v);
        break;
      case 'pause':
        this.seq([84, 79, 84, 79], 0.06, 'square', 0.04 * v);
        break;
      case 'tick':
        this.tone('square', 1320, 1320, 0.025, 0.03 * v);
        break;
      case 'tallyDone':
        this.tone('square', 220, 220, 0.12, 0.08 * v);
        this.noiseBurst(0.12, 0.1 * v, 600);
        break;
      case 'clear':
        this.seq([72, 76, 79, 84, o, 79, 84, 88], 0.1, 'square', 0.06 * v, 1.3);
        this.seq([60, 64, 67, 72, o, 67, 72, 76], 0.1, 'triangle', 0.1 * v, 1.3);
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
      this.music.gain.setTargetAtTime(MUSIC_VOL, c.currentTime, 0.2);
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
        const n = root + [0, 7, 12, 15][i % 4];
        this.tone('square', midi(n + 12), midi(n + 12), stepDur * 0.9, 0.016, t0, this.music);
      }
      if (s.riff) {
        const r = s.riff[i];
        if (r !== null) this.tone('sawtooth', midi(root - 12 + r), midi(root - 12 + r), stepDur * 0.95, 0.12, t0, this.music, 520);
      } else if (i % 2 === 0) {
        const n = root - 12 + (i % 4 === 2 ? 12 : 0);
        this.tone('triangle', midi(n), midi(n), stepDur * 1.8, 0.24, t0, this.music);
      }
      const line = s.lead[bar % s.lead.length];
      const ln = line[i];
      if (ln > 0) {
        let len = 1;
        while (i + len < 16 && line[i + len] === _) len++;
        this.tone(s.wave ?? 'square', midi(ln), midi(ln), stepDur * len * 0.95, s.wave === 'triangle' ? 0.12 : 0.045, t0, this.music);
      }
      if (s.drums && s.drums !== 'none') {
        const half = s.drums === 'half';
        if (i % 2 === 0) this.noiseBurst(0.03, 0.03, 8000, t0, this.music);
        if (half ? i % 16 === 0 || i === 10 : i % 8 === 0 || i === 6) this.tone('sine', 150, 45, 0.14, 0.32, t0, this.music);
        if (half ? i === 8 : i % 8 === 4) this.noiseBurst(0.12, 0.1, 1800, t0, this.music);
      }
      this.nextTime += stepDur;
      this.step = (st + 1) % total;
    }
  }
}

export const sound = new Sound();
