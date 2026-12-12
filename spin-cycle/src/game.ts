import { canvas, ctx, drawText, INK } from '../../quest/src/gfx';
import { buildHero } from '../../quest/src/hero';
import { logo } from '../../quest/src/mock';
import type { Art, Expr, Spr } from './art';
import { sound, Track } from './audio';
import type { Frame, Input } from './input';
import { LEVELS } from './levels';
import { Renderer, RSprite } from './render';
import type { TexSet } from './tex';
import { DOOR, Door, World } from './world';

export const H = 240;
export const BAR = 32;
export const VH = H - BAR;

type Mode = 'title' | 'intro' | 'play' | 'pause' | 'dead' | 'tally' | 'ending';
type AmmoKey = 'soap' | 'soft' | 'steam' | 'pods';
type EKind = 'zombie' | 'imp' | 'ghost' | 'brute' | 'boss';

interface EType {
  hp: number;
  speed: number;
  r: number;
  hgt: number;
  pts: number;
  melee: [number, number];
  range: number;
  ranged?: 'goo' | 'sock' | 'boss';
  atkCd: number;
  pain: number;
  sight: string;
  float?: number;
}

const ET: Record<EKind, EType> = {
  zombie: { hp: 30, speed: 1.25, r: 0.3, hgt: 0.78, pts: 100, melee: [5, 10], range: 0.95, atkCd: 1.1, pain: 0.65, sight: 'zSight' },
  imp: { hp: 45, speed: 1.7, r: 0.3, hgt: 0.62, pts: 200, melee: [5, 9], range: 0.9, ranged: 'goo', atkCd: 1.7, pain: 0.5, sight: 'iSight' },
  ghost: { hp: 55, speed: 2.6, r: 0.32, hgt: 0.68, pts: 250, melee: [7, 13], range: 1.0, atkCd: 0.9, pain: 0.45, sight: 'gSight', float: 0.2 },
  brute: { hp: 170, speed: 1.5, r: 0.42, hgt: 0.95, pts: 500, melee: [14, 22], range: 1.2, ranged: 'sock', atkCd: 1.9, pain: 0.22, sight: 'hSight' },
  boss: { hp: 2600, speed: 1.0, r: 0.85, hgt: 1.9, pts: 5000, melee: [18, 28], range: 2.1, ranged: 'boss', atkCd: 1.4, pain: 0.05, sight: 'bossSight' },
};

const DIFFS = [
  { name: 'DELICATE CYCLE', note: 'GENTLE: HALF DAMAGE, DOUBLE AMMO', dmg: 0.5, ammo: 2, spd: 0.9, cd: 1.3, boss: 1800, pts: 0.5 },
  { name: 'NORMAL WASH', note: 'THE WAY IT WAS MEANT TO SPIN', dmg: 0.85, ammo: 1, spd: 1, cd: 1, boss: 2600, pts: 1 },
  { name: 'HEAVY DUTY', note: 'TOUGH STAINS: FAST, MEAN MONSTERS', dmg: 1.3, ammo: 1, spd: 1.2, cd: 0.75, boss: 3400, pts: 1.5 },
];

interface WDef {
  name: string;
  ammo: AmmoKey;
  cost: number;
  cd: number;
}
const WPN: WDef[] = [
  { name: 'BUBBLE PISTOL', ammo: 'soap', cost: 1, cd: 0.3 },
  { name: 'SOFTENER SPRAYER', ammo: 'soft', cost: 1, cd: 0.85 },
  { name: 'STEAM IRON BLASTER', ammo: 'steam', cost: 1, cd: 0.1 },
  { name: 'POD LAUNCHER', ammo: 'pods', cost: 1, cd: 0.75 },
  { name: 'INDUSTRIAL AGITATOR', ammo: 'steam', cost: 25, cd: 1.4 },
];
const AMMO_MAX: Record<AmmoKey, number> = { soap: 200, soft: 50, steam: 300, pods: 50 };
const KEY_NAME: Record<string, string> = { R: 'RED', B: 'BLUE', Y: 'YELLOW' };
const KEY_COL: Record<string, string> = { R: '#f05b5b', B: '#5d86e8', Y: '#ffd84a' };

interface Player {
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  hp: number;
  armor: number;
  weapons: boolean[];
  ammo: Record<AmmoKey, number>;
  cur: number;
  next: number;
  cd: number;
  fireT: number;
  switchT: number;
  charge: number;
  keys: Record<string, boolean>;
  bob: number;
  bobAmp: number;
  regen: number;
  spaceUse: boolean;
  firingFor: number;
}

interface Enemy {
  kind: EKind;
  t: EType;
  x: number;
  y: number;
  hp: number;
  max: number;
  state: 'idle' | 'chase' | 'atk' | 'pain' | 'charge' | 'dying';
  st: number;
  cd: number;
  anim: number;
  flash: number;
  awake: boolean;
  los: boolean;
  losT: number;
  did: boolean;
  dx: number;
  dy: number;
  pattern: string;
  volley: number;
  summoned: boolean;
  home?: [number, number];
}

interface Item {
  ch: string;
  x: number;
  y: number;
  taken: boolean;
  /** Dropped during play; not part of the level's item count. */
  drop?: boolean;
}

interface Decor {
  ch: string;
  x: number;
  y: number;
  r: number;
  solid: boolean;
  hp: number;
  spr: Spr;
  hgt: number;
  z: number;
}

interface Proj {
  kind: 'bolt' | 'pod' | 'vortex' | 'goo' | 'sock' | 'soap' | 'wad';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  r: number;
  dmg: [number, number];
  mine: boolean;
  splash: number;
  splashDmg: number;
  life: number;
  homing: number;
}

interface Fx {
  x: number;
  y: number;
  z: number;
  frames: Spr[];
  t: number;
  dur: number;
  hgt: number;
  full: boolean;
  vx?: number;
  vy?: number;
  vz?: number;
}

interface MItem {
  label: () => string;
  act?: () => void;
  adj?: (d: number) => void;
  dim?: () => boolean;
}
interface Menu {
  title: string;
  items: MItem[];
  idx: number;
  back: () => void;
  note?: () => string;
}

interface Save {
  unlocked: number;
  best: (number | null)[];
  hi: number;
}
interface Settings {
  sens: number;
  detail: 'AUTO' | 'HIGH' | 'LOW';
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const irand = (a: number, b: number) => Math.floor(rand(a, b + 1));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const angDiff = (a: number, b: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};
export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function load<T>(key: string, def: T): T {
  try {
    const v = localStorage.getItem(key);
    if (v) return { ...def, ...JSON.parse(v) };
  } catch {
    /* storage blocked */
  }
  return def;
}
function store(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage blocked */
  }
}

// Tiny 3x5 pixel font for HUD numbers and ammo labels.
const GLYPH: Record<string, string> = {
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '111001111100111',
  '3': '111001111001111',
  '4': '101101111001001',
  '5': '111100111001111',
  '6': '111100111101111',
  '7': '111001010010010',
  '8': '111101111101111',
  '9': '111101111001111',
  '%': '101001010100101',
  '/': '001001010100100',
  '-': '000000111000000',
  A: '010101111101101',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  M: '101111111101101',
  O: '111101101101111',
  P: '111101111100100',
  S: '111100111001111',
  T: '111010010010010',
};

function glyphs(g: CanvasRenderingContext2D, s: string, x: number, y: number, sc: number, col: string, shadow: string | null = INK, align: 'left' | 'center' | 'right' = 'left') {
  const w = s.length * 4 * sc - sc;
  let ox = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? x - w : x;
  for (const ch of s) {
    const gl = GLYPH[ch];
    if (gl)
      for (let i = 0; i < 15; i++) {
        if (gl[i] !== '1') continue;
        const gx = ox + (i % 3) * sc,
          gy = y + Math.floor(i / 3) * sc;
        if (shadow) {
          g.fillStyle = shadow;
          g.fillRect(gx + 1, gy + 1, sc, sc);
        }
        g.fillStyle = col;
        g.fillRect(gx, gy, sc, sc);
      }
    ox += 4 * sc;
  }
}

export class Game {
  W = 384;
  buf = canvas(384, H);
  g = ctx(this.buf);
  r = new Renderer();
  mode: Mode = 'title';
  modeT = 0;
  t = 0;
  menu: Menu | null = null;
  menuRects: { x: number; y: number; w: number; h: number; i: number }[] = [];
  level = 0;
  diff = 1;
  world!: World;
  p!: Player;
  enemies: Enemy[] = [];
  items: Item[] = [];
  decor: Decor[] = [];
  proj: Proj[] = [];
  fx: Fx[] = [];
  kills = 0;
  totalKills = 0;
  got = 0;
  totalItems = 0;
  secrets = 0;
  totalSecrets = 0;
  time = 0;
  score = 0;
  startScore = 0;
  snapshot: Player | null = null;
  automap = false;
  msg = '';
  msgT = 0;
  hurtT = 0;
  pickT = 0;
  muzzleT = 0;
  faceExpr: Expr = 'idle';
  faceT = 0;
  lookT = 0;
  idleExpr: Expr = 'idle';
  god = false;
  boss: Enemy | null = null;
  bossDeadT = 0;
  exitT = 0;
  flowT = 0;
  flowCell = -1;
  save: Save = load<Save>('clsc-save', { unlocked: 1, best: [], hi: 0 });
  settings: Settings = load<Settings>('clsc-settings', { sens: 5, detail: 'AUTO' });
  rs = 1;
  private renderMs = 0;
  private renderN = 0;
  private stableT = 0;
  tally: { k: number; i: number; s: number; time: number; bonus: number; shown: number; newBest: boolean } | null = null;
  newHi = false;
  pauseGuard = 0;
  touch = false;
  locked = false;
  auto = false;
  private barBg: HTMLCanvasElement | null = null;
  private hero = buildHero();
  private logoBig = logo('SPIN CYCLE', 8, 3, '#ffffff', '#8acdf2');
  private logoSmall = logo('CAPTAIN LAUNDRY', 8, 1, '#ffffff', '#ffe066');
  onLeave: (url: string) => void = (u) => (location.href = u);

  constructor(public art: Art, public tex: TexSet, public input: Input, public debug = false) {
    input.sens = this.settings.sens;
    this.toTitle();
  }

  resize(w: number) {
    w = Math.round(w);
    if (w !== this.W) {
      this.W = w;
      this.buf.width = w;
      this.buf.height = H;
      this.g = ctx(this.buf);
      this.barBg = null;
    }
    this.applyRes();
  }

  private applyRes() {
    const s = this.settings.detail === 'HIGH' ? 1 : this.settings.detail === 'LOW' ? 0.5 : this.rs;
    this.r.resize(this.W * s, VH * s);
  }

  // ======================================================================
  // levels
  // ======================================================================
  private newPlayer(): Player {
    return {
      x: 0,
      y: 0,
      a: 0,
      vx: 0,
      vy: 0,
      hp: 100,
      armor: 0,
      weapons: [true, false, false, false, false],
      ammo: { soap: 50, soft: 0, steam: 0, pods: 0 },
      cur: 0,
      next: -1,
      cd: 0,
      fireT: 0,
      switchT: 0,
      charge: 0,
      keys: {},
      bob: 0,
      bobAmp: 0,
      regen: 0,
      spaceUse: false,
      firingFor: 0,
    };
  }

  private clonePlayer(p: Player): Player {
    return { ...p, weapons: [...p.weapons], ammo: { ...p.ammo }, keys: {} };
  }

