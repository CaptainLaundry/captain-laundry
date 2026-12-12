// Race simulation: kart physics, drift boosts, items, AI and lap timing.
import { RacerDef, RACERS } from './racers';
import { BuiltTrack, SEG, Seg } from './tracks';

export const ROAD_W = 1100;
export const LAPS = 3;
export const KART_HW = 0.11;
/** Speed that counts as 100% for steering and centrifugal force. */
const REF = 12000;
const CENTRIF = 0.12;
const GRAV = 5200;

export type ItemId = 'slick' | 'pod' | 'bleach' | 'turbo' | 'shock' | 'shield' | 'star';
export const ITEMS: ItemId[] = ['slick', 'pod', 'bleach', 'turbo', 'shock', 'shield', 'star'];
export const ITEM_NAMES: Record<ItemId, string> = {
  slick: 'SOAP SLICK',
  pod: 'DETERGENT POD',
  bleach: 'HOMING BLEACH POD',
  turbo: 'SPIN-CYCLE TURBO',
  shock: 'STATIC SHOCK',
  shield: 'SOFTENER SHIELD',
  star: 'FRESH-CYCLE STAR',
};
const ODDS: number[][] = [
  // slick pod bleach turbo shock shield star, by place 1..6
  [36, 28, 0, 8, 0, 28, 0],
  [20, 26, 16, 20, 0, 16, 2],
  [10, 20, 20, 26, 6, 12, 6],
  [5, 14, 20, 30, 11, 8, 12],
  [0, 10, 18, 30, 16, 6, 20],
  [0, 5, 14, 30, 20, 3, 28],
];
export const POINTS = [10, 8, 6, 4, 2, 1];
export type Mode = 'cup' | 'single' | 'trial' | 'attract';
export const DIFFS = ['GENTLE', 'NORMAL', 'HEAVY DUTY'];

export interface Input {
  steer: number;
  gas: boolean;
  brake: boolean;
  drift: boolean;
  item: boolean;
}
const NO_INPUT: Input = { steer: 0, gas: false, brake: false, drift: false, item: false };

export type Part = 'spark' | 'spark2' | 'spark0' | 'bubble' | 'steam' | 'dust' | 'foam' | 'splash' | 'lint' | 'suds' | 'splat' | 'sparkle' | 'zap' | 'bit' | 'rainbow' | 'smoke';
export interface Particle {
  prog: number;
  x: number;
  y: number;
  vz: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  kind: Part;
  size: number;
}

export interface Hazard {
  prog: number;
  x: number;
  t: number;
  owner: Kart;
}
export interface Shot {
  kind: 'pod' | 'bleach';
  prog: number;
  x: number;
  vx: number;
  speed: number;
  t: number;
  owner: Kart;
  target: Kart | null;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Kart {
  prog = 0;
  x = 0;
  vx = 0;
  speed = 0;
  y = 0;
  vy = 0;
  top: number;
  accel: number;
  handling: number;
  weight: number;
  boostMul: number;
  driftRate: number;
  steerVis = 0;
  drift = 0;
  charge = 0;
  hopT = 0;
  driftPrev = false;
  itemPrev = false;
  boostT = 0;
  boostKind = 0;
  spinT = 0;
  spinYaw = 0;
  shockT = 0;
  shieldT = 0;
  starT = 0;
  stallT = 0;
  item: ItemId | null = null;
  count = 0;
  rollT = 0;
  rollItem: ItemId = 'pod';
  lapMax = 0;
  lapStart = 0;
  lapTimes: number[] = [];
  finishT = -1;
  place = 1;
  offT = 0;
  phase = 0;
  phaseAcc = 0;
  bumpT = 0;
  hitT = 0;
  gasFirst = -1;
  input: Input = { ...NO_INPUT };
  auto = false;
  lane = 0;
  laneT = 0;
  itemWait = 0;
  pers: number;
  points = 0;
  emitT = 0;
  inPuddle = false;
  onConveyor = false;
  backT = 0;

  constructor(
    public def: RacerDef,
    public slot: number,
    public human: boolean,
  ) {
    this.top = 10400 + def.speed * 380;
    this.accel = 3600 + def.accel * 950;
    this.handling = 1.25 + def.handling * 0.1;
    this.weight = 0.6 + def.weight * 0.3;
    this.boostMul = 1 + (def.boost - 3) * 0.12;
    this.driftRate = 1 + (def.handling - 3) * 0.12;
    this.pers = rand(0.985, 1.02);
    this.lane = rand(-0.3, 0.3);
  }

  get done() {
    return this.finishT >= 0;
  }
  get grounded() {
    return this.y <= 0;
  }
  get lap() {
    return Math.min(LAPS, this.lapMax + 1);
  }
  get yaw() {
    if (this.spinT > 0) return this.spinYaw;
    if (this.drift) return this.drift * 0.62;
    return this.steerVis * 0.32;
  }
}

export interface RaceFx {
  sfx: (name: string, k: Kart | null) => void;
  banner: (text: string, col: string, t?: number) => void;
  shake: (n: number) => void;
}

export interface RaceOpts {
  track: BuiltTrack;
  mode: Mode;
  player: number;
  diff: number;
  /** Full grid as racer indexes, back row first. Defaults to the player at the back. */
  order?: number[];
}

export class Race {
  track: BuiltTrack;
  segs: Seg[];
  L: number;
  karts: Kart[] = [];
  player: Kart | null = null;
  focus: Kart;
  mode: Mode;
  diff: number;
  t = 0;
  countT = 4;
  phase: 'count' | 'race' | 'over' = 'count';
  overT = 0;
  hazards: Hazard[] = [];
  shots: Shot[] = [];
  parts: Particle[] = [];
  bestLap = Infinity;
  wrongWay = false;
  private histT = 0;
  private hist: number[] = [];

