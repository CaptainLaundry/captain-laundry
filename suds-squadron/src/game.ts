// Captain Laundry: Suds Squadron. A vertical-scrolling arcade shooter: Captain Laundry leaps off the
// detergent carrier and flies up the screen, blasting the dirty-laundry air force out of the sky with
// soap bubbles from his fists, corkscrews out of trouble with the Spin Cycle Roll, picks up Ironing
// Girl as a flying wingman and takes down the boss at the end of each of the six stages, then lands
// back on the carrier for the stage tally.
import { canvas, ctx, drawText, INK } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { FLAPS, ROLL_FRAMES } from './heroes';
import type { Art, BossArt, EnemyKind, PickKind } from './art';
import { engine, sound, Track } from './audio';
import type { Input } from './input';
import { CARRIER_H, DECK_BOW, DECK_SPOT, Scenery } from './scenery';
import { BossDef, PathKind, Pattern, STAGES, stageWaves, Wave } from './stages';

export const W = 240;
export const H = 320;
const TOP = 20;
const BOT = 14;
const HI_KEY = 'clss-hi';
const AUTO_KEY = 'clss-autofire';
const SPEED = 125;
const ROLL_T = 1.05;
const ROLL_TURNS = 2;
const ROLLS = 3;
const MAX_ROLLS = 5;
const START_LIVES = 3;
const MAX_LIVES = 6;
const LIFE_AT = [30000, 80000, 150000, 250000, 400000];
const START_Y = 250;
const PARK_Y = 236;

type Mode = 'title' | 'how' | 'takeoff' | 'play' | 'landing' | 'tally' | 'pause' | 'over' | 'win';
type ShotKind = 'bub' | 'heavy' | 'steam';
type Beh = 'path' | 'dive' | 'cruise' | 'rear';
type Path = (u: number) => [number, number];

interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  kind: ShotKind;
}
interface EShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'orb' | 'blob';
}
interface Squad {
  n: number;
  killed: number;
  gone: number;
  red: boolean;
}
interface Enemy {
  kind: EnemyKind | 'cruiser';
  beh: Beh;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  r: number;
  u: number;
  path: Path | null;
  dir: number;
  fireT: number;
  fireY: number;
  flash: number;
  squad: Squad | null;
  state: number;
  hold: number;
  x0: number;
  ty: number;
  score: number;
  entered: boolean;
  dead: boolean;
}
interface Gun {
  ang: number;
  burst: number;
}
interface Turret extends Gun {
  ox: number;
  oy: number;
  hp: number;
  fireT: number;
  flash: number;
  pat: Pattern;
  dead: boolean;
}
interface Boss extends Gun {
  def: BossDef;
  art: BossArt;
  x: number;
  y: number;
  t: number;
  hp: number;
  max: number;
  flash: number;
  turrets: Turret[];
  state: 'enter' | 'fight' | 'dying';
  dieT: number;
  patIdx: number;
  patT: number;
  fireT: number;
}
interface Wing {
  side: -1 | 1;
  x: number;
  y: number;
  vx: number;
  bank: number;
  state: 'join' | 'fly' | 'peel' | 'leave';
  t: number;
  fireT: number;
  puffT: number;
}
interface Pickup {
  kind: PickKind;
  x: number;
  y: number;
  t: number;
  x0: number;
}
interface Boom {
  x: number;
  y: number;
  t: number;
  big: boolean;
}
interface Bubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  r: number;
  col: string;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  col: string;
  t: number;
}
interface Callout {
  wing: boolean;
  a: string;
  b: string;
  col: string;
  t: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const pad = (n: number, w = 7) => String(Math.max(0, Math.floor(n))).padStart(w, '0');
const dirIdx = (dx: number, dy: number) => {
  const a = Math.atan2(dy, dx) - Math.PI / 2;
  return ((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16;
};

function makePath(kind: PathKind, side: -1 | 1, x: number, spd: number): Path {
  if (kind === 'snake') return (u) => [x + side * 48 * Math.sin(u * 2.1), -14 + 64 * spd * u];
  if (kind === 'cross') return (u) => [side < 0 ? -14 + 112 * spd * u : W + 14 - 112 * spd * u, x + 16 * Math.sin(u * 3) + 22 * u];
  const xe = side < 0 ? 46 : W - 46;
  const R = 42;
  const cx = xe + (side < 0 ? R : -R);
  const vy = 120 * spd;
  const y1 = 150;
  const t1 = (y1 + 14) / vy;
  const tc = (Math.PI * R) / vy;
  return (u) => {
    if (u < t1) return [xe, -14 + vy * u];
    if (u < t1 + tc) {
      const th = ((u - t1) / tc) * Math.PI;
      const a = side < 0 ? Math.PI - th : th;
      return [cx + R * Math.cos(a), y1 + R * Math.sin(a)];
    }
    return [xe + (side < 0 ? 2 * R : -2 * R), y1 - vy * (u - t1 - tc)];
  };
}

export class Game {
  buf = canvas(W, H);
  g = ctx(this.buf);
  mode: Mode = 'title';
  modeT = 0;
  t = 0;
  score = 0;
  hi = 0;
  newHi = false;
  lives = START_LIVES;
  stage = 1;
  nextLife = 0;
  // player
  px = W / 2;
  py = START_Y;
  vxS = 0;
  bank = 0;
  alt = 1;
  alive = true;
  deadT = 0;
  inv = 0;
  enterT = 0;
  rollT = -1;
  rolls = ROLLS;
  spread = 0;
  heavy = 0;
  fireCD = 0;
  muzzle = 0;
  powerT = 0;
  launched = false;
  trailT = 0;
  wings: Wing[] = [];
  pendingWings = 0;
  // world
  shots: Shot[] = [];
  eshots: EShot[] = [];
  enemies: Enemy[] = [];
  pickups: Pickup[] = [];
  booms: Boom[] = [];
  bubbles: Bubble[] = [];
  popups: Popup[] = [];
  rearWarn: { x: number; t: number }[] = [];
  callout: Callout | null = null;
  waves: Wave[] = [];
  waveIdx = 0;
  stageT = 0;
  boss: Boss | null = null;
  bossWarn = 0;
  landT = 0;
  spawned = 0;
  downed = 0;
  deaths = 0;
  shake = 0;
  bleachT = 0;
  tally = { pct: 0, acc: 0, noMiss: 0, roll: 0, total: 0, shown: 0, base: 0 };
  // ui and input
  resume: Mode = 'play';
  menuIdx = 0;
  menuRects: { x: number; y: number; w: number; h: number }[] = [];
  taps: { x: number; y: number }[] = [];
  dragX = 0;
  dragY = 0;
  mouse: { x: number; y: number } | null = null;
  touchHeld = false;
  touch = false;
  autoFire = true;
  auto = false;
  god = false;
  scenery: Scenery;
  private logoA = logo('SUDS', 8, 4, '#ffffff', '#a8f4f8');
  private logoB = logo('SQUADRON', 8, 3, '#ffffff', '#a8f4f8');

  constructor(
    public art: Art,
    public input: Input,
    public debug = false,
  ) {
    try {
      this.hi = Number(localStorage.getItem(HI_KEY)) || 0;
      this.autoFire = localStorage.getItem(AUTO_KEY) !== '0';
    } catch {
      this.hi = 0;
    }
    this.scenery = new Scenery(art.clouds, STAGES[0]);
    this.music('title');
    if (debug)
      window.addEventListener('keydown', (e) => {
        if (this.mode !== 'play') return;
        const kinds: PickKind[] = ['wing', 'spread', 'heavy', 'roll', 'bleach', 'life'];
        const d = Number(e.key);
        if (d >= 1 && d <= 6) this.pickups.push({ kind: kinds[d - 1], x: this.px, y: this.py - 60, t: 1, x0: this.px });
        if (e.code === 'KeyN') this.skipToBoss();
        if (e.code === 'KeyB') this.killBoss();
        if (e.code === 'KeyG') this.god = !this.god;
        if (e.code === 'KeyI') this.addWing();
        if (e.code === 'KeyL') this.playerHit();
        if (e.code === 'KeyO') this.auto = !this.auto;
        if (e.code === 'KeyT') this.startLanding();
      });
  }

  get def() {
    return STAGES[this.stage - 1];
  }
  get diff() {
    return 1 + (this.stage - 1) * 0.07;
  }
  get bspd() {
    return 76 + this.stage * 7;
  }
  get rolling() {
    return this.rollT >= 0;
  }
  get flying() {
    return this.mode === 'play' || this.mode === 'takeoff' || this.mode === 'landing' || this.mode === 'pause';
  }

  music(t: Track) {
    sound.startMusic(t);
  }

  dragBy(dx: number, dy: number) {
    this.dragX += dx;
    this.dragY += dy;
  }

  requestRoll() {
    this.input.tap('roll');
  }

  // ======================================================================
  // flow
  // ======================================================================
  setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.menuIdx = 0;
  }

  newGame(stage = 1) {
    this.score = 0;
    this.lives = START_LIVES;
    this.newHi = false;
    this.nextLife = 0;
    this.spread = 0;
    this.heavy = 0;
    this.rolls = ROLLS;
    this.wings = [];
    this.pendingWings = 0;
    this.startStage(stage);
  }

  startStage(n: number) {
    this.stage = n;
    this.scenery.setStage(this.def);
    this.art.boss(this.def.boss.kind);
    this.waves = stageWaves(n);
    this.waveIdx = 0;
    this.stageT = 0;
    this.shots = [];
    this.eshots = [];
    this.enemies = [];
    this.pickups = [];
    this.booms = [];
    this.bubbles = [];
    this.popups = [];
    this.rearWarn = [];
    this.callout = null;
    this.boss = null;
    this.bossWarn = 0;
    this.landT = 0;
    this.spawned = this.downed = this.deaths = 0;
    this.rolls = Math.max(this.rolls, ROLLS);
    this.rollT = -1;
    this.alive = true;
    this.inv = 0;
    this.enterT = 0;
    this.px = W / 2;
    this.py = START_Y;
    this.alt = 0;
    this.launched = false;
    this.bank = this.vxS = 0;
    this.wings = [];
    this.scenery.carrierY = START_Y - DECK_SPOT;
    this.setMode('takeoff');
    sound.play('takeoff');
    this.music(n % 2 ? 'stage' : 'stage2');
  }

  startLanding() {
    this.boss = null;
    this.enemies = [];
    this.eshots = [];
    this.rollT = -1;
    this.scenery.carrierY = -CARRIER_H - 30;
    this.pendingWings = Math.min(2, this.wings.filter((w) => w.state === 'fly' || w.state === 'join').length);
    for (const w of this.wings) if (w.state !== 'peel') w.state = 'leave';
    this.setMode('landing');
  }

  startTally() {
    const pct = this.spawned ? Math.round((this.downed / this.spawned) * 100) : 100;
    const acc = pct * 200;
    const noMiss = this.deaths === 0 ? 10000 : 0;
    const roll = this.rolls * 1000;
    this.tally = { pct, acc, noMiss, roll, total: acc + noMiss + roll, shown: 0, base: this.score };
    this.wings = [];
    this.shots = [];
    this.setMode('tally');
    sound.stopMusic();
    sound.play('fanfare');
  }

  finishTally() {
    this.tally.shown = this.tally.total;
    this.score = this.tally.base;
    this.addScore(this.tally.total);
    this.saveHi();
  }

  pause() {
    if (!this.flying || this.mode === 'pause') return;
    this.resume = this.mode;
    this.setMode('pause');
    sound.play('pause');
    sound.stopMusic();
  }

  unpause() {
    this.mode = this.resume;
    this.music(this.boss ? 'boss' : this.stage % 2 ? 'stage' : 'stage2');
  }

  hidden() {
    this.input.release();
    this.pause();
  }

  toTitle() {
    this.scenery.setStage(STAGES[0]);
    this.scenery.carrierY = null;
    this.setMode('title');
    this.music('title');
  }

  saveHi() {
    if (this.score > this.hi) {
      this.hi = this.score;
      this.newHi = true;
      try {
        localStorage.setItem(HI_KEY, String(this.hi));
      } catch {
        /* storage blocked */
      }
    }
  }

  gameOver() {
    this.saveHi();
    this.setMode('over');
    sound.stopMusic();
    sound.play('gameover');
  }

  addScore(n: number) {
    this.score += n;
    if (this.nextLife < LIFE_AT.length && this.score >= LIFE_AT[this.nextLife]) {
      this.nextLife++;
      if (this.lives < MAX_LIVES) {
        this.lives++;
        this.say('EXTRA LIFE!', `${LIFE_AT[this.nextLife - 1]} POINTS`, '#7dff8a');
        sound.play('oneup');
      }
    }
  }

  say(a: string, b: string, col: string, wing = false) {
    this.callout = { a, b, col, t: 0, wing };
  }

  // ======================================================================
  // update
  // ======================================================================
  update(dt: number) {
    this.t += dt;
    this.modeT += dt;
    this.input.poll();
    const taps = this.taps.splice(0);
    engine(this.alive && (this.mode === 'play' || this.mode === 'takeoff' || this.mode === 'landing') ? (this.mode === 'takeoff' ? 1 + this.alt : 1) : 0);
    if (this.mode !== 'pause') {
      this.scenery.update(dt);
      this.tickFx(dt);
    }
    switch (this.mode) {
      case 'title':
        this.menu(this.titleItems(), taps, [
          () => this.newGame(),
          () => this.setMode('how'),
          () => {
            this.autoFire = !this.autoFire;
            try {
              localStorage.setItem(AUTO_KEY, this.autoFire ? '1' : '0');
            } catch {
              /* storage blocked */
            }
          },
          () => (location.href = '../'),
        ]);
        break;
      case 'how':
        if (this.input.confirm() || this.input.pressed('pause') || taps.length) {
          sound.play('select');
          this.setMode('title');
        }
        break;
      case 'takeoff':
        this.takeoff(dt);
        break;
      case 'play':
        this.play(dt);
        break;
      case 'landing':
        this.landing(dt);
        break;
      case 'tally':
        this.tallyTick(dt, taps);
        break;
      case 'pause':
        this.menu(['RESUME', 'RESTART', 'QUIT'], taps, [() => this.unpause(), () => this.newGame(), () => this.toTitle()], true);
        break;
      case 'over':
        if (this.modeT > 1.2)
          this.menu(['CONTINUE', 'PLAY AGAIN', 'TITLE'], taps, [
            () => {
              const s = this.stage;
              this.newGame(s);
            },
            () => this.newGame(),
            () => this.toTitle(),
          ]);
        break;
      case 'win':
        if (this.modeT > 2) this.menu(['PLAY AGAIN', 'TITLE'], taps, [() => this.newGame(), () => this.toTitle()]);
        break;
    }
    this.dragX = this.dragY = 0;
  }

  titleItems() {
    return ['PLAY', 'HOW TO PLAY', `AUTO-FIRE: ${this.autoFire ? 'ON' : 'OFF'}`, 'MAIN MENU'];
  }

  menu(labels: string[], taps: { x: number; y: number }[], acts: (() => void)[], esc = false) {
    const n = labels.length;
    if (this.input.pressed('down')) {
      this.menuIdx = (this.menuIdx + 1) % n;
      sound.play('cursor');
    }
    if (this.input.pressed('up')) {
      this.menuIdx = (this.menuIdx + n - 1) % n;
      sound.play('cursor');
    }
    if (esc && this.input.pressed('pause')) {
      acts[0]();
      return;
    }
    for (const tp of taps) {
      const i = this.menuRects.findIndex((r) => tp.x >= r.x && tp.x <= r.x + r.w && tp.y >= r.y && tp.y <= r.y + r.h);
      if (i >= 0 && i < n) {
        this.menuIdx = i;
        sound.unlock();
        sound.play('select');
        acts[i]();
        return;
      }
    }
    if (this.input.confirm()) {
      sound.play('select');
      acts[this.menuIdx]();
    }
  }

  tickFx(dt: number) {
    if (this.shake > 0) this.shake -= dt;
    if (this.bleachT > 0) this.bleachT -= dt;
    if (this.muzzle > 0) this.muzzle -= dt;
    if (this.powerT > 0) this.powerT -= dt;
    for (const b of this.booms) b.t += dt;
    this.booms = this.booms.filter((b) => b.t < 0.5);
    for (const b of this.bubbles) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += (b.vy + this.scenery.speed) * dt;
      b.vx *= 1 - dt * 2;
      b.vy *= 1 - dt * 2;
    }
    this.bubbles = this.bubbles.filter((b) => b.t < b.life);
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 1);
    if (this.callout) {
      this.callout.t += dt;
      if (this.callout.t > (this.callout.wing ? 2.6 : 1.6)) this.callout = null;
    }
  }