  loadLevel(i: number, carry: Player | null) {
    this.level = i;
    const def = LEVELS[i];
    this.world = new World(def);
    const p = carry ? this.clonePlayer(carry) : this.newPlayer();
    p.keys = {};
    p.cd = p.fireT = p.switchT = p.charge = 0;
    p.next = -1;
    p.vx = p.vy = 0;
    p.hp = Math.max(1, p.hp);
    this.p = p;
    this.enemies = [];
    this.items = [];
    this.decor = [];
    this.proj = [];
    this.fx = [];
    this.boss = null;
    this.bossDeadT = 0;
    this.exitT = 0;
    const m = def.map;
    for (let y = 0; y < m.length; y++)
      for (let x = 0; x < m[y].length; x++) {
        const c = m[y][x];
        const cx = x + 0.5,
          cy = y + 0.5;
        if (c === 'P') {
          p.x = cx;
          p.y = cy;
          p.a = def.angle;
        } else if ('zighZIGKM'.includes(c)) {
          if (this.diff === 0 && 'ZIGK'.includes(c)) continue;
          const kind: EKind = 'zZ'.includes(c) ? 'zombie' : 'iI'.includes(c) ? 'imp' : 'gG'.includes(c) ? 'ghost' : 'hK'.includes(c) ? 'brute' : 'boss';
          const e = this.spawn(kind, cx, cy);
          if (kind === 'boss') this.boss = e;
        } else if ('tTFaAcCeEpnvV2345RBY'.includes(c)) this.items.push({ ch: c, x: cx, y: cy, taken: false });
        else if ('kxolq'.includes(c)) {
          const spr = this.art.decor[c];
          const hgt = c === 'o' ? 1 : spr.h / (c === 'l' ? 60 : 52);
          this.decor.push({ ch: c, x: cx, y: cy, r: c === 'k' ? 0.36 : c === 'x' ? 0.3 : 0.26, solid: 'kxo'.includes(c), hp: c === 'x' ? 20 : 0, spr, hgt, z: c === 'l' ? 1 - hgt : 0 });
        }
      }
    this.kills = 0;
    this.totalKills = this.enemies.length;
    this.got = 0;
    this.totalItems = this.items.length;
    this.secrets = 0;
    this.totalSecrets = this.world.secret.reduce((a, b) => a + b, 0);
    this.time = 0;
    this.automap = false;
    this.msg = '';
    this.hurtT = this.pickT = 0;
    this.flowCell = -1;
    this.snapshot = this.clonePlayer(p);
    this.startScore = this.score;
  }

  private spawn(kind: EKind, x: number, y: number): Enemy {
    const t = ET[kind];
    const hp = kind === 'boss' ? DIFFS[this.diff].boss : t.hp;
    const e: Enemy = { kind, t, x, y, hp, max: hp, state: 'idle', st: 0, cd: rand(0.5, 1.5), anim: Math.random() * 2, flash: 0, awake: false, los: false, losT: Math.random() * 0.2, did: false, dx: 0, dy: 0, pattern: '', volley: 0, summoned: false };
    this.enemies.push(e);
    return e;
  }

  startGame(level: number, diff: number) {
    this.diff = diff;
    this.score = 0;
    this.newHi = false;
    this.loadLevel(level, null);
    this.setMode('intro');
    sound.stopMusic();
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.menu = null;
    if (m === 'play') sound.startMusic(LEVELS[this.level].music);
  }

  // ======================================================================
  // menus
  // ======================================================================
  toTitle() {
    this.saveHi();
    this.loadLevel(0, null);
    for (const e of this.enemies) e.anim = Math.random() * 4;
    this.mode = 'title';
    this.modeT = 0;
    this.automap = false;
    this.mainMenu();
    sound.startMusic('title');
  }

  private mainMenu() {
    this.menu = {
      title: '',
      idx: 0,
      back: () => {},
      items: [
        { label: () => 'NEW GAME', act: () => this.diffMenu(0) },
        { label: () => 'LEVEL SELECT', act: () => this.selectMenu() },
        { label: () => 'HOW TO PLAY', act: () => this.howMenu() },
        { label: () => 'OPTIONS', act: () => this.optionsMenu(() => this.mainMenu()) },
        { label: () => 'MORE GAMES', act: () => this.gamesMenu() },
      ],
    };
  }

  private diffMenu(level: number) {
    const m: Menu = {
      title: 'CHOOSE YOUR CYCLE',
      idx: this.diff,
      back: () => (level === 0 ? this.mainMenu() : this.selectMenu()),
      items: DIFFS.map((d, i) => ({ label: () => d.name, act: () => this.startGame(level, i) })),
      note: () => DIFFS[m.idx]?.note ?? '',
    };
    this.menu = m;
  }

  private selectMenu() {
    this.menu = {
      title: 'LEVEL SELECT',
      idx: 0,
      back: () => this.mainMenu(),
      items: LEVELS.map((L, i) => ({
        label: () => {
          if (i >= this.save.unlocked) return `${i + 1} ??????`;
          const b = this.save.best[i];
          return `${i + 1} ${L.name}${b ? '  ' + fmtTime(b) : ''}`;
        },
        dim: () => i >= this.save.unlocked,
        act: () => {
          if (i < this.save.unlocked) this.diffMenu(i);
          else sound.play('locked');
        },
      })),
      note: () => `HIGH SCORE ${this.save.hi}`,
    };
  }

  private howMenu() {
    this.menu = { title: 'HOW', idx: 0, back: () => this.mainMenu(), items: [{ label: () => 'BACK', act: () => this.mainMenu() }] };
  }

  private gamesMenu() {
    this.menu = {
      title: 'MORE CAPTAIN LAUNDRY',
      idx: 0,
      back: () => this.mainMenu(),
      items: [
        { label: () => 'SURVIVOR', act: () => this.onLeave('../') },
        { label: () => 'QUEST', act: () => this.onLeave('../quest/') },
        { label: () => 'TOWER OF SUDS', act: () => this.onLeave('../tower/') },
        { label: () => 'SUDS RUN', act: () => this.onLeave('../suds-run/') },
        { label: () => 'WASH DEFENSE', act: () => this.onLeave('../wash-defense/') },
        { label: () => 'SUDS KART', act: () => this.onLeave('../suds-kart/') },
        { label: () => 'BACK', act: () => this.mainMenu() },
      ],
    };
  }

  private optionsMenu(back: () => void) {
    const sens = (d: number) => {
      this.settings.sens = clamp(this.settings.sens + d, 1, 10);
      this.input.sens = this.settings.sens;
      store('clsc-settings', this.settings);
    };
    const det = (d: number) => {
      const o: Settings['detail'][] = ['AUTO', 'HIGH', 'LOW'];
      this.settings.detail = o[(o.indexOf(this.settings.detail) + d + 3) % 3];
      store('clsc-settings', this.settings);
      this.applyRes();
    };
    this.menu = {
      title: 'OPTIONS',
      idx: 0,
      back,
      items: [
        {
          label: () => `SOUND: ${sound.muted ? 'OFF' : 'ON'}`,
          act: () => this.toggleMute(),
          adj: () => this.toggleMute(),
        },
        { label: () => `LOOK SPEED: ${this.settings.sens}`, act: () => sens(this.settings.sens >= 10 ? -9 : 1), adj: sens },
        { label: () => `DETAIL: ${this.settings.detail}`, act: () => det(1), adj: det },
        { label: () => 'BACK', act: back },
      ],
    };
  }

  toggleMute() {
    sound.unlock();
    sound.setMuted(!sound.muted);
    this.onMuteChange();
  }
  onMuteChange: () => void = () => {};