  constructor(
    o: RaceOpts,
    public fx: RaceFx,
  ) {
    this.track = o.track;
    this.segs = o.track.segs;
    this.L = o.track.length;
    this.mode = o.mode;
    this.diff = o.diff;
    for (const b of this.track.boxes) b.t = 0;
    if (o.mode === 'trial') {
      const k = new Kart(RACERS[o.player], 0, true);
      k.item = 'turbo';
      k.count = 3;
      this.karts.push(k);
      this.player = k;
    } else {
      const others = shuffle(RACERS.map((_, i) => i).filter((i) => i !== o.player));
      const grid = o.order ?? (o.mode === 'attract' ? shuffle(RACERS.map((_, i) => i)) : [o.player, ...others]);
      grid.forEach((ri, slot) => {
        const human = o.mode !== 'attract' && ri === o.player;
        const k = new Kart(RACERS[ri], slot, human);
        this.karts.push(k);
        if (human) this.player = k;
      });
    }
    // grid: two columns, front row first in array order reversed
    const n = this.karts.length;
    this.karts.forEach((k, i) => {
      const row = n - 1 - i;
      k.prog = -SEG * 1.2 - row * SEG * 1.15;
      k.x = n === 1 ? 0 : row % 2 ? 0.32 : -0.32;
      k.lane = k.x * 0.6;
      k.place = row + 1;
    });
    this.focus = this.player ?? this.karts[this.karts.length - 1];
  }

  segAt(prog: number): Seg {
    return this.segs[Math.floor(mod(prog, this.L) / SEG) % this.segs.length];
  }

  /** Track height under a point, for hills and jumps. */
  heightAt(prog: number) {
    const z = mod(prog, this.L);
    const s = this.segs[Math.floor(z / SEG) % this.segs.length];
    const f = (z % SEG) / SEG;
    return s.y1 + (s.y2 - s.y1) * f;
  }

  dz(a: number, b: number) {
    return mod(a - b + this.L / 2, this.L) - this.L / 2;
  }

  // ------------------------------------------------------------------ update
  update(dt: number, human: Input) {
    if (this.phase === 'count') {
      this.countT -= dt;
      const p = this.player;
      if (p) {
        if (human.gas && p.gasFirst < 0) p.gasFirst = this.countT;
        if (!human.gas) p.gasFirst = -1;
        p.speed = 0;
      }
      if (this.countT <= 0) this.go();
    } else this.t += dt;
    if (this.phase === 'over') this.overT += dt;

    for (const k of this.karts) {
      if (this.phase === 'count') {
        k.phaseAcc += dt * 4;
        k.phase = Math.floor(k.phaseAcc) % 2;
        continue;
      }
      const inp = k.human && !k.auto && !k.done ? human : this.ai(k, dt);
      k.input = inp;
      this.drive(k, inp, dt);
    }
    if (this.phase === 'count') return;
    this.boxesUpdate(dt);
    this.hazardsUpdate(dt);
    this.collide();
    this.rank();
    this.particlesUpdate(dt);
    this.wrongWayCheck(dt);
  }