  takeoff(dt: number) {
    const s = this.scenery;
    const k = Math.max(0, this.modeT - 0.7);
    if (s.carrierY !== null) {
      s.carrierY += 115 * k * dt;
      this.alt = clamp((s.carrierY + DECK_BOW - this.py + 6) / 46, 0, 1);
      if (s.carrierY > H) s.carrierY = null;
    } else this.alt = Math.min(1, this.alt + dt);
    if (!this.launched && this.alt > 0.05) {
      this.launched = true;
      this.suds(this.px, this.py + 14, 16);
      for (const gw of this.ghostWings()) this.suds(gw.x, gw.y + 14, 8);
    }
    if (this.input.pressed('pause')) this.pause();
    if (this.modeT > 3.3 && this.alt >= 1) {
      this.setMode('play');
      s.carrierY = null;
      for (let i = 0; i < this.pendingWings; i++) this.addWing(true);
      this.pendingWings = 0;
    }
  }

  landing(dt: number) {
    const s = this.scenery;
    const targetCY = PARK_Y - DECK_SPOT;
    if (s.carrierY !== null) s.carrierY += (targetCY - s.carrierY) * Math.min(1, dt * 1.5);
    this.updateWings(dt);
    this.updateShots(dt);
    const cy = (s.carrierY ?? targetCY) + DECK_SPOT;
    if (this.modeT < 2.6) {
      this.px += (W / 2 - this.px) * Math.min(1, dt * 2.5);
      this.py += (cy - 40 - this.py) * Math.min(1, dt * 2.5);
    } else {
      const k = clamp((this.modeT - 2.6) / 1.4, 0, 1);
      const was = this.alt;
      this.alt = 1 - k;
      this.px += (W / 2 - this.px) * Math.min(1, dt * 6);
      this.py += (cy - this.py) * Math.min(1, dt * 4);
      if (was > 0 && this.alt <= 0) {
        sound.play('land');
        this.suds(this.px, this.py + 14, 14);
      }
    }
    this.bankTowards(0, dt);
    if (this.input.pressed('pause')) this.pause();
    if (this.modeT > 4.6) this.startTally();
  }

  tallyTick(dt: number, taps: { x: number; y: number }[]) {
    const T = this.tally;
    if (this.modeT > 1 && T.shown < T.total) {
      const before = T.shown;
      T.shown = Math.min(T.total, T.shown + Math.max(200, T.total * 0.7) * dt);
      if (Math.floor(T.shown / 500) !== Math.floor(before / 500)) sound.play('tally');
      this.score = T.base + Math.floor(T.shown);
      if (T.shown >= T.total) this.finishTally();
    }
    const go = this.input.confirm() || taps.length > 0 || (this.auto && this.modeT > 3.5);
    if (go && this.modeT > 0.6) {
      if (T.shown < T.total) {
        this.finishTally();
        return;
      }
      sound.play('select');
      if (this.stage >= STAGES.length) {
        this.saveHi();
        this.setMode('win');
        this.music('win');
      } else this.startStage(this.stage + 1);
    }
  }

  // ----------------------------------------------------------------------
  // play
  // ----------------------------------------------------------------------
  play(dt: number) {
    if (this.input.pressed('pause')) {
      this.pause();
      return;
    }
    this.stageT += dt;
    while (this.waveIdx < this.waves.length && this.waves[this.waveIdx].t <= this.stageT) this.spawnWave(this.waves[this.waveIdx++]);
    const last = this.waves.length ? this.waves[this.waves.length - 1].t : 0;
    if (!this.boss && this.bossWarn <= 0 && this.landT <= 0 && this.waveIdx >= this.waves.length && (this.enemies.length === 0 || this.stageT > last + 10)) {
      this.bossWarn = 3;
      sound.play('warn');
      this.music('boss');
    }
    if (this.bossWarn > 0) {
      this.bossWarn -= dt;
      if (this.bossWarn <= 0) this.spawnBoss();
    }
    if (this.landT > 0) {
      this.landT -= dt;
      if (this.landT <= 0) {
        this.startLanding();
        return;
      }
    }
    this.updatePlayer(dt);
    this.updateWings(dt);
    this.updateShots(dt);
    this.updateEnemies(dt);
    if (this.boss) this.updateBoss(this.boss, dt);
    this.updateEShots(dt);
    this.updatePickups(dt);
    this.collide();
    for (const r of this.rearWarn) r.t -= dt;
    this.rearWarn = this.rearWarn.filter((r) => r.t > 0);
  }

  bankTowards(target: number, dt: number) {
    this.bank += (target - this.bank) * Math.min(1, dt * 10);
  }