  private pauseMenu() {
    this.menu = {
      title: 'PAUSED',
      idx: 0,
      back: () => this.resume(),
      items: [
        { label: () => 'RESUME', act: () => this.resume() },
        { label: () => 'OPTIONS', act: () => this.optionsMenu(() => this.pauseMenu()) },
        { label: () => 'RESTART LEVEL', act: () => this.restartLevel() },
        { label: () => 'QUIT TO TITLE', act: () => this.toTitle() },
      ],
    };
  }

  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'pause';
    this.pauseGuard = 0.25;
    this.input.release();
    this.pauseMenu();
    sound.stopMusic();
    sound.play('pause');
  }

  resume() {
    this.mode = 'play';
    this.menu = null;
    this.pauseGuard = 0.2;
    sound.startMusic(LEVELS[this.level].music);
  }

  private restartLevel() {
    this.score = this.startScore;
    this.loadLevel(this.level, this.snapshot);
    this.setMode('intro');
  }

  private menuNav(f: Frame) {
    const m = this.menu;
    if (!m) return;
    const n = m.items.length;
    if (f.up) {
      m.idx = (m.idx + n - 1) % n;
      sound.play('cursor');
    }
    if (f.down) {
      m.idx = (m.idx + 1) % n;
      sound.play('cursor');
    }
    const it = m.items[m.idx];
    if ((f.left || f.right) && it.adj) {
      it.adj(f.left ? -1 : 1);
      sound.play('cursor');
    }
    if (f.ok) this.activate(m.idx);
    else if (f.back && this.pauseGuard <= 0) {
      sound.play('back');
      m.back();
    }
  }

  private activate(i: number) {
    const m = this.menu;
    if (!m) return;
    m.idx = i;
    const it = m.items[i];
    sound.play('select');
    it.act?.();
  }

  /** Click or tap in buffer coordinates. Runs synchronously so pointer lock can follow it. */
  tap(x: number, y: number) {
    sound.unlock();
    if (this.menu) {
      for (const r of this.menuRects) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return this.activate(r.i);
      if (this.menu.title === 'HOW') this.mainMenu();
      return;
    }
    if (this.mode === 'intro' && this.modeT > 0.3) this.setMode('play');
    else if (this.mode === 'dead' && this.modeT > 1.2) this.restartLevel();
    else if (this.mode === 'tally') this.advanceTally();
    else if (this.mode === 'ending' && this.modeT > 2) this.toTitle();
  }

  hover(x: number, y: number) {
    if (!this.menu) return;
    for (const r of this.menuRects)
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && this.menu.idx !== r.i) {
        this.menu.idx = r.i;
        sound.play('cursor');
      }
  }

  autoPause() {
    if (this.mode === 'play') this.pause();
  }

  private saveHi() {
    if (this.score > this.save.hi) {
      this.save.hi = this.score;
      this.newHi = true;
    }
    store('clsc-save', this.save);
  }

  debugKey(code: string) {
    if (this.mode !== 'play') return;
    if (code === 'KeyN') this.exitLevel();
    else if (code === 'KeyG') {
      this.god = !this.god;
      this.say(this.god ? 'GOD MODE ON' : 'GOD MODE OFF');
    } else if (code === 'KeyK') {
      this.p.keys = { R: true, B: true, Y: true };
      this.say('ALL TAGS');
    } else if (code === 'KeyI') {
      this.p.weapons = [true, true, true, true, true];
      this.p.ammo = { ...AMMO_MAX };
      this.p.armor = 200;
      this.p.hp = 200;
      this.say('FULLY LOADED');
    } else if (code === 'KeyB') {
      this.loadLevel(LEVELS.length - 1, this.p);
      this.setMode('intro');
    }
  }

  // ======================================================================
  // update
  // ======================================================================
  update(dt: number) {
    const f = this.input.poll();
    this.t += dt;
    this.modeT += dt;
    if (this.pauseGuard > 0) this.pauseGuard -= dt;
    switch (this.mode) {
      case 'title':
        this.p.a += dt * 0.12;
        for (const e of this.enemies) e.anim += dt;
        this.menuNav(f);
        break;
      case 'pause':
        this.menuNav(f);
        if (f.pause && this.pauseGuard <= 0 && this.menu?.title === 'PAUSED') this.resume();
        break;
      case 'intro':
        this.updFx(dt);
        if (this.modeT > 2.2 || (this.modeT > 0.4 && (f.ok || f.fire || f.use))) this.setMode('play');
        break;
      case 'play':
        if (f.pause && this.pauseGuard <= 0) {
          this.pause();
          break;
        }
        this.updPlay(dt, f);
        break;
      case 'dead':
        this.updWorld(dt);
        if (this.modeT > 1.2 && (f.ok || f.fire || f.use)) this.restartLevel();
        break;
      case 'tally':
        this.updTally(dt, f);
        break;
      case 'ending':
        if (this.modeT > 2 && (f.ok || f.fire || f.use || f.back)) this.toTitle();
        break;
    }
  }

  private say(s: string) {
    this.msg = s;
    this.msgT = 3;
  }

  private vol(x: number, y: number) {
    return clamp(1.1 - Math.hypot(x - this.p.x, y - this.p.y) / 16, 0, 1);
  }

  private updPlay(dt: number, f: Frame) {
    const p = this.p;
    if (this.auto) this.autopilot(f);
    this.time += dt;
    if (this.msgT > 0) this.msgT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.pickT > 0) this.pickT -= dt;
    if (this.muzzleT > 0) this.muzzleT -= dt;
    if (f.map) this.automap = !this.automap;

    // turning and movement
    p.a += f.turn * dt * 2.6 + f.look;
    const sp = f.walk ? 2.2 : 4.2;
    const ca = Math.cos(p.a),
      sa = Math.sin(p.a);
    let mx = ca * f.fwd - sa * f.strafe,
      my = sa * f.fwd + ca * f.strafe;
    const ml = Math.hypot(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }
    const k = 1 - Math.exp(-dt * 14);
    p.vx += (mx * sp - p.vx) * k;
    p.vy += (my * sp - p.vy) * k;
    const bumped = this.moveBody(p, p.vx * dt, p.vy * dt, 0.25, true);
    if (bumped && ml > 0.3) this.bumpDoor(p.x + mx * 0.6, p.y + my * 0.6);
    const speed = Math.hypot(p.vx, p.vy);
    p.bobAmp += (clamp(speed / 4.2, 0, 1) - p.bobAmp) * Math.min(1, dt * 8);
    p.bob += dt * 9 * (0.4 + p.bobAmp);

    // use / fire
    let wantUse = f.use;
    if (f.spacePressed && this.usable()) {
      wantUse = true;
      p.spaceUse = true;
    }
    if (!f.space) p.spaceUse = false;
    if (wantUse) this.use();
    const firing = f.fire || (f.space && !p.spaceUse);
    this.updWeapon(dt, f, firing);

    // world
    this.updWorld(dt);
    this.pickups();
    const ci = this.world.idx(Math.floor(p.x), Math.floor(p.y));
    if (this.world.secret[ci]) {
      this.world.secret[ci] = 0;
      this.secrets++;
      this.score += 500;
      this.say('A SECRET STASH! FRESH FIND!');
      sound.play('secret');
    }
    // portrait
    if (this.faceT > 0) this.faceT -= dt;
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = rand(1.2, 2.8);
      const r = Math.random();
      this.idleExpr = r < 0.5 ? 'idle' : r < 0.75 ? 'left' : 'right';
    }
    const seal = this.boss && this.boss.state !== 'dying' ? this.world.doors.find((d) => d.kind === 'D') : undefined;
    if (seal && this.p.y < seal.y - 1.5) {
      seal.kind = 'L';
      if (seal.open > 0) seal.dir = -1;
      this.say('THE DOOR SLAMS SHUT!');
      sound.play('locked');
    }
    if (this.boss && this.boss.state === 'dying') {
      this.bossDeadT += dt;
      if (this.bossDeadT > 4.2) this.exitLevel();
    }
    if (this.exitT > 0) {
      this.exitT -= dt;
      if (this.exitT <= 0) this.exitLevel();
    }
  }

  /** Doors, enemies, projectiles and effects; also runs behind the death screen. */
  private updWorld(dt: number) {
    const moved = this.world.update(dt, (x, y) => this.occupied(x, y));
    for (const d of moved) sound.play('door', this.vol(d.x + 0.5, d.y + 0.5));
    this.flowT -= dt;
    const pc = this.world.idx(Math.floor(this.p.x), Math.floor(this.p.y));
    if (this.flowT <= 0 || pc !== this.flowCell) {
      this.world.computeFlow(this.p.x, this.p.y);
      this.flowT = 0.5;
      this.flowCell = pc;
    }
    for (const e of [...this.enemies]) this.updEnemy(e, dt);
    this.separate();
    this.updProj(dt);
    this.updFx(dt);
  }

  private updFx(dt: number) {
    for (const f of this.fx) {
      f.t += dt;
      if (f.vx) f.x += f.vx * dt;
      if (f.vy) f.y += f.vy * dt;
      if (f.vz) f.z += f.vz * dt;
    }
    this.fx = this.fx.filter((f) => f.t < f.dur);
  }

  private occupied(x: number, y: number) {
    const inCell = (ox: number, oy: number, r: number) => ox + r > x && ox - r < x + 1 && oy + r > y && oy - r < y + 1;
    if (inCell(this.p.x, this.p.y, 0.25)) return true;
    for (const e of this.enemies) if (e.state !== 'dying' && inCell(e.x, e.y, e.t.r)) return true;
    return false;
  }

  /** Moves a body with wall sliding; returns true if something blocked it. */
  private moveBody(b: { x: number; y: number }, dx: number, dy: number, r: number, isPlayer = false): boolean {
    let hit = false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.2));
    dx /= steps;
    dy /= steps;
    for (let s = 0; s < steps; s++) {
      if (!this.world.blocked(b.x + dx, b.y, r) && !this.decorHit(b.x + dx, b.y, r)) b.x += dx;
      else hit = true;
      if (!this.world.blocked(b.x, b.y + dy, r) && !this.decorHit(b.x, b.y + dy, r)) b.y += dy;
      else hit = true;
    }
    if (isPlayer) {
      for (const e of this.enemies) {
        if (e.state === 'dying') continue;
        const ex = b.x - e.x,
          ey = b.y - e.y;
        const d = Math.hypot(ex, ey),
          min = r + e.t.r;
        if (d < min && d > 0.001) {
          const push = (min - d) / d;
          const nx = b.x + ex * push,
            ny = b.y + ey * push;
          if (!this.world.blocked(nx, b.y, r)) b.x = nx;
          if (!this.world.blocked(b.x, ny, r)) b.y = ny;
        }
      }
    }
    return hit;
  }

  private decorHit(x: number, y: number, r: number) {
    for (const d of this.decor) if (d.solid && Math.abs(d.x - x) < d.r + r && Math.abs(d.y - y) < d.r + r && Math.hypot(d.x - x, d.y - y) < d.r + r) return true;
    return false;
  }

  private bumpDoor(x: number, y: number) {
    const d = this.world.door(Math.floor(x), Math.floor(y));
    if (d && d.kind === 'D' && this.world.openDoor(d)) sound.play('door');
  }

  /** What the player is facing within reach: a door or the exit switch. */
  private facing(): { door?: Door; exit?: boolean } | null {
    const p = this.p;
    for (const dist of [0.45, 0.85, 1.25]) {
      const x = Math.floor(p.x + Math.cos(p.a) * dist),
        y = Math.floor(p.y + Math.sin(p.a) * dist);
      if (!this.world.inside(x, y)) return null;
      const i = this.world.idx(x, y);
      if (this.world.cells[i] === DOOR) {
        const d = this.world.doors[this.world.doorAt[i]];
        if (d.open > 0.9 && d.dir === 0) continue;
        return { door: d };
      }
      if (this.world.cells[i] !== 0) return this.world.tex[i] === 'X' ? { exit: true } : null;
    }
    return null;
  }

  private usable() {
    return this.facing() !== null;
  }

  private use() {
    const fc = this.facing();
    if (!fc) {
      sound.play('grunt');
      return;
    }
    if (fc.exit) {
      if (this.world.exitOn) return;
      this.world.exitOn = true;
      sound.play('switch');
      this.exitT = 0.8;
      return;
    }
    const d = fc.door!;
    if (d.kind === 'r' || d.kind === 'b' || d.kind === 'y') {
      const key = d.kind.toUpperCase();
      if (!this.p.keys[key]) {
        this.say(`YOU NEED THE ${KEY_NAME[key]} TAG.`);
        sound.play('locked');
        return;
      }
    }
    if (d.kind === 'L') {
      this.say('SEALED UNTIL THE OVERLORD IS UNPLUGGED.');
      sound.play('locked');
      return;
    }
    if (d.kind === 'H' && d.open === 0 && d.dir === 0) {
      this.say('A HIDDEN PASSAGE!');
    }
    if (this.world.openDoor(d)) sound.play('door');
  }

  exitLevel() {
    if (this.mode !== 'play') return;
    const best = this.save.best[this.level];
    const newBest = !best || this.time < best;
    if (newBest) this.save.best[this.level] = Math.ceil(this.time);
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(LEVELS.length, this.level + 2));
    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 100);
    const k = pct(this.kills, this.totalKills),
      i = pct(this.got, this.totalItems),
      s = this.totalSecrets ? pct(this.secrets, this.totalSecrets) : -1;
    let bonus = Math.max(0, Math.round((LEVELS[this.level].par - this.time) * 5));
    if (k === 100) bonus += 1000;
    if (i === 100) bonus += 500;
    if (s === 100) bonus += 1000;
    this.score += bonus;
    this.tally = { k, i, s, time: this.time, bonus, shown: 0, newBest };
    this.saveHi();
    this.setMode('tally');
    sound.play('clear');
    sound.startMusic('tally');
  }

  private updTally(dt: number, f: Frame) {
    const t = this.tally!;
    const prev = Math.floor(t.shown);
    t.shown = Math.min(6, t.shown + dt * 2.2);
    if (Math.floor(t.shown) !== prev && t.shown < 6) sound.play('tallyDone');
    if (f.ok || f.fire || f.use) this.advanceTally();
  }

  private advanceTally() {
    const t = this.tally!;
    if (t.shown < 6) {
      t.shown = 6;
      return;
    }
    if (this.level >= LEVELS.length - 1) {
      this.saveHi();
      this.setMode('ending');
      sound.startMusic('victory');
      return;
    }
    this.loadLevel(this.level + 1, this.p);
    this.setMode('intro');
    sound.stopMusic();
  }

  // ---------------------------------------------------------------- weapons
  private bestWeapon(): number {
    for (const i of [2, 3, 1, 4, 0]) if (this.p.weapons[i] && this.p.ammo[WPN[i].ammo] >= WPN[i].cost && !(i === 4 && this.p.weapons[2])) return i;
    return 0;
  }

  private select(i: number) {
    const p = this.p;
    if (i < 0 || i > 4 || !p.weapons[i] || i === p.cur || p.charge > 0) return;
    if (p.next === i) return;
    p.next = i;
    p.switchT = 0.36;
    sound.play('swap');
  }

  private updWeapon(dt: number, f: Frame, firing: boolean) {
    const p = this.p;
    if (p.cd > 0) p.cd -= dt;
    if (p.fireT > 0) p.fireT -= dt;
    if (p.ammo.soap < 15) {
      p.regen += dt;
      if (p.regen > 1) {
        p.regen = 0;
        p.ammo.soap++;
      }
    }
    if (f.weapon) this.select(f.weapon - 1);
    if (f.cycle) {
      let i = p.next >= 0 ? p.next : p.cur;
      for (let n = 0; n < 5; n++) {
        i = (i + Math.sign(f.cycle) + 5) % 5;
        if (p.weapons[i]) break;
      }
      this.select(i);
    }
    if (p.switchT > 0) {
      const before = p.switchT;
      p.switchT -= dt;
      if (before > 0.18 && p.switchT <= 0.18 && p.next >= 0) {
        p.cur = p.next;
        p.next = -1;
      }
      if (p.switchT < 0) p.switchT = 0;
      return;
    }
    if (p.charge > 0) {
      p.charge -= dt;
      if (p.charge <= 0) this.fireAgitator();
      return;
    }
    p.firingFor = firing ? p.firingFor + dt : 0;
    if (!firing || p.cd > 0) return;
    const w = WPN[p.cur];
    if (p.ammo[w.ammo] < w.cost) {
      sound.play('empty');
      p.cd = 0.3;
      const b = this.bestWeapon();
      if (b !== p.cur) this.select(b);
      return;
    }
    p.ammo[w.ammo] -= w.cost;
    p.cd = w.cd;
    p.fireT = 0.16;
    if (p.cur !== 4) this.wakeByNoise(12);
    switch (p.cur) {
      case 0:
        sound.play('pistol');
        this.muzzleT = 0.05;
        this.hitscan(p.a + rand(-0.02, 0.02) * Math.min(3, 1 + p.firingFor), [10, 16]);
        break;
      case 1:
        sound.play('spray');
        this.spray();
        break;
      case 2:
        sound.play('iron');
        this.muzzleT = 0.05;
        this.shoot('bolt', p.a + rand(-0.035, 0.035), 16, 0.12, [9, 14], 0, 0);
        break;
      case 3:
        sound.play('pod');
        this.muzzleT = 0.08;
        this.shoot('pod', p.a, 10, 0.16, [25, 35], 1.7, 75);
        break;
      case 4:
        p.charge = 0.55;
        p.fireT = 0;
        sound.play('agiCharge');
        break;
    }
  }

  private fireAgitator() {
    const p = this.p;
    sound.play('agiFire');
    this.wakeByNoise(18);
    p.fireT = 0.3;
    this.muzzleT = 0.15;
    this.shoot('vortex', p.a, 8, 0.32, [90, 110], 2.3, 150);
  }

  private wakeByNoise(range: number) {
    const cells = this.world.noise(this.p.x, this.p.y, range);
    for (const e of this.enemies) if (!e.awake && cells.has(this.world.idx(Math.floor(e.x), Math.floor(e.y)))) this.wake(e);
  }

  private shoot(kind: Proj['kind'], a: number, speed: number, r: number, dmg: [number, number], splash: number, splashDmg: number) {
    const p = this.p;
    this.proj.push({ kind, x: p.x + Math.cos(a) * 0.3, y: p.y + Math.sin(a) * 0.3, z: 0.38, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, dmg, mine: true, splash, splashDmg, life: 4, homing: 0 });
  }

  private hitscan(a: number, dmg: [number, number]) {
    const p = this.p;
    const wd = this.world.cast(p.x, p.y, a, 40);
    const dx = Math.cos(a),
      dy = Math.sin(a);
    let best: Enemy | Decor | null = null,
      bestD = wd;
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      const rx = e.x - p.x,
        ry = e.y - p.y;
      const along = rx * dx + ry * dy;
      if (along <= 0 || along >= bestD) continue;
      if (Math.abs(rx * dy - ry * dx) < e.t.r + 0.06) {
        best = e;
        bestD = along;
      }
    }
    for (const d of this.decor) {
      if (!d.solid) continue;
      const rx = d.x - p.x,
        ry = d.y - p.y;
      const along = rx * dx + ry * dy;
      if (along <= 0 || along >= bestD) continue;
      if (Math.abs(rx * dy - ry * dx) < d.r) {
        best = d;
        bestD = along;
      }
    }
    const hx = p.x + dx * (bestD - 0.08),
      hy = p.y + dy * (bestD - 0.08);
    this.addFx(hx, hy, 0.4, this.art.pop, 0.18, 0.18, true);
    if (best && 'kind' in best) this.damage(best, irand(dmg[0], dmg[1]));
    else if (best) this.hitDecor(best as Decor, irand(dmg[0], dmg[1]));
  }

  private spray() {
    const p = this.p;
    for (let i = 0; i < 3; i++) {
      const d = 0.9 + i * 1.1;
      const a = p.a + rand(-0.15, 0.15);
      this.fx.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: 0.2, frames: this.art.mist, t: 0, dur: 0.5, hgt: 0.5 + i * 0.12, full: true, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, vz: 0.1 });
    }
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      const dx = e.x - p.x,
        dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 5.5) continue;
      const da = Math.abs(angDiff(p.a, Math.atan2(dy, dx)));
      if (da > 0.32 + Math.atan2(e.t.r, d)) continue;
      if (!this.world.clear(p.x, p.y, e.x, e.y)) continue;
      this.damage(e, Math.round(rand(20, 32) * (1 - d / 8)));
    }
    for (const dc of this.decor) {
      if (dc.ch !== 'x' || dc.hp <= 0) continue;
      const d = Math.hypot(dc.x - p.x, dc.y - p.y);
      if (d < 5 && Math.abs(angDiff(p.a, Math.atan2(dc.y - p.y, dc.x - p.x))) < 0.35) this.hitDecor(dc, 25);
    }
  }

  private hitDecor(d: Decor, dmg: number) {
    if (d.ch !== 'x' || d.hp <= 0) return;
    d.hp -= dmg;
    if (d.hp <= 0) {
      d.solid = false;
      this.decor = this.decor.filter((x) => x !== d);
      sound.play('barrel', this.vol(d.x, d.y));
      this.explode(d.x, d.y, 1.8, 70, true);
    }
  }

  private explode(x: number, y: number, r: number, dmg: number, mine: boolean) {
    this.addFx(x, y, 0.05, this.art.burst, 0.45, 1.1, true);
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.t.r;
      if (d < r && this.world.clear(x, y, e.x, e.y)) this.damage(e, Math.round(dmg * (1 - Math.max(0, d) / r) * 0.5 + dmg * 0.5));
    }
    const pd = Math.hypot(this.p.x - x, this.p.y - y);
    if (pd < r && this.world.clear(x, y, this.p.x, this.p.y)) this.hurt(Math.round(dmg * (1 - pd / r) * (mine ? 0.4 : 1)), x, y, !mine);
    for (const dc of [...this.decor]) if (dc.ch === 'x' && dc.hp > 0 && Math.hypot(dc.x - x, dc.y - y) < r) setTimeout(() => this.hitDecor(dc, 99), 120);
  }

  // ---------------------------------------------------------------- damage
  private damage(e: Enemy, n: number) {
    if (e.state === 'dying') return;
    e.hp -= n;
    e.flash = 0.08;
    if (!e.awake) this.wake(e);
    if (e.hp <= 0) return this.kill(e);
    if (e.state !== 'charge' && e.state !== 'atk' && Math.random() < e.t.pain) {
      e.state = 'pain';
      e.st = 0.25;
      sound.play('ePain', this.vol(e.x, e.y));
    }
  }

  private kill(e: Enemy) {
    this.score += Math.round(e.t.pts * DIFFS[this.diff].pts);
    this.kills++;
    if (e.kind === 'boss') {
      e.state = 'dying';
      e.st = 0;
      this.bossDeadT = 0;
      sound.stopMusic();
      sound.play('bossDie');
      for (const m of this.enemies) if (m !== e && m.state !== 'dying') this.kill(m);
      return;
    }
    this.enemies = this.enemies.filter((x) => x !== e);
    if (e.summoned && Math.random() < 0.6 && this.world.walkable(Math.floor(e.x), Math.floor(e.y))) {
      this.items.push({ ch: 'cvpe'[Math.floor(Math.random() * 4)], x: e.x, y: e.y, taken: false, drop: true });
    }
    sound.play('eDie', this.vol(e.x, e.y));
    this.addFx(e.x, e.y, (e.t.float ?? 0) + 0.05, e.kind === 'ghost' ? this.art.lintPoof : this.art.poof, 0.5, e.t.hgt * 1.1, false);
    this.decor.push({ ch: 'lint', x: e.x, y: e.y, r: 0, solid: false, hp: 0, spr: this.art.lint, hgt: 0.2, z: 0 });
  }

  private hurt(n: number, sx: number, sy: number, scaled = true) {
    const p = this.p;
    if (this.mode !== 'play' || n <= 0) return;
    if (scaled) n = Math.max(1, Math.round(n * DIFFS[this.diff].dmg));
    if (this.god) n = 0;
    const absorb = Math.min(p.armor, Math.floor(n / 3));
    p.armor -= absorb;
    p.hp -= n - absorb;
    this.hurtT = Math.min(0.6, 0.15 + n * 0.02);
    const da = angDiff(p.a, Math.atan2(sy - p.y, sx - p.x));
    this.faceExpr = Math.abs(da) < 0.6 || n > 20 ? 'ouch' : da < 0 ? 'left' : 'right';
    this.faceT = 0.7;
    if (n > 0) sound.play('hurt');
    if (p.hp <= 0) {
      p.hp = 0;
      this.mode = 'dead';
      this.modeT = 0;
      this.automap = false;
      sound.stopMusic();
      sound.play('die');
    }
  }

  // ---------------------------------------------------------------- pickups
  private pickups() {
    const p = this.p;
    for (const it of this.items) {
      if (it.taken || Math.abs(it.x - p.x) > 0.6 || Math.abs(it.y - p.y) > 0.6) continue;
      if (this.take(it.ch)) {
        it.taken = true;
        if (!it.drop) this.got++;
        this.score += 10;
        this.pickT = 0.18;
      }
    }
  }

  private giveAmmo(k: AmmoKey, n: number): boolean {
    const p = this.p;
    if (p.ammo[k] >= AMMO_MAX[k]) return false;
    p.ammo[k] = Math.min(AMMO_MAX[k], p.ammo[k] + n * DIFFS[this.diff].ammo);
    return true;
  }

  private take(ch: string): boolean {
    const p = this.p;
    const heal = (n: number, max: number) => {
      if (p.hp >= max) return false;
      p.hp = Math.min(max, p.hp + n);
      return true;
    };
    const ok = (s: string, snd = 'item') => {
      this.say(s);
      sound.play(snd);
      return true;
    };
    switch (ch) {
      case 't':
        return heal(10, 100) && ok('PICKED UP A FRESH TOWEL.', 'health');
      case 'T':
        return heal(25, 100) && ok('PICKED UP A STACK OF TOWELS.', 'health');
      case 'F':
        p.hp = Math.min(200, p.hp + 100);
        this.faceExpr = 'grin';
        this.faceT = 1.5;
        return ok('FRESH LINEN! MAXIMUM FRESHNESS!', 'wpnup');
      case 'a':
        if (p.armor >= 200) return false;
        p.armor = Math.min(200, p.armor + 25);
        return ok('PICKED UP A CAN OF STARCH.');
      case 'A':
        if (p.armor >= 200) return false;
        p.armor = Math.min(200, p.armor + 100);
        return ok('PICKED UP A DRUM OF HEAVY STARCH!', 'health');
      case 'c':
        return this.giveAmmo('soap', 15) && ok('PICKED UP A SOAP BOTTLE.');
      case 'C':
        return this.giveAmmo('soap', 50) && ok('PICKED UP A CRATE OF SOAP.');
      case 'e':
        return this.giveAmmo('soft', 6) && ok('PICKED UP A SOFTENER JUG.');
      case 'E':
        return this.giveAmmo('soft', 16) && ok('PICKED UP A CASE OF SOFTENER.');
      case 'p':
        return this.giveAmmo('pods', 2) && ok('PICKED UP DETERGENT PODS.');
      case 'n':
        return this.giveAmmo('pods', 8) && ok('PICKED UP A TUB OF PODS.');
      case 'v':
        return this.giveAmmo('steam', 30) && ok('PICKED UP A STEAM CAN.');
      case 'V':
        return this.giveAmmo('steam', 100) && ok('PICKED UP A STEAM TANK.');
      case 'R':
      case 'B':
      case 'Y':
        p.keys[ch] = true;
        return ok(`PICKED UP THE ${KEY_NAME[ch]} LAUNDRY TAG.`, 'key');
      default: {
        const wi = Number(ch) - 1;
        const amm: [AmmoKey, number][] = [
          ['soap', 20],
          ['soft', 8],
          ['steam', 40],
          ['pods', 4],
          ['steam', 60],
        ];
        const had = p.weapons[wi];
        const gave = this.giveAmmo(amm[wi][0], amm[wi][1]);
        if (had && !gave) return false;
        p.weapons[wi] = true;
        if (!had) {
          this.select(wi);
          this.faceExpr = 'grin';
          this.faceT = 1.5;
          return ok(`YOU GOT THE ${WPN[wi].name}!`, 'wpnup');
        }
        return ok(`PICKED UP AMMO FOR THE ${WPN[wi].name.split(' ').pop()}.`);
      }
    }
  }

  // ---------------------------------------------------------------- enemies
  private wake(e: Enemy) {
    if (e.awake) return;
    e.awake = true;
    e.state = e.state === 'idle' ? 'chase' : e.state;
    e.cd = rand(0.4, 1.2) * DIFFS[this.diff].cd;
    sound.play(e.t.sight, this.vol(e.x, e.y));
  }

  private updEnemy(e: Enemy, dt: number) {
    const p = this.p;
    e.anim += dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.state === 'dying') {
      e.st += dt;
      if (Math.random() < dt * 9) {
        const a = Math.random() * Math.PI * 2,
          r = Math.random() * e.t.r * 1.4;
        this.addFx(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, Math.random() * 1.4, this.art.burst, 0.45, 0.8, true);
        if (Math.random() < 0.4) sound.play('pop');
      }
      if (e.st > 2.6 && this.enemies.includes(e)) {
        this.enemies = this.enemies.filter((x) => x !== e);
        this.addFx(e.x, e.y, 0, this.art.poof, 0.9, 2.4, false);
        sound.play('clear');
      }
      return;
    }
    e.losT -= dt;
    const dx = p.x - e.x,
      dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    if (e.losT <= 0) {
      e.losT = 0.15;
      e.los = dist < 24 && this.world.clear(e.x, e.y, p.x, p.y);
    }
    if (!e.awake) {
      if (e.los && dist < 18 && this.mode === 'play') this.wake(e);
      return;
    }
    if (this.mode === 'dead') {
      e.state = 'chase';
    }
    const D = DIFFS[this.diff];
    e.cd -= dt;
    if (e.kind === 'boss') return this.updBoss(e, dt, dist);
    switch (e.state) {
      case 'pain':
        e.st -= dt;
        if (e.st <= 0) e.state = 'chase';
        return;
      case 'atk':
        e.st -= dt;
        if (!e.did && e.st < 0.22) {
          e.did = true;
          this.enemyAttack(e, dist);
        }
        if (e.st <= 0) {
          e.state = 'chase';
          e.cd = e.t.atkCd * D.cd * rand(0.8, 1.3);
        }
        return;
      case 'charge': {
        e.st -= dt;
        const blocked = this.moveBody(e, e.dx * 5 * D.spd * dt, e.dy * 5 * D.spd * dt, e.t.r);
        if (dist < e.t.r + 0.45) {
          this.hurt(irand(14, 24), e.x, e.y);
          sound.play('thud');
          this.moveBody(p, e.dx * 0.5, e.dy * 0.5, 0.25);
          e.state = 'chase';
          e.cd = 1.6 * D.cd;
        } else if (blocked || e.st <= 0) {
          if (blocked) sound.play('thud', this.vol(e.x, e.y));
          e.state = 'pain';
          e.st = blocked ? 0.6 : 0.2;
          e.cd = 1.2 * D.cd;
        }
        return;
      }
    }
    if (this.mode !== 'play') {
      return;
    }
    // chase: decide on attacks
    if (e.los && e.cd <= 0) {
      if (dist < e.t.range + 0.25) {
        e.state = 'atk';
        e.st = 0.45;
        e.did = false;
        return;
      }
      if (e.kind === 'brute' && dist > 2.4 && dist < 8 && Math.random() < 0.5) {
        e.state = 'charge';
        e.st = 1.1;
        e.dx = dx / dist;
        e.dy = dy / dist;
        sound.play('charge', this.vol(e.x, e.y));
        return;
      }
      if (e.t.ranged && dist < 15 && Math.random() < 0.6) {
        e.state = 'atk';
        e.st = 0.55;
        e.did = false;
        return;
      }
      e.cd = 0.4;
    }
    // move
    let tx = p.x,
      ty = p.y;
    if (!e.los || dist > 6) {
      const step = this.flowStep(e);
      if (step) {
        tx = step[0];
        ty = step[1];
      }
    }
    if (dist > e.t.range * 0.8) {
      const mx = tx - e.x,
        my = ty - e.y;
      const ml = Math.hypot(mx, my) || 1;
      const s = e.t.speed * D.spd * dt;
      const blocked = this.moveBody(e, (mx / ml) * s, (my / ml) * s, e.t.r);
      if (blocked) {
        const d = this.world.door(Math.floor(e.x + (mx / ml) * 0.7), Math.floor(e.y + (my / ml) * 0.7));
        if (d && d.kind === 'D' && this.world.openDoor(d)) sound.play('door', this.vol(e.x, e.y));
      }
    }
  }

  private flowStep(e: Enemy): [number, number] | null {
    const w = this.world;
    const cx = Math.floor(e.x),
      cy = Math.floor(e.y);
    const here = w.flow[w.idx(cx, cy)];
    let best = here < 0 ? 9999 : here,
      bx = -1,
      by = -1;
    for (let oy = -1; oy <= 1; oy++)
      for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const nx = cx + ox,
          ny = cy + oy;
        if (!w.inside(nx, ny)) continue;
        const v = w.flow[w.idx(nx, ny)];
        if (v < 0) continue;
        if (ox && oy && (w.flow[w.idx(cx + ox, cy)] < 0 || w.flow[w.idx(cx, cy + oy)] < 0)) continue;
        if (v < best) {
          best = v;
          bx = nx;
          by = ny;
        }
      }
    return bx >= 0 ? [bx + 0.5, by + 0.5] : null;
  }

  private separate() {
    const es = this.enemies;
    for (let i = 0; i < es.length; i++)
      for (let j = i + 1; j < es.length; j++) {
        const a = es[i],
          b = es[j];
        if (a.state === 'dying' || b.state === 'dying') continue;
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const d = Math.hypot(dx, dy),
          min = a.t.r + b.t.r;
        if (d < min && d > 0.001) {
          const push = ((min - d) / d) * 0.5;
          this.moveBody(a, -dx * push, -dy * push, a.t.r);
          this.moveBody(b, dx * push, dy * push, b.t.r);
        }
      }
  }

  private enemyAttack(e: Enemy, dist: number) {
    const p = this.p;
    const v = this.vol(e.x, e.y);
    if (dist < e.t.range + 0.45) {
      sound.play(e.kind === 'brute' ? 'thud' : 'claw', v);
      this.hurt(irand(e.t.melee[0], e.t.melee[1]), e.x, e.y);
      return;
    }
    if (!e.los) return;
    const a = Math.atan2(p.y - e.y, p.x - e.x) + rand(-0.04, 0.04);
    if (e.t.ranged === 'goo') {
      sound.play('goo', v);
      this.enemyShot('goo', e, a, 6.5, [8, 14]);
    } else if (e.t.ranged === 'sock') {
      sound.play('claw', v);
      this.enemyShot('sock', e, a, 7.5, [10, 16]);
    }
  }

  private enemyShot(kind: Proj['kind'], e: Enemy, a: number, speed: number, dmg: [number, number], homing = 0) {
    const z = kind === 'soap' || kind === 'wad' ? 0.55 : 0.35;
    this.proj.push({ kind, x: e.x + Math.cos(a) * e.t.r, y: e.y + Math.sin(a) * e.t.r, z, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 0.15, dmg, mine: false, splash: 0, splashDmg: 0, life: 6, homing });
  }

  private updBoss(e: Enemy, dt: number, dist: number) {
    const p = this.p;
    const D = DIFFS[this.diff];
    const phase2 = e.hp < e.max * 0.5;
    if (e.state === 'pain') {
      e.st -= dt;
      if (e.st <= 0) e.state = 'chase';
    }
    if (e.state === 'atk') {
      e.st -= dt;
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.pattern === 'spin') {
        e.volley -= dt;
        if (e.volley <= 0) {
          e.volley = 0.22;
          const n = phase2 ? 12 : 10;
          const off = e.st * 2.2;
          for (let i = 0; i < n; i++) this.enemyShot('soap', e, off + (i / n) * Math.PI * 2, 5.5, [6, 10]);
          sound.play('bossAtk', 0.6);
        }
      } else if (!e.did && e.st < 0.4) {
        e.did = true;
        if (e.pattern === 'fan') {
          const n = phase2 ? 7 : 5;
          for (let i = 0; i < n; i++) this.enemyShot('soap', e, a + (i - (n - 1) / 2) * 0.13, 7.5, [8, 14]);
          sound.play('bossAtk');
        } else if (e.pattern === 'wads') {
          for (let i = -1; i <= 1; i++) this.enemyShot('wad', e, a + i * 0.5, 4.2, [10, 16], 1.8);
          sound.play('goo');
        } else if (e.pattern === 'summon') {
          sound.play('summon');
          for (const s of [-1, 1]) {
            const pa = a + (s * Math.PI) / 2;
            const sx = e.x + Math.cos(pa) * 1.7,
              sy = e.y + Math.sin(pa) * 1.7;
            if (this.world.blocked(sx, sy, 0.3)) continue;
            const kind: EKind = phase2 && Math.random() < 0.5 ? 'imp' : 'zombie';
            const m = this.spawn(kind, sx, sy);
            m.summoned = true;
            this.wake(m);
            this.totalKills++;
            this.addFx(sx, sy, 0, this.art.lintPoof, 0.5, 1, false);
          }
        } else if (e.pattern === 'stomp') {
          sound.play('thud');
          sound.play('boom', 0.6);
          if (dist < 2.8) {
            this.hurt(irand(18, 28), e.x, e.y);
            const k = 1.2 / Math.max(0.3, dist);
            this.moveBody(p, (p.x - e.x) * k * 0.5, (p.y - e.y) * k * 0.5, 0.25);
          }
        }
      }
      if (e.st <= 0) {
        e.state = 'chase';
        e.cd = (phase2 ? 0.9 : 1.5) * D.cd * rand(0.8, 1.2);
      }
      return;
    }
    if (this.mode !== 'play') return;
    if (e.cd <= 0 && (e.los || dist < 3)) {
      const minions = this.enemies.filter((m) => m.summoned).length;
      const r = Math.random();
      let pat = 'fan';
      if (dist < 2.6) pat = 'stomp';
      else if (r < 0.22 && minions < 4) pat = 'summon';
      else if (r < 0.45) pat = 'spin';
      else if (phase2 && r < 0.7) pat = 'wads';
      e.pattern = pat;
      e.state = 'atk';
      e.did = false;
      e.volley = 0;
      e.st = pat === 'spin' ? 1.5 : 0.85;
      if (pat === 'spin') sound.play('bossSpin');
      return;
    }
    if (dist > 3.6) {
      const step = e.los ? [p.x, p.y] : this.flowStep(e);
      if (step) {
        const mx = step[0] - e.x,
          my = step[1] - e.y;
        const ml = Math.hypot(mx, my) || 1;
        const s = e.t.speed * (phase2 ? 1.35 : 1) * D.spd * dt;
        const nx = e.x + (mx / ml) * s,
          ny = e.y + (my / ml) * s;
        // Stay in the middle of the arena so the Overlord never plugs the entrance.
        e.home ??= [e.x, e.y];
        const far = Math.hypot(nx - e.home[0], ny - e.home[1]);
        if (far < 6.5 || far < Math.hypot(e.x - e.home[0], e.y - e.home[1])) this.moveBody(e, nx - e.x, ny - e.y, e.t.r);
      }
    }
  }

  // ---------------------------------------------------------------- projectiles
  private updProj(dt: number) {
    const p = this.p;
    for (const pr of this.proj) {
      pr.life -= dt;
      if (pr.homing) {
        const want = Math.atan2(p.y - pr.y, p.x - pr.x);
        const cur = Math.atan2(pr.vy, pr.vx);
        const sp = Math.hypot(pr.vx, pr.vy);
        const na = cur + clamp(angDiff(cur, want), -pr.homing * dt, pr.homing * dt);
        pr.vx = Math.cos(na) * sp;
        pr.vy = Math.sin(na) * sp;
      }
      const steps = Math.max(1, Math.ceil((Math.hypot(pr.vx, pr.vy) * dt) / 0.15));
      for (let s = 0; s < steps && pr.life > 0; s++) {
        pr.x += (pr.vx * dt) / steps;
        pr.y += (pr.vy * dt) / steps;
        if (this.world.solidCell(Math.floor(pr.x), Math.floor(pr.y))) {
          pr.x -= (pr.vx * dt) / steps;
          pr.y -= (pr.vy * dt) / steps;
          this.impact(pr, null);
          break;
        }
        if (pr.mine) {
          const hit = this.enemies.find((e) => e.state !== 'dying' && Math.hypot(e.x - pr.x, e.y - pr.y) < e.t.r + pr.r);
          if (hit) {
            this.impact(pr, hit);
            break;
          }
          const dc = this.decor.find((d) => d.solid && Math.hypot(d.x - pr.x, d.y - pr.y) < d.r + pr.r);
          if (dc) {
            this.hitDecor(dc, irand(pr.dmg[0], pr.dmg[1]));
            this.impact(pr, null);
            break;
          }
        } else if (Math.hypot(p.x - pr.x, p.y - pr.y) < 0.28 + pr.r) {
          this.hurt(irand(pr.dmg[0], pr.dmg[1]), pr.x - pr.vx, pr.y - pr.vy);
          this.impact(pr, null, true);
          break;
        }
      }
    }
    this.proj = this.proj.filter((pr) => pr.life > 0);
  }

  private impact(pr: Proj, e: Enemy | null, onPlayer = false) {
    pr.life = 0;
    if (e) this.damage(e, irand(pr.dmg[0], pr.dmg[1]));
    if (pr.splash) {
      sound.play(pr.kind === 'vortex' ? 'vortex' : 'boom', this.vol(pr.x, pr.y));
      this.explode(pr.x, pr.y, pr.splash, pr.splashDmg, pr.mine);
      if (pr.kind === 'vortex') this.vortexSweep();
      return;
    }
    if (!onPlayer) sound.play('pop', this.vol(pr.x, pr.y) * 0.6);
    const frames = pr.kind === 'goo' ? this.art.lintPoof : this.art.pop;
    this.addFx(pr.x, pr.y, pr.z - 0.05, frames, 0.22, pr.kind === 'goo' ? 0.35 : 0.2, true);
  }

  /** The Agitator's follow-up whirl: every monster the hero can see ahead takes a hit. */
  private vortexSweep() {
    const p = this.p;
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > 10 || Math.abs(angDiff(p.a, Math.atan2(e.y - p.y, e.x - p.x))) > 0.75) continue;
      if (!this.world.clear(p.x, p.y, e.x, e.y)) continue;
      this.addFx(e.x, e.y, 0.2, this.art.burst, 0.4, 0.6, true);
      this.damage(e, irand(40, 70));
    }
  }

  private addFx(x: number, y: number, z: number, frames: Spr[], dur: number, hgt: number, full: boolean) {
    this.fx.push({ x, y, z, frames, t: 0, dur, hgt, full });
  }

  // ---------------------------------------------------------------- autopilot (debug)
  private autoPath: number[] = [];
  private autoT = 0;
  private autopilot(f: Frame) {
    const p = this.p,
      w = this.world;
    f.fwd = f.strafe = f.turn = f.look = 0;
    f.fire = f.space = f.spacePressed = f.use = false;
    const foe = this.enemies.filter((e) => e.state !== 'dying' && e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 12 && w.clear(p.x, p.y, e.x, e.y)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (foe) {
      const da = angDiff(p.a, Math.atan2(foe.y - p.y, foe.x - p.x));
      f.look = clamp(da, -0.15, 0.15);
      if (Math.abs(da) < 0.12) f.fire = true;
      if (Math.hypot(foe.x - p.x, foe.y - p.y) < 2) f.fwd = -0.6;
      return;
    }
    this.autoT -= 1 / 60;
    if (this.autoT <= 0 || !this.autoPath.length) {
      this.autoT = 0.5;
      this.autoPath = this.autoRoute();
    }
    const ci = w.idx(Math.floor(p.x), Math.floor(p.y));
    while (this.autoPath.length && this.autoPath[0] === ci) this.autoPath.shift();
    const nxt = this.autoPath[0];
    if (nxt === undefined) return;
    const tx = (nxt % w.w) + 0.5,
      ty = Math.floor(nxt / w.w) + 0.5;
    if (w.cells[nxt] !== 0 && w.tex[nxt] === 'X') {
      const da = angDiff(p.a, Math.atan2(ty - p.y, tx - p.x));
      f.look = clamp(da, -0.2, 0.2);
      if (Math.abs(da) < 0.1) f.use = true;
      else return;
      f.fwd = 0.5;
      return;
    }
    const da = angDiff(p.a, Math.atan2(ty - p.y, tx - p.x));
    f.look = clamp(da, -0.2, 0.2);
    if (Math.abs(da) < 0.6) f.fwd = 1;
    const d = w.door(nxt % w.w, Math.floor(nxt / w.w));
    if (d && d.open < 0.9 && Math.hypot(tx - p.x, ty - p.y) < 1.4) f.use = true;
  }

  /** BFS to the nearest wanted target: items still useful, missing tags, then the exit. */
  private autoRoute(): number[] {
    const w = this.world,
      p = this.p;
    const start = w.idx(Math.floor(p.x), Math.floor(p.y));
    const prev = new Int32Array(w.w * w.h).fill(-2);
    prev[start] = -1;
    const q = [start];
    const low = p.ammo.soft + p.ammo.steam / 3 + p.ammo.pods < 20;
    const isTarget = (i: number) => {
      const x = i % w.w,
        y = Math.floor(i / w.w);
      const want = low ? 'RBY2345cCeEpnvV' : 'RBY2345';
      if (this.items.some((it) => !it.taken && Math.floor(it.x) === x && Math.floor(it.y) === y && want.includes(it.ch))) return true;
      if (this.boss && this.boss.state !== 'dying') return Math.hypot(this.boss.x - x - 0.5, this.boss.y - y - 0.5) < 4;
      return false;
    };
    let goal = -1,
      exit = -1;
    while (q.length) {
      const i = q.shift()!;
      if (i !== start && isTarget(i)) {
        goal = i;
        break;
      }
      const x = i % w.w,
        y = Math.floor(i / w.w);
      for (const [ox, oy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + ox,
          ny = y + oy;
        if (!w.inside(nx, ny)) continue;
        const j = w.idx(nx, ny);
        if (prev[j] !== -2) continue;
        if (w.cells[j] === 1) {
          if (w.tex[j] === 'X' && exit < 0) {
            prev[j] = i;
            exit = j;
          }
          continue;
        }
        if (w.block[j]) continue;
        const d = w.door(nx, ny);
        if (d && 'rby'.includes(d.kind) && !p.keys[d.kind.toUpperCase()]) continue;
        if (d && (d.kind === 'H' || d.kind === 'L')) continue;
        prev[j] = i;
        q.push(j);
      }
    }
    const end = goal >= 0 ? goal : exit;
    if (end < 0) return [];
    const path: number[] = [];
    for (let i = end; i >= 0 && i !== start; i = prev[i]) path.unshift(i);
    return path;
  }

  // ======================================================================
  // draw
  // ======================================================================
  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    if (this.mode === 'title') {
      this.drawView();
      g.fillStyle = 'rgba(6,8,20,0.55)';
      g.fillRect(0, 0, this.W, H);
      this.drawTitle();
      return;
    }
    if (this.mode === 'tally') return this.drawTally();
    if (this.mode === 'ending') return this.drawEnding();
    this.drawView();
    if (this.mode === 'play' || this.mode === 'pause' || this.mode === 'intro') this.drawGun();
    this.drawOverlays();
    if (this.automap && (this.mode === 'play' || this.mode === 'pause')) this.drawAutomap();
    this.drawBar();
    if (this.mode === 'intro') this.drawIntro();
    if (this.mode === 'dead') this.drawDead();
    if (this.mode === 'pause' && this.menu) {
      g.fillStyle = 'rgba(6,8,20,0.6)';
      g.fillRect(0, 0, this.W, H);
      this.drawMenu(70);
    }
  }

  private sprites(): RSprite[] {
    const out: RSprite[] = [];
    const A = this.art;
    for (const it of this.items) {
      if (it.taken) continue;
      const s = A.items[it.ch];
      const bob = 'RBY'.includes(it.ch) ? 0.05 + Math.sin(this.t * 3 + it.x) * 0.04 : 0;
      out.push({ x: it.x, y: it.y, z: bob, hgt: s.h / 48, spr: s, full: 'RBYF'.includes(it.ch) && Math.floor(this.t * 4) % 2 === 0 });
    }
    for (const d of this.decor) out.push({ x: d.x, y: d.y, z: d.z, hgt: d.hgt, spr: d.spr, full: d.ch === 'l' });
    for (const e of this.enemies) {
      const fr = this.enemyFrame(e);
      const fl = e.t.float ? e.t.float + Math.sin(e.anim * 3) * 0.05 : 0;
      out.push({ x: e.x, y: e.y, z: fl, hgt: e.t.hgt, spr: fr, ghost: e.kind === 'ghost', flash: e.flash > 0 || (e.state === 'dying' && Math.floor(e.st * 12) % 2 === 0) });
    }
    for (const pr of this.proj) {
      const spr = pr.kind === 'bolt' ? A.bolt : pr.kind === 'pod' ? A.pod : pr.kind === 'vortex' ? A.vortex[Math.floor(this.t * 12) % 2] : pr.kind === 'goo' ? A.goo : pr.kind === 'sock' ? A.sockBall : pr.kind === 'soap' ? A.soapBall : A.lintWad;
      const hg = pr.kind === 'vortex' ? 0.55 : pr.kind === 'soap' ? 0.24 : 0.2;
      out.push({ x: pr.x, y: pr.y, z: pr.z - hg / 2, hgt: hg, spr, full: true });
    }
    for (const f of this.fx) {
      const i = Math.min(f.frames.length - 1, Math.floor((f.t / f.dur) * f.frames.length));
      out.push({ x: f.x, y: f.y, z: f.z, hgt: f.hgt, spr: f.frames[i], full: f.full });
    }
    return out;
  }

  private enemyFrame(e: Enemy): Spr {
    const A = this.art;
    if (e.kind === 'boss') {
      const B = A.boss;
      if (e.state === 'pain') return B.pain;
      if (e.state === 'atk') return e.pattern === 'spin' ? B.spin : B.atk;
      return Math.floor(e.anim * 3) % 2 ? B.idle1 : B.idle0;
    }
    const set = e.kind === 'zombie' ? A.zombie : e.kind === 'imp' ? A.imp : e.kind === 'ghost' ? A.ghost : A.brute;
    if (e.state === 'pain') return set.pain;
    if (e.state === 'atk') return e.st < 0.3 ? set.atk : set.w0;
    if (e.state === 'charge' && e.kind === 'brute') return A.brute.charge;
    if (!e.awake) return set.w0;
    return Math.floor(e.anim * (e.kind === 'zombie' ? 3 : 5)) % 2 ? set.w1 : set.w0;
  }

  private drawView() {
    const def = LEVELS[this.level];
    const T = this.tex;
    const dz = this.mode === 'dead' ? -Math.min(0.32, this.modeT * 0.4) : Math.sin(this.p.bob) * 0.012 * this.p.bobAmp;
    const t0 = performance.now();
    this.r.render(this.world, T, { x: this.p.x, y: this.p.y, a: this.p.a, dz }, this.sprites(), def.fog, T.floors[def.floor], T.floors[def.ceil]);
    this.trackPerf(performance.now() - t0);
    this.g.drawImage(this.r.canvas, 0, 0, this.W, VH);
  }

  private trackPerf(ms: number) {
    if (this.settings.detail !== 'AUTO' || this.mode !== 'play') return;
    this.renderMs += ms;
    this.renderN++;
    if (this.renderN < 45) return;
    const avg = this.renderMs / this.renderN;
    this.renderMs = this.renderN = 0;
    if (avg > 9 && this.rs > 0.5) {
      this.rs = Math.max(0.5, this.rs - 0.25);
      this.stableT = 0;
      this.applyRes();
    } else if (avg < 3.5 && this.rs < 1) {
      this.stableT++;
      if (this.stableT > 4) {
        this.rs = Math.min(1, this.rs + 0.25);
        this.stableT = 0;
        this.applyRes();
      }
    } else this.stableT = 0;
  }

  private drawGun() {
    const p = this.p;
    const set = this.art.guns[p.cur];
    let img = p.fireT > 0 ? set.fire : set.idle;
    if (p.cur === 4) {
      if (p.charge > 0) img = Math.floor(this.t * 20) % 2 ? set.charge! : set.alt!;
      else if (p.fireT <= 0) img = Math.floor(this.t * 4) % 2 ? set.alt! : set.idle;
    }
    const bx = Math.sin(p.bob * 0.5) * 6 * p.bobAmp,
      by = Math.abs(Math.cos(p.bob * 0.5)) * 5 * p.bobAmp;
    let off = 0;
    if (p.switchT > 0) off = p.switchT > 0.18 ? (0.36 - p.switchT) / 0.18 : p.switchT / 0.18;
    const recoil = p.fireT > 0 ? (p.cur === 3 || p.cur === 4 ? 8 : 3) : 0;
    const x = Math.round(this.W / 2 - img.width / 2 + bx);
    const y = Math.round(VH - img.height + 8 + by + off * 70 + recoil);
    this.g.drawImage(img, x, y);
  }

  private drawOverlays() {
    const g = this.g,
      W = this.W;
    if (this.muzzleT > 0) {
      g.fillStyle = 'rgba(200,240,255,0.08)';
      g.fillRect(0, 0, W, VH);
    }
    if (this.hurtT > 0) {
      g.fillStyle = `rgba(255,40,70,${Math.min(0.45, this.hurtT * 0.8)})`;
      g.fillRect(0, 0, W, VH);
    }
    if (this.pickT > 0) {
      g.fillStyle = `rgba(255,230,120,${this.pickT})`;
      g.fillRect(0, 0, W, VH);
    }
    if (this.mode === 'play' && !this.automap) {
      g.fillStyle = 'rgba(255,255,255,0.75)';
      const cx = Math.round(W / 2),
        cy = Math.round(VH / 2);
      g.fillRect(cx - 4, cy, 3, 1);
      g.fillRect(cx + 2, cy, 3, 1);
      g.fillRect(cx, cy - 4, 1, 3);
      g.fillRect(cx, cy + 2, 1, 3);
    }
    if (this.msgT > 0 && this.mode === 'play') drawText(g, this.msg, 4, 4, this.msgT < 0.5 && Math.floor(this.t * 10) % 2 ? '#c9d3ef' : '#ffffff');
    if (this.boss && this.boss.awake && this.boss.state !== 'dying') {
      const bw = Math.min(200, W - 40);
      const x = Math.round(W / 2 - bw / 2),
        y = this.msgT > 0 ? 16 : 6;
      drawText(g, 'SPIN CYCLE OVERLORD', W / 2, y, '#ff8ad8', 8, 'center');
      g.fillStyle = INK;
      g.fillRect(x - 1, y + 10, bw + 2, 6);
      g.fillStyle = '#3a1048';
      g.fillRect(x, y + 11, bw, 4);
      g.fillStyle = this.boss.hp < this.boss.max * 0.5 ? '#ff4a8a' : '#c25bff';
      g.fillRect(x, y + 11, Math.round((bw * Math.max(0, this.boss.hp)) / this.boss.max), 4);
    }
    if (this.mode === 'play' && !this.touch && !this.locked && !this.auto && Math.floor(this.t * 2) % 2 === 0) drawText(g, 'CLICK TO AIM WITH THE MOUSE', W / 2, VH - 14, '#ffe066', 8, 'center');
  }

  private drawIntro() {
    const g = this.g,
      W = this.W;
    const a = this.modeT < 1.6 ? 1 : Math.max(0, 1 - (this.modeT - 1.6) / 0.6);
    g.fillStyle = `rgba(6,8,20,${0.85 * a})`;
    g.fillRect(0, 0, W, VH);
    if (a <= 0) return;
    const L = LEVELS[this.level];
    g.globalAlpha = a;
    drawText(g, L.boss ? 'FINAL CYCLE' : `LEVEL ${this.level + 1}`, W / 2, 62, '#8acdf2', 8, 'center');
    drawText(g, L.name, W / 2, 80, '#ffe066', 16, 'center');
    drawText(g, L.sub, W / 2, 104, '#c9d3ef', 8, 'center');
    drawText(g, DIFFS[this.diff].name, W / 2, 130, '#ff8ad8', 8, 'center');
    g.globalAlpha = 1;
  }

  private drawDead() {
    const g = this.g,
      W = this.W;
    g.fillStyle = `rgba(120,10,40,${Math.min(0.5, this.modeT * 0.5)})`;
    g.fillRect(0, 0, W, VH);
    if (this.modeT > 0.8) {
      drawText(g, 'YOU GOT WRUNG OUT!', W / 2, 70, '#ffffff', 16, 'center');
      if (Math.floor(this.t * 2.5) % 2 === 0) drawText(g, this.touch ? 'TAP TO TRY AGAIN' : 'PRESS FIRE TO TRY AGAIN', W / 2, 110, '#ffe066', 8, 'center');
    }
  }

  private drawAutomap() {
    const g = this.g,
      W = this.W,
      w = this.world,
      p = this.p;
    g.fillStyle = 'rgba(4,6,16,0.86)';
    g.fillRect(0, 0, W, VH);
    const sc = clamp(Math.floor(Math.min((W - 16) / w.w, (VH - 30) / w.h)), 4, 8);
    let ox = Math.round(W / 2 - p.x * sc),
      oy = Math.round(VH / 2 - p.y * sc);
    if (w.w * sc <= W - 8) ox = Math.round((W - w.w * sc) / 2);
    if (w.h * sc <= VH - 24) oy = Math.round((VH - w.h * sc) / 2) + 4;
    const solidish = (x: number, y: number) => !w.inside(x, y) || w.cells[w.idx(x, y)] === 1;
    for (let y = 0; y < w.h; y++)
      for (let x = 0; x < w.w; x++) {
        const i = w.idx(x, y);
        if (!w.seen[i] && !this.debug) continue;
        const c = w.cells[i];
        const sx = ox + x * sc,
          sy = oy + y * sc;
        if (c === 1) {
          const exit = w.tex[i] === 'X';
          g.fillStyle = exit ? '#7dff8a' : '#5d86e8';
          if (!solidish(x - 1, y)) g.fillRect(sx, sy, 1, sc);
          if (!solidish(x + 1, y)) g.fillRect(sx + sc - 1, sy, 1, sc);
          if (!solidish(x, y - 1)) g.fillRect(sx, sy, sc, 1);
          if (!solidish(x, y + 1)) g.fillRect(sx, sy + sc - 1, sc, 1);
          if (exit) g.fillRect(sx + 1, sy + 1, sc - 2, sc - 2);
        } else if (c === 2) {
          const d = w.doors[w.doorAt[i]];
          if (d.kind === 'H' && d.open === 0) {
            g.fillStyle = '#5d86e8';
            g.fillRect(sx, sy, sc, 1);
            g.fillRect(sx, sy + sc - 1, sc, 1);
            continue;
          }
          g.fillStyle = d.kind === 'r' ? KEY_COL.R : d.kind === 'b' ? KEY_COL.B : d.kind === 'y' ? KEY_COL.Y : d.kind === 'H' ? '#c25bff' : '#e2ae1e';
          if (d.ew) g.fillRect(sx + Math.floor(sc / 2), sy, 1, sc);
          else g.fillRect(sx, sy + Math.floor(sc / 2), sc, 1);
        }
      }
    for (const it of this.items) {
      if (it.taken || !'RBY'.includes(it.ch)) continue;
      if (!w.seen[w.idx(Math.floor(it.x), Math.floor(it.y))] && !this.debug) continue;
      g.fillStyle = KEY_COL[it.ch];
      g.fillRect(ox + it.x * sc - 1, oy + it.y * sc - 1, 3, 3);
    }
    const px = ox + p.x * sc,
      py = oy + p.y * sc;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(px + Math.cos(p.a) * 5, py + Math.sin(p.a) * 5);
    g.lineTo(px + Math.cos(p.a + 2.4) * 4, py + Math.sin(p.a + 2.4) * 4);
    g.lineTo(px + Math.cos(p.a - 2.4) * 4, py + Math.sin(p.a - 2.4) * 4);
    g.closePath();
    g.fill();
    drawText(g, LEVELS[this.level].name, this.W / 2, 4, '#ffe066', 8, 'center');
    const ks = `K ${this.kills}/${this.totalKills}  I ${this.got}/${this.totalItems}  S ${this.secrets}/${this.totalSecrets}  ${fmtTime(this.time)}`;
    drawText(g, ks, 4, VH - 11, '#c9d3ef');
  }

  // ---------------------------------------------------------------- status bar
  private buildBar(): HTMLCanvasElement {
    const W = this.W;
    const c = canvas(W, BAR);
    const g = ctx(c);
    for (let x = 0; x < W; x += 8)
      for (let y = 0; y < BAR; y += 8) {
        g.fillStyle = (x + y) % 16 ? '#262a3a' : '#2c3144';
        g.fillRect(x, y, 8, 8);
      }
    const ox = Math.round(W / 2 - 160);
    const grd = g.createLinearGradient(0, 0, 0, BAR);
    grd.addColorStop(0, '#4b5368');
    grd.addColorStop(1, '#2a2f40');
    g.fillStyle = grd;
    g.fillRect(ox, 0, 320, BAR);
    g.fillStyle = INK;
    g.fillRect(0, 0, W, 1);
    g.fillStyle = '#6b7590';
    g.fillRect(0, 1, W, 1);
    for (const x of [46, 104, 146, 174, 232, 247]) {
      g.fillStyle = '#1b1e2a';
      g.fillRect(ox + x, 2, 1, BAR - 2);
      g.fillStyle = '#6b7590';
      g.fillRect(ox + x + 1, 2, 1, BAR - 2);
    }
    for (const [x, y] of [[2, 4], [317, 4], [2, 28], [317, 28]]) {
      g.fillStyle = '#9aa3b8';
      g.fillRect(ox + x, y, 1, 1);
    }
    g.fillStyle = '#121624';
    g.fillRect(ox + 147, 2, 26, 30);
    const lab = (s: string, cx: number) => drawText(g, s, ox + cx, 23, '#c9d3ef', 8, 'center');
    lab('AMMO', 23);
    lab('HEALTH', 75);
    lab('ARMS', 125);
    lab('STARCH', 203);
    return c;
  }

  private drawBar() {
    const g = this.g,
      p = this.p;
    if (!this.barBg) this.barBg = this.buildBar();
    g.drawImage(this.barBg, 0, VH);
    const ox = Math.round(this.W / 2 - 160),
      y = VH;
    const w = WPN[p.cur];
    const amt = p.ammo[w.ammo];
    glyphs(g, String(amt), ox + 23, y + 4, 3, amt < w.cost * 5 ? '#ff6a6a' : '#ffd84a', INK, 'center');
    glyphs(g, `${p.hp}%`, ox + 75, y + 4, 3, p.hp <= 25 ? '#ff6a6a' : '#ffd84a', INK, 'center');
    for (let i = 0; i < 5; i++) {
      const gx = ox + 110 + (i % 3) * 12,
        gy = y + 4 + Math.floor(i / 3) * 9;
      glyphs(g, String(i + 1), gx, gy, 1, p.weapons[i] ? (p.cur === i ? '#ffffff' : '#ffd84a') : '#4b5368', null);
      if (p.cur === i) {
        g.fillStyle = '#ffffff';
        g.fillRect(gx - 1, gy + 6, 5, 1);
      }
    }
    glyphs(g, `${p.armor}%`, ox + 203, y + 4, 3, '#8acdf2', INK, 'center');
    ['R', 'B', 'Y'].forEach((k, i) => {
      const kx = ox + 236,
        ky = y + 3 + i * 9;
      g.fillStyle = p.keys[k] ? KEY_COL[k] : '#1b1e2a';
      g.fillRect(kx, ky + 1, 7, 6);
      g.fillRect(kx + 1, ky, 5, 1);
      if (p.keys[k]) {
        g.fillStyle = INK;
        g.fillRect(kx + 3, ky + 2, 1, 1);
      }
    });
    const rows: [string, AmmoKey][] = [
      ['SOAP', 'soap'],
      ['SOFT', 'soft'],
      ['STEAM', 'steam'],
      ['PODS', 'pods'],
    ];
    rows.forEach(([n, k], i) => {
      const ry = y + 4 + i * 7;
      const on = WPN[p.cur].ammo === k;
      glyphs(g, n, ox + 251, ry, 1, on ? '#ffffff' : '#9aa3b8', null);
      glyphs(g, `${p.ammo[k]}/${AMMO_MAX[k]}`, ox + 317, ry, 1, on ? '#ffd84a' : '#c9b46a', null, 'right');
    });
    g.drawImage(this.faceImg(), ox + 147, y + 2);
  }

  private faceImg(): HTMLCanvasElement {
    const p = this.p;
    if (p.hp <= 0) return this.art.faceDead;
    const tier = p.hp >= 80 ? 0 : p.hp >= 60 ? 1 : p.hp >= 40 ? 2 : p.hp >= 20 ? 3 : 4;
    let ex: Expr = this.idleExpr;
    if (this.god) ex = 'cool';
    else if (this.faceT > 0) ex = this.faceExpr;
    else if (p.firingFor > 1.2) ex = 'fierce';
    return this.art.faces[tier][ex];
  }

  // ---------------------------------------------------------------- menus / screens
  private drawTitle() {
    const g = this.g,
      W = this.W;
    g.drawImage(this.logoSmall, Math.round(W / 2 - this.logoSmall.width / 2), 10);
    g.drawImage(this.logoBig, Math.round(W / 2 - this.logoBig.width / 2), 26);
    if (W >= 400 && this.menu?.title !== 'HOW') {
      const hero = this.hero.idle.down[Math.floor(this.t * 2) % 2];
      g.drawImage(hero, 22, 92, 64, 64);
      const dd = this.art.zombie.w0.img;
      g.drawImage(dd, W - 84, 100, 54, 72);
    }
    if (this.menu?.title === 'HOW') return this.drawHow();
    this.drawMenu(this.menu && this.menu.title ? 74 : 88);
    drawText(g, 'BROUGHT TO YOU BY CURBSIDE LAUNDRIES', W / 2, H - 22, '#8d97bf', 8, 'center');
    drawText(g, this.save.hi ? `HIGH SCORE ${this.save.hi}` : 'THE LINT LEGION HAS TAKEN THE PLANT', W / 2, H - 11, '#5d6b9a', 8, 'center');
  }

  private drawMenu(y0: number) {
    const g = this.g,
      W = this.W,
      m = this.menu;
    this.menuRects = [];
    if (!m) return;
    let y = y0;
    if (m.title) {
      drawText(g, m.title, W / 2, y, '#ffe066', 8, 'center');
      y += 16;
    }
    const lh = m.items.length > 5 ? 14 : 16;
    m.items.forEach((it, i) => {
      const s = it.label();
      const sel = i === m.idx;
      const bw = Math.max(150, s.length * 8 + 24);
      const bx = Math.round(W / 2 - bw / 2);
      if (sel) {
        g.fillStyle = 'rgba(61,102,209,0.55)';
        g.fillRect(bx, y - 3, bw, lh - 2);
        g.fillStyle = '#ffe066';
        g.fillRect(bx, y - 3, 2, lh - 2);
        g.fillRect(bx + bw - 2, y - 3, 2, lh - 2);
      }
      drawText(g, s, W / 2, y, it.dim?.() ? '#5d6b9a' : sel ? '#ffffff' : '#c9d3ef', 8, 'center');
      this.menuRects.push({ x: bx, y: y - 4, w: bw, h: lh, i });
      y += lh;
    });
    if (m.note) drawText(g, m.note(), W / 2, y + 6, '#8acdf2', 8, 'center');
  }

  private drawHow() {
    const g = this.g,
      W = this.W;
    g.fillStyle = 'rgba(6,8,20,0.75)';
    g.fillRect(0, 70, W, H - 70);
    const lines: [string, string][] = this.touch
      ? [
          ['MOVE', 'LEFT THUMBSTICK'],
          ['TURN', 'DRAG ON THE RIGHT'],
          ['FIRE', 'HOLD FIRE (DRAG TO AIM)'],
          ['DOORS', 'USE, OR WALK INTO THEM'],
          ['WEAPONS', 'WPN BUTTON'],
          ['MAP / PAUSE', 'TOP BUTTONS'],
        ]
      : [
          ['MOVE', 'WASD / ARROWS'],
          ['TURN', 'MOUSE OR LEFT/RIGHT'],
          ['FIRE', 'CLICK, SPACE OR CTRL'],
          ['USE / DOORS', 'E OR SPACE'],
          ['WEAPONS', '1-5, Q OR WHEEL'],
          ['MAP/PAUSE/MUTE', 'TAB / ESC / M'],
          ['GAMEPAD', 'STICKS RT A Y/LB'],
        ];
    let y = 78;
    drawText(g, 'HOW TO PLAY', W / 2, y, '#ffe066', 8, 'center');
    y += 14;
    const cx = Math.round(W / 2);
    for (const [a, b] of lines) {
      drawText(g, a, cx - 6, y, '#8acdf2', 8, 'right');
      drawText(g, b, cx + 6, y, '#ffffff', 8, 'left');
      y += 11;
    }
    y += 4;
    for (const s of ['GRAB LAUNDRY TAGS TO OPEN', 'MATCHING DOORS. FLIP THE EXIT', 'SWITCH TO CLEAR EACH LEVEL.']) {
      drawText(g, s, W / 2, y, '#c9d3ef', 8, 'center');
      y += 10;
    }
    drawText(g, 'BACK', W / 2, H - 14, '#ffe066', 8, 'center');
    this.menuRects = [{ x: 0, y: 70, w: W, h: H - 70, i: 0 }];
  }

  private drawTally() {
    const g = this.g,
      W = this.W,
      t = this.tally!;
    g.fillStyle = '#0a0d20';
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 4) {
      g.fillStyle = y % 8 ? '#0d1128' : '#0b0f24';
      g.fillRect(0, y, W, 4);
    }
    const L = LEVELS[this.level];
    drawText(g, L.name, W / 2, 18, '#ffe066', 16, 'center');
    drawText(g, L.boss ? 'THE OVERLORD IS UNPLUGGED!' : 'SPOTLESS! LEVEL CLEARED', W / 2, 40, '#8acdf2', 8, 'center');
    const rows: [string, string][] = [
      ['KILLS', `${t.k}%`],
      ['ITEMS', `${t.i}%`],
      ['SECRETS', t.s < 0 ? '--' : `${t.s}%`],
      ['TIME', fmtTime(t.time)],
      ['PAR', fmtTime(L.par)],
      ['BEST', this.save.best[this.level] ? fmtTime(this.save.best[this.level]!) + (t.newBest ? ' NEW!' : '') : '--'],
    ];
    const cx = Math.round(W / 2);
    rows.forEach(([a, b], i) => {
      if (t.shown < i + 1) return;
      const y = 62 + i * 18;
      drawText(g, a, cx - 10, y, '#c9d3ef', 8, 'right');
      drawText(g, b, cx + 10, y, i === 5 && t.newBest ? '#7dff8a' : '#ffffff', 8, 'left');
    });
    if (t.shown >= 6) {
      drawText(g, `BONUS ${t.bonus}`, W / 2, 176, '#ff8ad8', 8, 'center');
      drawText(g, `SCORE ${this.score}`, W / 2, 190, '#ffe066', 8, 'center');
      if (Math.floor(this.t * 2.5) % 2 === 0) drawText(g, this.touch ? 'TAP TO CONTINUE' : 'PRESS FIRE TO CONTINUE', W / 2, 214, '#ffffff', 8, 'center');
    }
  }

  private drawEnding() {
    const g = this.g,
      W = this.W;
    g.fillStyle = '#0a0d20';
    g.fillRect(0, 0, W, H);
    g.drawImage(this.logoBig, Math.round(W / 2 - this.logoBig.width / 2), 8);
    const hero = this.hero.victory;
    g.drawImage(hero, Math.round(W / 2 - 32), 48, 64, 64);
    const lines = ['THE SPIN CYCLE OVERLORD WINDS DOWN', 'WITH ONE LAST SAD GURGLE.', 'THE LINT LEGION IS FOLDED AWAY', 'AND SUDS CITY SMELLS FRESH AGAIN.', 'THANKS FOR PLAYING, CAPTAIN!'];
    lines.forEach((s, i) => drawText(g, s, W / 2, 120 + i * 12, i === 4 ? '#ffe066' : '#c9d3ef', 8, 'center'));
    drawText(g, `FINAL SCORE ${this.score}`, W / 2, 188, '#ffffff', 8, 'center');
    drawText(g, this.newHi ? 'NEW HIGH SCORE!' : `HIGH SCORE ${this.save.hi}`, W / 2, 200, this.newHi ? '#7dff8a' : '#8acdf2', 8, 'center');
    if (this.modeT > 2 && Math.floor(this.t * 2.5) % 2 === 0) drawText(g, this.touch ? 'TAP FOR THE TITLE' : 'PRESS FIRE FOR THE TITLE', W / 2, 222, '#ffe066', 8, 'center');
  }

  musicFor(): Track | null {
    return this.mode === 'play' ? LEVELS[this.level].music : null;
  }
}