  private go() {
    this.phase = 'race';
    this.t = 0;
    for (const k of this.karts) {
      if (k.human) {
        if (k.gasFirst > 0 && k.gasFirst <= 1.05) {
          k.boostT = 1.1;
          k.boostKind = 2;
          k.speed = k.top * 0.6;
          this.fx.sfx('turbo', k);
          this.fx.banner('ROCKET START!', '#ffe066', 1.4);
        } else if (k.gasFirst > 1.8) {
          k.stallT = 0.9;
          this.fx.sfx('stall', k);
        }
      } else if (Math.random() < 0.25 + this.diff * 0.2) {
        k.boostT = 0.9;
        k.boostKind = 1;
        k.speed = k.top * 0.4;
      }
    }
  }

  private drive(k: Kart, inp: Input, dt: number) {
    const seg = this.segAt(k.prog);
    k.boostT = Math.max(0, k.boostT - dt);
    k.shockT = Math.max(0, k.shockT - dt);
    k.shieldT = Math.max(0, k.shieldT - dt);
    k.starT = Math.max(0, k.starT - dt);
    k.stallT = Math.max(0, k.stallT - dt);
    k.bumpT = Math.max(0, k.bumpT - dt);
    k.hitT = Math.max(0, k.hitT - dt);
    let steer = inp.steer,
      gas = inp.gas,
      brake = inp.brake;
    if (k.spinT > 0) {
      k.spinT -= dt;
      k.spinYaw += dt * 12;
      if (k.spinT <= 0) k.spinYaw = 0;
      k.speed *= Math.exp(-2.6 * dt);
      k.drift = 0;
      k.charge = 0;
      steer = 0;
      gas = false;
      brake = false;
    }
    if (k.stallT > 0) gas = false;

    const sp = k.speed / REF;
    const grounded = k.grounded;
    let max = k.top * (k.human ? 1 : this.aiMul(k));
    const off = Math.abs(k.x) > 1 + KART_HW * 0.3;
    k.inPuddle = false;
    k.onConveyor = false;
    if (grounded) {
      for (const f of seg.feats) {
        if (k.x < f.x0 - KART_HW * 0.6 || k.x > f.x1 + KART_HW * 0.6) continue;
        if (f.kind === 'boost' || f.kind === 'rainbow') {
          if (k.boostT < 0.5) this.fx.sfx('boost', k);
          k.boostT = Math.max(k.boostT, (f.kind === 'rainbow' ? 1.1 : 0.9) * k.boostMul);
          k.boostKind = f.kind === 'rainbow' ? 3 : 1;
        } else if (f.kind === 'puddle') k.inPuddle = true;
        else if (f.kind === 'conveyor') k.onConveyor = true;
        else if (f.kind === 'jump' && f.head && k.speed > k.top * 0.4) {
          k.vy = 1500 + 900 * Math.min(1.2, sp);
          k.y = 1;
          k.hopT = 0;
          this.fx.sfx('jump', k);
        }
      }
    }
    if (k.inPuddle && k.starT <= 0) max *= 0.74;
    if (k.onConveyor) max *= 1.12;
    if (off && grounded && k.starT <= 0 && k.boostT <= 0) {
      max *= 0.46 + k.weight * 0.02;
      k.offT += dt;
    } else k.offT = 0;
    if (k.boostT > 0) max = Math.max(max, k.top * (1.27 + (k.boostMul - 1) * 0.25));
    if (k.starT > 0) max *= 1.14;
    if (k.shockT > 0) max *= 0.55;

    if (k.boostT > 0 && k.speed < max) k.speed = Math.min(max, k.speed + 18000 * dt);
    else if (gas && k.speed >= 0) {
      if (k.speed < max) k.speed = Math.min(max, k.speed + k.accel * dt * (1 - 0.55 * (k.speed / max)) * (k.onConveyor ? 1.5 : 1));
      else k.speed = Math.max(max, k.speed - (off ? 13000 : 4200) * dt);
    } else if (brake) {
      if (k.speed > 0) k.speed = Math.max(0, k.speed - 13000 * dt);
      else k.speed = Math.max(-2600, k.speed - 3200 * dt);
    } else {
      const c = (off ? 6000 : 2400) * dt;
      k.speed = Math.abs(k.speed) <= c ? 0 : k.speed - Math.sign(k.speed) * c;
      if (k.speed > max) k.speed = Math.max(max, k.speed - 4200 * dt);
    }
    if (gas && k.speed < 0) k.speed = Math.min(0, k.speed + 9000 * dt);

    // hop & drift
    const pressed = inp.drift && !k.driftPrev;
    k.driftPrev = inp.drift;
    if (pressed && grounded && k.hopT <= 0 && k.spinT <= 0 && k.speed > 0.3 * k.top) {
      k.hopT = 0.24;
      this.fx.sfx('hop', k);
    }
    if (k.hopT > 0) {
      k.hopT -= dt;
      if (!k.drift && inp.drift && Math.abs(steer) > 0.2 && k.hopT < 0.12) {
        k.drift = Math.sign(steer);
        k.charge = 0;
      }
    }
    if (k.drift) {
      if (!inp.drift || k.speed < 0.28 * k.top || k.spinT > 0) {
        if (k.charge >= 2.1) this.boost(k, 1.05, 2);
        else if (k.charge >= 0.95) this.boost(k, 0.55, 1);
        k.drift = 0;
        k.charge = 0;
      } else {
        const into = Math.max(0, steer * k.drift);
        k.charge += dt * (0.7 + 1.0 * into) * k.driftRate;
        if (off) k.charge = Math.max(0, k.charge - dt * 2);
        if (k.charge >= 0.95 && k.charge - dt * 2 < 0.95) this.fx.sfx('spark1', k);
        if (k.charge >= 2.1 && k.charge - dt * 2 < 2.1) this.fx.sfx('spark2', k);
      }
    }

    // steering
    const spF = Math.min(1, Math.abs(k.speed) / 5000);
    let target = steer * k.handling * spF * (k.speed < 0 ? -1 : 1);
    if (k.drift) target = (k.drift * 0.6 + steer * 0.68) * k.handling * 1.06 * clamp(k.speed / (k.top * 0.8), 0.35, 1);
    if (!grounded) target *= 0.45;
    k.vx += (target - k.vx) * Math.min(1, dt * (k.drift ? 6 : 11));
    k.x += k.vx * dt;
    k.x -= dt * 2 * sp * Math.abs(sp) * seg.curve * CENTRIF;
    k.steerVis += (clamp(steer, -1, 1) - k.steerVis) * Math.min(1, dt * 10);

    // walls and props
    if (Math.abs(k.x) > 2.1) {
      k.x = Math.sign(k.x) * 2.1;
      k.vx = -k.vx * 0.3;
      k.speed *= 0.96;
    }
    if (Math.abs(k.x) > 1.15 && k.bumpT <= 0) {
      for (const sg of [seg, this.segAt(k.prog + SEG)]) {
        for (const p of sg.props) {
          if (!p.solid) continue;
          if (Math.abs(k.x - p.x) < 0.1 + p.s * 0.09) {
            k.speed *= k.starT > 0 ? 0.8 : 0.3;
            k.vx = -Math.sign(p.x) * 1.4;
            k.x -= Math.sign(p.x) * 0.05;
            k.bumpT = 0.4;
            k.drift = 0;
            k.charge = 0;
            this.fx.sfx('bump', k);
            if (k === this.player) this.fx.shake(4);
            break;
          }
        }
      }
    }

    // vertical
    if (k.y > 0 || k.vy > 0) {
      k.vy -= GRAV * dt;
      k.y += k.vy * dt;
      if (k.y <= 0) {
        k.y = 0;
        k.vy = 0;
        this.fx.sfx('land', k);
        this.puff(k, 'dust', 6);
      }
    }

    k.prog += k.speed * dt;
    k.phaseAcc += (Math.abs(k.speed) * dt) / 650;
    k.phase = Math.floor(k.phaseAcc) % 2;
    this.lapCheck(k);
    this.emit(k, dt);

    // item use
    if (k.rollT > 0) {
      k.rollT -= dt;
      if (k.rollT <= 0) {
        k.item = k.rollItem;
        k.count = k.item === 'turbo' && k.place >= 4 ? 3 : 1;
        k.itemWait = rand(0.6, 2.4);
        if (k === this.player) this.fx.sfx('got', k);
      }
    }
    const use = inp.item && !k.itemPrev;
    k.itemPrev = inp.item;
    if (use && k.item && k.rollT <= 0 && k.spinT <= 0) this.useItem(k);
  }

