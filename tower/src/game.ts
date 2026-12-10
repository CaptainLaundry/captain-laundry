import { canvas, ctx, drawText, flipX, INK, scaled } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { Art, BOSS_FIST, BOSS_H, BOSS_W, BossPose } from './art';
import { sound } from './audio';
import type { Input } from './input';
import { BonusKind, HazardKind, LiftDef, STAGES, StageDef } from './levels';
import { buildBackground, drawBelt, drawGirder, drawLadder, drawPit, Ladder, PAL, Plat, surf } from './scene';

export const W = 384;
export const H = 416;
const HUD = 28;

const GRAV = 500;
const JUMP_V = -170;
const WALK = 72;
const CLIMB = 48;
const MAX_FALL = 300;
/** Landing after dropping further than this is a knockout (one floor plus a jump is fine). */
const FALL_KILL = 96;
const PLUNGER_TIME = 8;
const HI_KEY = 'clt-hi';

type Mode = 'title' | 'how' | 'intro' | 'play' | 'pause' | 'dying' | 'clear' | 'finale' | 'ending' | 'over';

const HW: Record<HazardKind, number> = { bottle: 6, basket: 8, sock: 5, spark: 6 };
const HH: Record<HazardKind, number> = { bottle: 13, basket: 15, sock: 11, spark: 13 };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pad = (n: number, w = 6) => String(Math.max(0, Math.floor(n))).padStart(w, '0');

class Hero {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  dir: 1 | -1 = 1;
  state: 'ground' | 'air' | 'climb' = 'ground';
  plat: Plat | null = null;
  ladder: Ladder | null = null;
  peak = 0;
  anim = 0;
  moving = false;
  jumpId = 0;
  credits = 0;
  plungerT = 0;
  stepT = 0;
}

interface Hazard {
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  state: 'air' | 'roll' | 'ladder' | 'climb';
  plat: Plat | null;
  ladder: Ladder | null;
  lastLadder: Ladder | null;
  rot: number;
  age: number;
  jumped: number;
  dead: boolean;
  turnT: number;
  squash: number;
}

interface Lift {
  def: LiftDef;
  rafts: Plat[];
}

interface Pickup {
  kind: 'plunger' | BonusKind;
  x: number;
  y: number;
  taken: boolean;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  t: number;
  col: string;
}

interface Boss {
  x: number;
  y: number;
  pose: BossPose;
  throwT: number;
  windup: number;
  side: -1 | 1;
  holding: HazardKind | null;
  rageT: number;
  vy: number;
  leaving: number;
  sx: number;
  sy: number;
}

export class Game {
  mode: Mode = 'title';
  buf = canvas(W, H);
  g = ctx(this.buf);
  t = 0;
  modeT = 0;
  score = 0;
  hi = 0;
  lives = 3;
  round = 1;
  stage = 0;
  bonus = 5000;
  bonusT = 0;
  next1up = 10000;
  newHi = false;
  god = false;
  /** Debug: The Agitator stops throwing so routes can be tested without hazards. */
  calm = false;
  titleIdx = 0;
  menuIdx = 0;
  taps: { x: number; y: number }[] = [];
  shakeT = 0;
  hero = new Hero();
  hz: Hazard[] = [];
  pickups: Pickup[] = [];
  switches: { x: number; y: number; on: boolean }[] = [];
  popups: Popup[] = [];
  poofs: { x: number; y: number; t: number }[] = [];
  smoke: { x: number; y: number; t: number; vx: number }[] = [];
  boss!: Boss;
  def!: StageDef;
  plats: Plat[] = [];
  ladders: Ladder[] = [];
  lifts: Lift[] = [];
  bg: HTMLCanvasElement | null = null;
  flipT = 0;
  pipT = 3;
  pipSay = 0;
  pipPos = { x: 0, y: 0 };
  pipFrom = { x: 0, y: 0 };
  tally = false;
  tallyDone = 0;
  deathKind: 'hit' | 'fall' | 'time' = 'hit';
  private titleBg: HTMLCanvasElement | null = null;
  private endBg: HTMLCanvasElement | null = null;
  private bgCache = new Map<number, HTMLCanvasElement>();
  onLeave: (url: string) => void = (url) => (location.href = url);

  constructor(
    public art: Art,
    public input: Input,
    public debug = false,
  ) {
    try {
      this.hi = Number(localStorage.getItem(HI_KEY)) || 0;
    } catch {
      this.hi = 0;
    }
    sound.startMusic('title');
    if (debug)
      window.addEventListener('keydown', (e) => {
        if (this.mode !== 'play') return;
        if (e.code === 'KeyN') this.debugClear();
        if (e.code === 'KeyG') this.god = !this.god;
        if (e.code === 'KeyK') this.die('hit');
        if (e.code === 'KeyU') this.hero.plungerT = PLUNGER_TIME;
        if (e.code === 'KeyC') {
          this.calm = !this.calm;
          this.hz = [];
        }
      });
  }

  // ======================================================================
  // difficulty
  // ======================================================================
  get mul() {
    return 1 + 0.12 * (this.round - 1) + 0.05 * this.stage;
  }
  get throwEvery() {
    return Math.max(1.1, this.def.throwEvery - 0.3 * (this.round - 1) - 0.1 * this.stage);
  }
  get ladderChance() {
    return Math.min(0.55, 0.2 + 0.1 * (this.round - 1) + 0.03 * this.stage);
  }
  get sparkMax() {
    return Math.min(6, this.def.sparkMax + this.round - 1);
  }
  get bonusStart() {
    return Math.min(8000, 5000 + 1000 * (this.round - 1));
  }

  sfx(n: string) {
    sound.play(n);
  }

  addScore(n: number, x?: number, y?: number, col = '#ffffff') {
    this.score += n;
    if (x !== undefined && y !== undefined) this.popups.push({ x, y, text: String(n), t: 0, col });
    if (this.score >= this.next1up) {
      this.next1up += 20000;
      this.lives++;
      this.sfx('oneup');
      this.popups.push({ x: this.hero.x, y: this.hero.y - 44, text: '1UP!', t: 0, col: '#7dff8a' });
    }
    if (this.score > this.hi) {
      this.hi = this.score;
      this.newHi = true;
    }
  }

  saveHi() {
    try {
      localStorage.setItem(HI_KEY, String(this.hi));
    } catch {
      /* storage blocked: the high score lasts this session only */
    }
  }

  // ======================================================================
  // game flow
  // ======================================================================
  newGame(stage = 0, round = 1) {
    this.score = 0;
    this.lives = 3;
    this.round = round;
    this.next1up = 10000;
    this.newHi = false;
    this.startStage(stage);
  }

  startStage(i: number) {
    this.stage = i;
    this.bonus = this.bonusStart;
    this.loadStage();
    this.mode = 'intro';
    this.modeT = 0;
    sound.startMusic(this.def.music);
  }

  loadStage() {
    const def = (this.def = STAGES[this.stage]);
    this.plats = def.plats.map((p) => ({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1, belt: p.belt ?? 0, flip: p.flip ?? 0, roll: p.roll ?? 0, py: p.y0 }));
    this.ladders = def.ladders.map((l) => {
      const at = (y: number) => {
        let best: Plat | null = null;
        for (const p of this.plats) if (l.x >= p.x0 && l.x <= p.x1 && (!best || Math.abs(surf(p, l.x) - y) < Math.abs(surf(best, l.x) - y))) best = p;
        return best ? surf(best, l.x) : y;
      };
      return { x: l.x, top: at(l.top), bottom: at(l.bottom) };
    });
    this.lifts = (def.lifts ?? []).map((d) => {
      const rafts: Plat[] = [];
      for (let k = 0; k < d.count; k++) {
        const y = d.from + ((d.to - d.from) * k) / d.count;
        rafts.push({ x0: d.x - d.w / 2, x1: d.x + d.w / 2, y0: y, y1: y, belt: 0, flip: 0, roll: 0, raft: true, py: y });
      }
      return { def: d, rafts };
    });
    let bg = this.bgCache.get(this.stage);
    if (!bg) {
      bg = buildBackground(def, this.plats, this.ladders, W, H, this.stage * 17 + 3);
      this.bgCache.set(this.stage, bg);
    }
    this.bg = bg;
    this.resetActors();
  }

