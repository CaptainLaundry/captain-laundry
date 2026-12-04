import { ALL_ITEMS, ENEMIES, EVOLUTIONS, EnemyKind, EvoDef, ItemDef, PASSIVES, RUN_LENGTH, STAGES, StageDef, WEAPONS, evoForPassive, evoForWeapon, maxLevel, stat } from './data';
import { Input } from './input';
import { sound } from './audio';
import { Sprite, SpriteLib } from './sprites';
import { Prop, World } from './world';

const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export interface Enemy {
  kind: EnemyKind;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  dmg: number;
  xp: number;
  flash: number;
  atkCd: number;
  t: number;
  scale: number;
  tier: number;
  alive: boolean;
  variant: number;
  face: number;
  hits: Record<number, number> | null;
  state: number;
  stateT: number;
  dx: number;
  dy: number;
  slowT: number;
}

interface Gem {
  x: number;
  y: number;
  v: number;
  pull: boolean;
  vx: number;
  vy: number;
}
interface Pickup {
  x: number;
  y: number;
  kind: 'towel' | 'magnet' | 'basket';
  t: number;
}
interface Shot {
  kind: 'pod' | 'pin' | 'bubble' | 'bottle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  dmg: number;
  area: number;
  push: number;
  pierce: number;
  variant: number;
  uid: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  hitSet: Set<Enemy> | null;
}
interface Hostile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  dmg: number;
}
interface Puddle {
  evo: boolean;
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  dmg: number;
  tick: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  drag: number;
  grav: number;
}
interface Effect {
  kind: 'beam' | 'bolt' | 'ring' | 'iron' | 'text' | 'ray';
  x: number;
  y: number;
  x2: number;
  y2: number;
  life: number;
  max: number;
  w: number;
  pts?: number[];
  text?: string;
  color?: string;
  dmg?: number;
  a?: number;
  uid?: number;
}

export interface Owned {
  def: ItemDef;
  level: number;
  timer: number;
  uid: number;
  active: number;
  angle: number;
  evo: boolean;
}

export interface Choice {
  id: string;
  name: string;
  icon: string;
  level: number; // level after picking (0 = consumable)
  isNew: boolean;
  text: string;
  pair?: { id: string; icon: string; name: string; label: string };
}

export interface RunResult {
  won: boolean;
  time: number;
  kills: number;
  level: number;
  stage: StageDef;
}

export interface Hooks {
  levelUp(choices: Choice[], title: string): void;
  over(r: RunResult): void;
  evolved(evo: EvoDef, icon: string): void;
}

class Grid {
  map = new Map<number, Enemy[]>();
  pool: Enemy[][] = [];
  constructor(public size = 32) {}
  clear() {
    for (const a of this.map.values()) {
      a.length = 0;
      this.pool.push(a);
    }
    this.map.clear();
  }
  insert(e: Enemy) {
    const k = (Math.floor(e.x / this.size) + 20000) * 40000 + (Math.floor(e.y / this.size) + 20000);
    let a = this.map.get(k);
    if (!a) {
      a = this.pool.pop() || [];
      this.map.set(k, a);
    }
    a.push(e);
  }
  query(x: number, y: number, r: number, out: Enemy[]) {
    out.length = 0;
    const s = this.size;
    const x0 = Math.floor((x - r) / s),
      x1 = Math.floor((x + r) / s),
      y0 = Math.floor((y - r) / s),
      y1 = Math.floor((y + r) / s);
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const a = this.map.get((cx + 20000) * 40000 + (cy + 20000));
        if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
      }
    return out;
  }
}

const MAX_WEAPONS = 6;
const MAX_PASSIVES = 6;

export class Game {
  // view
  cw = 0;
  ch = 0;
  dpr = 1;
  zoom = 3;
  camX = 0;
  camY = 0;
  shake = 0;
  safe = { t: 0, r: 0, b: 0, l: 0 };

  stage: StageDef = STAGES[0];
  world: World;
  running = false;
  frozen = false;
  dead = false;
  deadT = 0;
  won = false;
  wonT = 0;
  time = 0;
  clock = 0;
  kills = 0;
  level = 1;
  xp = 0;
  xpNext = 10;
  pendingLevels = 0;
  pendingBaskets = 0;
  bossSpawned = false;
  boss: Enemy | null = null;
  banners: { text: string; t: number; color: string }[] = [];
  hint = 0;
  events = new Set<string>();

  player = { x: 0, y: 0, hp: 120, maxHp: 120, face: 1, moving: false, animT: 0, hurtT: 0, iframe: 0, r: 7 };
  owned: Owned[] = [];
  enemies: Enemy[] = [];
  gems: Gem[] = [];
  bigGem: Gem | null = null;
  pickups: Pickup[] = [];
  shots: Shot[] = [];
  hostiles: Hostile[] = [];
  puddles: Puddle[] = [];
  parts: Particle[] = [];
  effects: Effect[] = [];
  grid = new Grid(32);
  tmp: Enemy[] = [];
  tmp2: Enemy[] = [];
  propBuf: Prop[] = [];
  uid = 1;
  spawnT = 0;
  maxEnemies: number;
  god = false;

  constructor(
    public cv: HTMLCanvasElement,
    public lib: SpriteLib,
    public input: Input,
    public hooks: Hooks,
  ) {
    this.world = new World('suds', lib, 1);
    const touch = matchMedia('(pointer: coarse)').matches;
    this.maxEnemies = touch ? 320 : 420;
  }

  // ------------------------------------------------------------------ setup
  start(stage: StageDef) {
    this.stage = stage;
    this.world = new World(stage.tile, this.lib, (Math.random() * 1e6) | 0);
    this.running = true;
    this.frozen = false;
    this.dead = this.won = false;
    this.deadT = this.wonT = 0;
    this.time = 0;
    this.clock = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = this.xpFor(1);
    this.pendingLevels = 0;
    this.pendingBaskets = 0;
    this.bossSpawned = false;
    this.boss = null;
    this.banners = [];
    this.events.clear();
    this.player = { x: 0, y: 0, hp: 120, maxHp: 120, face: 1, moving: false, animT: 0, hurtT: 0, iframe: 0, r: 7 };
    this.owned = [];
    this.enemies = [];
    this.gems = [];
    this.bigGem = null;
    this.pickups = [];
    this.shots = [];
    this.hostiles = [];
    this.puddles = [];
    this.parts = [];
    this.effects = [];
    this.spawnT = 0;
    this.hint = 5;
    this.addItem('pod');
    this.banner(stage.name, '#ffffff');
    sound.startMusic('stage');
  }

  /** Background-only mode used behind menus. */
  attract(stage: StageDef) {
    this.stage = stage;
    if (this.world.stage !== stage.tile) this.world = new World(stage.tile, this.lib, 3);
    this.running = false;
  }

  xpFor(l: number) {
    return l < 5 ? 6 + l * 5 : 10 + l * 13;
  }

  item(id: string) {
    return this.owned.find((o) => o.def.id === id);
  }
  lvl(id: string) {
    return this.item(id)?.level ?? 0;
  }
  get might() {
    const l = this.lvl('stain');
    return 1 + (l ? stat(ALL_ITEMS.stain, 'might', l) / 100 : 0);
  }
  get spin() {
    const l = this.lvl('spin');
    return l ? stat(ALL_ITEMS.spin, 'speed', l) / 100 : 0;
  }
  get luck() {
    const l = this.lvl('luck');
    return l ? stat(ALL_ITEMS.luck, 'luck', l) / 100 : 0;
  }
  private pv(id: string, key: string) {
    const l = this.lvl(id);
    return l ? stat(ALL_ITEMS[id], key, l) : 0;
  }
  get cdMult() {
    return 1 - this.pv('wool', 'cd') / 100;
  }
  get areaMult() {
    return 1 + this.pv('guard', 'area') / 100;
  }
  get durMult() {
    return 1 + this.pv('clothesline', 'dur') / 100;
  }
  get amountBonus() {
    return this.pv('clothesline', 'amount');
  }
  get armor() {
    return this.pv('starch', 'armor');
  }
  get regen() {
    return this.pv('scent', 'regen');
  }
  get pickupR() {
    return 46 * (1 + this.luck * 0.8);
  }

  addItem(id: string) {
    const o = this.item(id);
    if (o) {
      o.level = Math.min(o.level + 1, maxLevel(o.def));
      return;
    }
    this.owned.push({ def: ALL_ITEMS[id], level: 1, timer: 0.3, uid: this.uid++, active: 0, angle: 0, evo: false });
  }

  // ------------------------------------------------------------------ level up
  makeChoices(): Choice[] {
    const pool: { c: Choice; w: number }[] = [];
    const weapons = this.owned.filter((o) => o.def.kind === 'weapon').length;
    const passives = this.owned.filter((o) => o.def.kind === 'passive').length;
    for (const d of [...WEAPONS, ...PASSIVES]) {
      const o = this.item(d.id);
      const lv = o?.level ?? 0;
      if (lv >= maxLevel(d)) continue;
      if (!o && d.kind === 'weapon' && weapons >= MAX_WEAPONS) continue;
      if (!o && d.kind === 'passive' && passives >= MAX_PASSIVES) continue;
      const c: Choice = { id: d.id, name: d.name, icon: d.icon, level: lv + 1, isNew: !o, text: '' };
      const evo = d.kind === 'weapon' ? evoForWeapon(d.id) : evoForPassive(d.id);
      if (evo) {
        const other = ALL_ITEMS[d.kind === 'weapon' ? evo.passive : evo.weapon];
        const done = this.item(evo.weapon)?.evo;
        if (!done) c.pair = { id: other.id, icon: other.icon, name: other.name, label: `Evolves with ${other.name}` };
      }
      // weight items that complete an evolution pair a little higher
      const pairOwned = evo && this.item(d.kind === 'weapon' ? evo.passive : evo.weapon);
      pool.push({ c, w: (o ? 1.3 : d.kind === 'passive' ? 0.8 : 1) * (pairOwned ? 1.3 : 1) });
    }
    const n = Math.random() < this.luck * 0.8 ? 4 : 3;
    const out: Choice[] = [];
    while (out.length < n && pool.length) {
      const tot = pool.reduce((s, p) => s + p.w, 0);
      let r = Math.random() * tot;
      let i = 0;
      for (; i < pool.length - 1; i++) {
        r -= pool[i].w;
        if (r <= 0) break;
      }
      out.push(pool[i].c);
      pool.splice(i, 1);
    }
    if (out.length === 0) {
      out.push({ id: 'heal', name: 'Fresh Towel', icon: 'heal', level: 0, isNew: false, text: 'Restore 50 health.' });
      out.push({ id: 'maxhp', name: 'Extra Fluffy', icon: 'coin', level: 0, isNew: false, text: '+15 max health.' });
    }
    return out;
  }