  private boost(k: Kart, t: number, kind: number) {
    k.boostT = Math.max(k.boostT, t * k.boostMul);
    k.boostKind = kind;
    k.speed = Math.max(k.speed, k.top * 0.95);
    this.fx.sfx(kind === 2 ? 'turbo2' : 'turbo', k);
    if (k.def.exhaust === 'steam') this.puff(k, 'steam', 14);
  }

  private lapCheck(k: Kart) {
    const lap = Math.floor(k.prog / this.L);
    if (lap > k.lapMax && !k.done) {
      k.lapMax = lap;
      const lt = this.t - k.lapStart;
      k.lapTimes.push(lt);
      k.lapStart = this.t;
      if (k === this.player) this.bestLap = Math.min(this.bestLap, lt);
      if (lap >= LAPS) {
        k.finishT = this.t;
        if (k === this.player) {
          k.auto = true;
          this.phase = 'over';
          this.overT = 0;
          this.fx.sfx('finish', k);
        }
        if (this.mode === 'attract' && k === this.focus) k.auto = true;
      } else if (k === this.player) {
        if (lap === LAPS - 1) {
          this.fx.banner('FINAL LAP!', '#ff8ad8', 2);
          this.fx.sfx('final', k);
        } else {
          this.fx.banner(`LAP ${lap + 1}/${LAPS}`, '#ffe066', 1.5);
          this.fx.sfx('lap', k);
        }
      }
    }
  }