  /** Put everything back at the start of the current stage (after a lost life too). */
  resetActors() {
    const def = this.def;
    for (let i = 0; i < this.plats.length; i++) this.plats[i].belt = def.plats[i].belt ?? 0;
    const h = (this.hero = new Hero());
    h.x = def.start.x;
    h.y = def.start.y;
    h.plat = this.platAt(h.x, h.y, 4);
    this.hz = [];
    this.popups = [];
    this.poofs = [];
    this.smoke = [];
    this.pickups = [...def.powerups.map((p) => ({ kind: 'plunger' as const, x: p.x, y: p.y, taken: false })), ...def.bonuses.map((b) => ({ kind: b.kind, x: b.x, y: b.y, taken: false }))];
    this.switches = (def.switches ?? []).map((s) => ({ ...s, on: false }));
    this.boss = { x: def.boss.x, y: def.boss.y, pose: 'idle', throwT: 1.2, windup: 0, side: -1, holding: null, rageT: 0, vy: 0, leaving: 0, sx: def.boss.x, sy: def.boss.y };
    this.pipPos = { ...def.pip };
    for (const s of def.sparks) this.spawnSpark(s.x, s.y, 0, 0);
    this.bonusT = 0;
    this.flipT = 0;
    this.tally = false;
    this.tallyDone = 0;
  }

  toTitle() {
    this.mode = 'title';
    this.titleIdx = 0;
    sound.startMusic('title');
  }

  die(kind: 'hit' | 'fall' | 'time') {
    if (this.mode !== 'play') return;
    if (this.god && kind !== 'time') return;
    this.deathKind = kind;
    this.mode = 'dying';
    this.modeT = 0;
    sound.stopMusic();
    this.sfx(kind === 'fall' ? 'fall' : 'die');
    this.shakeT = 0.25;
  }

  afterDeath() {
    this.lives--;
    if (this.lives > 0) {
      this.bonus = this.bonusStart;
      this.resetActors();
      this.mode = 'intro';
      this.modeT = 0.9;
      sound.startMusic(this.def.music);
    } else {
      this.mode = 'over';
      this.modeT = 0;
      this.menuIdx = 0;
      this.saveHi();
      this.sfx('gameover');
    }
  }

  stageClear() {
    this.mode = this.def.switches ? 'finale' : 'clear';
    this.modeT = 0;
    this.hero.plungerT = 0;
    this.hz.forEach((h) => (h.dead = true));
    this.hz.forEach((h) => this.poofs.push({ x: h.x, y: h.y - 6, t: 0 }));
    this.hz = [];
    sound.stopMusic();
    if (this.mode === 'finale') {
      this.sfx('shutdown');
      this.boss.pose = 'off';
      this.boss.holding = null;
      this.shakeT = 1.2;
    } else this.sfx('clear');
    this.pipFrom = { ...this.pipPos };
  }

  debugClear() {
    if (this.def.switches) this.switches.forEach((s) => (s.on = true));
    this.stageClear();
  }

  // ======================================================================
  // main update
  // ======================================================================
  update(dt: number) {
    this.input.poll();
    this.t += dt;
    this.modeT += dt;
    if (this.shakeT > 0) this.shakeT -= dt;
    switch (this.mode) {
      case 'title':
        this.updTitle();
        break;
      case 'how':
        if (this.input.confirm() || this.input.pressed('pause') || this.taps.length) {
          this.sfx('select');
          this.mode = 'title';
        }
        break;
      case 'intro':
        this.updFx(dt);
        if (this.modeT > 2.6 || (this.modeT > 0.8 && this.input.confirm())) {
          this.mode = 'play';
          this.modeT = 0;
        }
        break;
      case 'play':
        if (this.input.pressed('pause') || this.input.pressed('start')) {
          this.mode = 'pause';
          this.menuIdx = 0;
          sound.stopMusic();
          this.sfx('pause');
          break;
        }
        this.updPlay(dt);
        break;
      case 'pause':
        this.updPause();
        break;
      case 'dying':
        this.updFx(dt);
        if (this.modeT > 2.4) this.afterDeath();
        break;
      case 'clear':
        this.updClear(dt);
        break;
      case 'finale':
        this.updFinale(dt);
        break;
      case 'ending':
        this.updMenu2(['next', 'title']);
        break;
      case 'over':
        this.updMenu2(['retry', 'title']);
        break;
    }
    this.taps.length = 0;
  }

  private menuNav(idx: number, n: number) {
    if (this.input.pressed('up')) {
      this.sfx('cursor');
      return (idx + n - 1) % n;
    }
    if (this.input.pressed('down')) {
      this.sfx('cursor');
      return (idx + 1) % n;
    }
    return idx;
  }

  private tapRow(x0: number, y0: number, w: number, h: number, n: number): number {
    for (const tp of this.taps) for (let i = 0; i < n; i++) if (tp.x >= x0 && tp.x <= x0 + w && tp.y >= y0 + i * h && tp.y < y0 + (i + 1) * h) return i;
    return -1;
  }

  static TITLE_OPTS = ['START GAME', 'HOW TO PLAY', 'SURVIVOR GAME', 'QUEST GAME'];
  static TITLE_Y = 262;

  updTitle() {
    const n = Game.TITLE_OPTS.length;
    this.titleIdx = this.menuNav(this.titleIdx, n);
    const tapped = this.tapRow(118, Game.TITLE_Y - 4, 164, 16, n);
    if (tapped >= 0) this.titleIdx = tapped;
    if (this.input.confirm() || tapped >= 0) {
      this.sfx('select');
      if (this.titleIdx === 0) this.newGame();
      else if (this.titleIdx === 1) this.mode = 'how';
      else if (this.titleIdx === 2) this.onLeave('../');
      else this.onLeave('../quest/');
    }
  }

  updPause() {
    if (this.input.pressed('pause')) return this.resume();
    this.menuIdx = this.menuNav(this.menuIdx, 3);
    const tapped = this.tapRow(120, 190, 150, 18, 3);
    if (tapped >= 0) this.menuIdx = tapped;
    if (this.input.confirm() || tapped >= 0) {
      if (this.menuIdx === 0) this.resume();
      else if (this.menuIdx === 1) {
        sound.unlock();
        sound.setMuted(!sound.muted);
        this.sfx('select');
      } else {
        this.saveHi();
        this.toTitle();
      }
    }
  }

  resume() {
    this.mode = 'play';
    sound.startMusic(this.hero.plungerT > 0 ? 'power' : this.def.music);
  }

  updMenu2(opts: ('next' | 'retry' | 'title')[]) {
    if (this.modeT < 0.8) return;
    this.menuIdx = this.menuNav(this.menuIdx, 2);
    const tapped = this.tapRow(110, 300, 170, 18, 2);
    if (tapped >= 0) this.menuIdx = tapped;
    if (this.input.confirm() || tapped >= 0) {
      this.sfx('select');
      const o = opts[this.menuIdx];
      if (o === 'next') {
        this.round++;
        this.startStage(0);
      } else if (o === 'retry') this.newGame();
      else this.toTitle();
    }
  }