  choose(id: string) {
    if (id === 'heal') this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
    else if (id === 'maxhp') {
      this.player.maxHp += 15;
      this.player.hp += 15;
    } else this.addItem(id);
    sound.play('select');
    this.frozen = false;
    this.checkPending();
  }

  checkPending() {
    if (!this.running || this.dead || this.won) return;
    if (this.pendingBaskets > 0) {
      this.pendingBaskets--;
      this.frozen = true;
      const evo = this.evolvable()[0];
      if (evo) {
        this.evolve(evo);
        return;
      }
      sound.play('chest');
      this.hooks.levelUp(this.makeChoices(), 'LAUNDRY BASKET!');
    } else if (this.pendingLevels > 0) {
      this.pendingLevels--;
      this.frozen = true;
      sound.play('levelup');
      this.hooks.levelUp(this.makeChoices(), `LEVEL ${this.level - this.pendingLevels}!`);
    }
  }

  evolvable(): EvoDef[] {
    return EVOLUTIONS.filter((e) => {
      const w = this.item(e.weapon);
      return w && !w.evo && w.level >= maxLevel(w.def) && this.item(e.passive);
    });
  }

  evolve(evo: EvoDef) {
    const w = this.item(evo.weapon)!;
    w.evo = true;
    w.timer = 0.2;
    w.active = 0;
    const p = this.player;
    const cols = ['#ffe14d', '#3fb6ff', '#ff7eb6', '#5ee07a', '#ffffff', '#c38bff'];
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * TAU,
        s = rand(40, 160);
      this.particle(p.x, p.y, Math.cos(a) * s, Math.sin(a) * s, cols[i % cols.length], rand(2, 3.5), 1.2, 0.93);
    }
    this.effects.push({ kind: 'ring', x: p.x, y: p.y, x2: 0, y2: 0, life: 0.6, max: 0.6, w: 70, color: '#ffe14d' });
    this.banner(`${evo.name.toUpperCase()}!`, '#ffe14d');
    sound.play('evolve');
    this.hooks.evolved(evo, w.def.icon + '_evo');
  }

  gainXp(v: number) {
    this.xp += v;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = this.xpFor(this.level);
      this.pendingLevels++;
    }
  }

  // ------------------------------------------------------------------ spawning
  banner(text: string, color = '#ffe14d') {
    this.banners.push({ text, t: 3, color });
  }

  spawnEnemy(kind: EnemyKind, x?: number, y?: number, tier = 2): Enemy {
    const d = ENEMIES[kind];
    if (x === undefined || y === undefined) {
      const a = Math.random() * TAU;
      const vw = this.cw / this.zoom / 2,
        vh = this.ch / this.zoom / 2;
      const rr = Math.hypot(vw, vh) + 24;
      x = this.player.x + Math.cos(a) * rr;
      y = this.player.y + Math.sin(a) * rr;
    }
    const m = this.time / 60;
    const hpMult = this.stage.hpMult * (1 + m * 0.3 + (m > 4 ? (m - 4) ** 2 * 0.12 : 0));
    const scale = kind === 'lint' ? [0.45, 0.7, 1][tier] : 1;
    const hp = (kind === 'boss' ? d.hp * this.stage.hpMult : kind === 'hoodie' ? d.hp * (1 + m * 0.25) : d.hp * hpMult) * (kind === 'lint' ? scale : 1);
    const e: Enemy = {
      kind,
      x,
      y,
      kx: 0,
      ky: 0,
      hp,
      maxHp: hp,
      r: d.r * scale,
      speed: d.speed * rand(0.9, 1.1) * (kind === 'lint' ? 1 + (2 - tier) * 0.25 : 1),
      dmg: d.dmg * (1 + m * 0.06),
      xp: d.xp,
      flash: 0,
      atkCd: 0,
      t: Math.random() * 10,
      scale,
      tier,
      alive: true,
      variant: Math.floor(Math.random() * 6),
      face: 1,
      hits: null,
      state: 0,
      stateT: rand(2, 4),
      dx: 0,
      dy: 0,
      slowT: 0,
    };
    this.enemies.push(e);
    return e;
  }

  director(dt: number) {
    const t = this.time,
      m = t / 60;
    // scripted events
    const ev = (id: string, at: number, fn: () => void) => {
      if (t >= at && !this.events.has(id)) {
        this.events.add(id);
        fn();
      }
    };
    const brute = (n: number) => () => {
      this.banner(n > 1 ? 'HOODIE BRUTES INCOMING!' : 'A HOODIE BRUTE APPEARS!', '#c38bff');
      for (let i = 0; i < n; i++) this.spawnEnemy('hoodie');
    };
    ev('b1', 180, brute(1));
    ev('b2', 360, brute(2));
    ev('b3', 510, brute(3));
    ev('ring1', 150, () => this.ring('sock', 36, 'SOCK SWARM!'));
    ev('ring2', 300, () => this.ring('undie', 30, 'UNDIE BATS!'));
    ev('ring3', 450, () => this.ring('pants', 28, 'THE PANTS ARE CLOSING IN!'));
    ev('boss', RUN_LENGTH, () => {
      this.bossSpawned = true;
      this.boss = this.spawnEnemy('boss');
      this.banner('THE LAUNDRY MOUNTAIN RISES!', '#ff5a5a');
      sound.play('roar');
      sound.startMusic('boss');
      this.shake = 1;
    });

    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    this.spawnT = 0.25;
    let target = Math.min(this.maxEnemies, 14 + t * 0.5 + m * m * 3);
    if (this.bossSpawned) target *= 0.5;
    let need = Math.min(8 + Math.floor(m * 3), Math.floor(target - this.enemies.length));
    const w = this.stage.weights;
    const table: [EnemyKind, number][] = [
      ['sock', 10 * (w.sock ?? 1) * (m > 5 ? 0.7 : 1)],
      ['undie', m >= 1 ? 5 * (w.undie ?? 1) : 0],
      ['tee', m >= 2 ? 3.5 * (w.tee ?? 1) : 0],
      ['lint', m >= 3 ? 3 * (w.lint ?? 1) : 0],
      ['pants', m >= 4 ? (2.5 + m * 0.3) * (w.pants ?? 1) : 0],
    ];
    const tot = table.reduce((s, x) => s + x[1], 0);
    while (need > 0) {
      let r = Math.random() * tot;
      let kind: EnemyKind = 'sock';
      for (const [k, wt] of table) {
        r -= wt;
        if (r <= 0) {
          kind = k;
          break;
        }
      }
      if (kind === 'sock' || kind === 'undie') {
        const lead = this.spawnEnemy(kind);
        const n = kind === 'sock' ? 3 + Math.floor(Math.random() * 4) : 2;
        for (let i = 0; i < n; i++) this.spawnEnemy(kind, lead.x + rand(-14, 14), lead.y + rand(-14, 14));
        need -= n + 1;
      } else {
        this.spawnEnemy(kind);
        need--;
      }
    }
  }

  ring(kind: EnemyKind, n: number, label: string) {
    this.banner(label);
    const vw = this.cw / this.zoom / 2,
      vh = this.ch / this.zoom / 2;
    const rr = Math.hypot(vw, vh) + 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      this.spawnEnemy(kind, this.player.x + Math.cos(a) * rr, this.player.y + Math.sin(a) * rr);
    }
  }

  // ------------------------------------------------------------------ combat
  hurtEnemy(e: Enemy, dmg: number, kx = 0, ky = 0, kb = 0) {
    if (!e.alive) return;
    let d = dmg * this.might;
    const crit = Math.random() < 0.04 + this.luck * 0.3;
    if (crit) d *= 2;
    d = Math.round(d * rand(0.92, 1.08));
    e.hp -= d;
    e.flash = 0.1;
    const res = ENEMIES[e.kind].kbResist;
    if (kb) {
      e.kx += kx * kb * (1 - res);
      e.ky += ky * kb * (1 - res);
    }
    if (this.effects.length < 50 && (crit || Math.random() < 0.3 || e.kind === 'boss' || e.kind === 'hoodie'))
      this.effects.push({ kind: 'text', x: e.x + rand(-4, 4), y: e.y - e.r - 4, x2: 0, y2: 0, life: 0.6, max: 0.6, w: 0, text: String(d), color: crit ? '#ffe14d' : '#ffffff' });
    sound.play('hit');
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e: Enemy) {
    e.alive = false;
    this.kills++;
    sound.play('pop');
    const cols = this.enemyColors(e);
    const n = e.kind === 'boss' ? 80 : e.kind === 'hoodie' ? 30 : 5;
    for (let i = 0; i < n; i++) this.particle(e.x, e.y, rand(-60, 60) * (e.kind === 'boss' ? 3 : 1), rand(-80, 20), cols[i % cols.length], rand(1.5, 3), 0.5, 0.92, 120);
    if (e.kind === 'lint' && e.tier > 0) {
      for (let i = 0; i < 2; i++) {
        const c = this.spawnEnemy('lint', e.x + rand(-6, 6), e.y + rand(-6, 6), e.tier - 1);
        c.kx = rand(-120, 120);
        c.ky = rand(-120, 120);
      }
    }
    if (e.kind === 'hoodie') {
      this.pickups.push({ x: e.x, y: e.y, kind: 'basket', t: 0 });
      this.dropGem(e.x, e.y, e.xp);
    } else if (e.kind === 'boss') {
      this.boss = null;
      this.won = true;
      this.wonT = 0;
      this.shake = 1.5;
      sound.play('boom');
      for (let i = 0; i < 12; i++) this.dropGem(e.x + rand(-30, 30), e.y + rand(-30, 30), 25);
    } else {
      this.dropGem(e.x, e.y, e.xp);
      const lk = 1 + this.luck * 2;
      const r = Math.random();
      if (e.kind === 'pants' && Math.random() < 0.006 * lk) this.pickups.push({ x: e.x, y: e.y, kind: 'basket', t: 0 });
      else if (r < 0.0016 * lk) this.pickups.push({ x: e.x, y: e.y, kind: 'towel', t: 0 });
      else if (r < 0.0024 * lk) this.pickups.push({ x: e.x, y: e.y, kind: 'magnet', t: 0 });
    }
  }

  enemyColors(e: Enemy): string[] {
    switch (e.kind) {
      case 'sock':
        return ['#e8443a', '#3d8bfd', '#38b24a', '#ff7eb6', '#f7c948'];
      case 'undie':
        return ['#8e44c9', '#b77ee0', '#ffffff'];
      case 'tee':
        return ['#ffffff', '#d6dbe4', '#7dffb0'];
      case 'pants':
        return ['#3b6fb6', '#2a4f86', '#e8b46a'];
      case 'lint':
        return ['#9a9aa2', '#c4c4cc'];
      case 'hoodie':
        return ['#6a35a8', '#4c2380', '#e8b48a'];
      default:
        return ['#e8443a', '#3d8bfd', '#38b24a', '#ff7eb6', '#f7c948', '#ffffff', '#9b5de5'];
    }
  }

  dropGem(x: number, y: number, v: number) {
    if (this.gems.length > 260) {
      if (!this.bigGem || this.gems.indexOf(this.bigGem) < 0) {
        this.bigGem = { x, y, v: 0, pull: false, vx: 0, vy: 0 };
        this.gems.push(this.bigGem);
      }
      this.bigGem.v += v;
      return;
    }
    this.gems.push({ x: x + rand(-3, 3), y: y + rand(-3, 3), v, pull: false, vx: 0, vy: 0 });
  }

  particle(x: number, y: number, vx: number, vy: number, color: string, size: number, life: number, drag = 0.9, grav = 0) {
    if (this.parts.length > 500) return;
    this.parts.push({ x, y, vx, vy, life, max: life, color, size, drag, grav });
  }

  nearest(x: number, y: number, maxD: number, skip?: Set<Enemy>): Enemy | null {
    let best: Enemy | null = null,
      bd = maxD * maxD;
    for (const e of this.enemies) {
      if (!e.alive || (skip && skip.has(e))) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  nearestN(n: number, maxD: number): Enemy[] {
    const p = this.player;
    const list: [number, Enemy][] = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d < maxD * maxD) list.push([d, e]);
    }
    list.sort((a, b) => a[0] - b[0]);
    return list.slice(0, n).map((x) => x[1]);
  }

  canHit(e: Enemy, uid: number, cd: number): boolean {
    if (!e.hits) e.hits = {};
    const t = e.hits[uid] ?? 0;
    if (this.clock < t) return false;
    e.hits[uid] = this.clock + cd;
    return true;
  }

  newShot(kind: Shot['kind'], x: number, y: number, vx: number, vy: number, life: number, dmg: number): Shot {
    const s: Shot = { kind, x, y, vx, vy, t: 0, life, dmg, area: 0, push: 0, pierce: 1, variant: 0, uid: this.uid++, sx: x, sy: y, tx: 0, ty: 0, hitSet: null };
    this.shots.push(s);
    return s;
  }

  // ------------------------------------------------------------------ weapons
  updateWeapons(dt: number) {
    const p = this.player;
    const AM = this.areaMult,
      DM = this.durMult,
      NB = this.amountBonus;
    for (const o of this.owned) {
      if (o.def.kind !== 'weapon') continue;
      const d = o.def,
        L = o.level,
        E = o.evo;
      const S = (k: string) => stat(d, k, L);
      if (d.id === 'sheet') {
        const dur = E ? 99 : S('dur') * DM;
        if (o.active > 0) {
          o.active -= dt;
          o.angle += dt * (E ? 4.6 : 3.4);
          const rings: [number, number, number][] = E
            ? [
                [6 + NB, 48 * AM, 1],
                [8 + NB, (84 + Math.sin(this.clock * 2) * 10) * AM, -0.8],
              ]
            : [[S('amount') + NB, S('radius') * AM, 1]];
          const dmg = E ? 32 : S('dmg');
          for (const [n, rad, dir] of rings)
            for (let i = 0; i < n; i++) {
              const a = o.angle * dir + (i / n) * TAU;
              const sx = p.x + Math.cos(a) * rad,
                sy = p.y + Math.sin(a) * rad;
              for (const e of this.grid.query(sx, sy, 16, this.tmp)) {
                if (!e.alive) continue;
                if ((e.x - sx) ** 2 + (e.y - sy) ** 2 > (e.r + (E ? 9 : 6)) ** 2) continue;
                if (!this.canHit(e, o.uid, E ? 0.35 : 0.5)) continue;
                const dx = e.x - p.x,
                  dy = e.y - p.y,
                  dd = Math.hypot(dx, dy) || 1;
                this.hurtEnemy(e, dmg, dx / dd, dy / dd, E ? 160 : 90);
              }
              if (E && Math.random() < 0.08) this.particle(sx, sy, rand(-10, 10), rand(-10, 10), '#bff4ff', 1.5, 0.4);
            }
          if (o.active <= 0) o.timer = 3 * this.cdMult;
        } else {
          o.timer -= dt;
          if (o.timer <= 0) {
            o.active = dur;
            sound.play('swoosh');
          }
        }
        continue;
      }
      if (d.id === 'bubble' && E) {
        // Foam Fortress: permanent shield ring
        const R = 46 * AM;
        o.angle += dt;
        for (const e of this.grid.query(p.x, p.y, R + 16, this.tmp)) {
          if (!e.alive) continue;
          const dx = e.x - p.x,
            dy = e.y - p.y,
            dd = Math.hypot(dx, dy) || 1;
          if (dd > R + e.r) continue;
          if (!this.canHit(e, o.uid, 0.3)) continue;
          this.hurtEnemy(e, 22, dx / dd, dy / dd, 280);
          p.hp = Math.min(p.maxHp, p.hp + 0.4);
        }
        if (Math.random() < 0.5) {
          const a = Math.random() * TAU;
          this.particle(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, 0, -12, '#e6f7ff', 2, 0.5, 0.95);
        }
      }
      o.timer -= dt;
      if (o.timer > 0) continue;
      switch (d.id) {
        case 'pod': {
          const n = (E ? 6 : S('amount')) + NB;
          const targets = this.nearestN(n, E ? 280 : 240);
          if (!targets.length) {
            o.timer = 0.2;
            break;
          }
          for (let i = 0; i < n; i++) {
            const t = targets[i % targets.length];
            const a = Math.atan2(t.y - p.y, t.x - p.x) + (i >= targets.length ? rand(-0.3, 0.3) : 0);
            const sp = E ? 260 : 210;
            const s = this.newShot('pod', p.x, p.y - 4, Math.cos(a) * sp, Math.sin(a) * sp, 1.3, E ? 34 : S('dmg'));
            s.area = (E ? 42 : S('area')) * AM;
            s.variant = Math.floor(Math.random() * 3);
            s.pierce = E ? 2 : 1;
            s.push = E ? 1 : 0;
          }
          sound.play('shoot');
          o.timer = (E ? 0.42 : S('cd')) * this.cdMult;
          break;
        }
        case 'softener': {
          const n = (E ? 5 : S('amount')) + NB;
          const vis = this.enemies.filter((e) => e.alive && Math.abs(e.x - p.x) < 160 && Math.abs(e.y - p.y) < 160);
          for (let i = 0; i < n; i++) {
            const t = vis.length ? vis[Math.floor(Math.random() * vis.length)] : null;
            const tx = t ? t.x : p.x + rand(-90, 90),
              ty = t ? t.y : p.y + rand(-90, 90);
            const s = this.newShot('bottle', p.x, p.y, 0, 0, 0.5, E ? 18 : S('dmg'));
            s.tx = tx;
            s.ty = ty;
            s.area = (E ? 56 : S('area')) * AM;
            s.push = (E ? 6.5 : S('dur')) * DM;
            s.variant = E ? 1 : 0;
          }
          o.timer = (E ? 3.2 : 3.6) * this.cdMult;
          break;
        }
        case 'bleach': {
          const t = this.nearest(p.x, p.y, 260);
          const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.face > 0 ? 0 : Math.PI;
          const n = (E ? 4 : S('amount')) + NB,
            w = (E ? 34 : S('width')) * AM,
            len = E ? 360 : 300;
          for (let i = 0; i < n; i++) {
            const a = base + (i / n) * TAU;
            if (E) {
              this.effects.push({ kind: 'ray', x: p.x, y: p.y, x2: 0, y2: 0, life: 0.9, max: 0.9, w, a, uid: this.uid++, dmg: 70 });
              continue;
            }
            const x2 = p.x + Math.cos(a) * len,
              y2 = p.y + Math.sin(a) * len;
            this.effects.push({ kind: 'beam', x: p.x, y: p.y - 3, x2, y2, life: 0.32, max: 0.32, w });
            this.beamHit(p.x, p.y, a, len, w, S('dmg'));
          }
          sound.play('beam');
          o.timer = (E ? 1.6 : S('cd')) * this.cdMult;
          break;
        }
        case 'iron': {
          const r = E ? Math.hypot(this.cw, this.ch) / this.zoom / 2 + 10 : S('area') * AM;
          this.effects.push({ kind: 'iron', x: p.x, y: p.y, x2: E ? 1 : 0, y2: 0, life: E ? 0.4 : 0.28, max: E ? 0.4 : 0.28, w: r, dmg: E ? 85 : S('dmg') });
          o.timer = (E ? 2.4 : S('cd')) * this.cdMult;
          break;
        }
        case 'pin': {
          const t = this.nearest(p.x, p.y, 220);
          const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.random() * TAU;
          const n = (E ? 12 : S('amount')) + NB;
          for (let i = 0; i < n; i++) {
            const a = E ? base + (i / n) * TAU : base + (i - (n - 1) / 2) * 0.5 + (n > 2 ? (i % 2) * Math.PI : 0);
            const sp = E ? 300 : S('speed');
            const s = this.newShot('pin', p.x, p.y, Math.cos(a) * sp, Math.sin(a) * sp, 3 * DM, E ? 36 : S('dmg'));
            s.area = sp;
            s.variant = E ? 1 : 0;
          }
          sound.play('swoosh');
          o.timer = (E ? 1.1 : 1.7) * this.cdMult;
          break;
        }
        case 'static': {
          const vis = this.enemies.filter((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 220 * 220);
          if (!vis.length) {
            o.timer = 0.3;
            break;
          }
          const strikes = E ? 3 : 1;
          for (let s = 0; s < strikes; s++) {
            let cur = vis[Math.floor(Math.random() * vis.length)];
            if (!cur.alive) continue;
            const hit = new Set<Enemy>();
            const pts = [p.x, p.y - 6];
            const chains = (E ? 16 : S('chains')) + NB;
            for (let i = 0; i <= chains; i++) {
              hit.add(cur);
              pts.push(cur.x, cur.y);
              this.hurtEnemy(cur, E ? 44 : S('dmg'), 0, 0, 0);
              for (let k = 0; k < 2; k++) this.particle(cur.x, cur.y, rand(-50, 50), rand(-50, 50), E ? '#bfe6ff' : '#ffe14d', 1.5, 0.25);
              const nx = this.nearestFrom(cur.x, cur.y, E ? 120 : 80, hit);
              if (!nx) break;
              cur = nx;
            }
            this.effects.push({ kind: 'bolt', x: 0, y: 0, x2: E ? 1 : 0, y2: 0, life: 0.3, max: 0.3, w: 0, pts });
          }
          sound.play('zap');
          o.timer = (E ? 0.9 : S('cd')) * this.cdMult;
          break;
        }
        case 'bubble': {
          const n = (E ? 20 : S('amount')) + NB;
          const off = Math.random() * TAU;
          for (let i = 0; i < n; i++) {
            const a = off + (i / n) * TAU;
            const s = this.newShot('bubble', p.x + Math.cos(a) * 8, p.y + Math.sin(a) * 8, Math.cos(a) * 95, Math.sin(a) * 95, 1.1 * DM, E ? 18 : S('dmg'));
            s.push = E ? 240 : S('push');
            s.pierce = E ? 6 : 4;
            s.hitSet = new Set();
            s.area = AM;
          }
          sound.play('bubble');
          o.timer = (E ? 1.6 : S('cd')) * this.cdMult;
          break;
        }
      }
    }
  }

  beamHit(x: number, y: number, a: number, len: number, w: number, dmg: number, uid = 0, cd = 0) {
    const ux = Math.cos(a),
      uy = Math.sin(a);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const ex = e.x - x,
        ey = e.y - y;
      const along = ex * ux + ey * uy;
      if (along < 0 || along > len) continue;
      const perp = Math.abs(ex * uy - ey * ux);
      if (perp >= w / 2 + e.r) continue;
      if (uid && !this.canHit(e, uid, cd)) continue;
      this.hurtEnemy(e, dmg, ux, uy, 40);
    }
  }

  nearestFrom(x: number, y: number, r: number, skip: Set<Enemy>): Enemy | null {
    let best: Enemy | null = null,
      bd = r * r;
    for (const e of this.grid.query(x, y, r, this.tmp2)) {
      if (!e.alive || skip.has(e)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  explode(x: number, y: number, r: number, dmg: number, variant: number) {
    for (const e of this.grid.query(x, y, r + 16, this.tmp)) {
      if (!e.alive) continue;
      const dx = e.x - x,
        dy = e.y - y;
      const d = Math.hypot(dx, dy);
      if (d < r + e.r) this.hurtEnemy(e, dmg, dx / (d || 1), dy / (d || 1), 60);
    }
    const cols = [
      ['#3d8bfd', '#9fd3ff', '#ffffff'],
      ['#38b24a', '#a6f5b9', '#ffffff'],
      ['#ff9636', '#ffe08a', '#ffffff'],
    ][variant];
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * TAU,
        s = rand(30, 110) * (r / 20);
      this.particle(x, y, Math.cos(a) * s, Math.sin(a) * s, cols[i % 3], rand(1.5, 3), 0.35, 0.88);
    }
    this.effects.push({ kind: 'ring', x, y, x2: 0, y2: 0, life: 0.25, max: 0.25, w: r, color: cols[1] });
  }

  updateShots(dt: number) {
    const p = this.player;
    for (const s of this.shots) {
      s.t += dt;
      if (s.kind === 'bottle') {
        const k = Math.min(1, s.t / s.life);
        s.x = s.sx + (s.tx - s.sx) * k;
        s.y = s.sy + (s.ty - s.sy) * k - Math.sin(k * Math.PI) * 30;
        if (k >= 1) {
          this.puddles.push({ evo: s.variant === 1, x: s.tx, y: s.ty, r: s.area, life: s.push, max: s.push, dmg: s.dmg, tick: 0 });
          for (let i = 0; i < 8; i++) this.particle(s.tx, s.ty, rand(-60, 60), rand(-70, -10), i % 2 ? '#c38bff' : '#e0c3ff', 2, 0.4, 0.9, 200);
          s.life = -1;
        }
        continue;
      }
      if (s.kind === 'pin') {
        const dx = p.x - s.x,
          dy = p.y - s.y,
          d = Math.hypot(dx, dy) || 1;
        const acc = s.area * 2.6;
        s.vx += (dx / d) * acc * dt;
        s.vy += (dy / d) * acc * dt;
        const sp = Math.hypot(s.vx, s.vy);
        const mx = s.area * 1.3;
        if (sp > mx) {
          s.vx *= mx / sp;
          s.vy *= mx / sp;
        }
        if (s.t > 0.4 && d < 10) s.life = -1;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.kind === 'bubble') {
        s.vx *= 0.985;
        s.vy *= 0.985;
      }
      if (s.t >= s.life) {
        if (s.kind === 'pod') this.explode(s.x, s.y, s.area, s.dmg, s.variant);
        s.life = -1;
        continue;
      }
      const hr = s.kind === 'bubble' ? 6 * (s.area || 1) : s.kind === 'pod' && s.push ? 6 : 4;
      for (const e of this.grid.query(s.x, s.y, hr + 30, this.tmp)) {
        if (!e.alive) continue;
        if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 > (e.r + hr) ** 2) continue;
        if (s.kind === 'pod') {
          if (s.hitSet?.has(e)) continue;
          this.explode(s.x, s.y, s.area, s.dmg, s.variant);
          if (--s.pierce <= 0) {
            s.life = -1;
            break;
          }
          s.hitSet = s.hitSet || new Set();
          for (const q of this.grid.query(s.x, s.y, s.area + 16, this.tmp2)) s.hitSet.add(q);
          break;
        } else if (s.kind === 'pin') {
          if (this.canHit(e, s.uid, 0.35)) {
            const sp = Math.hypot(s.vx, s.vy) || 1;
            this.hurtEnemy(e, s.dmg, s.vx / sp, s.vy / sp, 50);
          }
        } else if (s.kind === 'bubble') {
          if (s.hitSet!.has(e)) continue;
          s.hitSet!.add(e);
          const dx = e.x - p.x,
            dy = e.y - p.y,
            d = Math.hypot(dx, dy) || 1;
          this.hurtEnemy(e, s.dmg, dx / d, dy / d, s.push);
          if (--s.pierce <= 0) {
            s.life = -1;
            for (let i = 0; i < 4; i++) this.particle(s.x, s.y, rand(-40, 40), rand(-40, 40), '#cdeeff', 1.5, 0.3);
            break;
          }
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);

    for (const pd of this.puddles) {
      pd.life -= dt;
      pd.tick -= dt;
      if (pd.tick <= 0) {
        pd.tick = 0.35;
        for (const e of this.grid.query(pd.x, pd.y, pd.r + 16, this.tmp)) {
          if (!e.alive) continue;
          const dx = (e.x - pd.x) / (pd.r + e.r),
            dy = (e.y - pd.y) / ((pd.r + e.r) * 0.7);
          if (dx * dx + dy * dy < 1) {
            if (pd.evo) e.slowT = 0.6;
            this.hurtEnemy(e, pd.dmg, 0, 0, 0);
          }
        }
      }
      if (Math.random() < (pd.evo ? 0.7 : 0.3))
        this.particle(pd.x + rand(-pd.r, pd.r) * 0.8, pd.y + rand(-pd.r, pd.r) * 0.5, 0, -15, pd.evo && Math.random() < 0.4 ? '#ffffff' : '#e0c3ff', pd.evo ? 1.8 : 1.2, 0.6, 0.95);
    }
    this.puddles = this.puddles.filter((pd) => pd.life > 0);
  }

  // ------------------------------------------------------------------ update
  update(dt: number) {
    this.updateBanners(dt);
    if (!this.running) {
      this.clock += dt;
      this.camX += dt * 12;
      this.camY += dt * 6;
      return;
    }
    if (this.frozen) return;
    if (this.dead) {
      this.deadT += dt;
      this.updateParticles(dt);
      if (this.deadT > 1.6 && this.running) {
        this.running = false;
        sound.stopMusic();
        sound.play('lose');
        this.hooks.over({ won: false, time: this.time, kills: this.kills, level: this.level, stage: this.stage });
      }
      return;
    }
    if (this.won) {
      this.wonT += dt;
      dt *= 0.35;
      if (Math.random() < 0.6) {
        const cols = ['#ffe14d', '#3fb6ff', '#ff7eb6', '#5ee07a', '#ffffff'];
        this.particle(this.player.x + rand(-160, 160), this.player.y - 120, rand(-20, 20), rand(30, 80), cols[(Math.random() * 5) | 0], 2.5, 2.5, 0.99, 20);
      }
      if (this.wonT > 2.2 && this.running) {
        this.running = false;
        sound.stopMusic();
        sound.play('win');
        this.hooks.over({ won: true, time: this.time, kills: this.kills, level: this.level, stage: this.stage });
        return;
      }
    }

    this.time += dt;
    this.clock += dt;
    if (this.hint > 0) this.hint -= dt;

    // player
    const p = this.player;
    const mv = this.input.move();
    const spd = 88 * (1 + this.spin);
    p.x += mv.x * spd * dt;
    p.y += mv.y * spd * dt;
    this.world.collide(p, p.r);
    p.moving = Math.abs(mv.x) + Math.abs(mv.y) > 0.05;
    if (Math.abs(mv.x) > 0.1) p.face = mv.x > 0 ? 1 : -1;
    if (p.moving) p.animT += dt * (6 + 4 * Math.hypot(mv.x, mv.y));
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.iframe > 0) p.iframe -= dt;
    if (this.regen) p.hp = Math.min(p.maxHp, p.hp + this.regen * dt);

    if (!this.won) this.director(dt);

    // grid
    this.grid.clear();
    for (const e of this.enemies) if (e.alive) this.grid.insert(e);

    this.updateEnemies(dt);
    this.updateWeapons(dt);
    this.updateShots(dt);
    this.updateHostiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);

    this.enemies = this.enemies.filter((e) => e.alive);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);

    if (p.hp <= 0 && !this.god && !this.won) {
      p.hp = 0;
      this.dead = true;
      this.deadT = 0;
      sound.play('hurt');
      for (let i = 0; i < 30; i++) this.particle(p.x, p.y, rand(-90, 90), rand(-120, 0), ['#F5C518', '#1F3A93', '#C8282E', '#c7ccd6'][i % 4], 2.5, 1, 0.95, 160);
    }
    if (!this.frozen && (this.pendingLevels > 0 || this.pendingBaskets > 0) && !this.dead) this.checkPending();
  }

  updateEnemies(dt: number) {
    const p = this.player;
    const viewR = Math.hypot(this.cw / this.zoom, this.ch / this.zoom) / 2 + 80;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.atkCd > 0) e.atkCd -= dt;
      let dx = p.x - e.x,
        dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      dx /= dist;
      dy /= dist;
      let sp = e.speed;
      if (e.slowT > 0) {
        e.slowT -= dt;
        if (e.kind !== 'boss') sp *= 0.4;
      }
      let mx = dx,
        my = dy;
      // relocate stragglers so the horde stays around the player
      if (dist > viewR + 120 && e.kind !== 'boss' && e.kind !== 'hoodie') {
        const a = Math.atan2(-dy, -dx) + Math.PI + rand(-0.6, 0.6);
        e.x = p.x + Math.cos(a) * viewR;
        e.y = p.y + Math.sin(a) * viewR;
        continue;
      }
      switch (e.kind) {
        case 'sock':
          sp *= 0.55 + Math.abs(Math.sin(e.t * 7)) * 0.9;
          break;
        case 'undie': {
          e.stateT -= dt;
          if (e.state === 0 && e.stateT <= 0 && dist < 130) {
            e.state = 1;
            e.stateT = 0.7;
            e.dx = dx;
            e.dy = dy;
          } else if (e.state === 1) {
            mx = e.dx;
            my = e.dy;
            sp *= 2.6;
            if (e.stateT <= 0) {
              e.state = 0;
              e.stateT = rand(2, 3.5);
            }
          }
          if (e.state === 0) {
            const w = Math.sin(e.t * 3) * 0.9;
            mx = dx - dy * w;
            my = dy + dx * w;
          }
          break;
        }
        case 'tee': {
          const w = Math.sin(e.t * 1.7) * 0.6;
          mx = dx - dy * w;
          my = dy + dx * w;
          break;
        }
        case 'hoodie': {
          e.stateT -= dt;
          if (e.state === 0 && e.stateT <= 0) {
            e.state = 1;
            e.stateT = 0.7;
          } else if (e.state === 1) {
            sp = 0;
            if (e.stateT <= 0) {
              e.state = 2;
              e.stateT = 0.8;
              e.dx = dx;
              e.dy = dy;
              sound.play('swoosh');
            }
          } else if (e.state === 2) {
            mx = e.dx;
            my = e.dy;
            sp *= 4;
            if (Math.random() < 0.5) this.particle(e.x, e.y + 8, rand(-10, 10), rand(-10, 0), '#c4b6d9', 2, 0.4);
            if (e.stateT <= 0) {
              e.state = 0;
              e.stateT = rand(3, 4.5);
            }
          }
          break;
        }
        case 'boss':
          this.bossAI(e, dt, dx, dy);
          if (e.hp < e.maxHp * 0.5) sp *= 1.4;
          break;
      }
      const ml = Math.hypot(mx, my) || 1;
      e.x += ((mx / ml) * sp + e.kx) * dt;
      e.y += ((my / ml) * sp + e.ky) * dt;
      const kd = Math.pow(0.0025, dt);
      e.kx *= kd;
      e.ky *= kd;
      if (Math.abs(mx) > 0.2) e.face = mx > 0 ? 1 : -1;

      // separation
      const near = this.grid.query(e.x, e.y, e.r * 2, this.tmp);
      let n = 0;
      for (let i = 0; i < near.length && n < 6; i++) {
        const o = near[i];
        if (o === e) continue;
        const ox = e.x - o.x,
          oy = e.y - o.y;
        const rr = e.r + o.r;
        const d2 = ox * ox + oy * oy;
        if (d2 < rr * rr && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const push = ((rr - d) / d) * (o.kind === 'boss' || o.kind === 'hoodie' ? 0.9 : 0.35);
          e.x += ox * push;
          e.y += oy * push;
          n++;
        }
      }
      if (!ENEMIES[e.kind].flying && e.kind !== 'boss') this.world.collide(e, e.r * 0.8);

      // contact damage
      const cr = e.r + p.r - 2;
      if (e.atkCd <= 0 && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < cr * cr) {
        e.atkCd = e.kind === 'hoodie' || e.kind === 'boss' ? 1 : 0.8;
        this.hurtPlayer(e.dmg);
      }
    }
  }

  bossAI(e: Enemy, dt: number, dx: number, dy: number) {
    e.stateT -= dt;
    e.state += dt;
    const enraged = e.hp < e.maxHp * 0.5;
    if (e.stateT <= 0) {
      e.stateT = enraged ? 2.4 : 3.4;
      const n = enraged ? 16 : 10;
      const off = Math.random() * TAU;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU;
        this.hostiles.push({ x: e.x, y: e.y - 10, vx: Math.cos(a) * 85, vy: Math.sin(a) * 85, t: 0, dmg: 10 });
      }
      // aimed throw
      this.hostiles.push({ x: e.x, y: e.y - 10, vx: dx * 130, vy: dy * 130, t: 0, dmg: 12 });
      sound.play('swoosh');
    }
    if (e.state > 7) {
      e.state = 0;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        this.spawnEnemy('sock', e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40);
      }
      this.shake = 0.4;
      sound.play('roar');
    }
  }

  updateHostiles(dt: number) {
    const p = this.player;
    for (const h of this.hostiles) {
      h.t += dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if ((h.x - p.x) ** 2 + (h.y - p.y) ** 2 < 100) {
        this.hurtPlayer(h.dmg);
        h.t = 99;
      }
    }
    this.hostiles = this.hostiles.filter((h) => h.t < 5);
  }

  hurtPlayer(d: number) {
    if (this.god || this.won || this.player.iframe > 0) return;
    this.player.hp -= Math.max(1, d - this.armor);
    this.player.iframe = 0.15;
    this.player.hurtT = 0.2;
    this.shake = Math.max(this.shake, 0.25);
    sound.play('hurt');
  }

  updatePickups(dt: number) {
    const p = this.player;
    const pr = this.pickupR;
    for (const g of this.gems) {
      const dx = p.x - g.x,
        dy = p.y - g.y;
      const d2 = dx * dx + dy * dy;
      if (!g.pull && d2 < pr * pr) g.pull = true;
      if (g.pull) {
        const d = Math.sqrt(d2) || 1;
        g.vx += (dx / d) * 1560 * dt;
        g.vy += (dy / d) * 1560 * dt;
        const v = Math.hypot(g.vx, g.vy);
        if (v > 320) {
          g.vx *= 320 / v;
          g.vy *= 320 / v;
        }
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (d < 8) {
          this.gainXp(g.v);
          g.v = -1;
          sound.play('gem');
        }
      }
    }
    this.gems = this.gems.filter((g) => g.v >= 0);
    for (const k of this.pickups) {
      k.t += dt;
      if ((k.x - p.x) ** 2 + (k.y - p.y) ** 2 < 14 * 14) {
        k.t = -1;
        if (k.kind === 'towel') {
          p.hp = Math.min(p.maxHp, p.hp + 30);
          sound.play('heal');
          this.effects.push({ kind: 'text', x: p.x, y: p.y - 20, x2: 0, y2: 0, life: 1, max: 1, w: 0, text: '+30', color: '#5ee07a' });
        } else if (k.kind === 'magnet') {
          for (const g of this.gems) g.pull = true;
          sound.play('chest');
        } else {
          this.pendingBaskets++;
        }
      }
    }
    this.pickups = this.pickups.filter((k) => k.t >= 0);
  }

  updateParticles(dt: number) {
    for (const q of this.parts) {
      q.life -= dt;
      q.vy += q.grav * dt;
      const dr = Math.pow(q.drag, dt * 60);
      q.vx *= dr;
      q.vy *= dr;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const f of this.effects) {
      f.life -= dt;
      if (f.kind === 'iron' && f.life <= 0 && f.dmg !== undefined) {
        // impact
        const r = f.w;
        for (const e of this.grid.query(f.x, f.y, r + 16, this.tmp)) {
          if (!e.alive) continue;
          const dx = e.x - f.x,
            dy = e.y - f.y,
            d = Math.hypot(dx, dy) || 1;
          if (d < r + e.r) this.hurtEnemy(e, f.dmg, dx / d, dy / d, 220);
        }
        const big = f.x2 === 1;
        for (let i = 0; i < (big ? 70 : 18); i++) {
          const a = Math.random() * TAU,
            s = rand(40, 100);
          const rr = big ? rand(0.1, 1) * r : r * 0.5;
          this.particle(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * (big ? 1 : 0.8), Math.cos(a) * s, Math.sin(a) * s * 0.6 - 20, i % 2 ? '#ffffff' : '#dfe7f2', rand(2.5, big ? 6 : 4.5), big ? 1 : 0.7, 0.9, -30);
        }
        this.effects.push({ kind: 'ring', x: f.x, y: f.y, x2: 0, y2: 0, life: 0.35, max: 0.35, w: r, color: '#ffffff' });
        if (big) {
          this.effects.push({ kind: 'ring', x: f.x, y: f.y, x2: 0, y2: 0, life: 0.5, max: 0.5, w: r * 0.6, color: '#ffe14d' });
          this.effects.push({ kind: 'ring', x: f.x, y: f.y, x2: 0, y2: 0, life: 0.6, max: 0.6, w: r * 0.3, color: '#9fd3ff' });
        }
        this.shake = Math.max(this.shake, big ? 0.8 : 0.3);
        sound.play('boom');
        f.dmg = undefined;
      }
      if (f.kind === 'text') f.y -= dt * 22;
      if (f.kind === 'ray') {
        f.x = this.player.x;
        f.y = this.player.y;
        f.a! += dt * 1.8;
        this.beamHit(f.x, f.y, f.a!, 360, f.w, f.dmg!, f.uid, 0.18);
      }
    }
    this.effects = this.effects.filter((f) => f.life > 0);
  }

  updateBanners(dt: number) {
    for (const b of this.banners) b.t -= dt;
    this.banners = this.banners.filter((b) => b.t > 0);
  }

  // ------------------------------------------------------------------ render
  resize(cssW: number, cssH: number, dpr: number) {
    this.dpr = dpr;
    this.cw = Math.round(cssW * dpr);
    this.ch = Math.round(cssH * dpr);
    this.cv.width = this.cw;
    this.cv.height = this.ch;
    const short = Math.min(this.cw, this.ch);
    const long = Math.max(this.cw, this.ch);
    // ~300 world units on the short side (250 on phones), never more than ~620 on the long side
    const phone = short / dpr < 500;
    this.zoom = Math.max(short / (phone ? 250 : 300), long / 620);
  }

  render() {
    const g = this.cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const p = this.player;
    if (this.running || this.dead || this.won) {
      this.camX = p.x;
      this.camY = p.y;
    }
    const z = this.zoom;
    let sx = 0,
      sy = 0;
    if (this.shake > 0) {
      sx = rand(-1, 1) * this.shake * 4;
      sy = rand(-1, 1) * this.shake * 4;
    }
    const ox = this.cw / 2 - (this.camX + sx) * z;
    const oy = this.ch / 2 - (this.camY + sy) * z;
    const X = (wx: number) => Math.round(wx * z + ox);
    const Y = (wy: number) => Math.round(wy * z + oy);
    const vx0 = (0 - ox) / z,
      vy0 = (0 - oy) / z,
      vx1 = (this.cw - ox) / z,
      vy1 = (this.ch - oy) / z;

    g.fillStyle = this.stage.bg;
    g.fillRect(0, 0, this.cw, this.ch);

    // floor
    const tiles = this.lib.tiles[this.stage.tile];
    const T = 64;
    for (let ty = Math.floor(vy0 / T); ty <= Math.floor(vy1 / T); ty++)
      for (let tx = Math.floor(vx0 / T); tx <= Math.floor(vx1 / T); tx++) {
        const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
        const v = h % 7 === 0 ? 1 : h % 11 === 0 ? 2 : h % 13 === 0 ? 3 : 0;
        const x = X(tx * T),
          y = Y(ty * T);
        g.drawImage(tiles[v], x, y, X((tx + 1) * T) - x, Y((ty + 1) * T) - y);
      }

    // puddles
    for (const pd of this.puddles) {
      const a = Math.min(1, pd.life * 2, (pd.max - pd.life) * 6);
      g.globalAlpha = 0.55 * a;
      g.fillStyle = pd.evo ? '#9d6bff' : '#8e44c9';
      g.beginPath();
      g.ellipse(X(pd.x), Y(pd.y), pd.r * z, pd.r * z * 0.7, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 0.5 * a;
      g.fillStyle = pd.evo ? '#e2ccff' : '#c38bff';
      g.beginPath();
      g.ellipse(X(pd.x), Y(pd.y), pd.r * z * (0.6 + 0.08 * Math.sin(this.clock * 6)), pd.r * z * 0.4, 0, 0, TAU);
      g.fill();
      if (pd.evo) {
        g.globalAlpha = 0.8 * a;
        for (let i = 0; i < 6; i++) {
          const ang = i * 1.7 + pd.x;
          const fx = pd.x + Math.cos(ang) * pd.r * 0.7,
            fy = pd.y + Math.sin(ang) * pd.r * 0.45;
          g.fillStyle = '#f3e8ff';
          g.fillRect(X(fx) - z, Y(fy) - z, 2 * z, 2 * z);
          g.fillStyle = '#7a3fd1';
          g.fillRect(X(fx), Y(fy), z, z);
        }
      }
      g.globalAlpha = 1;
    }

    // props
    const props = this.world.query(vx0, vy0, vx1, vy1, this.propBuf);
    for (const pr of props) {
      let py = pr.y;
      if (pr.float !== undefined) py += Math.sin(this.clock * 1.5 + pr.float) * 3;
      if (pr.glow) {
        const gl = this.lib.glow[pr.glow];
        const s = Math.max(pr.img.width, pr.img.height) * 2.2 * (1 + 0.06 * Math.sin(this.clock * 3 + pr.x));
        g.globalCompositeOperation = 'lighter';
        g.drawImage(gl, X(pr.x + pr.img.width / 2 - s / 2), Y(pr.y + pr.img.height / 2 - s / 2), s * z, s * z);
        g.globalCompositeOperation = 'source-over';
      }
      if (pr.x + pr.img.width < vx0 || pr.x > vx1 || py + pr.img.height < vy0 || py > vy1) continue;
      if (pr.float !== undefined) g.globalAlpha = 0.75;
      g.drawImage(pr.img, X(pr.x), Y(py), Math.round(pr.img.width * z), Math.round(pr.img.height * z));
      g.globalAlpha = 1;
    }

    // gems & pickups
    for (const gm of this.gems) {
      if (gm.x < vx0 - 8 || gm.x > vx1 + 8 || gm.y < vy0 - 8 || gm.y > vy1 + 8) continue;
      const s = gm.v >= 25 ? this.lib.gems[2] : gm.v >= 5 ? this.lib.gems[1] : this.lib.gems[0];
      const k = gm.v >= 100 ? 1.6 : 1;
      this.blit(g, s.img, X(gm.x - (s.w * k) / 2), Y(gm.y - (s.h * k) / 2 + Math.sin(this.clock * 4 + gm.x) * 0.8), s.w * k, s.h * k);
    }
    for (const k of this.pickups) {
      const s = k.kind === 'towel' ? this.lib.towel : k.kind === 'magnet' ? this.lib.magnet : this.lib.basket;
      const bob = Math.sin(this.clock * 4) * 1.5;
      const gl = this.lib.glow[k.kind === 'basket' ? 'gold' : 'white'];
      g.globalCompositeOperation = 'lighter';
      g.drawImage(gl, X(k.x - 16), Y(k.y - 16), 32 * z, 32 * z);
      g.globalCompositeOperation = 'source-over';
      this.blit(g, s.img, X(k.x - s.w / 2), Y(k.y - s.h / 2 + bob), s.w, s.h);
    }

    // enemies: shadows then bodies (ground first, flyers on top)
    g.fillStyle = 'rgba(0,0,0,0.28)';
    for (const e of this.enemies) {
      if (e.x < vx0 - 40 || e.x > vx1 + 40 || e.y < vy0 - 40 || e.y > vy1 + 40) continue;
      const fl = ENEMIES[e.kind].flying ? 6 : 0;
      g.fillRect(X(e.x - e.r), Y(e.y + e.r * 0.8 + fl), Math.round(e.r * 2 * z), Math.round(Math.max(2, e.r * 0.5) * z));
    }
    for (let pass = 0; pass < 2; pass++)
      for (const e of this.enemies) {
        if (!!ENEMIES[e.kind].flying !== (pass === 1)) continue;
        if (e.x < vx0 - 40 || e.x > vx1 + 40 || e.y < vy0 - 40 || e.y > vy1 + 40) continue;
        this.drawEnemy(g, e, X, Y, z);
      }

    // player
    if (!this.dead || this.deadT < 0.3) {
      const frame = p.moving ? (Math.floor(p.animT) % 4 === 1 ? 1 : Math.floor(p.animT) % 4 === 3 ? 2 : 0) : 0;
      const s = this.lib.hero[frame];
      const bob = p.moving && frame === 0 ? -1 : 0;
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.ellipse(X(p.x), Y(p.y + 12), 8 * z, 2.5 * z, 0, 0, TAU);
      g.fill();
      const img = p.hurtT > 0 ? (p.face < 0 ? s.flipFlash : s.flash) : p.face < 0 ? s.flip : s.img;
      if (p.hurtT > 0) {
        g.drawImage(p.face < 0 ? s.flip : s.img, X(p.x - s.w / 2), Y(p.y - s.h / 2 + bob), Math.round(s.w * z), Math.round(s.h * z));
        g.globalAlpha = 0.6;
      }
      g.drawImage(img, X(p.x - s.w / 2), Y(p.y - s.h / 2 + bob), Math.round(s.w * z), Math.round(s.h * z));
      g.globalAlpha = 1;
      // hp bar
      const bw = 22;
      g.fillStyle = '#151526';
      g.fillRect(X(p.x - bw / 2) - 1, Y(p.y + 15) - 1, Math.round(bw * z) + 2, Math.round(2.5 * z) + 2);
      g.fillStyle = '#5a1a1f';
      g.fillRect(X(p.x - bw / 2), Y(p.y + 15), Math.round(bw * z), Math.round(2.5 * z));
      g.fillStyle = '#e8443a';
      g.fillRect(X(p.x - bw / 2), Y(p.y + 15), Math.round(bw * z * clamp(p.hp / p.maxHp, 0, 1)), Math.round(2.5 * z));
    }

    // foam fortress
    const foam = this.item('bubble');
    if (foam?.evo && !this.dead) {
      const R = 46 * this.areaMult;
      g.globalAlpha = 0.18 + 0.05 * Math.sin(this.clock * 4);
      g.fillStyle = '#bfe9ff';
      g.beginPath();
      g.arc(X(p.x), Y(p.y), R * z, 0, TAU);
      g.fill();
      g.globalAlpha = 0.85;
      const bs = this.lib.bubble;
      for (let i = 0; i < 18; i++) {
        const a = foam.angle * 0.8 + (i / 18) * TAU;
        const k = 0.7 + 0.3 * Math.sin(this.clock * 3 + i);
        this.blit(g, bs.img, X(p.x + Math.cos(a) * R - (bs.w * k) / 2), Y(p.y + Math.sin(a) * R - (bs.h * k) / 2), bs.w * k, bs.h * k);
      }
      g.globalAlpha = 1;
    }

    // orbiting sheets
    for (const o of this.owned) {
      if (o.def.id !== 'sheet' || o.active <= 0) continue;
      const AM = this.areaMult,
        NB = this.amountBonus;
      const rings: [number, number, number][] = o.evo
        ? [
            [6 + NB, 48 * AM, 1],
            [8 + NB, (84 + Math.sin(this.clock * 2) * 10) * AM, -0.8],
          ]
        : [[stat(o.def, 'amount', o.level) + NB, stat(o.def, 'radius', o.level) * AM, 1]];
      const s = this.lib.sheet;
      const k = o.evo ? 1.4 : 1;
      g.globalAlpha = Math.min(1, o.active * 3);
      for (const [n, rad, dir] of rings)
        for (let i = 0; i < n; i++) {
          const a = o.angle * dir + (i / n) * TAU;
          const wx = p.x + Math.cos(a) * rad,
            wy = p.y + Math.sin(a) * rad;
          if (o.evo) {
            g.globalCompositeOperation = 'lighter';
            g.drawImage(this.lib.glow.blue, X(wx - 10), Y(wy - 10), 20 * z, 20 * z);
            g.globalCompositeOperation = 'source-over';
          }
          this.blitRot(g, s.img, X(wx), Y(wy), s.w * z * k, s.h * z * k, a + Math.PI / 2);
        }
      g.globalAlpha = 1;
    }

    // shots
    for (const s of this.shots) {
      if (s.kind === 'pod') {
        const sp = this.lib.pods[s.variant];
        const k = s.push ? 1.7 : 1;
        if (s.push) {
          g.globalCompositeOperation = 'lighter';
          g.drawImage(this.lib.glow[['blue', 'green', 'orange'][s.variant]], X(s.x - 10), Y(s.y - 10), 20 * z, 20 * z);
          g.globalCompositeOperation = 'source-over';
        }
        this.blitRot(g, sp.img, X(s.x), Y(s.y), sp.w * z * k, sp.h * z * k, s.t * 12);
      } else if (s.kind === 'pin') {
        const sp = this.lib.pin;
        const k = s.variant ? 1.4 : 1;
        if (s.variant) {
          g.globalCompositeOperation = 'lighter';
          g.drawImage(this.lib.glow.gold, X(s.x - 9), Y(s.y - 9), 18 * z, 18 * z);
          g.globalCompositeOperation = 'source-over';
        }
        this.blitRot(g, sp.img, X(s.x), Y(s.y), sp.w * z * k, sp.h * z * k, s.t * 16);
      } else if (s.kind === 'bubble') {
        const sp = this.lib.bubble;
        const k = (0.8 + s.t * 0.5) * (s.area || 1);
        g.globalAlpha = Math.min(1, (s.life - s.t) * 4);
        this.blit(g, sp.img, X(s.x - (sp.w * k) / 2), Y(s.y - (sp.h * k) / 2), sp.w * k, sp.h * k);
        g.globalAlpha = 1;
      } else {
        const sp = this.lib.bottle;
        this.blitRot(g, sp.img, X(s.x), Y(s.y), sp.w * z, sp.h * z, s.t * 10);
      }
    }
    for (const h of this.hostiles) {
      const sp = this.lib.sockShot;
      this.blitRot(g, sp.img, X(h.x), Y(h.y), sp.w * z, sp.h * z, h.t * 8);
    }

    // effects
    for (const f of this.effects) {
      const k = f.life / f.max;
      if (f.kind === 'beam') {
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        g.strokeStyle = `rgba(120,230,255,${0.5 * k})`;
        g.lineWidth = f.w * z * (1.4 + (1 - k));
        g.beginPath();
        g.moveTo(X(f.x), Y(f.y));
        g.lineTo(X(f.x2), Y(f.y2));
        g.stroke();
        g.strokeStyle = `rgba(255,255,255,${k})`;
        g.lineWidth = f.w * z * 0.45 * k + 1;
        g.stroke();
        g.globalCompositeOperation = 'source-over';
      } else if (f.kind === 'ray') {
        const len = 360;
        const x2 = f.x + Math.cos(f.a!) * len,
          y2 = f.y + Math.sin(f.a!) * len;
        const fade = Math.min(1, k * 4, (1 - k) * 10);
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        g.strokeStyle = `rgba(255,225,120,${0.35 * fade})`;
        g.lineWidth = f.w * z * 1.6;
        g.beginPath();
        g.moveTo(X(f.x), Y(f.y - 3));
        g.lineTo(X(x2), Y(y2));
        g.stroke();
        g.strokeStyle = `rgba(140,235,255,${0.6 * fade})`;
        g.lineWidth = f.w * z;
        g.stroke();
        g.strokeStyle = `rgba(255,255,255,${fade})`;
        g.lineWidth = f.w * z * 0.45;
        g.stroke();
        g.globalCompositeOperation = 'source-over';
        if (Math.random() < 0.5) {
          const t = Math.random() * len;
          this.particle(f.x + Math.cos(f.a!) * t, f.y + Math.sin(f.a!) * t, rand(-20, 20), rand(-20, 20), '#ffffff', 2, 0.3);
        }
      } else if (f.kind === 'bolt' && f.pts) {
        g.globalCompositeOperation = 'lighter';
        const evo = f.x2 === 1;
        for (const [col, w] of (evo
          ? [
              ['rgba(90,140,255,0.7)', 7],
              ['rgba(200,235,255,1)', 2.5],
            ]
          : [
              ['rgba(120,180,255,0.6)', 3.5],
              ['rgba(255,240,140,1)', 1.4],
            ]) as [string, number][]) {
          g.strokeStyle = col;
          g.lineWidth = w * z * 0.5 * (0.5 + k);
          g.beginPath();
          for (let i = 0; i < f.pts.length - 2; i += 2) {
            const ax = f.pts[i],
              ay = f.pts[i + 1],
              bx = f.pts[i + 2],
              by = f.pts[i + 3];
            g.moveTo(X(ax), Y(ay));
            for (let s = 1; s <= 4; s++) {
              const t = s / 4;
              const j = s < 4 ? rand(-5, 5) : 0;
              g.lineTo(X(ax + (bx - ax) * t + j), Y(ay + (by - ay) * t + j));
            }
          }
          g.stroke();
        }
        g.globalCompositeOperation = 'source-over';
      } else if (f.kind === 'ring') {
        g.strokeStyle = f.color || '#fff';
        g.globalAlpha = k;
        g.lineWidth = 2 * z * k + 1;
        g.beginPath();
        g.ellipse(X(f.x), Y(f.y), f.w * z * (1.1 - k * 0.4), f.w * z * 0.7 * (1.1 - k * 0.4), 0, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      } else if (f.kind === 'iron') {
        const s = this.lib.iron;
        const h = k * 60;
        const big = f.x2 === 1 ? 3 : 1;
        g.globalAlpha = 0.35;
        g.fillStyle = '#000';
        g.beginPath();
        g.ellipse(X(f.x), Y(f.y + 10), f.w * z * 0.5 * (1 - k * 0.5), f.w * z * 0.25, 0, 0, TAU);
        g.fill();
        g.globalAlpha = 1;
        this.blit(g, s.img, X(f.x - s.w * big), Y(f.y - s.h * big - h * big), s.w * 2 * big, s.h * 2 * big);
      }
    }
    for (const q of this.parts) {
      g.globalAlpha = Math.min(1, (q.life / q.max) * 1.5);
      g.fillStyle = q.color;
      const sz = Math.max(1, Math.round(q.size * z * (0.5 + 0.5 * (q.life / q.max))));
      g.fillRect(X(q.x) - (sz >> 1), Y(q.y) - (sz >> 1), sz, sz);
    }
    g.globalAlpha = 1;
    const u = this.ui();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const f of this.effects) {
      if (f.kind !== 'text') continue;
      g.globalAlpha = Math.min(1, (f.life / f.max) * 2);
      g.font = `${Math.round(u * 7)}px "Press Start 2P", monospace`;
      g.fillStyle = '#151526';
      g.fillText(f.text!, X(f.x) + Math.round(u), Y(f.y) + Math.round(u));
      g.fillStyle = f.color!;
      g.fillText(f.text!, X(f.x), Y(f.y));
    }
    g.globalAlpha = 1;

    if (this.running || this.dead || this.won) this.drawHud(g);
  }

  blit(g: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
    g.drawImage(img, x, y, Math.round(w * this.zoom), Math.round(h * this.zoom));
  }

  blitRot(g: CanvasRenderingContext2D, img: HTMLCanvasElement, cx: number, cy: number, w: number, h: number, a: number) {
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }

  drawEnemy(g: CanvasRenderingContext2D, e: Enemy, X: (n: number) => number, Y: (n: number) => number, z: number) {
    let s: Sprite;
    let sxk = 1,
      syk = 1,
      yo = 0,
      alpha = 1;
    switch (e.kind) {
      case 'sock': {
        s = this.lib.socks[e.variant];
        const h = Math.abs(Math.sin(e.t * 7));
        yo = -h * 3;
        syk = 0.85 + h * 0.2;
        sxk = 1.1 - h * 0.15;
        break;
      }
      case 'undie':
        s = this.lib.undie[Math.floor(e.t * 8) % 2];
        yo = -6 + Math.sin(e.t * 5) * 2;
        break;
      case 'tee':
        s = this.lib.tee;
        yo = -6 + Math.sin(e.t * 2.5) * 2.5;
        alpha = 0.88;
        g.globalCompositeOperation = 'lighter';
        g.drawImage(this.lib.glow.green, X(e.x - 16), Y(e.y - 14 + yo), Math.round(32 * z), Math.round(32 * z));
        g.globalCompositeOperation = 'source-over';
        break;
      case 'pants':
        s = this.lib.pants[Math.floor(e.t * 4) % 2];
        yo = -3;
        break;
      case 'lint':
        s = this.lib.lint;
        sxk = e.scale * (1 + Math.sin(e.t * 5) * 0.06);
        syk = e.scale * (1 - Math.sin(e.t * 5) * 0.06);
        break;
      case 'hoodie':
        s = this.lib.hoodie;
        if (e.state === 1) {
          sxk = 1.1;
          syk = 0.92;
        }
        yo = -4;
        break;
      default:
        s = this.lib.boss[Math.floor(e.t * 3) % 2];
        yo = -16;
        sxk = syk = 1.6 * (e.hp < e.maxHp * 0.5 ? 1 + Math.sin(e.t * 10) * 0.02 : 1);
    }
    const flip = e.face < 0;
    const img = e.flash > 0 ? (flip ? s.flipFlash : s.flash) : flip ? s.flip : s.img;
    const w = s.w * sxk,
      h = s.h * syk;
    g.globalAlpha = alpha;
    g.drawImage(img, X(e.x - w / 2), Y(e.y - h / 2 + yo), Math.round(w * z), Math.round(h * z));
    g.globalAlpha = 1;
    if (e.kind === 'hoodie') {
      const bw = 26;
      g.fillStyle = '#151526';
      g.fillRect(X(e.x - bw / 2), Y(e.y - 18), Math.round(bw * z), Math.round(2 * z));
      g.fillStyle = '#c38bff';
      g.fillRect(X(e.x - bw / 2), Y(e.y - 18), Math.round(bw * z * clamp(e.hp / e.maxHp, 0, 1)), Math.round(2 * z));
    }
  }

  /** UI unit in device pixels. */
  ui() {
    const css = Math.min(this.cw, this.ch) / this.dpr;
    return clamp(css / 360, 1, 1.7) * this.dpr;
  }

  drawHud(g: CanvasRenderingContext2D) {
    const u = this.ui();
    const d = this.dpr;
    const top = this.safe.t * d,
      left = this.safe.l * d + 6 * u,
      right = this.cw - this.safe.r * d - 6 * u;
    const font = (n: number) => `${Math.round(n * u)}px "Press Start 2P", monospace`;
    const shadowText = (t: string, x: number, y: number, col: string) => {
      g.fillStyle = '#0b0b14';
      g.fillText(t, x + Math.max(1, Math.round(u)), y + Math.max(1, Math.round(u)));
      g.fillStyle = col;
      g.fillText(t, x, y);
    };

    // XP bar
    const bh = Math.round(11 * u);
    g.fillStyle = '#0b0b14';
    g.fillRect(0, top, this.cw, bh + 2 * u);
    g.fillStyle = '#16244d';
    g.fillRect(left - 4 * u, top + u, right - left + 8 * u, bh);
    g.fillStyle = '#3fb6ff';
    g.fillRect(left - 4 * u, top + u, (right - left + 8 * u) * clamp(this.xp / this.xpNext, 0, 1), bh);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(left - 4 * u, top + u, (right - left + 8 * u) * clamp(this.xp / this.xpNext, 0, 1), Math.round(2 * u));
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.font = font(7);
    shadowText(`LV ${this.level}`, right, top + u + bh / 2 + u * 0.5, '#ffffff');

    // timer
    const y1 = top + bh + 18 * u;
    g.textAlign = 'center';
    g.font = font(14);
    const t = Math.floor(this.time);
    const tt = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    shadowText(tt, this.cw / 2, y1, this.time >= RUN_LENGTH ? '#ff7070' : '#ffffff');

    // kills
    g.textAlign = 'right';
    g.font = font(8);
    const kt = this.kills.toLocaleString('en-US');
    shadowText(kt, right, y1, '#ffffff');
    const kw = g.measureText(kt).width;
    const isz = Math.round(11 * u);
    g.drawImage(this.lib.icons.skull, right - kw - isz - 4 * u, y1 - isz / 2, isz, isz);

    // inventory
    const sz = Math.round(15 * u);
    let ix = left,
      iy = top + bh + 8 * u;
    const weapons = this.owned.filter((o) => o.def.kind === 'weapon');
    const passives = this.owned.filter((o) => o.def.kind === 'passive');
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    for (const row of [weapons, passives]) {
      ix = left;
      for (const o of row) {
        g.fillStyle = 'rgba(11,11,20,0.75)';
        g.fillRect(ix, iy, sz, sz);
        g.strokeStyle = o.evo ? '#ffd23f' : o.def.kind === 'weapon' ? '#3fb6ff' : '#f7c948';
        g.lineWidth = Math.max(1, u * (o.evo ? 1.6 : 0.8));
        g.strokeRect(ix + 0.5, iy + 0.5, sz - 1, sz - 1);
        g.drawImage(this.lib.icons[o.evo ? o.def.icon + '_evo' : o.def.icon], ix + u, iy + u, sz - 2 * u, sz - 2 * u);
        g.font = font(5);
        shadowText(o.evo ? '★' : String(o.level), ix + sz - u, iy + sz - u, o.level >= maxLevel(o.def) ? '#ffe14d' : '#ffffff');
        ix += sz + 3 * u;
      }
      if (row.length) iy += sz + 3 * u;
    }

    // boss bar
    g.textBaseline = 'middle';
    if (this.boss && this.boss.alive) {
      const bw = Math.min(this.cw * 0.7, 320 * u),
        bx = this.cw / 2 - bw / 2,
        by = y1 + 18 * u;
      g.fillStyle = '#0b0b14';
      g.fillRect(bx - 2 * u, by - 2 * u, bw + 4 * u, 10 * u);
      g.fillStyle = '#5a1a1f';
      g.fillRect(bx, by, bw, 6 * u);
      g.fillStyle = '#ff4f5e';
      g.fillRect(bx, by, bw * clamp(this.boss.hp / this.boss.maxHp, 0, 1), 6 * u);
      g.textAlign = 'center';
      g.font = font(6);
      shadowText('THE LAUNDRY MOUNTAIN', this.cw / 2, by + 15 * u, '#ffb0b8');
    }

    // banners
    let by = this.ch * 0.3;
    g.textAlign = 'center';
    for (const b of this.banners) {
      g.globalAlpha = Math.min(1, b.t * 2, (3 - b.t) * 4);
      let fs = 11;
      g.font = font(fs);
      while (g.measureText(b.text).width > this.cw * 0.92 && fs > 5) g.font = font(--fs);
      shadowText(b.text, this.cw / 2, by, b.color);
      by += 22 * u;
    }
    g.globalAlpha = 1;

    // hint
    if (this.hint > 0 && this.time < 6) {
      g.globalAlpha = Math.min(1, this.hint);
      g.font = font(7);
      const msg = this.input.usedTouch || matchMedia('(pointer: coarse)').matches ? 'DRAG ANYWHERE TO MOVE' : 'MOVE: WASD / ARROW KEYS';
      shadowText(msg, this.cw / 2, this.ch * 0.72, '#ffffff');
      g.font = font(5);
      shadowText('WEAPONS FIRE AUTOMATICALLY', this.cw / 2, this.ch * 0.72 + 14 * u, '#c7ccd6');
      g.globalAlpha = 1;
    }

    // joystick
    const inp = this.input;
    if (inp.stickActive && !this.frozen) {
      const bx = inp.baseX * d,
        byy = inp.baseY * d,
        kx = inp.knobX * d,
        ky = inp.knobY * d;
      g.globalAlpha = 0.35;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(bx, byy, inp.stickRadius * d, 0, TAU);
      g.fill();
      g.globalAlpha = 0.7;
      g.fillStyle = '#1F3A93';
      g.beginPath();
      g.arc(kx, ky, inp.stickRadius * d * 0.45, 0, TAU);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2 * d;
      g.stroke();
      g.globalAlpha = 1;
    }
  }
}