  // ------------------------------------------------------------------ AI
  aiMul(k: Kart) {
    const base = [0.885, 0.945, 0.99][this.diff] ?? 0.945;
    const ref = this.player && !this.player.done ? this.player : null;
    let rb = 1;
    if (ref && this.mode !== 'attract') {
      const d = (k.prog - ref.prog) / this.L;
      rb = d > 0 ? 1 - Math.min(0.09, d * 0.45) : 1 + Math.min(0.1, -d * 0.4);
    }
    return base * rb * k.pers;
  }

  private ai(k: Kart, dt: number): Input {
    const L = this.L;
    const zi = Math.floor(mod(k.prog, L) / SEG);
    const N = this.segs.length;
    const seg = this.segs[zi % N];
    let c = 0;
    for (let i = 8; i < 30; i++) c += this.segs[(zi + i) % N].curve;
    c /= 22;
    k.laneT -= dt;
    if (k.laneT <= 0) {
      k.laneT = rand(2, 5);
      k.lane = rand(-0.32, 0.32);
    }
    let target = clamp(c * 0.12, -0.55, 0.55) + k.lane * (1 - Math.min(1, Math.abs(c) / 4));
    // item boxes
    if (!k.item && k.rollT <= 0) {
      let best = 99;
      for (const b of this.track.boxes) {
        if (b.t > 0) continue;
        const d = mod(b.seg - zi, N);
        if (d > 4 && d < 34 && Math.abs(b.x - k.x) < Math.abs(best - k.x)) best = b.x;
      }
      if (best < 99) target = best;
    }
    // stay off slicks and give room to karts ahead
    for (const h of this.hazards) {
      const d = this.dz(h.prog, k.prog);
      if (d > 0 && d < 2600 && Math.abs(h.x - target) < 0.3) target = h.x + (h.x > 0 ? -0.38 : 0.38);
    }
    for (const o of this.karts) {
      if (o === k) continue;
      const d = this.dz(o.prog, k.prog);
      if (d > 0 && d < 900 && o.speed < k.speed && Math.abs(o.x - k.x) < 0.3) target = o.x + (o.x > 0 ? -0.36 : 0.36);
    }
    target = clamp(target, -0.84, 0.84);
    const sp = k.speed / REF;
    const ff = (seg.curve * sp * Math.abs(sp) * 2 * CENTRIF) / k.handling;
    let steer = clamp((target - k.x) * 3.2 - k.vx * 0.22 + ff, -1, 1);
    // drift through long bends
    let drift = k.drift !== 0;
    const skill = [0.45, 0.7, 0.95][this.diff] ?? 0.7;
    if (!k.drift && Math.abs(seg.curve) >= 3 && Math.abs(c) >= 2.6 && k.speed > k.top * 0.7 && k.hopT <= 0 && Math.random() < skill * dt * 3) {
      drift = true;
      steer = Math.sign(seg.curve);
    }
    if (k.drift) {
      const want = k.charge < (skill > 0.8 ? 2.2 : 1.05);
      drift = want || Math.abs(c) > 1.6;
      if (Math.abs(seg.curve) < 1.2 && k.charge >= 0.95) drift = false;
      if (Math.abs(seg.curve) < 0.4) drift = false;
      if (Math.sign(seg.curve) !== k.drift && Math.abs(seg.curve) > 1) drift = false;
    }
    // items
    let item = false;
    if (k.item && k.rollT <= 0) {
      k.itemWait -= dt;
      if (k.itemWait <= 0) item = this.aiWantsItem(k, zi);
    }
    return { steer, gas: true, brake: false, drift, item };
  }