  updatePlayer(dt: number) {
    if (this.inv > 0) this.inv -= dt;
    if (this.rollT >= 0) {
      this.rollT += dt;
      if (this.rollT >= ROLL_T) {
        this.rollT = -1;
        this.inv = Math.max(this.inv, 0.12);
      }
    }
    if (!this.alive) {
      this.deadT += dt;
      if (this.deadT > 1.8) {
        if (this.lives > 0) this.respawn();
        else if (this.deadT > 2.4) this.gameOver();
      }
      return;
    }
    const ox = this.px;
    if (this.enterT > 0) {
      this.enterT -= dt;
      this.py += (START_Y - this.py) * Math.min(1, dt * 5);
    } else {
      const a = this.auto ? this.autoAxis() : this.input.axis();
      let nx = this.px + a.x * SPEED * dt + this.dragX;
      let ny = this.py + a.y * SPEED * dt + this.dragY;
      if (this.mouse && !this.auto) {
        const dx = this.mouse.x - nx,
          dy = this.mouse.y - ny;
        const d = Math.hypot(dx, dy);
        if (d > 0.5) {
          const step = Math.min(d, 300 * dt);
          nx += (dx / d) * step;
          ny += (dy / d) * step;
        }
      }
      this.px = clamp(nx, 12, W - 12);
      this.py = clamp(ny, TOP + 16, H - BOT - 14);
    }
    this.vxS += ((this.px - ox) / dt - this.vxS) * Math.min(1, dt * 12);
    this.bankTowards(clamp(this.vxS / 65, -2, 2), dt);
    if (this.input.pressed('roll')) this.roll();
    this.trail(dt);
    this.fireCD -= dt;
    const firing = this.autoFire || this.touch || this.auto || this.input.held('fire') || this.mouse !== null || this.touchHeld;
    if (firing && !this.rolling && this.fireCD <= 0 && this.enterT <= 0) {
      this.fireCD = [0.11, 0.09, 0.075][this.heavy];
      this.shoot();
      this.muzzle = 0.05;
    }
  }

  /** A little suds trail streams from the hero's boots. */
  trail(dt: number) {
    this.trailT -= dt;
    if (this.trailT > 0 || this.enterT > 0) return;
    this.trailT = this.rolling ? 0.03 : 0.08;
    this.bubble(this.px + rand(-3, 3), this.py + 12 * (0.8 + 0.2 * this.alt), Math.random() < 0.5 ? '#ffffff' : '#a6e6f2', rand(-6, 6), rand(20, 40), 0.4);
  }