  // ======================================================================
  // play
  // ======================================================================
  platAt(x: number, y: number, tol = 3): Plat | null {
    let best: Plat | null = null;
    let bd = tol + 1;
    for (const p of this.allPlats()) {
      if (x < p.x0 || x > p.x1) continue;
      const d = Math.abs(surf(p, x) - y);
      if (d <= tol && d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  *allPlats(): Generator<Plat> {
    yield* this.plats;
    for (const l of this.lifts) yield* l.rafts;
  }

  /** The platform a falling body lands on this frame, if any. */
  landing(x: number, prevY: number, y: number): Plat | null {
    let best: Plat | null = null;
    for (const p of this.allPlats()) {
      if (x < p.x0 || x > p.x1) continue;
      const s = surf(p, x);
      const ps = p.raft ? p.py : s;
      if (prevY <= ps + 1.5 && y >= s - 0.01 && (!best || s < surf(best, x))) best = p;
    }
    return best;
  }

  updPlay(dt: number) {
    const def = this.def;
    // bonus timer
    this.bonusT += dt;
    if (this.bonusT >= 2) {
      this.bonusT -= 2;
      this.bonus = Math.max(0, this.bonus - 100);
      if (this.bonus <= 1000 && this.bonus > 0) this.sfx('hurry');
      if (this.bonus === 0) return this.die('time');
    }
    // conveyor reversals
    if (this.plats.some((p) => p.flip)) {
      this.flipT += dt;
      for (const p of this.plats)
        if (p.flip && this.flipT >= p.flip) {
          p.belt = -p.belt;
          this.flipT = 0;
          this.sfx('tick');
        }
    }
    this.updLifts(dt);
    this.updHero(dt);
    if (this.mode !== 'play') return;
    if (!this.calm) this.updBoss(dt);
    this.updHazards(dt);
    this.updFx(dt);
    // Pip calls for help now and then
    this.pipT -= dt;
    if (this.pipT <= 0) {
      this.pipT = rand(4, 7);
      this.pipSay = 1.3;
      this.sfx('mew');
    }
    if (this.pipSay > 0) this.pipSay -= dt;
    this.checkHits();
    if (this.mode !== 'play') return;
    // pickups
    const h = this.hero;
    for (const p of this.pickups) {
      if (p.taken) continue;
      const py = p.kind === 'plunger' ? p.y - 22 : p.y - 8;
      if (Math.abs(p.x - h.x) < 11 && py > h.y - 30 && py < h.y + 4) {
        p.taken = true;
        if (p.kind === 'plunger') {
          h.plungerT = PLUNGER_TIME;
          this.sfx('power');
          sound.startMusic('power');
          this.popups.push({ x: p.x, y: py - 8, text: 'SUPER PLUNGER!', t: 0, col: '#ffe066' });
        } else {
          const pts = p.kind === 'sock' ? 300 : p.kind === 'quarter' ? 500 : 800;
          this.addScore(pts, p.x, py - 6, '#7dff8a');
          this.sfx('item');
        }
      }
    }
    // switches
    if (h.state === 'ground')
      for (const s of this.switches)
        if (!s.on && Math.abs(h.x - s.x) < 11 && Math.abs(h.y - s.y) < 3) {
          s.on = true;
          this.sfx('switch');
          this.addScore(500, s.x, s.y - 20, '#7dff8a');
          this.shakeT = 0.2;
          this.boss.rageT = 1;
          if (this.switches.every((q) => q.on)) return this.stageClear();
        }
    // goal
    const gl = def.goal;
    if (gl && h.state === 'ground' && h.x >= gl.x0 && h.x <= gl.x1 && Math.abs(h.y - gl.y) < 2) this.stageClear();
  }

  updLifts(dt: number) {
    for (const l of this.lifts) {
      const d = l.def;
      const span = Math.abs(d.to - d.from);
      for (const r of l.rafts) {
        r.py = r.y0;
        let y = r.y0 + d.speed * this.mul * dt;
        const popped = d.speed < 0 ? y < d.to : y > d.to;
        if (popped) {
          y += d.speed < 0 ? span : -span;
          r.py = y;
          if (this.hero.plat === r) {
            this.hero.state = 'air';
            this.hero.plat = null;
            this.hero.vy = 0;
            this.hero.peak = this.hero.y;
          }
          if (d.speed < 0) {
            this.poofs.push({ x: d.x, y: d.to - 4, t: 0 });
            this.sfx('pop');
          }
        }
        r.y0 = r.y1 = y;
      }
    }
  }

  updHero(dt: number) {
    const h = this.hero;
    const inp = this.input;
    const dx = inp.dx(),
      dy = inp.dy();
    if (h.plungerT > 0) {
      h.plungerT -= dt;
      if (h.plungerT <= 0) {
        h.plungerT = 0;
        sound.startMusic(this.def.music);
      } else if (Math.floor(this.t * 5) !== Math.floor((this.t - dt) * 5)) this.sfx('swing');
    }
    h.moving = false;
    if (h.state === 'ground') {
      const p = h.plat;
      if (dy !== 0) {
        const l = this.ladders.find((l) => Math.abs(h.x - l.x) <= 6 && (dy < 0 ? Math.abs(h.y - l.bottom) <= 4 : Math.abs(h.y - l.top) <= 4));
        if (l && h.plungerT > 0) {
          if (!this.popups.some((q) => q.text === 'NO CLIMBING!')) this.popups.push({ x: h.x, y: h.y - 56, text: 'NO CLIMBING!', t: 0, col: '#ff8a7a' });
        } else if (l) {
          h.state = 'climb';
          h.ladder = l;
          h.x = l.x;
          h.plat = null;
          return;
        }
      }
      if (inp.pressed('jump')) {
        h.state = 'air';
        h.vy = JUMP_V;
        h.vx = dx * WALK + (p?.belt ?? 0);
        if (dx) h.dir = dx as 1 | -1;
        h.jumpId++;
        h.credits = 0;
        h.peak = h.y;
        h.plat = null;
        this.sfx('jump');
        return;
      }
      if (dx) h.dir = dx as 1 | -1;
      h.vx = dx * WALK;
      h.x += (h.vx + (p?.belt ?? 0)) * dt;
      h.x = Math.max(6, Math.min(W - 6, h.x));
      if (dx) {
        h.moving = true;
        h.anim += dt;
        h.stepT -= dt;
        if (h.stepT <= 0) {
          h.stepT = 0.17;
          this.sfx('step');
        }
      }
      if (p && h.x >= p.x0 && h.x <= p.x1) h.y = surf(p, h.x);
      else {
        const np = this.platAt(h.x, h.y, 4);
        if (np) {
          h.plat = np;
          h.y = surf(np, h.x);
        } else {
          h.state = 'air';
          h.plat = null;
          h.vy = 0;
          h.vx = (h.vx + (p?.belt ?? 0)) * 0.6;
          h.peak = h.y;
        }
      }
    } else if (h.state === 'climb') {
      const l = h.ladder!;
      if (dy) {
        h.y += dy * CLIMB * dt;
        h.moving = true;
        h.anim += dt;
        this.sfx('climb');
      }
      if (h.y <= l.top) {
        h.y = l.top;
        const p = this.platAt(h.x, h.y, 3);
        if (p) {
          h.state = 'ground';
          h.plat = p;
          h.ladder = null;
        }
      } else if (h.y >= l.bottom) {
        h.y = l.bottom;
        const p = this.platAt(h.x, h.y, 3);
        if (p) {
          h.state = 'ground';
          h.plat = p;
          h.ladder = null;
        }
      }
    } else {
      const prevY = h.y;
      h.vy = Math.min(MAX_FALL, h.vy + GRAV * dt);
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < 6 || h.x > W - 6) {
        h.x = Math.max(6, Math.min(W - 6, h.x));
        h.vx = 0;
      }
      h.peak = Math.min(h.peak, h.y);
      if (h.vy > 0) {
        const p = this.landing(h.x, prevY, h.y);
        if (p) {
          h.y = surf(p, h.x);
          h.state = 'ground';
          h.plat = p;
          h.vx = 0;
          const fell = h.y - h.peak;
          if (fell > FALL_KILL) return this.die('fall');
          if (fell > 6) this.sfx('land');
        }
      }
      if (h.y > H + 12) return this.die('fall');
    }
  }

  updBoss(dt: number) {
    const b = this.boss;
    if (b.rageT > 0) {
      b.rageT -= dt;
      b.pose = 'rage';
      if (Math.floor(b.rageT * 4) !== Math.floor((b.rageT + dt) * 4)) {
        this.sfx('stomp');
        this.shakeT = Math.max(this.shakeT, 0.12);
      }
      if (b.rageT <= 0) b.pose = 'idle';
      return;
    }
    if (b.windup > 0) {
      b.windup -= dt;
      if (b.windup <= 0) {
        this.throwHazard();
        b.pose = 'idle';
        b.holding = null;
        b.throwT = this.throwEvery * rand(0.75, 1.25);
      }
      return;
    }
    b.throwT -= dt;
    if (b.throwT <= 0) {
      if (Math.random() < 0.12) {
        b.rageT = 1;
        b.throwT = 0.6;
        return;
      }
      const ws = this.def.throws;
      let r = Math.random() * ws.reduce((a, w) => a + w.w, 0);
      let kind = ws[0].kind;
      for (const w of ws) {
        r -= w.w;
        if (r <= 0) {
          kind = w.kind;
          break;
        }
      }
      b.side = this.def.side === 0 ? (Math.random() < 0.5 ? -1 : 1) : this.def.side;
      b.holding = kind;
      b.windup = 0.5;
      b.pose = b.side < 0 ? 'throwL' : 'throwR';
    }
  }

  bossFist(): [number, number] {
    const b = this.boss;
    const f = b.side < 0 ? BOSS_FIST.L : BOSS_FIST.R;
    return [b.x - BOSS_W / 2 + f[0], b.y - BOSS_H + 1 + f[1]];
  }

  throwHazard() {
    const b = this.boss;
    const kind = b.holding ?? 'bottle';
    const [fx, fy] = this.bossFist();
    const toss = this.def.toss;
    const sp = kind === 'sock' ? 1 : this.mul;
    this.hz.push(this.makeHazard(kind, fx, fy + HH[kind] / 2, b.side * Math.abs(toss.vx) * sp, toss.vy, b.side));
    this.sfx('throw');
  }

  makeHazard(kind: HazardKind, x: number, y: number, vx: number, vy: number, dir: number): Hazard {
    return { kind, x, y, vx, vy, dir, state: 'air', plat: null, ladder: null, lastLadder: null, rot: 0, age: 0, jumped: -1, dead: false, turnT: rand(1, 2.5), squash: 0 };
  }

  spawnSpark(x: number, y: number, vx: number, vy: number) {
    const s = this.makeHazard('spark', x, y, vx, vy, vx >= 0 ? 1 : -1);
    if (vy === 0) {
      const p = this.platAt(x, y, 4);
      if (p) {
        s.state = 'roll';
        s.plat = p;
      }
    }
    this.hz.push(s);
  }

  rollSpeed(k: HazardKind) {
    return (k === 'bottle' ? 66 : k === 'basket' ? 56 : 28) * this.mul;
  }

  updHazards(dt: number) {
    const hero = this.hero;
    const sparks = this.hz.filter((h) => h.kind === 'spark').length;
    let newSparks = 0;
    for (const z of this.hz) {
      z.age += dt;
      if (z.squash > 0) z.squash -= dt;
      if (z.kind === 'sock') {
        const prevY = z.y;
        z.vy = Math.min(MAX_FALL, z.vy + GRAV * dt);
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        if (z.vy > 0) {
          const p = this.landing(z.x, prevY, z.y);
          if (p) {
            z.y = surf(p, z.x);
            z.vy = -rand(165, 195);
            z.squash = 0.09;
          }
        }
        if (z.x < -16 || z.x > W + 16) z.dead = true;
      } else if (z.state === 'air') {
        const prevY = z.y;
        z.vy = Math.min(MAX_FALL, z.vy + GRAV * dt);
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        z.rot += dt * 8 * Math.sign(z.vx || z.dir);
        if (z.x < 6 || z.x > W - 6) {
          z.x = Math.max(6, Math.min(W - 6, z.x));
          z.vx = -z.vx;
          z.dir = -z.dir;
        }
        if (z.vy > 0) {
          const p = this.landing(z.x, prevY, z.y);
          if (p) {
            z.y = surf(p, z.x);
            z.state = 'roll';
            z.plat = p;
            z.vx = 0;
            z.vy = 0;
            if (p.y1 !== p.y0) z.dir = p.y1 > p.y0 ? 1 : -1;
            else if (p.roll) z.dir = p.roll;
          }
        }
      } else if (z.state === 'roll') {
        const p = z.plat!;
        const px = z.x;
        if (z.kind === 'spark') this.sparkThink(z, dt);
        else {
          const v = p.belt ? p.belt * 1.15 : z.dir * this.rollSpeed(z.kind);
          z.x += v * dt;
          z.rot += (v / 7) * dt;
        }
        if (z.kind === 'spark') {
          if (z.x < p.x0 + 4) {
            z.x = p.x0 + 4;
            z.dir = 1;
          } else if (z.x > p.x1 - 4) {
            z.x = p.x1 - 4;
            z.dir = -1;
          }
        } else if (z.x < 6 || z.x > W - 6) {
          z.x = Math.max(6, Math.min(W - 6, z.x));
          z.dir = -z.dir;
        }
        if (z.x < p.x0 || z.x > p.x1) {
          z.state = 'air';
          z.plat = null;
          z.vx = (z.x - px) / Math.max(dt, 1e-4);
          z.vy = 0;
        } else z.y = surf(p, z.x);
        // bottles sometimes drop down a ladder
        if (z.kind === 'bottle' && z.state === 'roll') {
          if (z.lastLadder && Math.abs(z.x - z.lastLadder.x) > 8) z.lastLadder = null;
          for (const l of this.ladders) {
            if (l === z.lastLadder || Math.abs(l.top - z.y) > 3) continue;
            if ((px - l.x) * (z.x - l.x) > 0 && Math.abs(z.x - l.x) > 0.5) continue;
            z.lastLadder = l;
            const below = hero.y > l.top + 8;
            if (Math.random() < this.ladderChance * (below ? 1.4 : 0.6)) {
              z.state = 'ladder';
              z.ladder = l;
              z.x = l.x;
              z.plat = null;
            }
            break;
          }
        }
      } else if (z.state === 'ladder') {
        const l = z.ladder!;
        z.y += 70 * this.mul * dt;
        if (z.y >= l.bottom) {
          z.y = l.bottom;
          const p = this.platAt(z.x, z.y, 3);
          if (p) {
            z.state = 'roll';
            z.plat = p;
            z.lastLadder = l;
            if (p.y1 !== p.y0) z.dir = p.y1 > p.y0 ? 1 : -1;
            else z.dir = -z.dir;
          } else z.state = 'air';
        }
      } else if (z.state === 'climb') {
        const l = z.ladder!;
        z.y += z.vy * dt;
        if (z.y <= l.top || z.y >= l.bottom) {
          z.y = z.y <= l.top ? l.top : l.bottom;
          const p = this.platAt(z.x, z.y, 3);
          z.state = p ? 'roll' : 'air';
          z.plat = p;
          z.lastLadder = l;
          z.vy = 0;
        }
      }
      // sinks swallow rolling laundry (and sometimes spit out a spark)
      if (z.kind !== 'spark' && z.kind !== 'sock')
        for (const s of this.def.sinks)
          if (z.x >= s.x0 && z.x <= s.x1 && z.y >= s.y0 && z.y <= s.y1 + 2) {
            z.dead = true;
            this.poofs.push({ x: z.x, y: z.y - 6, t: 0 });
            if (sparks + newSparks < this.sparkMax && Math.random() < 0.55) {
              newSparks++;
              const cx = (s.x0 + s.x1) / 2;
              const dir = cx > W / 2 ? -1 : 1;
              this.spawnSpark(cx, s.y0 - 2, dir * 50, -100);
              this.sfx('spark');
            }
          }
      if (z.y > H + 20) z.dead = true;
    }
    this.hz = this.hz.filter((z) => !z.dead);
  }

  sparkThink(z: Hazard, dt: number) {
    const hero = this.hero;
    z.turnT -= dt;
    if (z.turnT <= 0) {
      z.turnT = rand(1.2, 3);
      const near = Math.abs(hero.y - z.y) < 30;
      z.dir = near && Math.random() < 0.65 ? Math.sign(hero.x - z.x) || 1 : Math.random() < 0.5 ? -1 : 1;
    }
    const px = z.x;
    z.x += z.dir * this.rollSpeed('spark') * dt;
    z.rot += dt;
    if (z.lastLadder && Math.abs(z.x - z.lastLadder.x) > 8) z.lastLadder = null;
    for (const l of this.ladders) {
      if (l === z.lastLadder) continue;
      if ((px - l.x) * (z.x - l.x) > 0 && Math.abs(z.x - l.x) > 0.5) continue;
      const atBottom = Math.abs(z.y - l.bottom) < 3,
        atTop = Math.abs(z.y - l.top) < 3;
      if (!atBottom && !atTop) continue;
      z.lastLadder = l;
      const want = atBottom ? hero.y < z.y - 10 : hero.y > z.y + 10;
      if (Math.random() < (want ? 0.6 : 0.15)) {
        z.state = 'climb';
        z.ladder = l;
        z.x = l.x;
        z.plat = null;
        z.vy = (atBottom ? -24 : 24) * this.mul;
      }
      break;
    }
  }

  checkHits() {
    const h = this.hero;
    const hx0 = h.x - 5,
      hx1 = h.x + 5,
      hy0 = h.y - 24,
      hy1 = h.y - 2;
    const swing = h.plungerT > 0;
    for (const z of this.hz) {
      const hop = this.hop(z);
      const hw = HW[z.kind],
        hh = HH[z.kind];
      const zx0 = z.x - hw + 2,
        zx1 = z.x + hw - 2,
        zy0 = z.y - hh + 3 + hop,
        zy1 = z.y - 1 + hop;
      if (swing) {
        const up = zx1 > h.x - 10 && zx0 < h.x + 10 && zy1 > h.y - 52 && zy0 < h.y - 22;
        const fx0 = h.dir > 0 ? h.x + 2 : h.x - 32,
          fx1 = h.dir > 0 ? h.x + 32 : h.x - 2;
        const fwd = zx1 > fx0 && zx0 < fx1 && zy1 > h.y - 26 && zy0 < h.y - 2;
        if (up || fwd) {
          z.dead = true;
          this.poofs.push({ x: z.x, y: z.y - hh / 2, t: 0 });
          const pts = z.kind === 'spark' ? 500 : [300, 500, 800][Math.floor(Math.random() * 3)];
          this.addScore(pts, z.x, z.y - 22, '#ffe066');
          this.sfx('smash');
          continue;
        }
      }
      if (zx1 > hx0 && zx0 < hx1 && zy1 > hy0 && zy0 < hy1) return this.die('hit');
      // jumping over a hazard
      if (h.state === 'air' && z.jumped !== h.jumpId && Math.abs(z.x - h.x) < hw + 3 && zy0 >= h.y - 2 && zy0 - h.y < 38) {
        z.jumped = h.jumpId;
        h.credits++;
        const pts = h.credits === 1 ? 100 : h.credits === 2 ? 200 : 500;
        this.addScore(pts, h.x, h.y - 40, h.credits > 1 ? '#ffe066' : '#ffffff');
        this.sfx(h.credits > 1 ? 'combo' : 'score');
      }
    }
    this.hz = this.hz.filter((z) => !z.dead);
    const b = this.boss;
    if (hx1 > b.x - 24 && hx0 < b.x + 24 && hy1 > b.y - 62 && hy0 < b.y) this.die('hit');
  }

  hop(z: Hazard) {
    return z.kind === 'basket' && z.state === 'roll' ? -Math.round(Math.abs(Math.sin(z.age * 9)) * 5) : 0;
  }

  updFx(dt: number) {
    for (const p of this.popups) {
      p.t += dt;
      p.y -= dt * 14;
    }
    this.popups = this.popups.filter((p) => p.t < 1);
    for (const p of this.poofs) p.t += dt;
    this.poofs = this.poofs.filter((p) => p.t < 0.4);
    for (const s of this.smoke) {
      s.t += dt;
      s.y -= dt * 22;
      s.x += s.vx * dt;
    }
    this.smoke = this.smoke.filter((s) => s.t < 1.4);
  }

  updTally(dt: number) {
    if (!this.tally) return false;
    if (this.bonus > 0) {
      this.bonusT += dt;
      while (this.bonusT > 0.016 && this.bonus > 0) {
        this.bonusT -= 0.016;
        this.bonus -= 100;
        this.addScore(100);
        this.sfx('tick');
      }
      if (this.bonus <= 0) this.tallyDone = this.modeT;
      return false;
    }
    if (!this.tallyDone) this.tallyDone = this.modeT;
    return this.modeT - this.tallyDone > 1.1;
  }

  updClear(dt: number) {
    this.updFx(dt);
    const b = this.boss;
    const T = this.modeT;
    if (T > 1.2 && T < 2.2) {
      b.pose = 'rage';
      if (Math.floor(T * 4) !== Math.floor((T - dt) * 4)) {
        this.sfx('stomp');
        this.shakeT = 0.12;
      }
    }
    if (T >= 2.2 && !b.leaving) {
      b.leaving = T;
      b.sx = b.x;
      b.sy = b.y;
      b.pose = this.pipPos.x < b.x ? 'throwL' : 'throwR';
      b.side = this.pipPos.x < b.x ? -1 : 1;
    }
    if (b.leaving) {
      const k = Math.min(1, (T - b.leaving) / 0.7);
      const tx = this.pipPos.x - b.side * (BOSS_W / 2 - 11);
      if (k < 1) {
        b.x = b.sx + (tx - b.sx) * k;
        b.y = b.sy + (this.def.pip.y - b.sy) * k - Math.sin(k * Math.PI) * 50;
      } else {
        b.vy -= 900 * dt;
        b.y += b.vy * dt;
        const [fx, fy] = this.bossFist();
        this.pipPos = { x: fx, y: fy + 14 };
      }
    }
    if (T > 3.2) this.tally = true;
    if (this.updTally(dt)) {
      this.saveHi();
      this.startStage((this.stage + 1) % STAGES.length);
    }
  }

  updFinale(dt: number) {
    this.updFx(dt);
    const b = this.boss;
    const T = this.modeT;
    if (T < 1.6 && Math.random() < dt * 14) this.smoke.push({ x: b.x + rand(-28, 28), y: b.y - rand(30, 70), t: 0, vx: rand(-10, 10) });
    if (T >= 1.6) {
      b.vy += 600 * dt;
      b.y += b.vy * dt;
      if (!b.leaving) {
        b.leaving = T;
        this.sfx('fall');
      }
    }
    if (T >= 2.0) {
      const k = Math.min(1, (T - 2.0) / 1.1);
      const tx = this.hero.x + (this.hero.x < W - 30 ? 16 : -16),
        ty = this.hero.y;
      this.pipPos = { x: this.pipFrom.x + (tx - this.pipFrom.x) * k, y: this.pipFrom.y + (ty - this.pipFrom.y) * k - Math.sin(k * Math.PI) * 60 };
      if (k >= 1 && Math.floor(T * 2) !== Math.floor((T - dt) * 2)) this.sfx('mew');
    }
    if (T > 3.4) {
      if (!this.tally) {
        this.tally = true;
        this.sfx('clear');
      }
    }
    if (this.updTally(dt)) {
      this.saveHi();
      this.mode = 'ending';
      this.modeT = 0;
      this.menuIdx = 0;
      sound.startMusic('ending');
    }
  }

  // ======================================================================
  // drawing
  // ======================================================================
  text(s: string, x: number, y: number, col = '#ffffff', align: 'left' | 'center' | 'right' = 'left', size = 8) {
    drawText(this.g, s, x, y, col, size, align);
  }

  draw() {
    const g = this.g;
    g.save();
    if (this.shakeT > 0 && this.mode !== 'pause') g.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    switch (this.mode) {
      case 'title':
        this.drawTitle();
        break;
      case 'how':
        this.drawHow();
        break;
      case 'over':
        this.drawOver();
        break;
      case 'ending':
        this.drawEnding();
        break;
      default:
        this.drawWorld();
        this.drawHud();
        if (this.mode === 'intro') this.drawIntro();
        if (this.mode === 'pause') this.drawPause();
        if ((this.mode === 'clear' || this.mode === 'finale') && this.tally) this.drawTallyCard();
    }
    g.restore();
  }

  drawWorld() {
    const g = this.g;
    const A = this.art;
    g.drawImage(this.bg!, 0, 0);
    for (const p of this.plats) if (p.belt) drawBelt(g, p, this.mode === 'pause' ? 0 : this.t);
    if (this.def.pit) drawPit(g, this.def.pit.x0, this.def.pit.x1, H, this.t);
    for (const l of this.lifts) {
      const im = A.raft[l.def.tint];
      for (const r of l.rafts) g.drawImage(im, Math.round(r.x0 - 1), Math.round(r.y0 - 2));
    }
    for (const s of this.def.sinks) {
      if (s.art === 'dryer') g.drawImage(A.dryer[Math.floor(this.t * 6) % 2], s.x0 - 2, s.y1 - 39);
      else if (s.art === 'hamper') g.drawImage(A.hamper, Math.round((s.x0 + s.x1) / 2 - 22), s.y1 - 34);
      else g.drawImage(A.grate, s.x0, s.y1 - 6);
    }
    for (const s of this.switches) {
      g.drawImage(A.switches[s.on ? 1 : 0], s.x - 13, s.y - 14);
      if (!s.on) this.text('OFF', s.x, s.y - 26 - (Math.floor(this.t * 3) % 2), '#ffe066', 'center');
    }
    for (const p of this.pickups) {
      if (p.taken) continue;
      const bob = Math.round(Math.sin(this.t * 3 + p.x) * 2);
      if (p.kind === 'plunger') {
        const im = A.plunger.up;
        const r = 11 + Math.sin(this.t * 6) * 1.5;
        g.fillStyle = 'rgba(255,224,102,0.22)';
        g.beginPath();
        g.arc(p.x, p.y - 22 + bob, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,246,194,0.25)';
        g.beginPath();
        g.arc(p.x, p.y - 22 + bob, r * 0.6, 0, Math.PI * 2);
        g.fill();
        g.drawImage(im, p.x - 5, p.y - 34 + bob);
        if (Math.floor(this.t * 4) % 2) {
          g.fillStyle = '#ffffff';
          g.fillRect(p.x + 5, p.y - 36 + bob, 1, 5);
          g.fillRect(p.x + 3, p.y - 34 + bob, 5, 1);
        }
      } else {
        const im = A.bonus[p.kind];
        g.drawImage(im, Math.round(p.x - im.width / 2), Math.round(p.y - 8 - im.height / 2 + bob));
      }
    }
    this.drawPip();
    this.drawBoss();
    for (const z of this.hz) this.drawHazard(z);
    this.drawHero();
    for (const p of this.poofs) {
      const im = A.poof[Math.min(3, Math.floor(p.t * 10))];
      g.drawImage(im, Math.round(p.x - 12), Math.round(p.y - 12));
    }
    for (const s of this.smoke) {
      const r = 3 + s.t * 5;
      g.fillStyle = `rgba(150,155,170,${0.7 * (1 - s.t / 1.4)})`;
      g.fillRect(Math.round(s.x - r), Math.round(s.y - r), Math.round(r * 2), Math.round(r * 2));
    }
    for (const p of this.popups) this.text(p.text, p.x, p.y, p.col, 'center');
  }

  drawPip() {
    const g = this.g;
    const A = this.art;
    const happy = this.mode === 'clear' || this.mode === 'finale';
    const f = happy ? 2 : this.pipSay > 0 ? 2 : Math.floor(this.t * 2) % 2;
    const p = this.pipPos;
    if (this.mode === 'clear' && this.boss.leaving && this.boss.y < -40) return;
    g.drawImage(A.pip[f], Math.round(p.x - 10), Math.round(p.y - 17));
    if (this.pipSay > 0 && this.mode === 'play') {
      const right = p.x < W - 60;
      const bx = right ? p.x + 8 : p.x - 52;
      frame(g, bx, p.y - 38, 44, 16, '#ffffff', '#1c3488');
      drawText(g, 'HELP!', bx + 22, p.y - 34, '#be2730', 8, 'center', null);
    }
    if (happy && this.modeT < 2.2) {
      const hy = p.y - 26 - ((this.modeT * 20) % 12);
      g.drawImage(A.heart, Math.round(p.x - 4), Math.round(hy));
    }
    if (this.mode === 'finale' && this.modeT > 3.1) g.drawImage(A.heart, Math.round((p.x + this.hero.x) / 2 - 4), Math.round(p.y - 42 - Math.sin(this.t * 4) * 2));
  }

  drawBoss() {
    const g = this.g;
    const A = this.art;
    const b = this.boss;
    let im: HTMLCanvasElement;
    if (b.pose === 'off') im = A.boss.off;
    else if (b.pose === 'rage') im = A.boss.rage[Math.floor(this.t * 8) % 2];
    else if (b.pose === 'throwL') im = A.boss.throwL[Math.floor(this.t * 6) % 2];
    else if (b.pose === 'throwR') im = A.boss.throwR[Math.floor(this.t * 6) % 2];
    else im = A.boss.idle[Math.floor(this.t * 5) % 4];
    const x = Math.round(b.x - BOSS_W / 2),
      y = Math.round(b.y - BOSS_H + 1);
    if (this.mode === 'finale' && this.modeT < 1.6) g.drawImage(im, x + (Math.floor(this.t * 30) % 2 ? 1 : -1), y);
    else g.drawImage(im, x, y);
    if (b.holding) {
      const [fx, fy] = this.bossFist();
      const hi = this.hzImage(b.holding, 0);
      g.drawImage(hi, Math.round(fx - hi.width / 2), Math.round(fy - hi.height + 4));
    }
  }

  hzImage(kind: HazardKind, rot: number, dir = 1, squash = false): HTMLCanvasElement {
    const A = this.art;
    const k = ((Math.floor(rot) % 4) + 4) % 4;
    if (kind === 'bottle') return A.bottle[k];
    if (kind === 'basket') return A.basket[k];
    if (kind === 'sock') return A.sock[squash ? 1 : 0];
    return (dir < 0 ? A.spark.l : A.spark.r)[Math.floor(this.t * 8) % 4];
  }

  drawHazard(z: Hazard) {
    const im = this.hzImage(z.kind, z.rot, z.dir, z.squash > 0);
    const hop = this.hop(z);
    this.g.drawImage(im, Math.round(z.x - im.width / 2), Math.round(z.y - im.height + 1 + hop));
  }

  drawHero() {
    const g = this.g;
    const h = this.hero;
    const A = this.art.hero;
    const side = h.dir > 0 ? 'right' : 'left';
    const x = Math.round(h.x),
      y = Math.round(h.y);
    if (this.mode === 'dying') {
      const T = this.modeT;
      if (T < 1.5) {
        const spin = [A.idle.down[0], A.idle.right[0], A.idle.up[0], A.idle.left[0]];
        const im = T < 0.35 ? A.hit : spin[Math.floor(T * 12) % 4];
        g.drawImage(im, x - 16, y - 32);
      } else {
        g.save();
        g.translate(x, y - 6);
        g.rotate(h.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        g.drawImage(A.hit, -16, -26);
        g.restore();
        if (Math.floor(this.t * 4) % 2) this.text(this.deathKind === 'time' ? 'OUT OF TIME!' : 'OUCH!', x, y - 44, '#ffe066', 'center');
      }
      return;
    }
    if (this.mode === 'clear' || this.mode === 'finale') {
      g.drawImage(A.victory, x - 16, y - 32);
      return;
    }
    let im: HTMLCanvasElement;
    let plunger: (() => void) | null = null;
    if (h.state === 'climb') im = A.walk.up[h.moving ? Math.floor(h.anim * 8) % 4 : 1];
    else if (h.plungerT > 0) {
      const upPhase = Math.floor(this.t * 5) % 2 === 0;
      const blink = h.plungerT < 2 && Math.floor(this.t * 10) % 2 === 0;
      const P = this.art.plunger;
      if (upPhase) {
        im = h.dir > 0 ? A.victory : this.flippedVictory();
        plunger = () => !blink && g.drawImage(P.up, h.dir > 0 ? x + 2 : x - 13, y - 46);
      } else {
        im = A.attack[side];
        plunger = () => !blink && g.drawImage(P[side], h.dir > 0 ? x + 8 : x - 32, y - 19);
      }
    } else if (h.state === 'air') im = A.walk[side][0];
    else if (h.moving) im = A.walk[side][Math.floor(h.anim * 10) % 4];
    else im = A.idle[side][Math.floor(this.t * 1.5) % 2];
    g.drawImage(im, x - 16, y - 32);
    plunger?.();
  }

  private flipVic: HTMLCanvasElement | null = null;
  flippedVictory() {
    if (!this.flipVic) this.flipVic = flipX(this.art.hero.victory);
    return this.flipVic;
  }

  drawHud() {
    const g = this.g;
    const grad = g.createLinearGradient(0, 0, 0, HUD);
    grad.addColorStop(0, '#0d1330');
    grad.addColorStop(1, '#070a1a');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, HUD);
    g.fillStyle = '#1c3488';
    g.fillRect(0, HUD - 2, W, 1);
    g.fillStyle = INK;
    g.fillRect(0, HUD - 1, W, 1);
    this.text('SCORE', 8, 4, '#ff5a5a');
    this.text(pad(this.score), 8, 15);
    this.text('HI', 100, 4, '#ffe066');
    this.text(pad(this.hi), 100, 15);
    this.text('LIVES', 192, 4, '#9fc2ff');
    const n = Math.min(5, this.lives);
    for (let i = 0; i < n; i++) g.drawImage(this.art.life, 192 + i * 13, 13);
    if (this.lives > 5) this.text('+' + (this.lives - 5), 192 + 5 * 13, 15, '#9fc2ff');
    const low = this.bonus <= 1000;
    frame(g, 270, 2, 108, 24, '#0d1330', low ? '#ef4b4f' : '#3d66d1');
    this.text('BONUS', 280, 10, '#9fc2ff');
    this.text(pad(this.bonus, 4), 368, 10, low && Math.floor(this.t * 4) % 2 ? '#ef4b4f' : '#ffe066', 'right');
    if (this.mode === 'play' || this.mode === 'dying') this.text(`R${this.round} FLOOR ${this.stage + 1}`, 6, HUD + 4, '#8d97bf');
    if (this.hero.plungerT > 0 && this.mode === 'play') {
      const w = Math.round((this.hero.plungerT / PLUNGER_TIME) * 40);
      g.fillStyle = INK;
      g.fillRect(this.hero.x - 21, this.hero.y + 4, 42, 4);
      g.fillStyle = '#ffe066';
      g.fillRect(this.hero.x - 20, this.hero.y + 5, w, 2);
    }
  }

  drawIntro() {
    const g = this.g;
    const k = Math.min(1, this.modeT / 0.25);
    g.fillStyle = `rgba(5,8,25,${0.55 * k})`;
    g.fillRect(0, HUD, W, H - HUD);
    const def = this.def;
    frame(g, 24, 150, 336, 100, 'rgba(13,19,48,0.95)');
    this.text(`ROUND ${this.round}  -  FLOOR ${this.stage + 1}`, W / 2, 164, '#ffe066', 'center');
    this.text(def.name, W / 2, 184, '#ffffff', 'center', def.name.length * 16 <= 300 ? 16 : 8);
    this.text(def.hint, W / 2, 210, '#9fc2ff', 'center');
    if (this.modeT > 0.8 && Math.floor(this.t * 2) % 2) this.text(this.input.touchUsed ? 'TAP JUMP TO GO' : 'GET READY!', W / 2, 230, '#ffffff', 'center');
  }

  drawPause() {
    const g = this.g;
    g.fillStyle = 'rgba(5,8,25,0.6)';
    g.fillRect(0, HUD, W, H - HUD);
    frame(g, 96, 140, 192, 120);
    this.text('PAUSED', W / 2, 156, '#ffe066', 'center', 16);
    const opts = ['RESUME', `SOUND: ${sound.muted ? 'OFF' : 'ON'}`, 'QUIT TO TITLE'];
    opts.forEach((o, i) => this.text(o, 136, 194 + i * 18, i === this.menuIdx ? '#ffffff' : '#9aa3c8'));
    this.text('>', 124, 194 + this.menuIdx * 18, '#ffe066');
  }

  drawTallyCard() {
    const g = this.g;
    frame(g, 72, 170, 240, 64, 'rgba(13,19,48,0.95)');
    this.text(this.mode === 'finale' ? 'PIP IS SAFE!' : 'FLOOR CLEAR!', W / 2, 184, '#ffe066', 'center');
    this.text(`BONUS ${pad(this.bonus, 4)}`, W / 2, 204, '#ffffff', 'center');
    this.text(`SCORE ${pad(this.score)}`, W / 2, 218, '#9fc2ff', 'center');
  }

  // ---------------------------------------------------------------- title
  private buildTitle(bare = false): HTMLCanvasElement {
    const c = canvas(W, H);
    const g = ctx(c);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#070b24');
    sky.addColorStop(0.55, '#17256a');
    sky.addColorStop(1, '#2f4fae');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = i % 4 ? '#9fb0cc' : '#ffffff';
      g.fillRect((i * 97) % W, (i * 53) % 220, 1, 1);
    }
    g.fillStyle = '#fff6c2';
    g.beginPath();
    g.arc(330, 60, 16, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#17256a';
    g.beginPath();
    g.arc(337, 55, 14, 0, Math.PI * 2);
    g.fill();
    // city skyline
    g.fillStyle = '#0d1640';
    for (let x = 0; x < W; x += 22) {
      const h = 40 + ((x * 37) % 50);
      g.fillRect(x, 250 - h, 20, h + 200);
      g.fillStyle = '#f8d457';
      for (let wy = 256 - h; wy < 240; wy += 10) if ((x + wy) % 3 === 0) g.fillRect(x + 6, wy, 3, 4);
      g.fillStyle = '#0d1640';
    }
    // the tower: girders and ladders
    const pal = PAL.steel;
    const girders: Plat[] = [
      { x0: 0, y0: 236, x1: 384, y1: 228, belt: 0, flip: 0, roll: 0, py: 0 },
      { x0: 0, y0: 388, x1: 384, y1: 388, belt: 0, flip: 0, roll: 0, py: 0 },
    ];
    g.fillStyle = 'rgba(5,8,25,0.35)';
    g.fillRect(0, 236, W, 160);
    drawLadder(g, { x: 30, top: 235, bottom: 388 });
    drawLadder(g, { x: 352, top: 229, bottom: 388 });
    for (const p of girders) drawGirder(g, p, pal, 4);
    g.fillStyle = '#05081a';
    g.fillRect(0, 397, W, H - 397);
    if (bare) return c;
    const L1 = logo('CAPTAIN', 16, 2, '#fff6c2', '#f9d23a');
    const L2 = logo('LAUNDRY', 16, 2, '#fff6c2', '#f9d23a');
    g.drawImage(L1, Math.round(W / 2 - L1.width / 2), 12);
    g.drawImage(L2, Math.round(W / 2 - L2.width / 2), 50);
    const rx = W / 2 - 118,
      ry = 96;
    g.fillStyle = INK;
    g.fillRect(rx - 13, ry + 3, 262, 24);
    g.fillStyle = '#6c1320';
    g.fillRect(rx - 12, ry + 4, 14, 22);
    g.fillRect(rx + 234, ry + 4, 14, 22);
    g.fillStyle = INK;
    g.fillRect(rx - 1, ry - 1, 238, 26);
    const rg = g.createLinearGradient(0, ry, 0, ry + 24);
    rg.addColorStop(0, '#f06b55');
    rg.addColorStop(0.5, '#be2730');
    rg.addColorStop(1, '#981c29');
    g.fillStyle = rg;
    g.fillRect(rx, ry, 236, 24);
    g.fillStyle = '#ffd0c4';
    g.fillRect(rx, ry + 2, 236, 1);
    drawText(g, 'TOWER OF SUDS', W / 2, ry + 4, '#ffffff', 16, 'center');
    const A = this.art;
    g.drawImage(A.boss.throwL[0], 292 - BOSS_W / 2, 230 - BOSS_H);
    g.drawImage(A.bottle[1], 248 - 7, 235 - 13);
    g.drawImage(A.basket[0], 120, 238 - 18);
    g.drawImage(A.bottle[3], 186, 236 - 13);
    g.drawImage(A.pip[2], 64, 237 - 17);
    frame(g, 44, 192, 48, 16, '#ffffff', '#1c3488');
    drawText(g, 'HELP!', 68, 196, '#be2730', 8, 'center', null);
    const hero = scaled(A.hero.walk.right[0], 2);
    g.drawImage(hero, 24, 388 - hero.height + 2);
    g.drawImage(A.spark.l[0], 330, 388 - 17);
    return c;
  }

  private drawTitle() {
    const g = this.g;
    if (!this.titleBg) this.titleBg = this.buildTitle();
    g.drawImage(this.titleBg, 0, 0);
    const y0 = Game.TITLE_Y;
    frame(g, 108, y0 - 14, 184, 84, 'rgba(10,15,40,0.9)');
    Game.TITLE_OPTS.forEach((o, i) => this.text(o, 132, y0 + i * 16, i === this.titleIdx ? '#ffffff' : '#9aa3c8'));
    if (Math.floor(this.t * 3) % 3 !== 0) this.text('>', 120, y0 + this.titleIdx * 16, '#ffe066');
    this.text(`HI-SCORE ${pad(this.hi)}`, W / 2, 140, '#ffe066', 'center');
    this.text(this.input.touchUsed ? 'TAP TO CHOOSE' : 'ENTER TO START', W / 2, 158, Math.floor(this.t * 2) % 2 ? '#ffffff' : '#ffe066', 'center');
    this.text('CURBSIDE LAUNDRIES PRESENTS', W / 2, 403, '#cfe0ff', 'center');
  }

  private drawHow() {
    const g = this.g;
    const A = this.art;
    g.fillStyle = '#070a1a';
    g.fillRect(0, 0, W, H);
    this.text('HOW TO PLAY', W / 2, 12, '#ffe066', 'center', 16);
    const rows: [HTMLCanvasElement, string[]][] = [
      [A.pip[2], ['Climb the laundromat tower and', 'reach PIP at the top of floors 1-3.']],
      [A.bottle[0], ['THE AGITATOR hurls detergent,', 'baskets and sock balls. Jump them!']],
      [A.spark.r[0], ['Static lint sparks wander the', 'floors and climb ladders. Avoid!']],
      [A.plunger.up, ['SUPER PLUNGER: smash hazards for', 'points. No climbing while you swing.']],
      [A.switches[0], ['Floor 4: stomp all 4 OFF switches', 'to shut The Agitator down.']],
      [A.bonus.sock, ['Grab socks, quarters and pods for', 'points. Finish before BONUS runs out.']],
    ];
    rows.forEach(([im, lines], i) => {
      const y = 44 + i * 40;
      g.drawImage(im, Math.round(26 - im.width / 2), Math.round(y + 8 - im.height / 2));
      lines.forEach((l, k) => this.text(l, 48, y + k * 11, k ? '#c9d3ef' : '#ffffff'));
    });
    frame(g, 12, 288, 360, 98, '#0d1330', '#3d66d1');
    this.text('CONTROLS', W / 2, 296, '#9fc2ff', 'center');
    const ctl = [
      ['MOVE / CLIMB', 'ARROWS or WASD / D-PAD'],
      ['JUMP', 'SPACE, Z or X / JUMP'],
      ['PAUSE', 'ESC, P or ENTER / PAUSE'],
      ['SOUND', 'M / SOUND button'],
    ];
    ctl.forEach(([a, b], i) => {
      this.text(a, 24, 314 + i * 16, '#ffe066');
      this.text(b, 360, 314 + i * 16, '#ffffff', 'right');
    });
    if (Math.floor(this.t * 2) % 2) this.text(this.input.touchUsed ? 'TAP TO GO BACK' : 'PRESS ENTER', W / 2, 398, '#ffe066', 'center');
  }

  private drawOver() {
    const g = this.g;
    g.fillStyle = '#05060d';
    g.fillRect(0, 0, W, H);
    this.text('GAME OVER', W / 2, 70, '#ef4b4f', 'center', 16);
    this.text('Time for a rinse and a retry.', W / 2, 100, '#9aa3c8', 'center');
    const im = scaled(this.art.hero.hit, 2);
    g.drawImage(im, W / 2 - im.width / 2, 200 - im.height);
    this.text(`SCORE ${pad(this.score)}`, W / 2, 220, '#ffffff', 'center');
    this.text(`REACHED ROUND ${this.round} FLOOR ${this.stage + 1}`, W / 2, 238, '#9fc2ff', 'center');
    if (this.newHi && Math.floor(this.t * 3) % 2) this.text('NEW HIGH SCORE!', W / 2, 262, '#ffe066', 'center');
    else if (!this.newHi) this.text(`HI-SCORE ${pad(this.hi)}`, W / 2, 262, '#ffe066', 'center');
    this.drawMenu2(['TRY AGAIN', 'TITLE SCREEN']);
  }

  private drawEnding() {
    const g = this.g;
    if (!this.endBg) this.endBg = this.buildTitle(true);
    g.drawImage(this.endBg, 0, 0);
    g.fillStyle = 'rgba(5,8,25,0.5)';
    g.fillRect(0, 0, W, H);
    this.text('PIP IS SAFE!', W / 2, 40, '#ffe066', 'center', 16);
    this.text('The Agitator is unplugged', W / 2, 68, '#dfe8ff', 'center');
    this.text('and the tower smells fresh again.', W / 2, 80, '#dfe8ff', 'center');
    const hero = scaled(this.art.hero.victory, 3);
    g.drawImage(hero, W / 2 - hero.width / 2 - 20, 214 - hero.height);
    const pip = scaled(this.art.pip[2], 2);
    g.drawImage(pip, W / 2 + 34, 214 - pip.height);
    for (let i = 0; i < 8; i++) {
      const a = this.t * 1.5 + (i * Math.PI) / 4;
      g.fillStyle = i % 2 ? '#ffe066' : '#ffffff';
      g.fillRect(Math.round(W / 2 + Math.cos(a) * 90), Math.round(160 + Math.sin(a) * 50), 2, 2);
    }
    g.fillStyle = 'rgba(5,8,25,0.78)';
    g.fillRect(40, 224, W - 80, 58);
    this.text(`ROUND ${this.round} COMPLETE`, W / 2, 232, '#ffffff', 'center');
    this.text(`SCORE ${pad(this.score)}   HI ${pad(this.hi)}`, W / 2, 250, '#9fc2ff', 'center');
    this.text('The next round is faster. Ready?', W / 2, 272, '#c9d3ef', 'center');
    this.drawMenu2([`PLAY ROUND ${this.round + 1}`, 'TITLE SCREEN']);
  }

  private drawMenu2(opts: string[]) {
    frame(this.g, 100, 292, 184, 48);
    opts.forEach((o, i) => this.text(o, 128, 304 + i * 18, i === this.menuIdx ? '#ffffff' : '#9aa3c8'));
    this.text('>', 116, 304 + this.menuIdx * 18, '#ffe066');
  }
}