  private aiWantsItem(k: Kart, zi: number): boolean {
    const ahead = this.karts.filter((o) => o !== k && this.dz(o.prog, k.prog) > 0 && this.dz(o.prog, k.prog) < 9000);
    const behind = this.karts.filter((o) => o !== k && this.dz(o.prog, k.prog) < 0 && this.dz(o.prog, k.prog) > -2500);
    const curve = Math.abs(this.segs[zi % this.segs.length].curve);
    const wait = k.itemWait < -6;
    switch (k.item) {
      case 'slick':
        return behind.length > 0 || wait;
      case 'pod':
        return ahead.some((o) => Math.abs(o.x - k.x) < 0.22 && this.dz(o.prog, k.prog) < 5000) || wait;
      case 'bleach':
        return k.place > 1 || wait;
      case 'turbo':
        return (curve < 1.5 && Math.abs(k.x) < 0.8) || wait;
      case 'shock':
        return ahead.length + behind.length >= 1 || wait;
      default:
        return true;
    }
  }

  // ------------------------------------------------------------------ items
  private pick(place: number): ItemId {
    const w = ODDS[clamp(place - 1, 0, 5)];
    const tot = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot;
    for (let i = 0; i < w.length; i++) {
      r -= w[i];
      if (r < 0) return ITEMS[i];
    }
    return 'pod';
  }

  giveItem(k: Kart, id: ItemId) {
    k.item = id;
    k.rollT = 0;
    k.count = id === 'turbo' ? 3 : 1;
  }

  private boxesUpdate(dt: number) {
    if (this.mode === 'trial') return;
    for (const b of this.track.boxes) {
      if (b.t > 0) {
        b.t -= dt;
        continue;
      }
      const bz = b.seg * SEG + SEG / 2;
      for (const k of this.karts) {
        if (Math.abs(this.dz(k.prog, bz)) < 150 && Math.abs(k.x - b.x) < 0.17 && k.y < 260) {
          b.t = 1.8;
          for (let i = 0; i < 10; i++) this.parts.push({ prog: bz, x: b.x, y: 120, vz: k.speed * 0.8, vx: rand(-0.8, 0.8), vy: rand(300, 900), t: 0, life: rand(0.4, 0.7), kind: 'bit', size: 2 });
          if (!k.item && k.rollT <= 0) {
            k.rollT = 1.15;
            k.rollItem = this.pick(k.place);
            if (k === this.player) this.fx.sfx('box', k);
          } else if (k === this.player) this.fx.sfx('pop', k);
          break;
        }
      }
    }
  }

  private useItem(k: Kart) {
    const it = k.item!;
    k.count--;
    if (k.count <= 0) k.item = null;
    switch (it) {
      case 'slick':
        this.hazards.push({ prog: k.prog - 280, x: k.x, t: 28, owner: k });
        this.fx.sfx('drop', k);
        break;
      case 'pod':
        this.shots.push({ kind: 'pod', prog: k.prog + 200, x: k.x, vx: 0, speed: Math.max(0, k.speed) + 7500, t: 3.2, owner: k, target: null });
        this.fx.sfx('throw', k);
        break;
      case 'bleach': {
        const target = this.karts.find((o) => o.place === k.place - 1 && !o.done) ?? null;
        this.shots.push({ kind: 'bleach', prog: k.prog + 200, x: k.x, vx: 0, speed: Math.max(k.speed + 5000, 17500), t: 8, owner: k, target });
        this.fx.sfx('throw', k);
        break;
      }
      case 'turbo':
        this.boost(k, 1.25, 3);
        break;
      case 'shock':
        this.fx.sfx('shock', k);
        for (const o of this.karts) {
          if (o === k) continue;
          const d = this.dz(o.prog, k.prog);
          if (d > -2200 && d < 9500) this.hit(o, 'shock', k);
        }
        break;
      case 'shield':
        k.shieldT = 14;
        this.fx.sfx('shield', k);
        break;
      case 'star':
        k.starT = 7;
        k.boostT = Math.max(k.boostT, 0.6);
        k.boostKind = 3;
        this.fx.sfx('star', k);
        break;
    }
  }

  hit(k: Kart, kind: 'spin' | 'shock', by: Kart | null) {
    if (k.starT > 0 || k.done) return;
    if (k.shieldT > 0) {
      k.shieldT = 0;
      this.fx.sfx('shieldpop', k);
      this.puff(k, 'foam', 10);
      return;
    }
    k.drift = 0;
    k.charge = 0;
    k.hitT = 0.6;
    if (kind === 'shock') {
      k.shockT = 1.6;
      k.speed *= 0.7;
      if (k.grounded) k.vy = 700;
      this.puff(k, 'zap', 10);
    } else {
      k.spinT = 1.25;
      k.spinYaw = 0;
      k.speed *= 0.65;
      this.puff(k, 'splash', 12);
    }
    if (k === this.player) {
      this.fx.sfx(kind === 'shock' ? 'zapped' : 'spin', k);
      this.fx.shake(kind === 'shock' ? 5 : 7);
    } else if (by === this.player) {
      this.fx.sfx('hitother', by);
      this.fx.banner(kind === 'shock' ? 'ZAP!' : 'SPLAT!', '#7dff8a', 0.8);
    }
  }