  roll() {
    if (!this.alive || this.rolling || this.rolls <= 0 || this.mode !== 'play') return;
    this.rollT = 0;
    this.rolls--;
    sound.play('roll');
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.bubble(this.px + Math.cos(a) * 8, this.py + Math.sin(a) * 12, i % 2 ? '#e8fbff' : '#a6e6f2', Math.cos(a) * 46, Math.sin(a) * 46, 0.5);
    }
  }

  respawn() {
    this.alive = true;
    this.px = W / 2;
    this.py = H + 24;
    this.enterT = 0.8;
    this.inv = 2.8;
    this.rollT = -1;
    this.rolls = Math.max(this.rolls, ROLLS);
    this.deadT = 0;
  }

  shoot() {
    const h = this.heavy;
    const kind: ShotKind = h > 0 ? 'heavy' : 'bub';
    const vy = h > 0 ? -340 : -300;
    const add = (x: number, ang: number, dmg: number) => this.shots.push({ x, y: this.py - 13, vx: Math.sin(ang) * -vy, vy: Math.cos(ang) * vy, dmg, kind });
    if (this.spread === 0) add(this.px, 0, [1.2, 1.6, 2][h]);
    else {
      const d = [1, 1.35, 1.7][h];
      const off = this.spread === 1 ? 5 : 4;
      add(this.px - off, 0, d);
      add(this.px + off, 0, d);
      if (this.spread === 2) {
        add(this.px - 9, -0.2, d * 0.8);
        add(this.px + 9, 0.2, d * 0.8);
      }
    }
    sound.play(h > 0 ? 'heavy' : 'shot');
  }

  addWing(rejoin = false) {
    const active = this.wings.filter((w) => w.state === 'fly' || w.state === 'join');
    if (active.length >= 2) return false;
    const side: -1 | 1 = active.some((w) => w.side === -1) ? 1 : -1;
    this.wings = this.wings.filter((w) => !(w.side === side && w.state === 'leave'));
    if (rejoin) this.wings.push({ side, x: clamp(this.px + side * 26, 6, W - 6), y: this.py + 5, vx: 0, bank: 0, state: 'fly', t: 1.2, fireT: 0.4, puffT: 0 });
    else this.wings.push({ side, x: this.px + side * 70, y: H + 30, vx: 0, bank: 0, state: 'join', t: 0, fireT: 0.4, puffT: 0 });
    if (!rejoin) {
      this.say('IRONING GIRL', side < 0 ? 'ON YOUR LEFT FLANK!' : 'ON YOUR RIGHT FLANK!', '#ff7a64', true);
      sound.play('wingman');
    }
    return true;
  }

  updateWings(dt: number) {
    for (const w of this.wings) {
      w.t += dt;
      const ox = w.x;
      const tx = clamp(this.px + w.side * 26, 6, W - 6),
        ty = this.py + 5;
      if (w.state === 'join') {
        const k = Math.min(1, dt * (2 + w.t * 4));
        w.x += (tx - w.x) * k;
        w.y += (ty - w.y) * k;
        if (w.t > 1.1) w.state = 'fly';
      } else if (w.state === 'fly') {
        const k = Math.min(1, dt * 9);
        w.x += (tx - w.x) * k;
        w.y += (ty - w.y) * k;
        if (this.mode === 'play' && this.alive && !this.rolling) {
          w.fireT -= dt;
          if (w.fireT <= 0) {
            w.fireT = 0.14;
            this.shots.push({ x: w.x, y: w.y - 10, vx: 0, vy: -360, dmg: 0.9, kind: 'steam' });
            sound.play('steam');
          }
        }
      } else if (w.state === 'peel') {
        w.vx += w.side * 90 * dt;
        w.x += w.vx * dt;
        w.y += 50 * dt;
        w.puffT -= dt;
        if (w.puffT <= 0) {
          w.puffT = 0.05;
          this.bubble(w.x, w.y + 6, '#8a8fa0', rand(-10, 10), rand(20, 40), 0.7);
        }
      } else {
        w.y -= 170 * dt;
        w.x += (tx - w.x) * Math.min(1, dt * 2);
      }
      if (w.state !== 'peel') {
        w.puffT -= dt;
        if (w.puffT <= 0) {
          w.puffT = 0.09;
          this.bubble(w.x + rand(-2, 2), w.y + 10, Math.random() < 0.5 ? '#ffffff' : '#ffc2ab', rand(-6, 6), rand(20, 40), 0.45);
        }
      }
      const v = (w.x - ox) / dt;
      w.vx = w.state === 'peel' ? w.vx : v;
      w.bank += (clamp(v / 65, -2, 2) - w.bank) * Math.min(1, dt * 10);
    }
    this.wings = this.wings.filter((w) => !(w.state === 'peel' && w.t > 1.8) && !(w.state === 'leave' && w.y < -30));
  }

  wingHit(w: Wing) {
    w.state = 'peel';
    w.t = 0;
    w.vx = w.side * 40;
    this.boom(w.x, w.y, false);
    sound.play('wingLost');
    this.popups.push({ x: w.x, y: w.y - 14, text: "SHE'S OK!", col: '#ff7a64', t: 0 });
  }

  updateShots(dt: number) {
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.shots = this.shots.filter((s) => s.y > -14 && s.x > -10 && s.x < W + 10);
  }

  // ----------------------------------------------------------------------
  // enemies
  // ----------------------------------------------------------------------
  newEnemy(kind: Enemy['kind'], beh: Beh, x: number, y: number, delay: number, squad: Squad | null = null, path: Path | null = null): Enemy {
    const big = kind === 'cruiser';
    const e: Enemy = {
      kind,
      beh,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: big ? 16 + this.stage * 4 : kind === 'stain' ? 1 : kind === 'red' ? 2.2 : 1.6,
      r: big ? 16 : 7,
      u: -delay,
      path,
      dir: 0,
      fireT: rand(0.8, 2.6),
      fireY: rand(40, 140),
      flash: 0,
      squad,
      state: 0,
      hold: 0,
      x0: x,
      ty: rand(54, 96),
      score: big ? 1500 : kind === 'stain' ? 100 : kind === 'red' ? 200 : 150,
      entered: false,
      dead: false,
    };
    this.enemies.push(e);
    this.spawned++;
    return e;
  }

  spawnWave(w: Wave) {
    const spd = this.diff;
    if (w.kind === 'dive') {
      for (let i = 0; i < w.n; i++) this.newEnemy('stain', 'dive', clamp(w.x + (i - (w.n - 1) / 2) * 24, 14, W - 14), -14, i * 0.38);
    } else if (w.kind === 'snake' || w.kind === 'hook' || w.kind === 'cross' || w.kind === 'red') {
      const red = w.kind === 'red';
      const sq: Squad = { n: w.n, killed: 0, gone: 0, red };
      const path = makePath(red ? w.path : (w.kind as PathKind), w.side, w.path === 'cross' || w.kind === 'cross' ? clamp(w.x, 40, 130) : w.x, spd);
      for (let i = 0; i < w.n; i++) {
        const [x, y] = path(0);
        this.newEnemy(red ? 'red' : 'cling', 'path', x, y, i * 0.3, sq, path);
      }
    } else if (w.kind === 'cruiser') {
      for (let i = 0; i < w.n; i++) {
        const x = w.n === 1 ? w.x : i === 0 ? 64 : W - 64;
        const e = this.newEnemy('cruiser', 'cruise', x, -24, i * 1.2);
        e.fireT = 1.2;
      }
    } else if (w.kind === 'rear') {
      for (let i = 0; i < w.n; i++) {
        const x = clamp(w.x + (i - (w.n - 1) / 2) * 30, 16, W - 16);
        this.rearWarn.push({ x, t: 1 + i * 0.25 });
        this.newEnemy('cling', 'rear', x, H + 16, 1 + i * 0.25);
      }
    }
  }

  aim(x: number, y: number, n: number, spread: number, speed: number, kind: EShot['kind'] = 'orb') {
    if (this.eshots.length > 260) return;
    const base = Math.atan2(this.py - y, this.px - x);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * spread;
      this.eshots.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: kind === 'blob' ? 4.5 : 3, kind });
    }
  }

  ring(x: number, y: number, n: number, speed: number, off: number) {
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      this.eshots.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 3, kind: 'orb' });
    }
  }

  /** Fires one volley of a pattern and returns the wait until the next one. */
  firePattern(p: Pattern, x: number, y: number, gun: Gun): number {
    if (this.eshots.length > 260 || !this.alive) return 0.5;
    const sp = this.bspd;
    const m = 1 - 0.04 * (this.stage - 1);
    switch (p) {
      case 'aim':
        this.aim(x, y, 1, 0, sp * 1.15);
        return 1.1 * m;
      case 'aim3':
        this.aim(x, y, 3, 0.24, sp);
        return 1.6 * m;
      case 'aim5':
        this.aim(x, y, 5, 0.2, sp);
        return 2 * m;
      case 'ring':
        this.ring(x, y, 9 + this.stage, sp * 0.72, gun.ang);
        gun.ang += 0.27;
        return 2.3 * m;
      case 'spiral':
        for (let k = 0; k < 2; k++) {
          const a = gun.ang + k * Math.PI;
          this.eshots.push({ x, y, vx: Math.cos(a) * sp * 0.8, vy: Math.sin(a) * sp * 0.8, r: 3, kind: 'orb' });
        }
        gun.ang += 0.33;
        if (++gun.burst >= 22) {
          gun.burst = 0;
          return 1.6 * m;
        }
        return 0.1;
      case 'rain':
        this.eshots.push({ x, y, vx: rand(-25, 25), vy: sp * 0.62, r: 4.5, kind: 'blob' });
        return 0.85 * m;
      case 'fan':
        for (let i = 0; i < 7; i++) {
          const a = Math.PI / 2 + (i - 3) * 0.17;
          this.eshots.push({ x, y, vx: Math.cos(a) * sp * 0.85, vy: Math.sin(a) * sp * 0.85, r: 3, kind: 'orb' });
        }
        return 1.9 * m;
    }
  }

  updateEnemies(dt: number) {
    const rate = 0.75 + 0.12 * this.stage;
    for (const e of this.enemies) {
      e.u += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.u < 0) continue;
      const ox = e.x,
        oy = e.y;
      if (e.beh === 'path' && e.path) {
        [e.x, e.y] = e.path(e.u);
      } else if (e.beh === 'dive') {
        if (e.state === 0) {
          e.vy = 92 * this.diff;
          e.state = 1;
        }
        if (e.y < this.py - 80) e.vx = clamp(e.vx + Math.sign(this.px - e.x) * 70 * dt, -50, 50);
        else e.vy += 60 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.state === 1 && e.y > e.fireY) {
          e.state = 2;
          if (Math.random() < 0.35 + this.stage * 0.1 && Math.abs(e.y - this.py) > 60) this.aim(e.x, e.y, 1, 0, this.bspd * 1.1);
        }
      } else if (e.beh === 'rear') {
        e.x = e.x0 + 14 * Math.sin(e.u * 3);
        e.y = H + 16 - 150 * this.diff * e.u;
      } else if (e.beh === 'cruise') {
        if (e.state === 0) {
          e.y += 36 * dt;
          if (e.y >= e.ty) {
            e.state = 1;
            e.hold = 7;
            e.u = 0;
          }
        } else if (e.state === 1) {
          e.hold -= dt;
          e.x = e.x0 + 34 * Math.sin(e.u * 0.7);
          e.fireT -= dt;
          if (e.fireT <= 0) {
            e.fireT = 2 - 0.1 * this.stage;
            this.aim(e.x, e.y + 14, this.stage >= 3 ? 5 : 3, 0.22, this.bspd);
          }
          if (e.hold <= 0) e.state = 2;
        } else e.y -= 40 * dt;
      }
      if (e.beh !== 'cruise') {
        const dx = e.x - ox,
          dy = e.y - oy;
        if (Math.abs(dx) + Math.abs(dy) > 0.01) e.dir = dirIdx(dx, dy);
      }
      e.vx = (e.x - ox) / dt;
      e.vy = (e.y - oy) / dt;
      const on = e.x > -8 && e.x < W + 8 && e.y > -8 && e.y < H + 8;
      if (on) e.entered = true;
      if ((e.kind === 'cling' || e.kind === 'red') && e.beh === 'path' && on) {
        e.fireT -= dt * rate;
        if (e.fireT <= 0) {
          e.fireT = rand(2.6, 4.6);
          if (e.y > 10 && e.y < this.py - 50) this.aim(e.x, e.y, 1, 0, this.bspd);
        }
      }
      if (e.entered && (e.y > H + 30 || e.y < -40 || e.x < -40 || e.x > W + 40)) {
        e.dead = true;
        if (e.squad) e.squad.gone++;
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  damage(e: Enemy, d: number) {
    e.hp -= d;
    e.flash = 0.06;
    if (e.hp <= 0) this.kill(e);
    else sound.play('hit');
  }

  kill(e: Enemy) {
    if (e.dead) return;
    e.dead = true;
    this.downed++;
    this.addScore(e.score);
    this.popups.push({ x: e.x, y: e.y - 6, text: String(e.score), col: '#ffffff', t: 0 });
    const big = e.kind === 'cruiser';
    this.boom(e.x, e.y, big);
    if (big && Math.random() < 0.35) this.drop(e.x, e.y);
    const sq = e.squad;
    if (sq) {
      sq.killed++;
      if (sq.red && sq.killed === sq.n) {
        this.addScore(1000);
        this.popups.push({ x: e.x, y: e.y - 16, text: 'SQUAD 1000', col: '#ffe066', t: 0 });
        sound.play('squad');
        this.drop(e.x, e.y);
      }
    }
  }

  boom(x: number, y: number, big: boolean) {
    this.booms.push({ x, y, t: 0, big });
    sound.play(big ? 'bigboom' : 'boom');
    const n = big ? 16 : 7;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        s = rand(20, big ? 90 : 60);
      this.bubble(x, y, Math.random() < 0.5 ? '#ffffff' : '#a6e6f2', Math.cos(a) * s, Math.sin(a) * s, rand(0.4, 0.9));
    }
    if (big) this.shake = Math.max(this.shake, 0.25);
  }

  bubble(x: number, y: number, col: string, vx: number, vy: number, life = 0.6) {
    if (this.bubbles.length > 220) return;
    this.bubbles.push({ x, y, vx, vy, t: 0, life, r: Math.random() < 0.3 ? 2 : 1, col });
  }

  // ----------------------------------------------------------------------
  // bosses
  // ----------------------------------------------------------------------
  spawnBoss() {
    const def = this.def.boss;
    const art = this.art.boss(def.kind);
    this.boss = {
      def,
      art,
      x: W / 2,
      y: -art.h / 2,
      t: 0,
      hp: def.coreHp,
      max: def.coreHp,
      flash: 0,
      turrets: art.turrets.map(([ox, oy], i) => ({ ox, oy, hp: def.turretHp, fireT: 1.2 + i * 0.35, flash: 0, pat: def.turrets[i], dead: false, ang: i, burst: 0 })),
      state: 'enter',
      dieT: 0,
      patIdx: 0,
      patT: 0,
      fireT: 2,
      ang: 0,
      burst: 0,
    };
  }

  bossPos(b: Boss, ox: number, oy: number): [number, number] {
    return [b.x - b.art.w / 2 + ox, b.y - b.art.h / 2 + oy];
  }

  updateBoss(b: Boss, dt: number) {
    b.t += dt;
    if (b.flash > 0) b.flash -= dt;
    for (const t of b.turrets) if (t.flash > 0) t.flash -= dt;
    const homeY = Math.max(TOP + b.art.h / 2 + 4, 84);
    if (b.state === 'enter') {
      b.y += 30 * dt;
      if (b.y >= homeY) {
        b.state = 'fight';
        b.t = 0;
      }
      return;
    }
    if (b.state === 'dying') {
      b.dieT += dt;
      b.y += 12 * dt;
      if (Math.floor(b.dieT * 12) !== Math.floor((b.dieT - dt) * 12)) {
        const [x, y] = this.bossPos(b, rand(10, b.art.w - 10), rand(10, b.art.h - 10));
        this.boom(x, y, Math.random() < 0.3);
      }
      this.shake = Math.max(this.shake, 0.1);
      if (b.dieT > 2.6) {
        for (let i = 0; i < 4; i++) this.boom(b.x + rand(-30, 30), b.y + rand(-20, 20), true);
        this.bleachT = 0.5;
        this.boss = null;
        this.landT = 2.2;
      }
      return;
    }
    b.x = W / 2 + b.def.sway * Math.sin(b.t * 0.55);
    b.y = homeY + 8 * Math.sin(b.t * 0.9);
    let alive = 0;
    for (const t of b.turrets) {
      if (t.dead) continue;
      alive++;
      t.fireT -= dt;
      if (t.fireT <= 0) {
        const [x, y] = this.bossPos(b, t.ox, t.oy);
        t.fireT = this.firePattern(t.pat, x, y, t);
      }
    }
    const [cx, cy] = this.bossPos(b, b.art.core[0], b.art.core[1]);
    b.fireT -= dt;
    if (alive === 0) {
      b.patT += dt;
      if (b.patT > 4.5) {
        b.patT = 0;
        b.patIdx = (b.patIdx + 1) % b.def.core.length;
        b.burst = 0;
      }
      if (b.fireT <= 0) b.fireT = this.firePattern(b.def.core[b.patIdx], cx, cy, b) * 0.8;
    } else if (this.stage >= 3 && b.fireT <= 0) {
      b.fireT = 3;
      this.aim(cx, cy, 1, 0, this.bspd);
    }
  }

  hitBoss(b: Boss, s: Shot): boolean {
    if (b.state === 'dying') return false;
    const fighting = b.state === 'fight';
    for (const t of b.turrets) {
      if (t.dead) continue;
      const [x, y] = this.bossPos(b, t.ox, t.oy);
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < 11 * 11) {
        if (!fighting) {
          sound.play('tink');
          return true;
        }
        t.hp -= s.dmg;
        t.flash = 0.06;
        sound.play('hit');
        if (t.hp <= 0) {
          t.dead = true;
          this.addScore(1000);
          this.popups.push({ x, y: y - 8, text: '1000', col: '#ffe066', t: 0 });
          this.boom(x, y, true);
        }
        return true;
      }
    }
    const [cx, cy, cr] = b.art.core;
    const [x, y] = this.bossPos(b, cx, cy);
    if ((s.x - x) ** 2 + (s.y - y) ** 2 < (cr + 3) ** 2) {
      if (!fighting || b.turrets.some((t) => !t.dead)) {
        // A shielded core must not shadow a turret mounted behind it, so shots lined up under a live
        // turret fly on through the shield.
        if (this.underLiveTurret(b, s)) return false;
        sound.play('tink');
        return true;
      }
      b.hp -= s.dmg;
      b.flash = 0.06;
      sound.play('hit');
      if (b.hp <= 0) this.bossDown(b);
      return true;
    }
    const [ew, eh] = b.art.body;
    if (((s.x - b.x) / ew) ** 2 + ((s.y - b.y) / eh) ** 2 < 1) {
      // Shots lined up under a live turret or the core fly on over the hull so every target stays reachable.
      if ((Math.abs(s.x - x) < cr + 3 && y < s.y) || this.underLiveTurret(b, s)) return false;
      sound.play('tink');
      return true;
    }
    return false;
  }

  underLiveTurret(b: Boss, s: Shot): boolean {
    return b.turrets.some((t) => {
      if (t.dead) return false;
      const [tx, ty] = this.bossPos(b, t.ox, t.oy);
      return Math.abs(s.x - tx) < 11 && ty < s.y;
    });
  }

  bossDown(b: Boss) {
    b.state = 'dying';
    b.dieT = 0;
    b.hp = 0;
    for (const t of b.turrets) t.dead = true;
    this.eshots = [];
    const bonus = 10000 + this.stage * 5000;
    this.addScore(bonus);
    this.popups.push({ x: b.x, y: b.y, text: String(bonus), col: '#ffe066', t: 0 });
    sound.stopMusic();
    sound.play('bigboom');
  }

  skipToBoss() {
    this.waveIdx = this.waves.length;
    this.enemies = [];
    this.stageT = 9999;
  }

  killBoss() {
    if (this.boss && this.boss.state === 'fight') this.bossDown(this.boss);
    else if (!this.boss) this.skipToBoss();
  }

  // ----------------------------------------------------------------------
  // enemy shots, pickups, collisions
  // ----------------------------------------------------------------------
  updateEShots(dt: number) {
    for (const b of this.eshots) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.eshots = this.eshots.filter((b) => b.x > -10 && b.x < W + 10 && b.y > -10 && b.y < H + 10);
  }

  drop(x: number, y: number) {
    const active = this.wings.filter((w) => w.state === 'fly' || w.state === 'join').length;
    const table: [PickKind, number][] = [
      ['wing', active === 0 ? 6 : active === 1 ? 3 : 0.4],
      ['spread', this.spread < 2 ? 2.6 : 0.4],
      ['heavy', this.heavy < 2 ? 2 : 0.4],
      ['roll', this.rolls < MAX_ROLLS ? 1.6 : 0.3],
      ['bleach', 1.2],
      ['life', this.lives < MAX_LIVES ? 0.45 : 0],
    ];
    let r = Math.random() * table.reduce((s, [, w]) => s + w, 0);
    let kind: PickKind = 'wing';
    for (const [k, w] of table) {
      r -= w;
      if (r <= 0) {
        kind = k;
        break;
      }
    }
    this.pickups.push({ kind, x: clamp(x, 16, W - 16), y, t: 0, x0: clamp(x, 26, W - 26) });
  }

  updatePickups(dt: number) {
    for (const p of this.pickups) {
      p.t += dt;
      p.y += (p.t < 0.5 ? -30 : 30) * dt;
      p.x = p.x0 + Math.sin(p.t * 2) * 14;
    }
    this.pickups = this.pickups.filter((p) => p.y < H + 14);
  }

  /** A ring of suds and a quick flash on the hero when a power-up is collected. */
  powerBurst(col: string) {
    this.powerT = 0.35;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.bubble(this.px + Math.cos(a) * 9, this.py + Math.sin(a) * 11, i % 3 ? col : '#ffffff', Math.cos(a) * 60, Math.sin(a) * 60, 0.5);
    }
  }

  collect(p: Pickup) {
    this.addScore(500);
    this.powerBurst({ wing: '#ff8a74', spread: '#a6e6f2', heavy: '#4fdae6', roll: '#f8d457', bleach: '#ffffff', life: '#7dff8a' }[p.kind]);
    let fanfare = true;
    switch (p.kind) {
      case 'wing':
        if (!this.addWing()) this.bonus('IRONING GIRL', 'SQUADRON FULL! +5000');
        fanfare = false;
        break;
      case 'spread':
        if (this.spread < 2) {
          this.spread++;
          this.say(this.spread === 1 ? 'TWIN SUDS SHOT!' : 'QUAD SUDS SHOT!', 'WIDER BUBBLE SPREAD', '#a6e6f2');
        } else this.bonus('QUAD SUDS MAXED', '+5000');
        break;
      case 'heavy':
        if (this.heavy < 2) {
          this.heavy++;
          this.say('HEAVY DETERGENT!', this.heavy === 1 ? 'FASTER, STRONGER SHOTS' : 'MAXIMUM CONCENTRATE', '#5d86e8');
        } else this.bonus('DETERGENT MAXED', '+5000');
        break;
      case 'roll':
        if (this.rolls < MAX_ROLLS) {
          this.rolls++;
          this.say('+1 SPIN CYCLE ROLL', `${this.rolls} ROLLS READY`, '#f8d457');
        } else this.bonus('ROLLS FULL', '+5000');
        break;
      case 'bleach':
        this.bleachBurst();
        this.say('BLEACH BURST!', 'SCREEN WIPED CLEAN', '#ffffff');
        fanfare = false;
        break;
      case 'life':
        if (this.lives < MAX_LIVES) {
          this.lives++;
          this.say('1-UP!', 'EXTRA LIFE', '#7dff8a');
        } else this.bonus('LIVES FULL', '+5000');
        sound.play('oneup');
        fanfare = false;
        break;
    }
    if (fanfare) sound.play('power');
  }

  bonus(a: string, b: string) {
    this.addScore(5000);
    this.say(a, b, '#ffe066');
  }

  bleachBurst() {
    this.bleachT = 0.6;
    this.shake = 0.3;
    sound.play('bleach');
    for (const b of this.eshots) this.bubble(b.x, b.y, '#ffffff', 0, -20, 0.4);
    this.eshots = [];
    for (const e of this.enemies) if (e.u >= 0 && e.entered) this.damage(e, 40);
    const b = this.boss;
    if (b && b.state === 'fight') {
      for (const t of b.turrets)
        if (!t.dead) {
          t.hp -= 12;
          t.flash = 0.1;
          if (t.hp <= 0) {
            t.dead = true;
            const [x, y] = this.bossPos(b, t.ox, t.oy);
            this.boom(x, y, true);
            this.addScore(1000);
          }
        }
      if (b.turrets.every((t) => t.dead)) {
        b.hp -= 20;
        if (b.hp <= 0) this.bossDown(b);
      }
    }
  }

  playerHit() {
    if (!this.alive || this.god) return;
    this.alive = false;
    this.deadT = 0;
    this.deaths++;
    this.lives--;
    this.rollT = -1;
    this.boom(this.px, this.py, true);
    sound.play('die');
    this.shake = 0.5;
    this.spread = Math.max(0, this.spread - 1);
    this.heavy = Math.max(0, this.heavy - 1);
    for (const w of this.wings) if (w.state === 'fly' || w.state === 'join') this.wingHit(w);
  }

  collide() {
    for (const s of this.shots) {
      let hit = false;
      for (const e of this.enemies) {
        if (e.dead || e.u < 0) continue;
        const rr = e.r + (s.kind === 'heavy' ? 4 : 3);
        if ((s.x - e.x) ** 2 + (s.y - e.y) ** 2 < rr * rr) {
          this.damage(e, s.dmg);
          hit = true;
          break;
        }
      }
      if (!hit && this.boss) hit = this.hitBoss(this.boss, s);
      if (hit) s.y = -999;
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    const safe = !this.alive || this.inv > 0 || this.rolling || this.enterT > 0;
    const wingsSafe = this.rolling;
    for (const b of this.eshots) {
      if (!safe && (b.x - this.px) ** 2 + (b.y - this.py) ** 2 < (b.r + 2.5) ** 2) {
        b.y = 999;
        this.playerHit();
        continue;
      }
      if (wingsSafe) continue;
      for (const w of this.wings) {
        if (w.state !== 'fly') continue;
        if ((b.x - w.x) ** 2 + (b.y - w.y) ** 2 < (b.r + 6) ** 2) {
          b.y = 999;
          this.wingHit(w);
          break;
        }
      }
    }
    for (const e of this.enemies) {
      if (e.u < 0) continue;
      if (!safe && (e.x - this.px) ** 2 + (e.y - this.py) ** 2 < (e.r + 4) ** 2) {
        this.damage(e, 10);
        this.playerHit();
      }
      if (wingsSafe) continue;
      for (const w of this.wings) {
        if (w.state !== 'fly' || e.dead) continue;
        if ((e.x - w.x) ** 2 + (e.y - w.y) ** 2 < (e.r + 7) ** 2) {
          this.damage(e, 10);
          this.wingHit(w);
        }
      }
    }
    const b = this.boss;
    if (b && !safe && b.state !== 'dying') {
      const [ew, eh] = b.art.body;
      if (((this.px - b.x) / ew) ** 2 + ((this.py - b.y) / eh) ** 2 < 1) this.playerHit();
    }
    if (this.alive)
      for (const p of this.pickups) {
        if ((p.x - this.px) ** 2 + (p.y - this.py) ** 2 < 15 * 15) {
          p.y = 999;
          this.collect(p);
        }
      }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  // ----------------------------------------------------------------------
  // autoplayer (?auto, or O with ?debug)
  // ----------------------------------------------------------------------
  autoAxis(): { x: number; y: number } {
    let tx = W / 2,
      ty = 250;
    const b = this.boss;
    if (b && b.state === 'fight') {
      const t = b.turrets.find((t) => !t.dead);
      tx = t ? this.bossPos(b, t.ox, t.oy)[0] : b.x;
    } else {
      let best: Enemy | null = null;
      for (const e of this.enemies) if (e.u >= 0 && e.entered && e.y < this.py - 30 && (!best || e.y > best.y)) best = e;
      if (best) tx = best.x;
    }
    const pk = this.pickups.find((p) => p.y > 30);
    if (pk) {
      tx = pk.x;
      ty = clamp(pk.y + 8, 150, 280);
    }
    let bestS = Infinity,
      bx = this.px,
      by = this.py,
      bestD = 0;
    for (const dx of [-30, -15, 0, 15, 30])
      for (const dy of [-20, 0, 20]) {
        const cx = clamp(this.px + dx, 12, W - 12),
          cy = clamp(this.py + dy, TOP + 16, H - BOT - 14);
        let danger = 0;
        for (const s of this.eshots)
          for (const k of [0.08, 0.18, 0.3]) {
            const d = Math.hypot(s.x + s.vx * k - cx, s.y + s.vy * k - cy);
            if (d < 13) danger += (13 - d) * (1.4 - k * 2);
          }
        for (const e of this.enemies) {
          if (e.u < 0) continue;
          const d = Math.hypot(e.x + e.vx * 0.2 - cx, e.y + e.vy * 0.2 - cy);
          if (d < e.r + 16) danger += 30;
        }
        if (b && ((cx - b.x) / (b.art.body[0] + 14)) ** 2 + ((cy - b.y) / (b.art.body[1] + 18)) ** 2 < 1) danger += 60;
        const s = danger * 10 + Math.abs(cx - tx) * 0.4 + Math.abs(cy - ty) * 0.25;
        if (s < bestS) {
          bestS = s;
          bx = cx;
          by = cy;
          bestD = danger;
        }
      }
    if (bestD > 4 && !this.rolling && this.rolls > 0) {
      const close = this.eshots.some((s) => Math.hypot(s.x + s.vx * 0.1 - this.px, s.y + s.vy * 0.1 - this.py) < 7);
      if (close) this.roll();
    }
    const dx = bx - this.px,
      dy = by - this.py;
    const d = Math.hypot(dx, dy);
    return d < 2 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d };
  }

  // ======================================================================
  // draw
  // ======================================================================
  draw() {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.mode === 'title' || this.mode === 'how') {
      this.drawTitle();
      return;
    }
    g.save();
    if (this.shake > 0) g.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    this.drawWorld();
    g.restore();
    this.drawHud();
    if (this.mode === 'takeoff') this.drawStageBanner();
    if (this.bossWarn > 0 && this.mode === 'play') this.drawWarning();
    if (this.callout && this.flying) this.drawCallout(this.callout);
    if (this.mode === 'tally') this.drawTally();
    if (this.mode === 'pause') {
      g.fillStyle = 'rgba(7,10,26,0.6)';
      g.fillRect(0, 0, W, H);
      this.drawMenuBox('PAUSED', ['RESUME', 'RESTART', 'QUIT']);
    }
    if (this.mode === 'over') this.drawOver();
    if (this.mode === 'win') this.drawWin();
  }

  drawCraft(img: HTMLCanvasElement, x: number, y: number, s = 1) {
    const g = this.g;
    if (s === 1) {
      g.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
      return;
    }
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(s, s);
    g.drawImage(img, -img.width / 2, -img.height / 2);
    g.restore();
  }

  /** Cape and hair flutter frame; the two wingmen are out of step with each other and the hero. */
  flap(offset = 0) {
    return (Math.floor(this.t * 12) + offset) % FLAPS;
  }

  /** Which of the roll frames to show: the Spin Cycle Roll is a two-turn corkscrew. */
  rollFrame() {
    return Math.floor((this.rollT / ROLL_T) * ROLL_TURNS * ROLL_FRAMES) % ROLL_FRAMES;
  }

  /** The player's current sprite, roll growth and altitude scale. */
  playerLook(): { img: HTMLCanvasElement; s: number; lift: number } {
    const A = this.art;
    if (this.rolling) {
      const s = 1 + 0.38 * Math.sin((this.rollT / ROLL_T) * Math.PI);
      return { img: A.cl.roll[this.rollFrame()], s, lift: s };
    }
    const s = 0.8 + 0.2 * this.alt;
    return { img: A.cl.fly[clamp(Math.round(this.bank), -2, 2) + 2][this.flap()], s, lift: this.alt };
  }

  wingLook(w: Wing): { img: HTMLCanvasElement; s: number } {
    const A = this.art;
    if (w.state === 'peel') return { img: A.ig.roll[Math.floor(w.t * 14) % ROLL_FRAMES], s: Math.max(0.5, 1 - w.t * 0.25) };
    if (this.rolling) return { img: A.ig.roll[this.rollFrame()], s: 1 + 0.3 * Math.sin((this.rollT / ROLL_T) * Math.PI) };
    return { img: A.ig.fly[clamp(Math.round(w.bank), -2, 2) + 2][this.flap(w.side < 0 ? 1 : 3)], s: 1 };
  }

  enemyImg(e: Enemy): HTMLCanvasElement {
    return e.kind === 'cruiser' ? this.art.cruiser : this.art.enemy[e.kind][e.dir];
  }

  drawWorld() {
    const g = this.g;
    const A = this.art;
    this.scenery.drawBase(g, this.t);
    const b = this.boss;
    // shadows
    g.globalAlpha = 0.3;
    if (b) {
      const sh = A.shadow(b.art.img);
      g.drawImage(sh, Math.round(b.x - b.art.w / 2 + 16), Math.round(b.y - b.art.h / 2 + 22));
    }
    for (const e of this.enemies) {
      if (e.u < 0) continue;
      const img = this.enemyImg(e);
      g.drawImage(A.shadow(img), Math.round(e.x - img.width / 2 + 8), Math.round(e.y - img.height / 2 + 12));
    }
    for (const w of this.wings) {
      const l = this.wingLook(w);
      this.drawCraft(A.shadow(l.img), w.x + 8 * l.s, w.y + 12 * l.s, l.s);
    }
    for (const gw of this.ghostWings()) {
      const img = A.ig.fly[2][this.flap(gw.side < 0 ? 1 : 3)];
      const gs = 0.8 + 0.2 * this.alt;
      this.drawCraft(A.shadow(img), gw.x + 1 + 9 * this.alt, gw.y + 1 + 13 * this.alt, gs);
    }
    if (this.alive && this.flying && !this.onDeck()) {
      const l = this.playerLook();
      this.drawCraft(A.shadow(l.img), this.px + 1 + 9 * l.lift, this.py + 1 + 13 * l.lift, l.s);
    }
    g.globalAlpha = 1;
    // pickups
    for (const p of this.pickups) {
      const im = A.pickup[p.kind];
      const bob = Math.round(Math.sin(p.t * 6));
      g.drawImage(im, Math.round(p.x - 10), Math.round(p.y - 10 + bob));
      if (Math.floor(this.t * 4) % 2) {
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(Math.round(p.x - 3), Math.round(p.y - 8 + bob), 2, 2);
      }
    }
    if (b) this.drawBoss(b);
    for (const e of this.enemies) {
      if (e.u < 0) continue;
      const img = this.enemyImg(e);
      g.drawImage(e.flash > 0 ? A.white(img) : img, Math.round(e.x - img.width / 2), Math.round(e.y - img.height / 2));
    }
    for (const s of this.shots) {
      const im = A.shot[s.kind];
      g.drawImage(im, Math.round(s.x - im.width / 2), Math.round(s.y - im.height / 2));
    }
    // heroes
    const m = this.mode === 'pause' ? this.resume : this.mode;
    const deck = this.onDeck();
    for (const w of this.wings) {
      const l = this.wingLook(w);
      if (this.rolling && w.state !== 'peel') this.drawRollSwirl(w.x, w.y, l.s, false, 0.8);
      this.drawCraft(l.img, w.x, w.y, l.s);
      if (this.rolling && w.state !== 'peel') this.drawRollSwirl(w.x, w.y, l.s, true, 0.8);
      else if (w.state === 'fly' || w.state === 'join') this.drawFistFx(w.x, w.y, w.bank, 1, w.fireT > 0.1, false);
    }
    for (const gw of this.ghostWings()) {
      if (deck) this.drawStanding(gw.x, gw.y, 'ig', m === 'takeoff' && this.modeT > 0.7);
      else {
        const gs = 0.8 + 0.2 * this.alt;
        this.drawCraft(A.ig.fly[2][this.flap(gw.side < 0 ? 1 : 3)], gw.x, gw.y, gs);
        this.drawFistFx(gw.x, gw.y, 0, gs, false, false);
      }
    }
    if (this.mode === 'tally') {
      const deckY = (this.scenery.carrierY ?? 0) + DECK_SPOT;
      g.drawImage(A.hero.victory, Math.round(this.px - 16), Math.round(deckY - 18));
      const n = this.pendingWings;
      if (n === 0) g.drawImage(A.partner.victory, Math.round(this.px + 10), Math.round(deckY - 18));
      for (let i = 0; i < n; i++) g.drawImage(A.partner.victory, Math.round(this.px + (i ? 10 : -42)), Math.round(deckY - 18));
    } else if (deck && this.alive) this.drawStanding(this.px, this.py, 'cl', m === 'takeoff' && this.modeT > 0.7);
    if (this.alive && this.flying && !deck) {
      const l = this.playerLook();
      const spin = this.rolling;
      if (spin) this.drawRollSwirl(this.px, this.py, l.s, false);
      const blink = this.inv > 0 && Math.floor(this.t * 14) % 2 && !spin;
      if (!blink) {
        this.drawCraft(l.img, this.px, this.py, l.s);
        if (this.powerT > 0 && Math.floor(this.t * 30) % 2) {
          g.globalAlpha = 0.6;
          this.drawCraft(A.white(l.img), this.px, this.py, l.s);
          g.globalAlpha = 1;
        }
        if (!spin) this.drawFistFx(this.px, this.py, this.bank, l.s, this.muzzle > 0, true);
      }
      if (spin) this.drawRollSwirl(this.px, this.py, l.s, true);
      else if (this.inv > 0.15) this.drawShield(this.px, this.py, l.s);
    }
    // effects
    for (const bm of this.booms) {
      const fr = bm.big ? A.boomL : A.boomS;
      const im = fr[Math.min(fr.length - 1, Math.floor((bm.t / 0.5) * fr.length))];
      g.drawImage(im, Math.round(bm.x - im.width / 2), Math.round(bm.y - im.height / 2));
    }
    for (const p of this.bubbles) {
      g.globalAlpha = Math.max(0, 1 - p.t / p.life);
      g.fillStyle = p.col;
      const r = p.r;
      g.fillRect(Math.round(p.x - r / 2), Math.round(p.y - r / 2), r + 1, r + 1);
    }
    g.globalAlpha = 1;
    this.scenery.drawClouds(g);
    for (const s of this.eshots) {
      const im = A.shot[s.kind];
      g.drawImage(im, Math.round(s.x - im.width / 2), Math.round(s.y - im.height / 2));
    }
    for (const p of this.popups) drawText(g, p.text, p.x, p.y - p.t * 18, p.col, 8, 'center');
    for (const r of this.rearWarn)
      if (Math.floor(this.t * 8) % 2) {
        drawText(g, '!', r.x, H - BOT - 22, '#ff5a5a', 16, 'center');
      }
    if (this.bleachT > 0) {
      g.fillStyle = `rgba(255,255,255,${Math.min(0.85, this.bleachT * 1.4)})`;
      g.fillRect(-4, -4, W + 8, H + 8);
    }
  }

  /** Heroes riding the deck: still before the carrier starts to move, then running to the bow. */
  onDeck(): boolean {
    const m = this.mode === 'pause' ? this.resume : this.mode;
    if (m === 'takeoff') return !this.launched && this.scenery.carrierY !== null;
    if (m === 'landing') return this.alt <= 0.02;
    return false;
  }

  /** Ironing Girl's wingmen waiting on the deck or leaping off it, in their formation spots. */
  ghostWings(): { x: number; y: number; side: -1 | 1 }[] {
    const m = this.mode === 'pause' ? this.resume : this.mode;
    if (this.pendingWings <= 0 || !this.alive) return [];
    if (!(m === 'takeoff' || (m === 'landing' && this.onDeck()))) return [];
    const out: { x: number; y: number; side: -1 | 1 }[] = [];
    for (let i = 0; i < this.pendingWings; i++) {
      const side: -1 | 1 = i === 0 ? -1 : 1;
      out.push({ x: clamp(this.px + side * 26, 6, W - 6), y: this.py + 5, side });
    }
    return out;
  }

  drawStanding(x: number, y: number, who: 'cl' | 'ig', run: boolean) {
    const A = this.art;
    const set = who === 'cl' ? A.hero : A.partner;
    const frames = run ? set.walk.up : set.idle.up;
    const f = frames[Math.floor(this.t * (run ? 9 : 2)) % frames.length];
    this.g.drawImage(f, Math.round(x - 16), Math.round(y - 18));
  }

  /** A burst of suds where the heroes leave or touch the deck. */
  suds(x: number, y: number, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.1 + 0.8 * Math.random());
      this.bubble(x + rand(-4, 4), y, Math.random() < 0.5 ? '#ffffff' : '#a6e6f2', Math.cos(a) * rand(30, 80) * (Math.random() < 0.5 ? -1 : 1), Math.sin(a) * rand(10, 60), rand(0.3, 0.7));
    }
  }

  /** The Spin Cycle Roll corkscrew: a helix of soap bubbles winding round the spinning hero. */
  drawRollSwirl(x: number, y: number, s: number, front: boolean, k = 1) {
    const g = this.g;
    const p = clamp(this.rollT / ROLL_T, 0, 1);
    const env = Math.min(1, Math.sin(p * Math.PI) * 1.6);
    const n = 18;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const a = p * Math.PI * 2 * ROLL_TURNS + u * Math.PI * 3;
      const depth = Math.sin(a);
      if (depth > 0 !== front) continue;
      const im = this.art.swirl[depth > 0.45 ? 2 : depth > -0.3 ? 1 : 0];
      const xx = x + Math.cos(a) * (10 + 6 * Math.sin(u * Math.PI)) * s * k;
      const yy = y + (u - 0.5) * 38 * s * k;
      g.globalAlpha = env * (0.5 + 0.45 * Math.abs(depth));
      g.drawImage(im, Math.round(xx - im.width / 2), Math.round(yy - im.height / 2));
    }
    g.globalAlpha = 1;
  }

  /** Invulnerability: a shimmering suds bubble rings the hero while the figure blinks. */
  drawShield(x: number, y: number, s: number) {
    const g = this.g;
    const fade = Math.min(1, this.inv * 2.5);
    const rx = 19 * s,
      ry = 21 * s;
    g.fillStyle = '#e8fbff';
    g.globalAlpha = fade * (0.16 + 0.06 * Math.sin(this.t * 10));
    for (let dy = -Math.floor(ry); dy <= ry; dy++) {
      const half = Math.sqrt(1 - (dy / ry) ** 2) * rx;
      g.fillRect(Math.round(x - half), Math.round(y + dy), Math.round(half * 2), 1);
    }
    const n = 84;
    g.fillStyle = '#a6e6f2';
    g.globalAlpha = fade * 0.9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 1, 1);
    }
    g.fillStyle = '#ffffff';
    g.globalAlpha = fade;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + this.t * 3;
      g.fillRect(Math.round(x + Math.cos(a) * rx) - 1, Math.round(y + Math.sin(a) * ry) - 1, 3, 3);
    }
    g.globalAlpha = 1;
  }

  /**
   * The glow at the clenched fists: a flash on every shot, a steady cyan charge with Heavy Detergent
   * and floating suds orbs for each level of Twin/Quad Suds Shot.
   */
  drawFistFx(x: number, y: number, bank: number, s: number, flash: boolean, main: boolean) {
    const g = this.g;
    const fx = Math.round(x + bank * 1.6 * s),
      fy = Math.round(y - 12.4 * s);
    const heavy = main && this.heavy > 0;
    if (heavy) {
      g.globalAlpha = 0.55 + 0.25 * Math.sin(this.t * 18);
      g.fillStyle = '#4fdae6';
      g.fillRect(fx - 3, fy - 1, 7, 3);
      g.fillStyle = '#ffffff';
      g.fillRect(fx - 1, fy - 1, 3, 2);
      g.globalAlpha = 1;
    }
    if (flash) {
      g.fillStyle = main ? (heavy ? '#a8f4f8' : '#e8fbff') : '#ffe2d8';
      g.fillRect(fx - 1, fy - 4, 3, 5);
      g.fillRect(fx - 3, fy - 2, 7, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(fx, fy - 3, 1, 3);
    }
    if (main && this.spread > 0) {
      const orbs: [number, number][] = [
        [-9, -6],
        [9, -6],
      ];
      if (this.spread > 1)
        orbs.push([-13, -1], [13, -1]);
      orbs.forEach(([ox, oy], i) => {
        const im = this.art.swirl[1 + (i % 2 ? 0 : 0)];
        const bob = Math.round(Math.sin(this.t * 7 + i * 1.3));
        g.drawImage(im, Math.round(x + ox * s - im.width / 2), Math.round(y + oy * s - im.height / 2 + bob));
      });
    }
  }

  drawBoss(b: Boss) {
    const g = this.g;
    const A = this.art;
    const x0 = Math.round(b.x - b.art.w / 2),
      y0 = Math.round(b.y - b.art.h / 2);
    g.drawImage(b.art.img, x0, y0);
    const [cx, cy, cr] = b.art.core;
    if (b.def.kind === 'dryer') {
      const cols = ['#ff8a74', '#5d86e8', '#ffe77a', '#ffffff', '#66c6b9'];
      cols.forEach((c, i) => {
        const a = this.t * 2.6 + (i * Math.PI * 2) / cols.length;
        g.fillStyle = c;
        g.fillRect(Math.round(x0 + cx + Math.cos(a) * 12 - 2), Math.round(y0 + cy + Math.sin(a) * 12 - 2), 5, 4);
      });
    }
    if (b.flash > 0) {
      g.globalAlpha = 0.55;
      g.drawImage(b.art.flash, x0, y0);
      g.globalAlpha = 1;
    }
    for (const t of b.turrets) {
      const tx = x0 + t.ox,
        ty = y0 + t.oy;
      if (t.dead) {
        g.drawImage(A.crater, tx - 8, ty - 8);
        if (Math.random() < 0.08) this.bubble(tx + rand(-3, 3), ty, '#6e6888', rand(-5, 5), rand(-30, -10), 0.6);
        continue;
      }
      g.drawImage(t.flash > 0 ? A.white(A.turret) : A.turret, tx - 8, ty - 8);
      const a = Math.atan2(this.py - ty, this.px - tx);
      for (let k = 3; k <= 8; k++) {
        g.fillStyle = k === 8 ? '#16131f' : '#41485b';
        g.fillRect(Math.round(tx + Math.cos(a) * k - 1), Math.round(ty + Math.sin(a) * k - 1), 2, 2);
      }
    }
    const shielded = b.turrets.some((t) => !t.dead);
    const n = 28;
    const rr = cr + 3 + Math.sin(this.t * 6);
    g.fillStyle = shielded ? 'rgba(168,244,248,0.8)' : Math.floor(this.t * 8) % 2 ? '#ff5f78' : '#ffe066';
    for (let i = 0; i < n; i++) {
      if (shielded && (i + Math.floor(this.t * 10)) % 3 === 0) continue;
      const a = (i / n) * Math.PI * 2;
      g.fillRect(Math.round(x0 + cx + Math.cos(a) * rr), Math.round(y0 + cy + Math.sin(a) * rr), 1, 1);
    }
  }

  drawHud() {
    const g = this.g;
    const A = this.art;
    g.fillStyle = 'rgba(6,10,28,0.9)';
    g.fillRect(0, 0, W, TOP);
    g.fillRect(0, H - BOT, W, BOT);
    g.fillStyle = INK;
    g.fillRect(0, TOP, W, 1);
    g.fillRect(0, H - BOT - 1, W, 1);
    if (this.mode !== 'play' || Math.floor(this.t * 2) % 2 === 0) drawText(g, '1UP', 4, 2, '#ff5a5a', 8);
    drawText(g, pad(this.score), 4, 11, '#ffffff', 8);
    drawText(g, 'HI-SCORE', W / 2, 2, '#ff5a5a', 8, 'center');
    drawText(g, pad(Math.max(this.hi, this.score)), W / 2, 11, '#ffe066', 8, 'center');
    drawText(g, 'STAGE', W - 4, 2, '#8fa0d8', 8, 'right');
    drawText(g, `${this.stage}/${STAGES.length}`, W - 4, 11, '#ffffff', 8, 'right');
    const y = H - BOT + 2;
    for (let i = 0; i < Math.min(MAX_LIVES, this.lives); i++) g.drawImage(A.life, 3 + i * 13, y);
    for (let i = 0; i < this.rolls; i++) g.drawImage(A.roll, 84 + i * 11, y);
    const pips = (x: number, n: number) => {
      for (let i = 0; i < 2; i++) {
        g.fillStyle = i < n ? '#ffe066' : '#2b3358';
        g.fillRect(x + 13, y + 2 + i * 5, 2, 3);
      }
    };
    g.globalAlpha = this.spread ? 1 : 0.35;
    g.drawImage(A.spreadIcon, 142, y - 1);
    g.globalAlpha = this.heavy ? 1 : 0.35;
    g.drawImage(A.heavyIcon, 162, y - 1);
    g.globalAlpha = 1;
    pips(142, this.spread);
    pips(162, this.heavy);
    const active = this.wings.filter((w) => w.state === 'fly' || w.state === 'join');
    for (const side of [-1, 1] as const) {
      const parked = this.mode === 'takeoff' || this.mode === 'landing' || this.mode === 'tally';
      const on = active.some((w) => w.side === side) || (parked && this.pendingWings >= (side < 0 ? 1 : 2));
      const x = side < 0 ? 199 : 220;
      g.fillStyle = on ? '#ff7a64' : '#1a2246';
      g.fillRect(x - 1, y - 2, 14, 14);
      g.drawImage(on ? A.igBadge : A.igBadgeOff, x, y - 1);
    }
    const b = this.boss;
    if (b && b.state !== 'dying') {
      const tot = b.def.turretHp * b.turrets.length + b.max;
      const now = b.turrets.reduce((s, t) => s + (t.dead ? 0 : Math.max(0, t.hp)), 0) + Math.max(0, b.hp);
      g.fillStyle = INK;
      g.fillRect(39, TOP + 3, 162, 5);
      g.fillStyle = '#2b3358';
      g.fillRect(40, TOP + 4, 160, 3);
      g.fillStyle = b.turrets.some((t) => !t.dead) ? '#ff8a74' : '#ff5f78';
      g.fillRect(40, TOP + 4, Math.round(160 * (now / tot)), 3);
    }
    if (this.auto) drawText(g, 'AUTO', W - 4, H - BOT - 11, '#ffe066', 8, 'right');
    if (this.god) drawText(g, 'GOD', 4, H - BOT - 11, '#ffe066', 8);
  }

  drawStageBanner() {
    const g = this.g;
    const def = this.def;
    frame(g, 20, 70, W - 40, 66);
    drawText(g, `STAGE ${this.stage}`, W / 2, 82, '#ffe066', 16, 'center');
    drawText(g, def.name, W / 2, 104, '#ffffff', 8, 'center');
    if (Math.floor(this.t * 3) % 2) drawText(g, 'READY!', W / 2, 120, '#a8f4f8', 8, 'center');
  }

  drawWarning() {
    const g = this.g;
    g.fillStyle = 'rgba(120,0,20,0.55)';
    g.fillRect(0, 110, W, 50);
    g.fillStyle = '#ff5a5a';
    g.fillRect(0, 110, W, 2);
    g.fillRect(0, 158, W, 2);
    if (Math.floor(this.t * 4) % 2) drawText(g, 'WARNING!', W / 2, 118, '#ff5a5a', 16, 'center');
    drawText(g, this.def.boss.name, W / 2, 142, '#ffffff', 8, 'center');
  }

  drawCallout(c: Callout) {
    const g = this.g;
    const life = c.wing ? 2.6 : 1.6;
    const k = Math.min(1, c.t * 6, (life - c.t) * 6);
    if (c.wing) {
      const x = Math.round(-210 + (W / 2 - 105 + 210) * k);
      const y = TOP + 22;
      frame(g, x, y, 210, 52, '#121a3a', '#ff7a64');
      g.fillStyle = '#86202a';
      g.fillRect(x + 5, y + 5, 42, 42);
      g.drawImage(this.art.igPortrait, x + 6, y + 6);
      drawText(g, c.a, x + 54, y + 9, '#ff7a64', 8);
      drawText(g, 'WINGMAN JOINS!', x + 54, y + 21, '#ffffff', 8);
      drawText(g, c.b, x + 54, y + 33, '#a8f4f8', 8);
      return;
    }
    const y = Math.round(TOP + 24 - (1 - k) * 30);
    const w = Math.max(c.a.length, c.b.length) * 8 + 20;
    frame(g, Math.round(W / 2 - w / 2), y, w, 32);
    drawText(g, c.a, W / 2, y + 7, c.col, 8, 'center');
    drawText(g, c.b, W / 2, y + 18, '#c9d3ef', 8, 'center');
  }

  drawTally() {
    const g = this.g;
    const T = this.tally;
    frame(g, 12, 34, W - 24, 132);
    drawText(g, `STAGE ${this.stage} CLEAR!`, W / 2, 44, '#ffe066', 8, 'center');
    const row = (y: number, a: string, b: string, col = '#ffffff', show = true) => {
      if (!show) return;
      drawText(g, a, 24, y, '#c9d3ef', 8);
      drawText(g, b, W - 24, y, col, 8, 'right');
    };
    row(62, 'SHOT DOWN', `${this.downed}/${this.spawned} ${T.pct}%`, '#ffffff');
    row(76, 'ACCURACY BONUS', String(T.acc), '#ffe066', this.modeT > 0.4);
    row(90, 'NO-MISS BONUS', String(T.noMiss), T.noMiss ? '#7dff8a' : '#8fa0d8', this.modeT > 0.6);
    row(104, 'ROLL BONUS', String(T.roll), '#f8d457', this.modeT > 0.8);
    g.fillStyle = '#3a4a85';
    g.fillRect(24, 117, W - 48, 1);
    row(124, 'TOTAL', String(Math.floor(T.shown)), '#ffffff', this.modeT > 1);
    if (T.shown >= T.total && Math.floor(this.t * 2) % 2) drawText(g, this.stage >= STAGES.length ? 'PRESS SPACE OR TAP' : 'TAP OR SPACE: TAKE OFF', W / 2, 146, '#a8f4f8', 8, 'center');
  }

  drawMenuBox(title: string, items: string[], y0 = H / 2 - 50) {
    const g = this.g;
    const w = 184,
      h = 34 + items.length * 20;
    const x = W / 2 - w / 2;
    frame(g, x, y0, w, h);
    drawText(g, title, W / 2, y0 + 10, '#ffe066', 8, 'center');
    this.menuRects = items.map((s, i) => {
      const r = { x: x + 12, y: y0 + 26 + i * 20, w: w - 24, h: 16 };
      const on = i === this.menuIdx;
      g.fillStyle = on ? '#2848ad' : '#1a2246';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = on ? '#ffe066' : '#3a4a85';
      g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      drawText(g, s, W / 2, r.y + 4, on ? '#ffffff' : '#c9d3ef', 8, 'center');
      return r;
    });
  }

  drawOver() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.72)';
    g.fillRect(0, 0, W, H);
    drawText(g, 'GAME OVER', W / 2, 50, '#ff8a7a', 16, 'center');
    g.drawImage(this.art.hero.hit, W / 2 - 16, 72);
    drawText(g, `SCORE ${pad(this.score)}`, W / 2, 112, '#ffffff', 8, 'center');
    drawText(g, `STAGE ${this.stage} - ${this.def.name}`, W / 2, 124, '#c9d3ef', 8, 'center');
    if (this.newHi && Math.floor(this.t * 3) % 2) drawText(g, 'NEW HIGH SCORE!', W / 2, 138, '#ffe066', 8, 'center');
    else drawText(g, `HI ${pad(this.hi)}`, W / 2, 138, '#ffe066', 8, 'center');
    if (this.modeT > 1.2) this.drawMenuBox('', ['CONTINUE', 'PLAY AGAIN', 'TITLE'], 158);
  }

  drawWin() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.7)';
    g.fillRect(0, 0, W, H);
    drawText(g, 'MISSION', W / 2, 34, '#ffe066', 16, 'center');
    drawText(g, 'COMPLETE!', W / 2, 54, '#ffe066', 16, 'center');
    const bob = Math.round(Math.sin(this.t * 3) * 2);
    g.drawImage(this.art.clPortrait, W / 2 - 46, 82 + bob);
    g.drawImage(this.art.igPortrait, W / 2 + 6, 82 - bob);
    drawText(g, 'The skies are spotless!', W / 2, 132, '#ffffff', 8, 'center');
    drawText(g, `SCORE ${pad(this.score)}`, W / 2, 148, '#ffffff', 8, 'center');
    if (this.newHi && Math.floor(this.t * 3) % 2) drawText(g, 'NEW HIGH SCORE!', W / 2, 160, '#ffe066', 8, 'center');
    else drawText(g, `HI ${pad(this.hi)}`, W / 2, 160, '#ffe066', 8, 'center');
    if (this.modeT > 2) this.drawMenuBox('', ['PLAY AGAIN', 'TITLE'], 182);
  }

  drawTitle() {
    const g = this.g;
    const A = this.art;
    this.scenery.drawBase(g, this.t);
    this.scenery.drawClouds(g);
    g.fillStyle = 'rgba(7,10,26,0.35)';
    g.fillRect(0, 0, W, H);
    if (this.mode === 'how') {
      this.drawHow();
      return;
    }
    drawText(g, 'CAPTAIN LAUNDRY', W / 2, 6, '#ffe066', 8, 'center');
    g.drawImage(this.logoA, Math.round(W / 2 - this.logoA.width / 2), 16);
    g.drawImage(this.logoB, Math.round(W / 2 - this.logoB.width / 2), 62);
    const bob = Math.sin(this.t * 2) * 3;
    const bank = Math.round(Math.sin(this.t * 0.9) * 1.4);
    const fly = (set: 'cl' | 'ig', off: number) => A[set].fly[bank + 2][this.flap(off)];
    g.globalAlpha = 0.3;
    this.drawCraft(A.shadow(fly('cl', 0)), W / 2 + 14, 134 + bob, 2);
    this.drawCraft(A.shadow(fly('ig', 1)), W / 2 - 56 + 12, 146 - bob, 1.5);
    this.drawCraft(A.shadow(fly('ig', 3)), W / 2 + 56 + 12, 146 - bob, 1.5);
    g.globalAlpha = 1;
    this.drawCraft(fly('ig', 1), W / 2 - 56, 130 - bob, 1.5);
    this.drawCraft(fly('ig', 3), W / 2 + 56, 130 - bob, 1.5);
    this.drawCraft(fly('cl', 0), W / 2, 116 + bob, 2);
    this.drawMenuBox(`HI ${pad(this.hi)}`, this.titleItems(), 162);
    drawText(g, this.touch ? 'Drag to fly. Fire is automatic.' : 'Arrows move  Z fire  X roll', W / 2, H - 26, '#c9d3ef', 8, 'center');
    drawText(g, 'By Curbside Laundries', W / 2, H - 12, '#8fa0d8', 8, 'center');
  }

  drawHow() {
    const g = this.g;
    const A = this.art;
    frame(g, 4, 4, W - 8, H - 8);
    drawText(g, 'HOW TO PLAY', W / 2, 12, '#ffe066', 8, 'center');
    const ctl: [string, string][] = this.touch
      ? [
          ['FLY', 'drag anywhere'],
          ['FIRE', 'automatic'],
          ['ROLL', 'ROLL button'],
          ['PAUSE', 'PAUSE button'],
        ]
      : [
          ['MOVE', 'arrows/WASD/mouse'],
          ['FIRE', 'Z/Space (or AUTO)'],
          ['ROLL', 'X/Shift/right-click'],
          ['PAUSE', 'Esc/P  SOUND: M'],
        ];
    ctl.forEach(([a, b], i) => {
      drawText(g, a, 14, 28 + i * 12, '#a8f4f8', 8);
      drawText(g, b, 66, 28 + i * 12, '#ffffff', 8);
    });
    drawText(g, 'Spin Cycle Roll: a loop', 14, 80, '#f8d457', 8);
    drawText(g, 'that dodges every bullet.', 14, 91, '#c9d3ef', 8);
    drawText(g, '3 per stage.', 14, 102, '#c9d3ef', 8);
    drawText(g, 'Shoot down a whole RED', 14, 118, '#ff8a74', 8);
    drawText(g, 'squadron for a power-up:', 14, 129, '#ff8a74', 8);
    const pk: [PickKind, string, string][] = [
      ['wing', 'IRONING GIRL', 'flying wingman'],
      ['spread', 'TWIN/QUAD SUDS', 'wider shots'],
      ['heavy', 'HEAVY DETERGENT', 'stronger shots'],
      ['roll', 'SPIN ROLL', '+1 roll'],
      ['bleach', 'BLEACH BURST', 'clears screen'],
      ['life', '1-UP', 'extra life'],
    ];
    pk.forEach(([k, a, b], i) => {
      const y = 144 + i * 24;
      g.drawImage(A.pickup[k], 12, y);
      drawText(g, a, 38, y + 2, '#ffffff', 8);
      drawText(g, b, 38, y + 12, '#8fa0d8', 8);
    });
    if (Math.floor(this.t * 2) % 2) drawText(g, 'PRESS ANY KEY OR TAP', W / 2, H - 16, '#ffe066', 8, 'center');
  }
}
