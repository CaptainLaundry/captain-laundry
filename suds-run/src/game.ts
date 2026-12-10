import { canvas, ctx, drawText, INK, scaled, silhouette, textImg } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { Art, Backdrop, buildBackdrop, buildTiles, Form, HeroSet, ThemeId, Tiles } from './art';
import { sound } from './audio';
import type { Input } from './input';
import { BossKind, ChuteDef, Content, EnemyKind, FLOOR, LEVELS, LevelDef, MoverDef, ROWS, WORLD_NAMES } from './levels';

export const H = 240;
export const WMIN = 256;
export const WMAX = 480;
const T = 16;

const WALK = 84;
const RUN = 142;
const ACC = 300;
const RUN_ACC = 360;
const DEC = 300;
const SKID = 640;
const AIR_ACC = 280;
const JUMP_V = 320;
const G_HOLD = 760;
const G = 1600;
const MAX_FALL = 380;
const STOMP_V = 230;
const STOMP_HOLD = 340;
const CHARGE_TIME = 9;
const HI_KEY = 'clr-hi';
const PROGRESS_KEY = 'clr-progress';

type Mode = 'title' | 'how' | 'map' | 'intro' | 'play' | 'pause' | 'dying' | 'warp' | 'goal' | 'bossclear' | 'over' | 'ending';

const SOLID = new Set(['G', 'B', 'Q', 'U', 'H', 'C']);
const pad = (n: number, w = 6) => String(Math.max(0, Math.floor(n))).padStart(w, '0');
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* storage blocked */
    }
  },
};

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Body extends Box {
  vx: number;
  vy: number;
  ground: boolean;
}

class Hero implements Body {
  x = 0;
  y = 0;
  w = 10;
  h = 14;
  vx = 0;
  vy = 0;
  ground = false;
  dir: 1 | -1 = 1;
  big = false;
  blaster = false;
  jumping = false;
  coyote = 0;
  jumpBuf = 0;
  invuln = 0;
  charge = 0;
  anim = 0;
  shootT = 0;
  growT = 0;
  growFrom: 'small' | 'big' = 'small';
  mover: Mover | null = null;
  skid = false;
  stompChain = 0;
}

interface Enemy extends Body {
  kind: EnemyKind;
  dir: number;
  state: 'walk' | 'flat' | 'dead' | 'shell' | 'slide' | 'hidden';
  t: number;
  anim: number;
  active: boolean;
  chute?: ChuteDef;
  baseY: number;
  rise: number;
  chain: number;
  kickGrace: number;
}

interface Item extends Body {
  kind: 'pack' | 'blaster' | 'charge' | 'lucky';
  rise: number;
  dir: number;
}

interface Mover extends Box {
  def: MoverDef;
  x0: number;
  y0: number;
  t: number;
  dx: number;
  dy: number;
}

interface Boss extends Body {
  kind: BossKind;
  hp: number;
  maxHp: number;
  state: string;
  t: number;
  hurt: number;
  dir: number;
  dead: number;
  jumps: number;
}

interface Shot extends Body {
  kind: 'bubble' | 'lint' | 'steam';
  life: number;
  dir: number;
  bounces: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  kind: 'debris' | 'coin' | 'poof' | 'spark' | 'text';
  text?: string;
  col?: string;
  life: number;
}

interface Garment {
  x: number;
  ramp: string;
  w: number;
  h: number;
}

export class Game {
  W = 400;
  buf = canvas(this.W, H);
  g = ctx(this.buf);
  mode: Mode = 'title';
  modeT = 0;
  t = 0;
  menuIdx = 0;
  taps: { x: number; y: number }[] = [];
  touch = false;
  bot = false;
  god = false;
  botHop = 0;
  botStuck = 0;
  botBack = 0;

  score = 0;
  hi = Number(store.get(HI_KEY)) || 0;
  coins = 0;
  lives = 3;
  unlocked = Math.min(LEVELS.length - 1, Number(store.get(PROGRESS_KEY)) || 0);
  levelIdx = 0;
  mapSel = 0;
  newHi = false;

  lv!: LevelDef;
  grid: string[][] = [];
  contents = new Map<string, Content>();
  multiT = new Map<string, { t: number; n: number }>();
  bumps = new Map<string, number>();
  hero = new Hero();
  enemies: Enemy[] = [];
  items: Item[] = [];
  movers: Mover[] = [];
  shots: Shot[] = [];
  parts: Particle[] = [];
  coinsAt: { x: number; y: number; taken: boolean }[] = [];
  boss: Boss | null = null;
  bossLock = false;
  goldSock: Body | null = null;
  time = 400;
  timeAcc = 0;
  hurried = false;
  cpReached = false;
  camX = 0;
  camLo = 0;
  camHi = 0;
  shake = 0;
  tiles = new Map<ThemeId, Tiles>();
  backs = new Map<ThemeId, Backdrop>();
  garments: Garment[] = [];
  goalPhase = 0;
  goalT = 0;
  sockHung = false;
  warpT = 0;
  warpChute: ChuteDef | null = null;
  warpPhase: 'in' | 'out' = 'in';
  tallyT = 0;
  stars: { x: number; y: number; s: number }[] = [];
  sky = new Map<string, HTMLCanvasElement>();
  logoImg: HTMLCanvasElement;
  subImg: HTMLCanvasElement;
  subSmall: HTMLCanvasElement;
  titleBack: Backdrop;
  titleTiles: Tiles;

  constructor(public A: Art, public input: Input, public debug: boolean) {
    this.logoImg = logo('CAPTAIN LAUNDRY', 16, 1, '#ffffff', '#c9e4ff');
    this.subImg = logo('SUDS RUN', 16, 2, '#fff6c2', '#ffe066');
    this.subSmall = logo('SUDS RUN', 24, 1, '#fff6c2', '#ffe066');
    this.titleBack = this.backdrop('mat');
    this.titleTiles = this.tileset('mat');
    for (let i = 0; i < 60; i++) this.stars.push({ x: Math.random() * 512, y: Math.random() * 150, s: Math.random() });
    this.mapSel = this.unlocked;
    sound.startMusic('title');
  }

  resize(w: number) {
    w = Math.max(WMIN, Math.min(WMAX, Math.round(w)));
    if (w === this.W) return;
    this.W = w;
    this.buf = canvas(w, H);
    this.g = ctx(this.buf);
    if (this.lv) this.updateCamBounds(true);
  }

  tileset(th: ThemeId) {
    let t = this.tiles.get(th);
    if (!t) {
      t = buildTiles(th);
      this.tiles.set(th, t);
    }
    return t;
  }
  backdrop(th: ThemeId) {
    let b = this.backs.get(th);
    if (!b) {
      b = buildBackdrop(th);
      this.backs.set(th, b);
    }
    return b;
  }

  setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.menuIdx = 0;
  }

  // ------------------------------------------------------------------ flow
  newRun() {
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.newHi = false;
    this.hero = new Hero();
    this.mapSel = this.unlocked;
    this.goMap();
  }

  goMap() {
    this.setMode('map');
    sound.startMusic('map');
  }

  startLevel(i: number, fresh = true) {
    this.levelIdx = i;
    this.lv = LEVELS[i];
    if (fresh) this.cpReached = false;
    this.setMode('intro');
    sound.stopMusic();
  }

  loadLevel() {
    const L = this.lv;
    this.grid = L.grid.map((r) => r.slice());
    this.contents = new Map(L.contents);
    this.multiT.clear();
    this.bumps.clear();
    for (const a of L.areas) {
      this.tileset(a.theme);
      this.backdrop(a.theme);
    }
    const keep = this.hero;
    const h = new Hero();
    h.big = keep.big;
    h.blaster = keep.blaster && keep.big;
    h.w = h.big ? 12 : 10;
    h.h = h.big ? 26 : 14;
    this.hero = h;
    const sx = this.cpReached && L.checkpoint !== null ? L.checkpoint + 1 : L.start.tx;
    h.x = sx * T + 3;
    h.y = this.groundTop(sx) * T - h.h;
    this.enemies = L.enemies.map((s) => this.makeEnemy(s.kind, s.tx * T, s.floor * T));
    for (const c of L.chutes) if (c.pin) this.enemies.push({ ...this.makeEnemy('chutePin', c.tx * T + 8, c.ty * T), chute: c });
    this.items = [];
    this.shots = [];
    this.parts = [];
    this.coinsAt = L.coins.map((c) => ({ x: c.tx * T + 1, y: c.ty * T + 1, taken: false }));
    this.movers = L.movers.map((d) => ({ def: d, x: d.tx * T, y: d.ty * T, w: d.w * T, h: 8, x0: d.tx * T, y0: d.ty * T, t: 0, dx: 0, dy: 0 }));
    this.boss = null;
    this.bossLock = false;
    this.goldSock = null;
    this.time = L.time;
    this.timeAcc = 0;
    this.hurried = false;
    this.shake = 0;
    this.sockHung = false;
    const r = mulberry(L.id.charCodeAt(0) * 31 + L.id.charCodeAt(2));
    const ramps = ['#ffffff', '#f58fb7', '#8acdf2', '#f9d23a', '#6fd27a', '#b27ff0'];
    this.garments = [];
    for (let i = 0; i < 5; i++) this.garments.push({ x: 0.14 + i * 0.17, ramp: ramps[Math.floor(r() * ramps.length)], w: 8 + Math.floor(r() * 4), h: 10 + Math.floor(r() * 6) });
    this.updateCamBounds(true);
    this.camX = Math.max(this.camLo, Math.min(this.camHi, h.x - this.W * 0.35));
    this.setMode('play');
    sound.startMusic(L.music);
  }

  makeEnemy(kind: EnemyKind, x: number, floorY: number): Enemy {
    const dims: Record<EnemyKind, [number, number]> = { sock: [12, 14], pin: [10, 22], bunny: [12, 12], hamper: [14, 18], sheet: [16, 10], chutePin: [10, 20] };
    const [w, h] = dims[kind];
    const e: Enemy = { kind, x: x + (T - w) / 2, y: floorY - h, w, h, vx: 0, vy: 0, ground: false, dir: -1, state: 'walk', t: Math.random() * 2, anim: 0, active: false, baseY: floorY - h, rise: 0, chain: 0, kickGrace: 0 };
    if (kind === 'sheet') {
      e.y = e.baseY = floorY - 16 * 4;
    }
    if (kind === 'chutePin') {
      e.x = x + 8 - w / 2;
      e.y = floorY;
      e.baseY = floorY;
      e.state = 'hidden';
      e.t = 1;
    }
    return e;
  }

  /** Top row of the solid column rising from the bottom of the level at `tx`. */
  groundTop(tx: number) {
    let y = ROWS;
    while (y > 0 && SOLID.has(this.grid[y - 1]?.[tx] ?? '.')) y--;
    return y === ROWS ? this.floorBelow(tx, 0) : y;
  }

  floorBelow(tx: number, ty: number) {
    for (let y = Math.max(0, ty); y < ROWS; y++) if (SOLID.has(this.grid[y]?.[tx] ?? '.') || this.grid[y]?.[tx] === '-') return y;
    return FLOOR;
  }

  area() {
    const tx = Math.floor((this.hero.x + this.hero.w / 2) / T);
    return this.lv.areas.find((a) => tx >= a.x0 && tx <= a.x1) ?? this.lv.areas[0];
  }

  updateCamBounds(snap = false) {
    const a = this.area();
    let lo = a.x0 * T,
      hi = (a.x1 + 1) * T - this.W;
    if (this.bossLock && this.lv.boss) {
      lo = this.lv.boss.arena * T;
      hi = (this.lv.boss.arena + 30) * T - this.W;
    }
    if (hi < lo) lo = hi = (lo + hi) / 2;
    this.camLo = lo;
    this.camHi = hi;
    if (snap) this.camX = Math.max(lo, Math.min(hi, this.camX));
  }

  addScore(n: number, x?: number, y?: number) {
    this.score += n;
    if (x !== undefined && y !== undefined) this.popup(n >= 1000 && n % 1000 === 0 ? `${n / 1000}K` : String(n), x, y);
  }

  popup(text: string, x: number, y: number, col = '#ffffff') {
    this.parts.push({ kind: 'text', text, x, y, vx: 0, vy: -30, t: 0, life: 0.9, col });
  }

  gainLife(x: number, y: number) {
    this.lives = Math.min(99, this.lives + 1);
    this.popup('1UP', x, y, '#7dff8a');
    sound.play('oneup');
  }

  addCoin(x: number, y: number) {
    this.coins++;
    this.addScore(200);
    sound.play('coin');
    if (this.coins >= 100) {
      this.coins -= 100;
      this.gainLife(x, y);
    }
  }

  saveHi() {
    if (this.score > this.hi) {
      this.hi = this.score;
      this.newHi = true;
      store.set(HI_KEY, String(this.hi));
    }
  }

  unlock(i: number) {
    if (i > this.unlocked) {
      this.unlocked = Math.min(LEVELS.length - 1, i);
      store.set(PROGRESS_KEY, String(this.unlocked));
    }
  }

  pauseNow() {
    if (this.mode !== 'play') return;
    this.setMode('pause');
    sound.play('pause');
    sound.stopMusic();
  }

  // ------------------------------------------------------------------ tiles
  tile(tx: number, ty: number) {
    if (ty < 0) return '.';
    if (ty >= ROWS) return '.';
    if (tx < 0 || tx >= this.lv.w) return 'H';
    return this.grid[ty][tx];
  }
  solidAt(tx: number, ty: number) {
    return SOLID.has(this.tile(tx, ty));
  }

  /** Moves a body through the tile map. Returns what it touched. */
  move(b: Body, dt: number, oneWay = true) {
    const res = { wall: 0, ceil: null as null | { tx: number; ty: number }[], landed: false };
    // X
    b.x += b.vx * dt;
    let y0 = Math.floor(b.y / T),
      y1 = Math.floor((b.y + b.h - 0.01) / T);
    if (b.vx > 0) {
      const tx = Math.floor((b.x + b.w) / T);
      for (let ty = y0; ty <= y1; ty++)
        if (this.solidAt(tx, ty)) {
          b.x = tx * T - b.w;
          res.wall = 1;
          break;
        }
    } else if (b.vx < 0) {
      const tx = Math.floor(b.x / T);
      for (let ty = y0; ty <= y1; ty++)
        if (this.solidAt(tx, ty)) {
          b.x = (tx + 1) * T;
          res.wall = -1;
          break;
        }
    }
    // Y
    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    const x0 = Math.floor(b.x / T),
      x1 = Math.floor((b.x + b.w - 0.01) / T);
    b.ground = false;
    if (b.vy >= 0) {
      const ty = Math.floor((b.y + b.h) / T);
      for (let tx = x0; tx <= x1; tx++) {
        const c = this.tile(tx, ty);
        if (SOLID.has(c) || (oneWay && c === '-' && prevBottom <= ty * T + 0.5)) {
          b.y = ty * T - b.h;
          b.vy = 0;
          b.ground = true;
          res.landed = true;
          break;
        }
      }
    } else {
      const ty = Math.floor(b.y / T);
      const hit: { tx: number; ty: number }[] = [];
      for (let tx = x0; tx <= x1; tx++) if (this.solidAt(tx, ty)) hit.push({ tx, ty });
      if (hit.length) {
        b.y = (ty + 1) * T;
        b.vy = 0;
        res.ceil = hit;
      }
    }
    return res;
  }

  /** True when the tile under the body's leading foot is empty (used by ledge-aware walkers). */
  ledgeAhead(b: Body, dir: number) {
    const fx = dir > 0 ? b.x + b.w + 1 : b.x - 1;
    const ty = Math.floor((b.y + b.h + 2) / T);
    const c = this.tile(Math.floor(fx / T), ty);
    return !SOLID.has(c) && c !== '-';
  }

  // ------------------------------------------------------------------ update
  update(dt: number) {
    this.t += dt;
    this.modeT += dt;
    switch (this.mode) {
      case 'title':
        return this.updateTitle();
      case 'how':
        if (this.input.confirm() || this.input.back() || this.taps.length) {
          this.taps = [];
          sound.play('select');
          this.setMode('title');
          this.menuIdx = 1;
        }
        return;
      case 'map':
        return this.updateMap();
      case 'intro':
        if (this.modeT > 2.2 || (this.modeT > 0.5 && (this.input.confirm() || this.taps.length))) {
          this.taps = [];
          this.loadLevel();
        }
        return;
      case 'pause':
        return this.updatePause();
      case 'over':
        if (this.modeT > 4 || (this.modeT > 1.2 && (this.input.confirm() || this.taps.length))) {
          this.taps = [];
          this.setMode('title');
          sound.startMusic('title');
        }
        return;
      case 'ending':
        this.updateEnding(dt);
        return;
    }
    // in-level modes
    if (this.input.pressed('pause') || this.input.pressed('start')) {
      if (this.mode === 'play') return this.pauseNow();
    }
    this.taps = [];
    if (this.mode === 'play') this.updatePlay(dt);
    else if (this.mode === 'dying') this.updateDying(dt);
    else if (this.mode === 'warp') this.updateWarp(dt);
    else if (this.mode === 'goal') this.updateGoal(dt);
    else if (this.mode === 'bossclear') this.updateBossClear(dt);
    this.updateParts(dt);
    this.updateCamera(dt);
  }

  debugAction(key: string) {
    const h = this.hero;
    if (!this.lv || (this.mode !== 'play' && key !== 'KeyU')) return;
    switch (key) {
      case 'KeyN':
        if (this.lv.goal !== null) {
          h.x = this.lv.goal * T - 24;
          h.y = 40;
        } else if (this.lv.boss) {
          h.x = (this.lv.boss.arena + 4) * T;
          h.y = 100;
        }
        break;
      case 'KeyG':
        this.god = !this.god;
        break;
      case 'KeyB':
        if (!h.big) this.grow();
        else if (!h.blaster) h.blaster = true;
        else {
          h.blaster = false;
          h.big = false;
          h.y += h.h - 14;
          h.h = 14;
          h.w = 10;
        }
        break;
      case 'KeyO':
        this.kill();
        break;
      case 'KeyT':
        h.charge = CHARGE_TIME;
        sound.startMusic('charge');
        break;
      case 'KeyL':
        this.lives++;
        break;
      case 'KeyU':
        this.unlock(LEVELS.length - 1);
        break;
      case 'BracketRight':
        h.x += 10 * T;
        h.y = 20;
        break;
      case 'BracketLeft':
        h.x -= 10 * T;
        h.y = 20;
        break;
    }
  }

  updatePlay(dt: number) {
    const h = this.hero;
    if (h.growT > 0) {
      h.growT -= dt;
      return;
    }
    // timer
    this.timeAcc += dt;
    while (this.timeAcc >= 0.4) {
      this.timeAcc -= 0.4;
      if (this.time > 0) this.time--;
      if (this.time === 100 && !this.hurried) {
        this.hurried = true;
        sound.play('hurry');
        sound.rate = 1.3;
      }
      if (this.time <= 0) return this.kill();
    }
    if (this.bot) this.botThink(dt);
    this.updateMovers(dt);
    this.updateHero(dt);
    if (this.mode !== 'play') return;
    this.updateEnemies(dt);
    this.updateItems(dt);
    this.updateShots(dt);
    this.updateBoss(dt);
    this.updateCoins();
    this.updateBlocks(dt);
    this.checkVents();
    if (h.charge > 0) {
      h.charge -= dt;
      if (h.charge <= 0) sound.startMusic(this.bossLock ? 'boss' : this.lv.music);
      else if (Math.random() < dt * 20) this.parts.push({ kind: 'spark', x: h.x + Math.random() * h.w, y: h.y + Math.random() * h.h, vx: 0, vy: -20, t: 0, life: 0.3 });
    }
    if (h.invuln > 0) h.invuln -= dt;
    // checkpoint
    const L = this.lv;
    if (L.checkpoint !== null && !this.cpReached && h.x > L.checkpoint * T) {
      this.cpReached = true;
      sound.play('checkpoint');
      this.popup('CHECKPOINT', L.checkpoint * T + 8, h.y - 10, '#ffe066');
    }
    // goal pole
    if (L.goal !== null && h.x + h.w > L.goal * T + 4 && this.area() === L.areas[0]) this.startGoal();
    // boss arena
    if (L.boss && !this.bossLock && h.x > (L.boss.arena + 2) * T) this.startBoss();
    // fell
    if (h.y > H + 8) this.kill(true);
  }

  updateMovers(dt: number) {
    for (const m of this.movers) {
      m.t += dt;
      const d = m.def;
      const span = Math.abs(d.range) * T;
      const period = (span * 2) / d.speed;
      const ph = (m.t % period) / period;
      const tri = ph < 0.5 ? ph * 2 : 2 - ph * 2;
      const eased = 0.5 - 0.5 * Math.cos(tri * Math.PI);
      const off = eased * span * Math.sign(d.range);
      const nx = d.axis === 'x' ? m.x0 + off : m.x0;
      const ny = d.axis === 'y' ? m.y0 + off : m.y0;
      m.dx = nx - m.x;
      m.dy = ny - m.y;
      m.x = nx;
      m.y = ny;
    }
  }

  updateHero(dt: number) {
    const h = this.hero;
    const k = this.input;
    const dx = k.dx();
    const run = k.held('run');
    // carried by a lift
    if (h.mover) {
      h.x += h.mover.dx;
      h.y = h.mover.y - h.h;
    }
    const max = run ? RUN : WALK;
    h.skid = false;
    if (dx) {
      const acc = h.ground ? (run ? RUN_ACC : ACC) : AIR_ACC;
      if (h.ground && Math.sign(h.vx) === -dx && Math.abs(h.vx) > 30) {
        h.vx += dx * SKID * dt;
        h.skid = true;
      } else if (Math.abs(h.vx) < max || Math.sign(h.vx) !== dx) h.vx += dx * acc * dt;
      else if (h.ground) h.vx -= Math.sign(h.vx) * DEC * 0.5 * dt;
      if (h.ground) h.dir = dx as 1 | -1;
    } else if (h.ground) {
      const s = Math.sign(h.vx);
      h.vx -= s * DEC * dt;
      if (Math.sign(h.vx) !== s) h.vx = 0;
    }
    if (!h.ground && dx) h.dir = dx as 1 | -1;
    // jump with coyote time and a short input buffer
    if (k.pressed('jump')) h.jumpBuf = 0.12;
    else h.jumpBuf -= dt;
    if (h.ground || h.mover) h.coyote = 0.08;
    else h.coyote -= dt;
    if (h.jumpBuf > 0 && h.coyote > 0) {
      h.vy = -(JUMP_V + Math.abs(h.vx) * 0.25);
      h.jumping = true;
      h.ground = false;
      h.mover = null;
      h.coyote = 0;
      h.jumpBuf = 0;
      sound.play(h.big ? 'jumpBig' : 'jump');
    }
    if (h.jumping && !k.held('jump') && h.vy < -120) h.vy = -120;
    const grav = h.vy < 0 && k.held('jump') && h.jumping ? G_HOLD : G;
    if (!h.mover) h.vy = Math.min(MAX_FALL, h.vy + grav * dt);
    // shooting
    if (h.shootT > 0) h.shootT -= dt;
    if (k.pressed('run') && h.blaster && this.shots.filter((s) => s.kind === 'bubble').length < 2) {
      this.shots.push({ kind: 'bubble', x: h.x + (h.dir > 0 ? h.w : -8), y: h.y + (h.big ? 8 : 4), w: 8, h: 8, vx: h.dir * 210, vy: 60, ground: false, life: 2.5, dir: h.dir, bounces: 0 });
      h.shootT = 0.18;
      sound.play('shoot');
    }
    // integrate
    const prevBottom = h.y + h.h;
    const onMover = h.mover;
    if (onMover) {
      const save = h.vy;
      h.vy = 0;
      const r = this.move(h, dt);
      h.vy = save;
      if (r.wall) h.vx = 0;
      if (h.x + h.w < onMover.x || h.x > onMover.x + onMover.w) h.mover = null;
      else h.ground = true;
    } else {
      const r = this.move(h, dt);
      if (r.wall) h.vx = 0;
      if (r.ceil) this.headBump(r.ceil);
    }
    // area walls
    const a = this.area();
    const lo = this.bossLock && this.lv.boss ? (this.lv.boss.arena + 1) * T : a.x0 * T;
    const hi = this.bossLock && this.lv.boss ? (this.lv.boss.arena + 29) * T : (a.x1 + 1) * T;
    if (h.x < lo) {
      h.x = lo;
      h.vx = Math.max(0, h.vx);
    }
    if (h.x + h.w > hi) {
      h.x = hi - h.w;
      h.vx = Math.min(0, h.vx);
    }
    // land on lifts
    if (!h.mover && h.vy >= 0) {
      for (const m of this.movers) {
        if (h.x + h.w > m.x && h.x < m.x + m.w && prevBottom <= m.y - m.dy + 1 && h.y + h.h >= m.y) {
          h.mover = m;
          h.y = m.y - h.h;
          h.vy = 0;
          h.ground = true;
          break;
        }
      }
    }
    if (h.ground) {
      h.jumping = false;
      if (!h.mover || h.vy >= 0) h.stompChain = 0;
    }
    h.anim += (Math.abs(h.vx) / 14) * dt * (h.big ? 1 : 1.4);
    // hazards
    const tl = Math.floor(h.x / T),
      tr = Math.floor((h.x + h.w - 1) / T);
    const tb = Math.floor((h.y + h.h - 2) / T);
    for (let tx = tl; tx <= tr; tx++) if (this.tile(tx, tb) === 'L' || this.tile(tx, tb + 1) === 'L') {
      if (h.y + h.h > (FLOOR + 1) * T + 2) return this.kill(true);
    }
    // enter a chute
    if (k.held('down') && h.ground && !h.mover) {
      for (const c of this.lv.chutes) {
        if (!c.to) continue;
        const cx = c.tx * T + 16;
        if (Math.abs(h.x + h.w / 2 - cx) < 9 && Math.abs(h.y + h.h - c.ty * T) < 1) {
          this.startWarp(c);
          return;
        }
      }
    }
  }

  headBump(cells: { tx: number; ty: number }[]) {
    const h = this.hero;
    const cx = h.x + h.w / 2;
    cells.sort((a, b) => Math.abs(a.tx * T + 8 - cx) - Math.abs(b.tx * T + 8 - cx));
    const { tx, ty } = cells[0];
    // Nudge past corners instead of bonking on the last few pixels of a block.
    const overlapPx = Math.min(h.x + h.w, (tx + 1) * T) - Math.max(h.x, tx * T);
    if (cells.length === 1 && overlapPx <= 4 && this.tile(tx, ty) !== 'Q') {
      const goRight = cx > tx * T + 8;
      const nx = goRight ? (tx + 1) * T : tx * T - h.w;
      const yTop = Math.floor((h.y - 1) / T);
      const col = Math.floor((goRight ? nx : nx + h.w - 1) / T);
      if (!this.solidAt(col, yTop)) {
        h.x = nx;
        h.vy = Math.min(h.vy, -60);
        return;
      }
    }
    this.bumpTile(tx, ty, true);
  }

  bumpTile(tx: number, ty: number, byHero: boolean) {
    const c = this.tile(tx, ty);
    const key = `${tx},${ty}`;
    const content = this.contents.get(key);
    const h = this.hero;
    if (c === 'Q' || (c === 'B' && content)) {
      this.bumps.set(key, 0.18);
      this.bumpAbove(tx, ty);
      if (content === 'multi') {
        let m = this.multiT.get(key);
        if (!m) {
          m = { t: 4, n: 0 };
          this.multiT.set(key, m);
        }
        m.n++;
        this.coinPop(tx, ty);
        if (m.n >= 10 || m.t <= 0) {
          this.grid[ty][tx] = 'U';
          this.contents.delete(key);
        }
        return;
      }
      this.grid[ty][tx] = 'U';
      this.contents.delete(key);
      if (!content || content === 'coin') this.coinPop(tx, ty);
      else {
        let kind: Item['kind'] = 'pack';
        if (content === 'power') kind = h.big ? 'blaster' : 'pack';
        if (content === 'charge') kind = 'charge';
        if (content === 'life') kind = 'lucky';
        this.items.push({ kind, x: tx * T + 1, y: ty * T, w: 14, h: 14, vx: 0, vy: 0, ground: false, rise: 15, dir: 1 });
        sound.play('sprout');
      }
    } else if (c === 'B') {
      this.bumpAbove(tx, ty);
      if (h.big && byHero) {
        this.grid[ty][tx] = '.';
        sound.play('break');
        this.addScore(50);
        for (let i = 0; i < 4; i++)
          this.parts.push({ kind: 'debris', x: tx * T + 4 + (i % 2) * 8, y: ty * T + 4 + Math.floor(i / 2) * 8, vx: (i % 2 ? 1 : -1) * rand(50, 80), vy: -rand(180, 280) + Math.floor(i / 2) * 60, t: 0, life: 1.4 });
      } else {
        this.bumps.set(key, 0.18);
        sound.play('bump');
      }
    } else if (byHero) sound.play('bump');
  }

  /** Bumping a block from below knocks over whatever stands on it. */
  bumpAbove(tx: number, ty: number) {
    const top = ty * T;
    const box: Box = { x: tx * T, y: top - 4, w: T, h: 4 };
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.kind === 'chutePin' || !e.active) continue;
      if (overlap(e, box)) this.killEnemy(e, 'flip', 100);
    }
    for (const it of this.items) if (it.rise <= 0 && overlap(it, box)) {
      it.vy = -220;
      it.dir = it.x + it.w / 2 < tx * T + 8 ? -1 : 1;
    }
    for (const c of this.coinsAt) if (!c.taken && c.x >= tx * T - 2 && c.x <= tx * T + 2 && c.y + 14 >= top - 2 && c.y < top) {
      c.taken = true;
      this.coinPop(tx, ty - 1);
    }
  }

  coinPop(tx: number, ty: number) {
    this.parts.push({ kind: 'coin', x: tx * T + 1, y: ty * T - 8, vx: 0, vy: -260, t: 0, life: 0.55 });
    this.addCoin(tx * T + 8, ty * T - 16);
  }

  updateBlocks(dt: number) {
    for (const [k, v] of this.bumps) {
      const n = v - dt;
      if (n <= 0) this.bumps.delete(k);
      else this.bumps.set(k, n);
    }
    for (const [, m] of this.multiT) m.t -= dt;
  }

  updateCoins() {
    const h = this.hero;
    for (const c of this.coinsAt) {
      if (c.taken) continue;
      if (c.x < this.camX - 32 || c.x > this.camX + this.W + 32) continue;
      if (overlap(h, { x: c.x, y: c.y, w: 14, h: 14 })) {
        c.taken = true;
        this.addCoin(c.x + 7, c.y);
      }
    }
  }

  // ------------------------------------------------------------------ hero state
  hurt() {
    const h = this.hero;
    if (this.god || h.charge > 0 || h.invuln > 0 || h.growT > 0) return;
    if (h.blaster) {
      h.blaster = false;
      h.invuln = 2;
      sound.play('shrink');
    } else if (h.big) {
      h.big = false;
      h.growFrom = 'big';
      h.growT = 0.7;
      h.y += h.h - 14;
      h.h = 14;
      h.w = 10;
      h.invuln = 2.4;
      sound.play('shrink');
    } else this.kill();
  }

  grow() {
    const h = this.hero;
    if (h.big) return;
    h.big = true;
    h.growFrom = 'small';
    h.growT = 0.7;
    h.y -= 26 - h.h;
    h.h = 26;
    h.x -= 1;
    h.w = 12;
    sound.play('grow');
  }

  kill(fell = false) {
    if (this.mode !== 'play' && this.mode !== 'warp') return;
    if (this.god && !fell && this.time > 0) return;
    if (this.god && fell) {
      this.hero.y = -20;
      this.hero.vy = 0;
      return;
    }
    const h = this.hero;
    h.big = false;
    h.blaster = false;
    h.charge = 0;
    h.vx = 0;
    h.vy = fell ? -200 : 0;
    this.setMode('dying');
    sound.stopMusic();
    sound.play('die');
  }

  updateDying(dt: number) {
    const h = this.hero;
    if (this.modeT > 0.5) {
      if (h.vy === 0 && this.modeT < 0.6) h.vy = -330;
      h.vy = Math.min(MAX_FALL, h.vy + 900 * dt);
      h.y += h.vy * dt;
    }
    if (this.modeT > 3) {
      this.lives--;
      if (this.lives <= 0) {
        this.saveHi();
        this.setMode('over');
        sound.play('gameover');
      } else {
        this.hero = new Hero();
        this.startLevel(this.levelIdx, false);
      }
    }
  }

  // ------------------------------------------------------------------ chutes
  startWarp(c: ChuteDef) {
    const h = this.hero;
    this.warpChute = c;
    this.warpPhase = 'in';
    this.warpT = 0;
    h.x = c.tx * T + 16 - h.w / 2;
    h.vx = 0;
    h.vy = 0;
    this.setMode('warp');
    sound.play('chute');
  }

  updateWarp(dt: number) {
    const h = this.hero;
    this.warpT += dt;
    if (this.warpPhase === 'in') {
      h.y += 30 * dt;
      if (this.warpT > 0.9) {
        const to = this.warpChute!.to!;
        if ('chute' in to) {
          const c = this.lv.chutes[to.chute];
          this.warpChute = c;
          this.warpPhase = 'out';
          this.warpT = 0;
          h.x = c.tx * T + 16 - h.w / 2;
          h.y = c.ty * T;
          sound.play('chute');
        } else {
          h.x = to.tx * T;
          h.y = to.ty * T;
          h.vy = 0;
          this.setMode('play');
        }
        this.updateCamBounds();
        this.camX = Math.max(this.camLo, Math.min(this.camHi, h.x - this.W * 0.35));
      }
    } else {
      h.y -= 30 * dt;
      const top = this.warpChute!.ty * T - h.h;
      if (h.y <= top) {
        h.y = top;
        h.ground = true;
        this.setMode('play');
      }
    }
  }

  // ------------------------------------------------------------------ goal
  poleBase() {
    return this.floorBelow(this.lv.goal!, 2) * T;
  }

  startGoal() {
    const h = this.hero;
    const px = this.lv.goal! * T;
    const base = this.poleBase();
    const frac = Math.max(0, Math.min(1, (base - (h.y + h.h)) / 140));
    const pts = frac > 0.92 ? 5000 : frac > 0.7 ? 2000 : frac > 0.45 ? 800 : frac > 0.2 ? 400 : 100;
    this.addScore(pts, px + 20, h.y);
    h.x = px + 7 - h.w;
    h.vx = 0;
    h.vy = 0;
    h.dir = 1;
    h.charge = 0;
    this.goalPhase = 0;
    this.goalT = 0;
    this.setMode('goal');
    sound.stopMusic();
    sound.play('line');
  }

  updateGoal(dt: number) {
    const h = this.hero;
    this.goalT += dt;
    const base = this.poleBase();
    const px = this.lv.goal! * T;
    if (this.goalPhase === 0) {
      h.y = Math.min(base - h.h, h.y + 150 * dt);
      if (h.y >= base - h.h && this.goalT > 0.5) {
        this.goalPhase = 1;
        this.goalT = 0;
        this.sockHung = true;
        const { lx, ly } = this.sockSpot();
        for (let i = 0; i < 8; i++) this.parts.push({ kind: 'spark', x: lx, y: ly, vx: Math.cos(i) * 60, vy: Math.sin(i) * 60, t: 0, life: 0.5 });
        sound.play('clear');
      }
    } else if (this.goalPhase === 1) {
      if (this.goalT > 0.6) {
        this.goalPhase = 2;
        this.goalT = 0;
        h.x = px + 9;
      }
    } else if (this.goalPhase === 2) {
      h.vx = 60;
      h.vy = Math.min(MAX_FALL, h.vy + G * dt);
      this.move(h, dt);
      h.anim += 4 * dt;
      if (h.x + h.w / 2 >= this.shopX() + 120) {
        this.goalPhase = 3;
        this.goalT = 0;
        this.tallyT = 0;
      }
    } else if (this.goalPhase === 3) {
      this.tallyT += dt;
      while (this.tallyT > 0.012 && this.time > 0) {
        this.tallyT -= 0.012;
        const n = Math.min(this.time, 2);
        this.time -= n;
        this.score += n * 50;
        sound.play('tick');
      }
      if (this.time <= 0 && this.goalT > 1) {
        this.goalPhase = 4;
        this.goalT = 0;
      }
    } else if (this.goalT > 1.4) this.finishLevel();
  }

  shopX() {
    return (this.lv.goal! + 4) * T;
  }

  sockSpot() {
    const base = this.poleBase();
    const px = this.lv.goal! * T + 7;
    const sx = this.shopX() + 10;
    const t = 0.82;
    return { lx: px + (sx - px) * t, ly: base - 148 + (base - 100 - (base - 148)) * t + Math.sin(t * Math.PI) * 6 };
  }

  finishLevel() {
    this.saveHi();
    this.unlock(this.levelIdx + 1);
    this.cpReached = false;
    const h = this.hero;
    const keep = new Hero();
    keep.big = h.big;
    keep.blaster = h.blaster;
    this.hero = keep;
    if (this.levelIdx >= LEVELS.length - 1) {
      this.setMode('ending');
      sound.startMusic('ending');
      return;
    }
    this.mapSel = Math.min(this.unlocked, this.levelIdx + 1);
    this.goMap();
  }

  // ------------------------------------------------------------------ boss
  startBoss() {
    const L = this.lv;
    const ar = L.boss!.arena;
    this.bossLock = true;
    for (let y = 0; y < FLOOR; y++) if (!SOLID.has(this.grid[y][ar])) this.grid[y][ar] = 'H';
    for (let y = 0; y < FLOOR; y++) if (!SOLID.has(this.grid[y][ar + 29])) this.grid[y][ar + 29] = 'H';
    for (let i = 0; i < 4; i++) this.parts.push({ kind: 'poof', x: ar * T + 8, y: (5 + i * 2) * T, vx: 0, vy: 0, t: 0, life: 0.4 });
    const golem = L.boss!.kind === 'golem';
    const w = golem ? 38 : 48,
      hh = golem ? 36 : 34;
    this.boss = { kind: L.boss!.kind, x: (ar + 22) * T, y: 5 * T, w, h: hh, vx: 0, vy: 0, ground: false, hp: golem ? 6 : 8, maxHp: golem ? 6 : 8, state: 'enter', t: 0, hurt: 0, dir: -1, dead: 0, jumps: 0 };
    this.updateCamBounds();
    sound.startMusic('boss');
    sound.play('bossJump');
  }

  damageBoss(n: number) {
    const b = this.boss;
    if (!b || b.hurt > 0 || b.dead) return false;
    b.hp -= n;
    b.hurt = 1;
    this.addScore(1000, b.x + b.w / 2, b.y);
    sound.play('bossHit');
    this.shake = 0.25;
    if (b.hp <= 0) {
      b.dead = 0.001;
      b.vx = 0;
      sound.stopMusic();
      sound.play('bossDown');
      this.addScore(5000, b.x + b.w / 2, b.y - 12);
      for (const e of this.enemies) if (e.state !== 'dead') this.killEnemy(e, 'flip', 0);
      this.shots = this.shots.filter((s) => s.kind === 'bubble');
    }
    return true;
  }

  updateBoss(dt: number) {
    const b = this.boss;
    const h = this.hero;
    if (this.goldSock) {
      const s = this.goldSock;
      s.vy = Math.min(200, s.vy + 600 * dt);
      this.move(s, dt);
      if (overlap(s, h)) this.startBossClear();
    }
    if (!b) return;
    if (b.dead) {
      b.dead += dt;
      if (Math.random() < dt * 14) this.parts.push({ kind: 'poof', x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: 0, t: 0, life: 0.4 });
      if (b.dead > 2) {
        this.boss = null;
        const ar = this.lv.boss!.arena;
        this.goldSock = { x: (ar + 14) * T, y: 5 * T, w: 18, h: 18, vx: 0, vy: 0, ground: false };
        sound.play('sprout');
      }
      return;
    }
    if (b.hurt > 0) b.hurt -= dt;
    b.t += dt;
    const toward = h.x + h.w / 2 < b.x + b.w / 2 ? -1 : 1;
    const rage = 1 + (1 - b.hp / b.maxHp) * 0.8;
    b.vy = Math.min(MAX_FALL, b.vy + 900 * dt);
    if (b.kind === 'golem') {
      switch (b.state) {
        case 'enter':
          if (b.ground) {
            b.state = 'walk';
            b.t = 0;
            this.shake = 0.3;
          }
          break;
        case 'walk':
          b.dir = toward;
          b.vx = b.dir * 36 * rage;
          if (b.t > 1.6 / rage) {
            b.state = 'spit';
            b.t = 0;
            b.vx = 0;
          }
          break;
        case 'spit':
          b.vx = 0;
          if (b.t > 0.45 && b.t - dt <= 0.45) {
            const n = b.hp <= 3 ? 3 : 2;
            for (let i = 0; i < n; i++)
              this.shots.push({ kind: 'lint', x: b.x + b.w / 2 - 5, y: b.y + 14, w: 9, h: 9, vx: b.dir * (70 + i * 45), vy: -240 + i * 30, ground: false, life: 3, dir: b.dir, bounces: 0 });
            sound.play('spit');
          }
          if (b.t > 1) {
            b.state = 'jump';
            b.t = 0;
          }
          break;
        case 'jump':
          if (b.t < dt * 1.5) {
            b.vy = -400;
            b.vx = toward * 90 * rage;
            b.ground = false;
            sound.play('bossJump');
          } else if (b.ground) {
            b.vx = 0;
            this.shake = 0.3;
            sound.play('bossJump');
            b.jumps++;
            if (b.hp <= 4 && b.jumps % 2 === 0 && this.enemies.filter((e) => e.state !== 'dead' && e.active).length < 2) {
              const e = this.makeEnemy('bunny', (this.lv.boss!.arena + 3 + Math.floor(Math.random() * 22)) * T, 5 * T);
              e.active = true;
              this.enemies.push(e);
            }
            b.state = 'walk';
            b.t = 0;
          }
          break;
      }
    } else {
      switch (b.state) {
        case 'enter':
          if (b.ground) {
            b.state = 'walk';
            b.t = 0;
            this.shake = 0.3;
          }
          break;
        case 'walk':
          b.dir = toward;
          b.vx = b.dir * 40 * rage;
          if (b.t > 1.3 / rage) {
            b.state = Math.random() < 0.5 ? 'steam' : 'windup';
            b.t = 0;
            b.vx = 0;
          }
          break;
        case 'steam':
          b.vx = 0;
          if (b.t > 0.4 && b.t - dt <= 0.4) this.steamWave(b, b.dir);
          if (b.hp <= 4 && b.t > 0.9 && b.t - dt <= 0.9) this.steamWave(b, b.dir);
          if (b.t > 1.4) {
            b.state = 'jump';
            b.t = 0;
          }
          break;
        case 'windup':
          b.vx = 0;
          b.dir = toward;
          if (b.t > 0.7) {
            b.state = 'charge';
            b.t = 0;
            sound.play('steam');
          }
          break;
        case 'charge':
          b.vx = b.dir * 250 * Math.min(1.3, rage);
          break;
        case 'jump':
          if (b.t < dt * 1.5) {
            b.vy = -420;
            b.vx = toward * 100 * rage;
            b.ground = false;
            sound.play('bossJump');
          } else if (b.ground) {
            b.vx = 0;
            this.shake = 0.35;
            sound.play('bossJump');
            this.steamWave(b, -1);
            this.steamWave(b, 1);
            b.state = 'walk';
            b.t = 0;
          }
          break;
      }
    }
    const r = this.move(b, dt, false);
    if (r.wall && b.state === 'charge') {
      this.shake = 0.35;
      sound.play('bossJump');
      b.vx = 0;
      b.dir = -b.dir;
      b.state = 'walk';
      b.t = 0;
    }
    // contact with the hero
    if (!overlap(h, b)) return;
    if (h.charge > 0) {
      if (this.damageBoss(2)) {
        h.vx = -toward * 140;
      }
      return;
    }
    const prevBottom = h.y + h.h - h.vy / 120;
    if (h.vy > 0 && prevBottom <= b.y + 12) {
      h.y = b.y - h.h;
      h.vy = -(this.input.held('jump') ? 420 : 320);
      h.jumping = true;
      if (!this.damageBoss(2)) sound.play('stomp');
      return;
    }
    if (b.hurt <= 0.6) this.hurt();
  }

  steamWave(b: Boss, dir: number) {
    this.shots.push({ kind: 'steam', x: b.x + (dir > 0 ? b.w - 8 : -8), y: b.y + b.h - 14, w: 14, h: 12, vx: dir * 120, vy: 0, ground: false, life: 4, dir, bounces: 0 });
    sound.play('steam');
  }

  startBossClear() {
    this.goldSock = null;
    this.setMode('bossclear');
    this.tallyT = 0;
    const h = this.hero;
    h.vx = 0;
    sound.stopMusic();
    sound.play('worldclear');
  }

  updateBossClear(dt: number) {
    const h = this.hero;
    h.vy = Math.min(MAX_FALL, h.vy + G * dt);
    h.vx = 0;
    this.move(h, dt);
    if (this.modeT > 2.4) {
      this.tallyT += dt;
      while (this.tallyT > 0.012 && this.time > 0) {
        this.tallyT -= 0.012;
        const n = Math.min(this.time, 2);
        this.time -= n;
        this.score += n * 50;
        sound.play('tick');
      }
    }
    if (this.modeT > 5.5 && this.time <= 0) this.finishLevel();
  }

  // ------------------------------------------------------------------ enemies
  killEnemy(e: Enemy, how: 'stomp' | 'flip', pts: number) {
    if (how === 'stomp' && e.kind === 'sock') {
      e.state = 'flat';
      e.t = 0.5;
      e.vx = 0;
    } else {
      e.state = 'dead';
      e.vy = -220;
      e.vx = (Math.random() < 0.5 ? -1 : 1) * 40;
    }
    if (pts) this.addScore(pts, e.x + e.w / 2, e.y);
  }

  chainPoints(n: number) {
    const table = [100, 200, 400, 500, 800, 1000, 2000, 4000, 5000, 8000];
    return table[Math.min(n, table.length - 1)];
  }

  updateEnemies(dt: number) {
    const h = this.hero;
    for (const e of this.enemies) {
      if (!e.active) {
        if (e.x < this.camX + this.W + 24 && e.x > this.camX - 48) {
          e.active = true;
          e.dir = h.x < e.x ? -1 : 1;
        } else continue;
      }
      e.t += dt;
      e.anim += dt;
      if (e.kickGrace > 0) e.kickGrace -= dt;
      if (e.state === 'dead') {
        e.vy += 900 * dt;
        e.y += e.vy * dt;
        e.x += e.vx * dt;
        continue;
      }
      if (e.state === 'flat') {
        e.t -= dt * 2;
        continue;
      }
      switch (e.kind) {
        case 'sock':
        case 'hamper':
        case 'pin': {
          if (e.state === 'shell') {
            e.vx = 0;
            if (e.t > 7) {
              e.state = 'walk';
              e.y -= 4;
              e.h = 18;
              e.t = 0;
              e.dir = h.x < e.x ? -1 : 1;
            }
          } else if (e.state === 'slide') {
            e.vx = e.dir * 220;
          } else {
            const sp = e.kind === 'pin' ? 34 : 30;
            if (e.kind === 'pin' && e.ground && this.ledgeAhead(e, e.dir)) e.dir = -e.dir;
            e.vx = e.dir * sp;
          }
          e.vy = Math.min(MAX_FALL, e.vy + G * dt);
          const r = this.move(e, dt);
          if (r.wall) {
            e.dir = -r.wall;
            if (e.state === 'slide') {
              sound.play('bump');
              const tx = r.wall > 0 ? Math.floor((e.x + e.w + 1) / T) : Math.floor((e.x - 1) / T);
              const ty = Math.floor((e.y + e.h / 2) / T);
              if (e.x > this.camX - 16 && e.x < this.camX + this.W + 16) this.bumpTile(tx, ty, false);
            }
          }
          break;
        }
        case 'bunny': {
          e.vy = Math.min(MAX_FALL, e.vy + G * 0.7 * dt);
          if (e.ground) {
            e.vx = 0;
            if (e.t > 0.9) {
              e.t = 0;
              e.dir = h.x < e.x ? -1 : 1;
              e.vx = e.dir * 60;
              e.vy = -270;
              e.ground = false;
            }
          }
          const r = this.move(e, dt);
          if (r.wall) e.vx = -e.vx;
          break;
        }
        case 'sheet': {
          e.x -= 42 * dt;
          e.y = e.baseY + Math.sin(e.t * 2.4) * 20;
          break;
        }
        case 'chutePin': {
          const c = e.chute!;
          const top = c.ty * T;
          const near = Math.abs(h.x + h.w / 2 - (c.tx * T + 16)) < 30;
          if (e.state === 'hidden') {
            e.rise = Math.max(0, e.rise - dt * 25);
            if (e.t > 1.8 && !near) {
              e.state = 'walk';
              e.t = 0;
            }
          } else {
            if (e.t < 0.8) e.rise = Math.min(e.h, e.rise + dt * 30);
            else if (e.t > 2.2) {
              e.rise = Math.max(0, e.rise - dt * 30);
              if (e.rise <= 0) {
                e.state = 'hidden';
                e.t = 0;
              }
            }
          }
          e.y = top - e.rise;
          break;
        }
      }
      if (e.y > H + 40 || e.x < this.camLo - 64 || e.x > this.lv.w * T + 32) {
        e.state = 'dead';
        e.y = H + 100;
        continue;
      }
      // sliding shells knock out other enemies
      if (e.state === 'slide') {
        for (const o of this.enemies) {
          if (o === e || !o.active || o.state === 'dead' || o.state === 'hidden') continue;
          if (overlap(e, o)) {
            this.killEnemy(o, 'flip', this.chainPoints(++e.chain));
            sound.play('kick');
          }
        }
      }
      this.heroVsEnemy(e);
    }
    this.enemies = this.enemies.filter((e) => !(e.state === 'dead' && e.y > H + 60) && !(e.state === 'flat' && e.t <= 0));
  }

  heroVsEnemy(e: Enemy) {
    const h = this.hero;
    if (e.state === 'hidden' || e.state === 'dead' || e.state === 'flat') return;
    if (e.kind === 'chutePin' && e.rise < 4) return;
    const box: Box = e.kind === 'chutePin' ? { x: e.x, y: e.y, w: e.w, h: e.rise } : e;
    if (!overlap(h, box)) return;
    if (this.mode !== 'play') return;
    if (h.charge > 0) {
      this.killEnemy(e, 'flip', this.chainPoints(h.stompChain++));
      sound.play('kick');
      return;
    }
    const prevBottom = h.y + h.h - h.vy / 120;
    const stompable = e.kind !== 'chutePin';
    if (stompable && h.vy > 0 && prevBottom <= e.y + 6) {
      h.y = e.y - h.h;
      h.vy = -(this.input.held('jump') ? STOMP_HOLD : STOMP_V);
      h.jumping = true;
      h.ground = false;
      const pts = this.chainPoints(h.stompChain++);
      if (pts >= 8000 && h.stompChain > 10) this.gainLife(e.x, e.y);
      if (e.kind === 'hamper') {
        if (e.state === 'walk') {
          e.state = 'shell';
          e.y += e.h - 14;
          e.h = 14;
          e.t = 0;
          e.vx = 0;
          this.addScore(pts, e.x + e.w / 2, e.y);
        } else if (e.state === 'slide') {
          e.state = 'shell';
          e.t = 0;
          e.vx = 0;
          this.addScore(pts, e.x + e.w / 2, e.y);
        } else {
          this.kickShell(e, h.x + h.w / 2 < e.x + e.w / 2 ? 1 : -1);
        }
        sound.play('stomp');
        return;
      }
      if (e.kind === 'sheet') {
        this.killEnemy(e, 'flip', pts);
        sound.play('stomp');
        return;
      }
      this.killEnemy(e, 'stomp', pts);
      sound.play('stomp');
      return;
    }
    if (e.kind === 'hamper' && e.state === 'shell') {
      this.kickShell(e, h.x + h.w / 2 < e.x + e.w / 2 ? 1 : -1);
      return;
    }
    if (e.kind === 'hamper' && e.state === 'slide' && e.kickGrace > 0) return;
    this.hurt();
  }

  kickShell(e: Enemy, dir: number) {
    e.state = 'slide';
    e.dir = dir;
    e.chain = 0;
    e.kickGrace = 0.25;
    e.x += dir * 4;
    this.addScore(400, e.x + e.w / 2, e.y);
    sound.play('kick');
  }

  // ------------------------------------------------------------------ items & shots
  updateItems(dt: number) {
    const h = this.hero;
    for (const it of this.items) {
      if (it.rise > 0) {
        it.rise -= dt * 26;
        it.y -= dt * 26;
        if (it.rise <= 0) {
          it.dir = 1;
          if (it.kind === 'charge') it.vy = -200;
        }
        continue;
      }
      if (it.kind !== 'blaster') {
        const sp = it.kind === 'charge' ? 64 : 52;
        it.vx = it.dir * sp;
        it.vy = Math.min(MAX_FALL, it.vy + (it.kind === 'charge' ? 900 : G) * dt);
        const r = this.move(it, dt);
        if (r.wall) it.dir = -r.wall;
        if (it.kind === 'charge' && r.landed) it.vy = -260;
      } else {
        it.vy = Math.min(MAX_FALL, it.vy + G * dt);
        this.move(it, dt);
      }
      if (overlap(it, h)) {
        it.y = H + 100;
        this.collect(it);
      }
    }
    this.items = this.items.filter((i) => i.y < H + 40);
  }

  collect(it: Item) {
    const h = this.hero;
    this.addScore(1000, it.x + 7, it.y);
    switch (it.kind) {
      case 'pack':
        this.grow();
        break;
      case 'blaster':
        if (!h.big) this.grow();
        else {
          h.blaster = true;
          h.growT = 0.5;
          h.growFrom = 'big';
          sound.play('blaster');
        }
        break;
      case 'charge':
        h.charge = CHARGE_TIME;
        sound.play('charge');
        sound.startMusic('charge');
        break;
      case 'lucky':
        this.score -= 1000;
        this.gainLife(it.x + 7, it.y);
        break;
    }
  }

  updateShots(dt: number) {
    const h = this.hero;
    for (const s of this.shots) {
      s.life -= dt;
      if (s.kind === 'bubble') {
        s.vy = Math.min(300, s.vy + 900 * dt);
        const r = this.move(s, dt, true);
        if (r.landed) s.vy = -170;
        if (r.wall || r.ceil) s.life = 0;
        for (const e of this.enemies) {
          if (!e.active || e.state === 'dead' || e.state === 'hidden' || e.state === 'flat') continue;
          const box: Box = e.kind === 'chutePin' ? { x: e.x, y: e.y, w: e.w, h: e.rise } : e;
          if (overlap(s, box)) {
            this.killEnemy(e, 'flip', 200);
            sound.play('pop');
            s.life = 0;
            break;
          }
        }
        if (s.life > 0 && this.boss && overlap(s, this.boss)) {
          if (!this.damageBoss(1)) sound.play('pop');
          s.life = 0;
        }
        if (s.x < this.camX - 16 || s.x > this.camX + this.W + 16) s.life = 0;
        if (s.life <= 0) this.parts.push({ kind: 'poof', x: s.x + 4, y: s.y + 4, vx: 0, vy: 0, t: 0, life: 0.25 });
      } else if (s.kind === 'lint') {
        s.vy = Math.min(300, s.vy + 600 * dt);
        const r = this.move(s, dt, false);
        if (r.landed) {
          s.bounces++;
          s.vy = -160;
          if (s.bounces > 1) s.life = 0;
        }
        if (r.wall) s.vx = -s.vx;
        if (overlap(s, h)) this.hurt();
      } else {
        s.x += s.vx * dt;
        if (this.solidAt(Math.floor((s.x + (s.vx > 0 ? s.w : 0)) / T), Math.floor((s.y + s.h / 2) / T))) s.life = 0;
        if (overlap(s, h)) this.hurt();
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  checkVents() {
    const h = this.hero;
    for (const v of this.lv.vents) {
      if (this.ventState(v.phase) !== 'on') continue;
      const base = this.floorBelow(v.tx, 3) * T;
      if (overlap(h, { x: v.tx * T + 3, y: base - 3 * T, w: 10, h: 3 * T })) this.hurt();
    }
  }

  ventState(phase: number): 'off' | 'warn' | 'on' {
    const c = (this.t + phase) % 3.2;
    return c < 1.6 ? 'off' : c < 2.1 ? 'warn' : 'on';
  }

  updateParts(dt: number) {
    for (const p of this.parts) {
      p.t += dt;
      if (p.kind === 'debris') {
        p.vy += 900 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'coin') {
        p.vy += 900 * dt;
        p.y += p.vy * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
    if (this.shake > 0) this.shake -= dt;
  }

  updateCamera(dt: number) {
    const h = this.hero;
    this.updateCamBounds();
    const look = h.dir * Math.min(1, Math.abs(h.vx) / RUN) * this.W * 0.12;
    const target = h.x + h.w / 2 - this.W * 0.42 + look;
    this.camX += (target - this.camX) * Math.min(1, dt * 5);
    this.camX = Math.max(this.camLo, Math.min(this.camHi, this.camX));
  }

  // ------------------------------------------------------------------ autoplay (debug)
  botThink(dt: number) {
    const h = this.hero;
    const b = this.input.bot;
    b.clear();
    if (this.botBack > 0) {
      this.botBack -= dt;
      b.add('left');
      return;
    }
    b.add('right');
    b.add('run');
    if (this.goldSock && this.goldSock.x + 9 < h.x) {
      b.clear();
      b.add('left');
      return;
    }
    const tx = Math.floor((h.x + h.w + 4) / T);
    const footTy = Math.floor((h.y + h.h - 1) / T);
    const wall = this.solidAt(tx, footTy) || this.solidAt(tx, footTy - 1);
    this.botStuck = wall && h.ground && Math.abs(h.vx) < 20 ? this.botStuck + dt : 0;
    if (this.botStuck > 0.5) {
      this.botStuck = 0;
      this.botBack = 0.3;
    }
    let gap = false;
    for (let i = 0; i <= 2; i++) {
      const gx = Math.floor((h.x + h.w + 2 + i * 8) / T);
      let any = false;
      for (let y = footTy + 1; y < ROWS; y++) if (SOLID.has(this.tile(gx, y)) || this.tile(gx, y) === '-') any = true;
      if (!any || this.tile(gx, footTy + 1) === 'L' || this.tile(gx, footTy + 2) === 'L') gap = true;
    }
    const lift = this.movers.some((m) => Math.abs(m.x + m.w / 2 - (h.x + 60)) < 60);
    if (h.mover) {
      const m = h.mover;
      const ahead = this.solidAt(Math.floor((m.x + m.w + 20) / T), footTy + 1) || this.movers.some((o) => o !== m && o.x > m.x && o.x - (m.x + m.w) < 60 && Math.abs(o.y - m.y) < 40);
      if (!ahead || (m.def.axis === 'y' && m.dy > 0)) {
        b.delete('right');
        if (h.x + h.w > m.x + m.w - 2) b.add('left');
      }
    } else if (gap && lift && h.ground) {
      const near = this.movers.find((m) => m.x + m.w > h.x && m.x - (h.x + h.w) < 70 && m.y >= h.y + h.h - 70 && m.y <= h.y + h.h + 40);
      if (!near) b.delete('right');
    }
    let enemyAhead = false;
    for (const e of this.enemies) if (e.active && e.state !== 'dead' && e.state !== 'hidden' && e.x > h.x && e.x - h.x < 46 && Math.abs(e.y - h.y) < 40) enemyAhead = true;
    if (this.boss && Math.abs(this.boss.x + this.boss.w / 2 - h.x) < 70) enemyAhead = true;
    const want = (wall || gap || enemyAhead) && b.has('right');
    if (want && h.ground) {
      b.add('jump');
      let top = footTy;
      while (top > 0 && this.solidAt(tx, top)) top--;
      this.botHop = wall && !gap && !enemyAhead ? (top + 1) * T : 0;
    } else if (!h.ground && h.vy < 0 && (!this.botHop || h.y + h.h > this.botHop - 6)) b.add('jump');
  }

  // ------------------------------------------------------------------ menus
  menuItems(): string[] {
    return ['START', this.unlocked > 0 ? 'WORLD MAP' : 'HOW TO PLAY', this.unlocked > 0 ? 'HOW TO PLAY' : `SOUND: ${sound.muted ? 'OFF' : 'ON'}`, ...(this.unlocked > 0 ? [`SOUND: ${sound.muted ? 'OFF' : 'ON'}`] : []), 'MORE GAMES'];
  }

  menuNav(n: number) {
    const v = this.input.nav();
    if (v.y) {
      this.menuIdx = (this.menuIdx + v.y + n) % n;
      sound.play('cursor');
    }
  }

  tapRow(y0: number, step: number, n: number, w = 170): number {
    for (const tp of this.taps) {
      for (let i = 0; i < n; i++) {
        const y = y0 + i * step;
        if (Math.abs(tp.x - this.W / 2) < w / 2 && tp.y > y - 5 && tp.y < y + step - 3) return i;
      }
    }
    return -1;
  }

  updateTitle() {
    const items = this.menuItems();
    this.menuNav(items.length);
    const tapped = this.tapRow(150, 14, items.length);
    this.taps = [];
    if (tapped >= 0) this.menuIdx = tapped;
    if (!(this.input.confirm() || tapped >= 0)) return;
    const it = items[this.menuIdx];
    sound.play('select');
    if (it === 'START') {
      this.newRun();
      if (this.unlocked === 0) this.startLevel(0);
    } else if (it === 'WORLD MAP') this.newRun();
    else if (it === 'HOW TO PLAY') this.setMode('how');
    else if (it.startsWith('SOUND')) {
      sound.unlock();
      sound.setMuted(!sound.muted);
      this.onMuteChange?.();
    } else if (it === 'MORE GAMES') location.href = '../';
  }

  onMuteChange: (() => void) | null = null;

  mapNodes() {
    const W = this.W;
    const pts: { x: number; y: number }[] = [];
    const ys = [150, 118, 150, 110];
    for (let w = 0; w < 2; w++)
      for (let i = 0; i < 4; i++) {
        const half = W / 2;
        pts.push({ x: Math.round(w * half + half * (0.17 + i * 0.22)), y: ys[i] + (w ? 8 : 0) });
      }
    return pts;
  }

  updateMap() {
    const k = this.input;
    const v = k.nav();
    if (v.x) {
      const n = Math.max(0, Math.min(this.unlocked, this.mapSel + v.x));
      if (n !== this.mapSel) {
        this.mapSel = n;
        sound.play('cursor');
      }
    }
    const nodes = this.mapNodes();
    for (const tp of this.taps) {
      nodes.forEach((p, i) => {
        if (Math.hypot(tp.x - p.x, tp.y - p.y) < 16 && i <= this.unlocked) {
          if (this.mapSel === i) this.startLevel(i);
          else {
            this.mapSel = i;
            sound.play('cursor');
          }
        }
      });
      if (tp.y > 200 && tp.y < 230 && Math.abs(tp.x - this.W / 2) < 60 && this.mode === 'map') {
        sound.play('select');
        this.startLevel(this.mapSel);
      }
    }
    this.taps = [];
    if (this.mode !== 'map') return;
    if (k.confirm()) {
      sound.play('select');
      this.startLevel(this.mapSel);
    } else if (k.pressed('pause') || k.pressed('run')) {
      sound.play('cursor');
      this.setMode('title');
      sound.startMusic('title');
    }
  }

  pauseItems() {
    return ['RESUME', 'WORLD MAP', `SOUND: ${sound.muted ? 'OFF' : 'ON'}`];
  }

  updatePause() {
    const items = this.pauseItems();
    this.menuNav(items.length);
    const tapped = this.tapRow(112, 16, items.length, 140);
    this.taps = [];
    if (tapped >= 0) this.menuIdx = tapped;
    const resume = () => {
      this.mode = 'play';
      sound.startMusic(this.hero.charge > 0 ? 'charge' : this.bossLock ? 'boss' : this.lv.music);
      if (this.hurried) sound.rate = 1.3;
    };
    if (this.input.pressed('pause')) {
      sound.play('select');
      return resume();
    }
    if (!(this.input.confirm() || tapped >= 0)) return;
    const it = items[this.menuIdx];
    sound.play('select');
    if (it === 'RESUME') resume();
    else if (it === 'WORLD MAP') {
      this.cpReached = false;
      this.hero = new Hero();
      this.goMap();
    } else {
      sound.unlock();
      sound.setMuted(!sound.muted);
      this.onMuteChange?.();
    }
  }

  updateEnding(dt: number) {
    if (this.modeT > 6 && (this.input.confirm() || this.taps.length)) {
      this.taps = [];
      this.saveHi();
      this.setMode('title');
      sound.startMusic('title');
    }
    this.taps = [];
    this.camX += dt * 30;
  }

  // ------------------------------------------------------------------ drawing
  text(s: string, x: number, y: number, col = '#ffffff', align: 'left' | 'center' | 'right' = 'left', size = 8) {
    drawText(this.g, s, x, y, col, size, align);
  }

  draw() {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    switch (this.mode) {
      case 'title':
        return this.drawTitle();
      case 'how':
        return this.drawHow();
      case 'map':
        return this.drawMap();
      case 'intro':
        return this.drawIntro();
      case 'over':
        return this.drawOver();
      case 'ending':
        return this.drawEnding();
    }
    this.drawWorld();
    this.drawHud();
    if (this.mode === 'pause') this.drawPause();
    if (this.mode === 'goal' && this.goalPhase >= 3) this.drawBanner('COURSE CLEAR!', `TIME BONUS ${pad(this.time, 3)}`);
    if (this.mode === 'bossclear' && this.modeT > 0.6) this.drawBanner(`${WORLD_NAMES[this.lv.world - 1]} SAVED!`, 'THE GOLDEN SOCK IS YOURS');
  }

  drawBackdrop(th: ThemeId, camX: number) {
    const g = this.g;
    const b = this.backdrop(th);
    let sky = this.sky.get(th + this.W);
    if (!sky) {
      sky = canvas(this.W, H);
      const sg = ctx(sky);
      const gr = sg.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, b.sky[0]);
      gr.addColorStop(1, b.sky[1]);
      sg.fillStyle = gr;
      sg.fillRect(0, 0, this.W, H);
      this.sky.set(th + this.W, sky);
    }
    g.drawImage(sky, 0, 0);
    if (b.stars) {
      for (const s of this.stars) {
        const x = (((s.x - camX * 0.05) % 512) + 512) % 512;
        if (x > this.W) continue;
        g.fillStyle = s.s > 0.7 && Math.sin(this.t * 3 + s.x) > 0.5 ? '#ffffff' : '#8d97bf';
        g.fillRect(Math.round(x), Math.round(s.y), 1, 1);
      }
      g.fillStyle = '#fff6c2';
      g.beginPath();
      g.arc(this.W - 60, 40, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#060a1e';
      g.beginPath();
      g.arc(this.W - 55, 36, 11, 0, Math.PI * 2);
      g.fill();
    }
    const layer = (img: HTMLCanvasElement, f: number, y: number) => {
      const off = -((((camX * f) % img.width) + img.width) % img.width);
      for (let x = Math.round(off); x < this.W; x += img.width) g.drawImage(img, x, y);
    };
    layer(b.far, 0.2, b.farY);
    layer(b.near, 0.45, b.nearY);
  }

  drawWorld() {
    const g = this.g;
    const L = this.lv;
    const sh = this.shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
    const cam = Math.round(this.camX);
    const area = this.area();
    this.drawBackdrop(area.theme, cam);
    g.save();
    g.translate(-cam + sh, sh ? Math.round((Math.random() - 0.5) * 3) : 0);
    // things that live behind the tiles
    if (L.goal !== null) this.drawGoalBack();
    if (L.checkpoint !== null) {
      const cx = L.checkpoint * T;
      const base = this.groundTop(L.checkpoint) * T;
      g.drawImage(this.A.checkpoint[this.cpReached ? 1 : 0], cx - 2, base - 40);
    }
    for (const e of this.enemies) if (e.kind === 'chutePin' && e.state !== 'dead') this.drawChutePin(e);
    for (const it of this.items) if (it.rise > 0) this.drawItem(it);
    if (this.mode === 'warp') this.drawHero();
    this.drawVents(true);
    this.drawTiles(cam);
    this.drawVents(false);
    for (const m of this.movers) this.drawMover(m);
    const qf = Math.floor(this.t * 8) % 4;
    const qw = [14, 10, 4, 10][qf];
    for (const c of this.coinsAt) if (!c.taken && c.x > cam - 16 && c.x < cam + this.W + 16) g.drawImage(this.A.quarter, c.x + (14 - qw) / 2, c.y, qw, 14);
    for (const it of this.items) if (it.rise <= 0) this.drawItem(it);
    for (const e of this.enemies) if (e.kind !== 'chutePin' && e.active) this.drawEnemy(e);
    if (this.boss) this.drawBoss(this.boss);
    if (this.goldSock) g.drawImage(this.A.goldSock, Math.round(this.goldSock.x), Math.round(this.goldSock.y + Math.sin(this.t * 5) * 1.5));
    if (this.mode !== 'warp' && !(this.mode === 'goal' && this.goalPhase >= 3)) this.drawHero();
    for (const s of this.shots) this.drawShot(s);
    this.drawParts();
    g.restore();
    const aL = area.x0 * T - cam,
      aR = (area.x1 + 1) * T - cam;
    g.fillStyle = '#05060e';
    if (aL > 0) g.fillRect(0, 0, aL, H);
    if (aR < this.W) g.fillRect(aR, 0, this.W - aR, H);
    if (this.boss && !this.boss.dead) this.drawBossBar(this.boss);
  }

  drawTiles(cam: number) {
    const g = this.g;
    const L = this.lv;
    const x0 = Math.max(0, Math.floor(cam / T) - 1),
      x1 = Math.min(L.w - 1, Math.floor((cam + this.W) / T) + 1);
    const wf = Math.floor(this.t * 5) % 3;
    const sf = Math.floor(this.t * 4) % 2;
    let tset = this.tileset(L.areas[0].theme);
    let areaEnd = -1;
    for (let tx = x0; tx <= x1; tx++) {
      if (tx > areaEnd) {
        const a = L.areas.find((ar) => tx >= ar.x0 && tx <= ar.x1) ?? L.areas[0];
        tset = this.tileset(a.theme);
        areaEnd = a.x1;
      }
      for (let ty = 0; ty < ROWS; ty++) {
        const c = this.grid[ty][tx];
        if (c === '.' || c === 'C') continue;
        const x = tx * T;
        let y = ty * T;
        const bump = this.bumps.get(`${tx},${ty}`);
        if (bump) y -= Math.round(Math.sin((1 - bump / 0.18) * Math.PI) * 5);
        switch (c) {
          case 'G':
            g.drawImage(this.grid[ty - 1]?.[tx] === 'G' ? tset.fill : tset.top, x, y);
            break;
          case 'B':
            g.drawImage(tset.brick, x, y);
            break;
          case 'Q':
            g.drawImage(this.A.wash[wf], x, y);
            break;
          case 'U':
            g.drawImage(this.A.used, x, y);
            break;
          case 'H':
            g.drawImage(tset.hard, x, y);
            break;
          case '-':
            g.drawImage(tset.shelf, x, y);
            break;
          case 'L':
            if (this.grid[ty - 1]?.[tx] === 'L') {
              g.fillStyle = '#6a1d63';
              g.fillRect(x, y, T, T);
            } else g.drawImage(this.A.suds[(sf + tx) % 2], x, y);
            break;
        }
      }
    }
    for (const c of L.chutes) {
      const x = c.tx * T;
      if (x + 32 < cam || x > cam + this.W) continue;
      const base = this.chuteBase(c);
      for (let y = c.ty + 1; y <= base; y++) g.drawImage(this.A.chuteBody, x, y * T);
      g.drawImage(this.A.chuteTop, x, c.ty * T);
    }
  }

  chuteBase(c: ChuteDef) {
    let y = c.ty;
    while (y + 1 < ROWS && this.grid[y + 1][c.tx] === 'C') y++;
    return y;
  }

  drawGoalBack() {
    const g = this.g;
    const L = this.lv;
    const px = L.goal! * T;
    const base = this.poleBase();
    const sx = this.shopX();
    g.drawImage(this.A.shop, sx, base - 112);
    // clothesline from the pole top to the shop sign
    const x0 = px + 7,
      y0 = base - 148,
      x1 = sx + 10,
      y1 = base - 100;
    const at = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 6 });
    g.fillStyle = '#efe7d4';
    for (let i = 0; i <= 60; i++) {
      const p = at(i / 60);
      g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    for (const gm of this.garments) {
      const p = at(gm.x);
      if (Math.abs(gm.x - 0.82) < 0.08) continue;
      g.fillStyle = INK;
      g.fillRect(Math.round(p.x - gm.w / 2) - 1, Math.round(p.y), gm.w + 2, gm.h + 1);
      g.fillStyle = gm.ramp;
      g.fillRect(Math.round(p.x - gm.w / 2), Math.round(p.y), gm.w, gm.h);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(Math.round(p.x + gm.w / 2) - 3, Math.round(p.y), 3, gm.h);
      g.drawImage(this.A.pinSmall, Math.round(p.x - 2), Math.round(p.y) - 3);
    }
    if (this.sockHung) {
      const { lx, ly } = this.sockSpot();
      g.drawImage(this.A.goalSock, Math.round(lx - 6), Math.round(ly));
      g.drawImage(this.A.pinSmall, Math.round(lx - 2), Math.round(ly) - 3);
    }
    g.drawImage(this.A.pole, px, base - 152);
  }

  drawVents(back: boolean) {
    const g = this.g;
    for (const v of this.lv.vents) {
      const base = this.floorBelow(v.tx, 3) * T;
      const x = v.tx * T;
      if (back) {
        g.fillStyle = INK;
        g.fillRect(x + 2, base - 2, 12, 2);
        continue;
      }
      const st = this.ventState(v.phase);
      if (st === 'off') {
        if (Math.floor(this.t * 6 + v.tx) % 4 === 0) g.drawImage(this.A.steam[0], x, base - 12, 16, 10);
      } else if (st === 'warn') {
        g.drawImage(this.A.steam[Math.floor(this.t * 10) % 2], x, base - 14);
      } else {
        for (let i = 0; i < 4; i++) g.drawImage(this.A.steam[(Math.floor(this.t * 12) + i) % 2], x - 1 + ((i * 3) % 4), base - 14 - i * 11);
      }
    }
  }

  drawMover(m: Mover) {
    const g = this.g;
    const x = Math.round(m.x),
      y = Math.round(m.y);
    g.fillStyle = INK;
    g.fillRect(x - 1, y - 1, m.w + 2, 9);
    g.fillStyle = '#9c6633';
    g.fillRect(x, y, m.w, 7);
    g.fillStyle = '#ddb071';
    g.fillRect(x, y, m.w, 2);
    g.fillStyle = '#4f2f16';
    for (let i = 6; i < m.w; i += 8) g.fillRect(x + i, y + 2, 1, 5);
    // hanging rope for the lift
    g.fillStyle = '#efe7d4';
    if (m.def.axis === 'y') {
      g.fillRect(x + 3, 0, 1, y);
      g.fillRect(x + m.w - 4, 0, 1, y);
    } else {
      g.fillRect(x + m.w / 2, y - 6, 1, 6);
      g.fillRect(x + 2, y - 6, m.w - 4, 1);
    }
  }

  drawChutePin(e: Enemy) {
    if (e.rise <= 0) return;
    const g = this.g;
    const img = this.A.pin[Math.floor(e.anim * 4) % 2];
    const top = e.chute!.ty * T;
    g.drawImage(img, 0, 0, 16, Math.ceil(e.rise) + 2, Math.round(e.x - 3), Math.round(top - e.rise), 16, Math.ceil(e.rise) + 2);
  }

  drawEnemy(e: Enemy) {
    const g = this.g;
    const A = this.A;
    if (e.x < this.camX - 32 || e.x > this.camX + this.W + 32) return;
    let img: HTMLCanvasElement;
    let ox = 0,
      oy = 0;
    switch (e.kind) {
      case 'sock':
        img = e.state === 'flat' ? A.sock.flat : A.sock.walk[Math.floor(e.anim * 5) % 2];
        ox = -2;
        oy = -2;
        break;
      case 'pin':
        img = A.pin[Math.floor(e.anim * 4) % 2];
        ox = -3;
        oy = -2;
        break;
      case 'bunny':
        img = A.bunny[e.ground ? 0 : 1];
        ox = -2;
        oy = -4;
        break;
      case 'hamper':
        if (e.state === 'shell') img = e.t > 5 && Math.floor(e.t * 8) % 2 ? A.hamper.peek : A.hamper.shell[0];
        else if (e.state === 'slide') img = A.hamper.shell[Math.floor(e.anim * 16) % 4];
        else img = A.hamper.walk[Math.floor(e.anim * 4) % 2];
        ox = -2;
        oy = e.state === 'walk' || e.state === 'dead' ? -4 : -2;
        break;
      case 'sheet':
        img = A.sheet[Math.floor(e.anim * 6) % 4];
        ox = -2;
        oy = -2;
        break;
      default:
        return;
    }
    const flip = e.kind !== 'sheet' && (e.state === 'slide' ? false : e.dir > 0);
    const x = Math.round(e.x + ox),
      y = Math.round(e.y + oy);
    g.save();
    if (e.state === 'dead') {
      g.translate(x + img.width / 2, y + img.height / 2);
      g.scale(flip ? -1 : 1, -1);
      g.drawImage(img, -img.width / 2, -img.height / 2);
    } else if (flip) {
      g.translate(x + img.width, y);
      g.scale(-1, 1);
      g.drawImage(img, 0, 0);
    } else g.drawImage(img, x, y);
    g.restore();
  }

  drawItem(it: Item) {
    const g = this.g;
    const A = this.A;
    const img = it.kind === 'pack' ? A.pack : it.kind === 'blaster' ? A.blaster : it.kind === 'charge' ? A.charge[Math.floor(this.t * 10) % 2] : A.lucky;
    g.drawImage(img, Math.round(it.x - 1), Math.round(it.y - 2));
  }

  drawShot(s: Shot) {
    const g = this.g;
    if (s.kind === 'bubble') g.drawImage(this.A.bubble, Math.round(s.x - 1), Math.round(s.y - 1));
    else if (s.kind === 'lint') g.drawImage(this.A.lintBall, Math.round(s.x), Math.round(s.y));
    else g.drawImage(this.A.steam[Math.floor(this.t * 10) % 2], Math.round(s.x - 1), Math.round(s.y - 2));
  }

  drawBoss(b: Boss) {
    const g = this.g;
    const A = this.A;
    if (b.hurt > 0 && Math.floor(this.t * 20) % 2) return;
    let img: HTMLCanvasElement;
    if (b.kind === 'golem') {
      img = b.dead || b.hurt > 0.6 ? A.golem.hurt : !b.ground ? A.golem.jump : b.state === 'spit' && b.t > 0.2 ? A.golem.spit : A.golem.idle[Math.floor(this.t * 4) % 2];
    } else {
      img = b.dead || b.hurt > 0.6 ? A.iron.hurt : !b.ground ? A.iron.jump : b.state === 'charge' || b.state === 'windup' ? A.iron.charge[Math.floor(this.t * 12) % 2] : b.state === 'steam' ? A.iron.steam[Math.floor(this.t * 6) % 2] : A.iron.walk[Math.floor(this.t * 5) % 2];
    }
    const flip = b.dir > 0;
    const x = Math.round(b.x + b.w / 2 - img.width / 2),
      y = Math.round(b.y + b.h - img.height + 2);
    g.save();
    if (b.dead) g.globalAlpha = Math.max(0, 1 - b.dead / 2);
    if (flip) {
      g.translate(x + img.width, y);
      g.scale(-1, 1);
      g.drawImage(img, 0, 0);
    } else g.drawImage(img, x, y);
    g.restore();
  }

  drawBossBar(b: Boss) {
    const g = this.g;
    const w = 100;
    const x = Math.round(this.W / 2 - w / 2),
      y = 44;
    this.text(b.kind === 'golem' ? 'THE LINT GOLEM' : 'BARON VON WRINKLE', this.W / 2, y - 10, '#ffd0c4', 'center');
    g.fillStyle = INK;
    g.fillRect(x - 2, y - 2, w + 4, 8);
    g.fillStyle = '#3a1020';
    g.fillRect(x, y, w, 4);
    g.fillStyle = '#ef4b4f';
    g.fillRect(x, y, Math.round((w * Math.max(0, b.hp)) / b.maxHp), 4);
    g.fillStyle = '#ff8a7a';
    g.fillRect(x, y, Math.round((w * Math.max(0, b.hp)) / b.maxHp), 1);
  }

  heroSet(): HeroSet {
    const h = this.hero;
    let big = h.big;
    let blaster = h.blaster;
    if (h.growT > 0) {
      const flick = Math.floor(h.growT * 14) % 2 === 0;
      if (h.growFrom === 'small' && flick) big = false;
      if (h.growFrom === 'big' && h.big && flick) blaster = false;
      if (h.growFrom === 'big' && !h.big && flick) big = true;
    }
    let form: Form = blaster ? 'blaster' : 'normal';
    if (h.charge > 0) form = (['charge0', 'charge1', 'charge2'] as Form[])[Math.floor(this.t * (h.charge < 2 ? 8 : 16)) % 3];
    const fs = this.A.hero[big ? 'big' : 'small'][form];
    return h.dir > 0 ? fs.r : fs.l;
  }

  drawHero() {
    const g = this.g;
    const h = this.hero;
    if (h.invuln > 0 && this.mode === 'play' && Math.floor(this.t * 20) % 2) return;
    const s = this.heroSet();
    let img: HTMLCanvasElement;
    if (this.mode === 'dying') img = s.hit;
    else if (this.mode === 'bossclear') img = s.win;
    else if (this.mode === 'goal' && this.goalPhase < 2) img = s.jump;
    else if (!h.ground && this.mode !== 'warp') img = s.jump;
    else if (h.shootT > 0) img = s.shoot;
    else if (h.skid) img = s.skid;
    else if (Math.abs(h.vx) > 4) img = s.walk[Math.floor(h.anim) % 4];
    else img = s.idle[Math.floor(this.t * 1.5) % 2];
    const front = img === s.hit || img === s.win;
    const cx = front ? img.width / 2 : s.cx;
    const x = Math.round(h.x + h.w / 2 - cx);
    const y = Math.round(h.y + h.h - s.foot);
    if (this.mode === 'warp') {
      const c = this.warpChute!;
      const top = c.ty * T;
      const visible = Math.max(0, top - y);
      if (visible > 0) g.drawImage(img, 0, 0, img.width, visible, x, y, img.width, visible);
      return;
    }
    g.drawImage(img, x, y);
  }

  drawParts() {
    const g = this.g;
    const tset = this.tileset(this.area().theme);
    for (const p of this.parts) {
      switch (p.kind) {
        case 'debris':
          g.drawImage(tset.debris, Math.round(p.x - 4), Math.round(p.y - 4));
          break;
        case 'coin': {
          const qw = [14, 10, 4, 10][Math.floor(p.t * 16) % 4];
          g.drawImage(this.A.quarter, Math.round(p.x + (14 - qw) / 2), Math.round(p.y), qw, 14);
          break;
        }
        case 'poof':
          g.drawImage(this.A.poof[Math.min(3, Math.floor((p.t / p.life) * 4))], Math.round(p.x - 12), Math.round(p.y - 12));
          break;
        case 'spark':
          g.fillStyle = Math.floor(p.t * 20) % 2 ? '#fff27a' : '#ffffff';
          g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
          break;
        case 'text':
          this.text(p.text!, Math.round(p.x), Math.round(p.y), p.col, 'center');
          break;
      }
    }
  }

  drawHud() {
    const g = this.g;
    const W = this.W;
    g.fillStyle = 'rgba(8,10,26,0.55)';
    g.fillRect(0, 0, W, 25);
    const c1 = 8,
      c2 = Math.round(W * 0.31),
      c3 = Math.round(W * 0.53),
      c4 = Math.round(W * 0.76);
    this.text('CAPTAIN', c1, 4, '#c9e4ff');
    this.text(pad(this.score), c1, 14);
    const life = this.A.hero.small.normal.r.idle[0];
    g.drawImage(life, 3, 0, 14, 14, c2 - 2, 1, 11, 11);
    this.text('x' + this.lives, c2 + 11, 4);
    g.drawImage(this.A.quarter, c2, 13, 9, 9);
    this.text('x' + String(this.coins).padStart(2, '0'), c2 + 11, 14);
    this.text('WORLD', c3, 4, '#c9e4ff');
    this.text(this.lv.id, c3 + 8, 14);
    this.text('TIME', c4, 4, '#c9e4ff');
    this.text(pad(this.time, 3), c4 + 4, 14, this.time <= 100 && Math.floor(this.t * 4) % 2 ? '#ff8a7a' : '#ffffff');
    if (this.god) this.text('GOD', W - 4, 26, '#7dff8a', 'right');
  }

  drawBanner(a: string, b: string) {
    const g = this.g;
    const w = Math.min(this.W - 16, 260);
    const x = Math.round(this.W / 2 - w / 2);
    frame(g, x, 84, w, 44);
    this.text(a, this.W / 2, 96, '#ffe066', 'center');
    this.text(b, this.W / 2, 110, '#ffffff', 'center');
  }

  drawPause() {
    const g = this.g;
    g.fillStyle = 'rgba(6,8,20,0.6)';
    g.fillRect(0, 0, this.W, H);
    frame(g, Math.round(this.W / 2 - 80), 76, 160, 92);
    this.text('PAUSED', this.W / 2, 88, '#ffe066', 'center');
    this.pauseItems().forEach((it, i) => {
      const sel = i === this.menuIdx;
      this.text((sel ? '> ' : '  ') + it, this.W / 2, 112 + i * 16, sel ? '#ffffff' : '#8d97bf', 'center');
    });
  }

  drawIntro() {
    const g = this.g;
    g.fillStyle = '#05060e';
    g.fillRect(0, 0, this.W, H);
    const L = this.lv;
    this.text(`WORLD ${L.id}`, this.W / 2, 72, '#ffffff', 'center');
    this.text(L.name, this.W / 2, 90, '#ffe066', 'center');
    const img = this.A.hero.small.normal.r.idle[0];
    g.drawImage(scaled(img, 2), Math.round(this.W / 2 - 44), 112);
    this.text(`x ${this.lives}`, this.W / 2 + 4, 130, '#ffffff');
    if (L.boss) this.text('BOSS AHEAD!', this.W / 2, 170, '#ff8a7a', 'center');
    else if (this.cpReached) this.text('FROM THE CHECKPOINT', this.W / 2, 170, '#8d97bf', 'center');
  }

  drawTitle() {
    const g = this.g;
    const W = this.W;
    const cam = this.t * 40;
    this.drawBackdrop('mat', cam);
    const ts = this.titleTiles;
    const off = -Math.round(cam % T);
    for (let x = off; x < W; x += T) {
      g.drawImage(ts.top, x, FLOOR * T);
      g.drawImage(ts.fill, x, (FLOOR + 1) * T);
    }
    g.fillStyle = 'rgba(8,10,26,0.35)';
    g.fillRect(0, 0, W, H);
    // logo
    const lx = Math.round(W / 2 - this.logoImg.width / 2);
    g.drawImage(this.logoImg, lx, 22);
    const sub = this.subImg.width <= W - 8 ? this.subImg : this.subSmall;
    g.drawImage(sub, Math.round(W / 2 - sub.width / 2), 44 + Math.round(Math.sin(this.t * 2) * 2) + (sub === this.subImg ? 0 : 4));
    // running hero and a sock chasing him
    const hs = this.A.hero.big.normal.r;
    const fr = hs.walk[Math.floor(this.t * 9) % 4];
    const hx = Math.round(((this.t * 50) % (W + 120)) - 60);
    g.drawImage(fr, hx, FLOOR * T - 32);
    const sk = this.A.sock.walk[Math.floor(this.t * 5) % 2];
    g.save();
    g.translate(hx - 40 + 16, FLOOR * T - 16);
    g.scale(-1, 1);
    g.drawImage(sk, 0, 0);
    g.restore();
    // menu
    const items = this.menuItems();
    frame(g, Math.round(W / 2 - 86), 140, 172, items.length * 14 + 16);
    items.forEach((it, i) => {
      const sel = i === this.menuIdx;
      this.text((sel ? '> ' : '  ') + it, W / 2, 150 + i * 14, sel ? '#ffffff' : '#8d97bf', 'center');
    });
    this.text(`HI ${pad(this.hi)}`, W / 2, 98, '#ffe066', 'center');
    this.text('CURBSIDE LAUNDRIES', W / 2, 112, '#c9e4ff', 'center');
  }

  drawHow() {
    const g = this.g;
    const W = this.W;
    g.fillStyle = '#0a0d20';
    g.fillRect(0, 0, W, H);
    frame(g, 6, 6, W - 12, H - 12);
    this.text('HOW TO PLAY', W / 2, 16, '#ffe066', 'center');
    const touch = this.touch;
    const rows: [string, string][] = touch
      ? [
          ['MOVE', 'D-PAD'],
          ['JUMP', 'A (HOLD = HIGHER)'],
          ['RUN / FIRE', 'B'],
          ['CHUTE', 'D-PAD DOWN'],
          ['PAUSE', 'PAUSE BUTTON'],
        ]
      : [
          ['MOVE', 'ARROWS / WASD'],
          ['JUMP', 'SPACE Z K'],
          ['RUN / FIRE', 'SHIFT X J'],
          ['CHUTE', 'DOWN'],
          ['PAUSE', 'ESC P ENTER'],
        ];
    rows.forEach(([a, b], i) => {
      this.text(a, 18, 34 + i * 12, '#c9e4ff');
      this.text(b, W - 18, 34 + i * 12, '#ffffff', 'right');
    });
    const A = this.A;
    const items: [HTMLCanvasElement, string][] = [
      [A.quarter, 'QUARTERS: 100 = 1UP'],
      [A.pack, 'FRESH PACK: GROW BIG'],
      [A.blaster, 'BLASTER: SHOOT BUBBLES'],
      [A.charge[0], 'STATIC CHARGE: INVINCIBLE'],
      [A.lucky, 'LUCKY SOCK: EXTRA LIFE'],
    ];
    items.forEach(([img, s], i) => {
      g.drawImage(img, 16, 100 + i * 17);
      this.text(s, 36, 104 + i * 17);
    });
    this.text('STOMP ROGUE LAUNDRY. HANG THE', W / 2, 192, '#8d97bf', 'center');
    this.text('LAST SOCK ON THE CLOTHESLINE!', W / 2, 204, '#8d97bf', 'center');
    if (Math.floor(this.t * 2) % 2) this.text(touch ? 'TAP TO GO BACK' : 'PRESS JUMP', W / 2, 220, '#ffe066', 'center');
  }

  drawMap() {
    const g = this.g;
    const W = this.W;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#1a3a7a');
    gr.addColorStop(1, '#2a7fc6');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(214,241,255,0.25)';
      const y = 60 + i * 20;
      g.fillRect(Math.round(((this.t * 10 + i * 53) % (W + 40)) - 20), y, 14, 1);
    }
    // islands
    const half = W / 2;
    const island = (cx: number, cy: number, col: string, edge: string) => {
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(cx, cy, half * 0.47, 46, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = edge;
      g.beginPath();
      g.ellipse(cx, cy, half * 0.47 - 2, 44, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(cx, cy - 3, half * 0.47 - 6, 38, 0, 0, Math.PI * 2);
      g.fill();
    };
    island(half * 0.5, 138, '#3f9440', '#d3ad74');
    island(half * 1.5, 146, '#5aa884', '#d3ad74');
    const nodes = this.mapNodes();
    // path
    g.fillStyle = '#fff6c2';
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i],
        b = nodes[i + 1];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
      for (let k = 1; k < n; k++) {
        if (i + 1 > this.unlocked) g.fillStyle = 'rgba(255,246,194,0.35)';
        else g.fillStyle = '#fff6c2';
        g.fillRect(Math.round(a.x + ((b.x - a.x) * k) / n) - 1, Math.round(a.y + ((b.y - a.y) * k) / n) - 1, 2, 2);
      }
    }
    nodes.forEach((p, i) => {
      const open = i <= this.unlocked;
      const boss = LEVELS[i].boss;
      g.fillStyle = INK;
      g.fillRect(p.x - 8, p.y - 6, 16, 12);
      g.fillStyle = !open ? '#62677a' : i < this.unlocked ? '#ef4b4f' : '#f9d23a';
      g.fillRect(p.x - 7, p.y - 5, 14, 10);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(p.x - 7, p.y - 5, 14, 2);
      if (boss) g.drawImage(this.A.goldSock, p.x - 9, p.y - 26, 18, 18);
      this.text(String((i % 4) + 1), p.x + 1, p.y - 3, open ? INK : '#3a3e4f', 'center', 8);
    });
    const sel = nodes[this.mapSel];
    const hs = this.A.hero.small.normal.r.idle[Math.floor(this.t * 2) % 2];
    g.drawImage(hs, sel.x - 10, sel.y - 26 + Math.round(Math.abs(Math.sin(this.t * 4)) * -2));
    // labels
    g.fillStyle = 'rgba(8,10,26,0.6)';
    g.fillRect(0, 0, W, 50);
    const L = LEVELS[this.mapSel];
    this.text(`WORLD ${L.world}: ${WORLD_NAMES[L.world - 1]}`, W / 2, 6, '#c9e4ff', 'center');
    this.text(`${L.id} ${L.name}`, W / 2, 20, '#ffe066', 'center');
    this.text(`SCORE ${pad(this.score)}  LIVES ${this.lives}`, W / 2, 34, '#ffffff', 'center');
    frame(g, Math.round(W / 2 - 56), 202, 112, 22, '#1c3488');
    this.text(this.touch ? 'TAP TO PLAY' : 'JUMP TO PLAY', W / 2, 209, Math.floor(this.t * 2) % 2 ? '#ffffff' : '#ffe066', 'center');
    this.text(`HI ${pad(this.hi)}`, W / 2, 228, '#8d97bf', 'center');
  }

  drawOver() {
    const g = this.g;
    g.fillStyle = '#05060e';
    g.fillRect(0, 0, this.W, H);
    this.text('GAME OVER', this.W / 2, 90, '#ef4b4f', 'center', 16);
    this.text(`SCORE ${pad(this.score)}`, this.W / 2, 124, '#ffffff', 'center');
    this.text(this.newHi ? 'NEW HIGH SCORE!' : `HI ${pad(this.hi)}`, this.W / 2, 140, '#ffe066', 'center');
    this.text('YOUR WORLD PROGRESS IS SAVED', this.W / 2, 170, '#8d97bf', 'center');
  }

  drawEnding() {
    const g = this.g;
    const W = this.W;
    this.drawBackdrop('park', this.t * 20);
    const ts = this.tileset('park');
    for (let x = -Math.round((this.t * 20) % T); x < W; x += T) {
      g.drawImage(ts.top, x, FLOOR * T);
      g.drawImage(ts.fill, x, (FLOOR + 1) * T);
    }
    g.fillStyle = 'rgba(8,10,26,0.45)';
    g.fillRect(0, 0, W, H);
    const hero = this.A.hero.big.normal.r.win;
    g.drawImage(hero, Math.round(W / 2 - 16), FLOOR * T - 32);
    g.drawImage(this.A.goldSock, Math.round(W / 2 - 30), FLOOR * T - 50 - Math.round(Math.abs(Math.sin(this.t * 3)) * 6));
    g.drawImage(this.A.goldSock, Math.round(W / 2 + 12), FLOOR * T - 50 - Math.round(Math.abs(Math.sin(this.t * 3 + 1)) * 6));
    const lines = ['THE LAUNDRY IS SAFE!', '', 'BARON VON WRINKLE HAS BEEN', 'PRESSED FLAT AND THE LINT', 'GOLEM IS BACK IN THE TRAP.', '', 'THANKS FOR PLAYING', 'CAPTAIN LAUNDRY: SUDS RUN'];
    lines.forEach((s, i) => this.text(s, W / 2, 22 + i * 13, i === 0 ? '#ffe066' : '#ffffff', 'center'));
    this.text(`SCORE ${pad(this.score)}`, W / 2, 134, '#c9e4ff', 'center');
    if (this.modeT > 6 && Math.floor(this.t * 2) % 2) this.text('PRESS JUMP', W / 2, 228, '#ffe066', 'center');
  }
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chunky two-tone title logo built from the pixel font. */
function logo(text: string, size: number, scale: number, top: string, bottom: string): HTMLCanvasElement {
  const raw = textImg(text, '#ffffff', size, null);
  const big = scaled(raw, scale);
  const pad = 4;
  const c = canvas(big.width + pad * 2, big.height + pad * 2 + 3);
  const g = ctx(c);
  const tint = (col: string | CanvasGradient) => {
    const t = canvas(big.width, big.height);
    const tg = ctx(t);
    tg.drawImage(big, 0, 0);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = col;
    tg.fillRect(0, 0, t.width, t.height);
    return t;
  };
  const ink = silhouette(big, INK);
  const navy = tint('#1c3488');
  for (let dy = -2; dy <= 5; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3 || (dy > 2 && Math.abs(dx) <= 1)) g.drawImage(ink, pad + dx, pad + dy);
  for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dy) <= 1 || dy > 1) g.drawImage(navy, pad + dx, pad + dy);
  const grd = g.createLinearGradient(0, pad, 0, pad + big.height);
  grd.addColorStop(0, top);
  grd.addColorStop(0.55, bottom);
  grd.addColorStop(0.56, '#2a7fc6');
  grd.addColorStop(1, '#1a5aa0');
  g.drawImage(tint(grd), pad, pad);
  return c;
}