  private hazardsUpdate(dt: number) {
    for (const h of this.hazards) {
      h.t -= dt;
      for (const k of this.karts) {
        if (!k.grounded) continue;
        if (Math.abs(this.dz(k.prog, h.prog)) < 130 && Math.abs(k.x - h.x) < 0.17) {
          if (k.starT > 0) {
            h.t = 0;
            continue;
          }
          this.hit(k, 'spin', h.owner);
          h.t = 0;
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.t > 0);
    for (const s of this.shots) {
      s.t -= dt;
      if (s.kind === 'bleach' && s.target) {
        const d = this.dz(s.target.prog, s.prog);
        const want = d > -200 ? s.target.x : s.x;
        s.vx += clamp((want - s.x) * 6 - s.vx * 2, -12, 12) * dt;
        if (d < -400) s.target = null;
      }
      s.x += s.vx * dt;
      s.x -= dt * 0.4 * this.segAt(s.prog).curve * 0.15;
      if (Math.abs(s.x) > 1.3) {
        s.x = Math.sign(s.x) * 1.3;
        s.vx = -s.vx;
      }
      s.prog += s.speed * dt;
      if (Math.random() < 0.5) this.parts.push({ prog: s.prog - 60, x: s.x, y: 60, vz: 0, vx: 0, vy: 80, t: 0, life: 0.4, kind: s.kind === 'pod' ? 'bubble' : 'suds', size: 2 });
      for (const k of this.karts) {
        if (k === s.owner && s.t > (s.kind === 'pod' ? 2.6 : 7.4)) continue;
        if (Math.abs(this.dz(k.prog, s.prog)) < 170 && Math.abs(k.x - s.x) < 0.2 && k.y < 300) {
          this.hit(k, 'spin', s.owner);
          s.t = 0;
          break;
        }
      }
      for (const h of this.hazards) {
        if (Math.abs(this.dz(h.prog, s.prog)) < 150 && Math.abs(h.x - s.x) < 0.18) {
          h.t = 0;
          s.t = 0;
        }
      }
    }
    this.shots = this.shots.filter((s) => s.t > 0);
  }

  private collide() {
    const ks = this.karts;
    for (let i = 0; i < ks.length; i++)
      for (let j = i + 1; j < ks.length; j++) {
        const a = ks[i],
          b = ks[j];
        const d = this.dz(a.prog, b.prog);
        const dx = a.x - b.x;
        if (Math.abs(d) > 170 || Math.abs(dx) > KART_HW * 2 || Math.abs(a.y - b.y) > 220) continue;
        if (a.starT > 0 && b.starT <= 0) this.hit(b, 'spin', a);
        if (b.starT > 0 && a.starT <= 0) this.hit(a, 'spin', b);
        const push = dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx);
        const ov = KART_HW * 2 - Math.abs(dx);
        const wa = a.weight,
          wb = b.weight;
        a.x += push * ov * (wb / (wa + wb));
        b.x -= push * ov * (wa / (wa + wb));
        a.vx += push * 1.6 * (wb / (wa + wb));
        b.vx -= push * 1.6 * (wa / (wa + wb));
        if (Math.abs(d) > 80) {
          const [rear, frontK] = d < 0 ? [a, b] : [b, a];
          if (rear.speed > frontK.speed) {
            frontK.speed = Math.min(frontK.top * 1.3, frontK.speed + (rear.speed - frontK.speed) * 0.3 * (rear.weight / frontK.weight));
            rear.speed = frontK.speed * 0.94;
          }
        }
        if ((a === this.player || b === this.player) && a.bumpT <= 0 && b.bumpT <= 0) {
          this.fx.sfx('bump', this.player);
          this.fx.shake(2);
        }
        a.bumpT = b.bumpT = Math.max(a.bumpT, 0.25);
      }
  }

  private rank() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.done && b.done) return a.finishT - b.finishT;
      if (a.done) return -1;
      if (b.done) return 1;
      return b.prog - a.prog;
    });
    sorted.forEach((k, i) => (k.place = i + 1));
  }

  /** Finishing order, with estimated times for anyone still driving. */
  results(): { k: Kart; time: number }[] {
    return [...this.karts]
      .map((k) => ({ k, time: k.done ? k.finishT : this.t + Math.max(0, LAPS * this.L - k.prog) / (k.top * 0.9) + k.slot * 0.01 }))
      .sort((a, b) => a.time - b.time);
  }

  private wrongWayCheck(dt: number) {
    const p = this.player;
    if (!p || p.done) {
      this.wrongWay = false;
      return;
    }
    this.histT += dt;
    if (this.histT > 0.25) {
      this.histT = 0;
      this.hist.push(p.prog);
      if (this.hist.length > 6) this.hist.shift();
    }
    p.backT = p.speed < -200 ? p.backT + dt : 0;
    this.wrongWay = this.hist.length >= 6 && this.hist[5] < this.hist[0] - 300 && p.backT > 0.6;
  }

  // ------------------------------------------------------------------ particles
  puff(k: Kart, kind: Part, n: number) {
    for (let i = 0; i < n; i++)
      this.parts.push({ prog: k.prog + rand(-60, 60), x: k.x + rand(-0.08, 0.08), y: rand(20, 120), vz: k.speed * 0.7, vx: rand(-0.6, 0.6), vy: rand(200, 700), t: 0, life: rand(0.35, 0.8), kind, size: rand(2, 4) });
  }

  private emit(k: Kart, dt: number) {
    if (Math.abs(this.dz(k.prog, this.focus.prog)) > 9000 || this.parts.length > 420) return;
    k.emitT -= dt;
    const rearX = (s: number) => k.x + s * 0.075;
    const add = (kind: Part, x: number, y: number, vy: number, life: number, size: number, vz = k.speed * 0.55, vx = rand(-0.25, 0.25)) =>
      this.parts.push({ prog: k.prog - 110, x, y, vz, vx, vy, t: 0, life, kind, size });
    if (k.emitT > 0) return;
    k.emitT = 0.045;
    if (k.drift && k.charge > 0.2) {
      const kind: Part = k.charge >= 2.1 ? 'spark2' : k.charge >= 0.95 ? 'spark' : 'spark0';
      for (const s of [-1, 1]) add(kind, rearX(s), 10, rand(150, 420), 0.22, 2, k.speed * 0.8, rand(-0.6, 0.6) - k.drift * 0.3);
      add('smoke', rearX(-k.drift), 6, 120, 0.4, 3);
    }
    if (k.speed > 1500 && k.grounded) {
      if (Math.abs(k.x) > 1.02) add(k.def.exhaust === 'lint' ? 'dust' : 'foam', rearX(Math.random() < 0.5 ? -1 : 1), 6, rand(200, 500), 0.4, 3);
      if (k.inPuddle) for (const s of [-1, 1]) add('splash', rearX(s), 6, rand(400, 800), 0.45, 2, k.speed * 0.6, s * rand(0.3, 0.8));
    }
    const ex = k.def.exhaust;
    const boosting = k.boostT > 0;
    if (Math.random() < (boosting ? 1 : k.input.gas ? 0.35 : 0.1)) {
      const kind: Part = ex === 'bubbles' ? 'bubble' : ex === 'steam' ? 'steam' : ex === 'lint' ? 'lint' : ex === 'suds' ? 'suds' : ex === 'splat' ? 'splat' : 'sparkle';
      add(kind, k.x + rand(-0.04, 0.04), rand(40, 70), rand(80, 260), boosting ? 0.6 : 0.45, boosting ? 3 : 2, k.speed * 0.5);
    }
    if (boosting && Math.random() < 0.6) add(k.boostKind === 3 ? 'rainbow' : 'spark2', k.x + rand(-0.04, 0.04), 50, rand(0, 100), 0.25, 3, k.speed * 0.7);
    if (k.starT > 0) add('rainbow', k.x + rand(-0.12, 0.12), rand(20, 200), rand(-100, 200), 0.4, 2, k.speed * 0.8);
    if (k.shockT > 0 && Math.random() < 0.5) add('zap', k.x + rand(-0.1, 0.1), rand(40, 220), 0, 0.15, 2, k.speed);
  }

  private particlesUpdate(dt: number) {
    for (const p of this.parts) {
      p.t += dt;
      p.prog += p.vz * dt;
      p.vz *= Math.exp(-3 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'bit' || p.kind === 'splash' || p.kind === 'spark' || p.kind === 'spark2' || p.kind === 'spark0') p.vy -= 2600 * dt;
      else p.vy *= Math.exp(-1.5 * dt);
      if (p.y < 0) {
        p.y = 0;
        p.vy = 0;
      }
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
  }
}
