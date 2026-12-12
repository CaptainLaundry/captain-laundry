// Game rules: routes, enemies, towers, status effects and waves. Positions are in tiles.

import { ABILITIES, BOSS_TOKEN, ENEMIES, EnemyDef, EnemyType, sellValue, TINFO, TokenId, TowerType, V, Variant, VKey } from './data';
import { MapDef, RouteDef } from './maps';
import { buildWave, hpScale, Mutator, Spawn, WaveDef, weatherFor } from './waves';

export class Route {
  pts: { x: number; y: number }[];
  cum: number[] = [0];
  len = 0;
  speed: number[];
  flying: boolean;
  constructor(def: RouteDef) {
    this.pts = def.pts.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
    for (let i = 1; i < this.pts.length; i++) {
      this.len += Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].y - this.pts[i - 1].y);
      this.cum.push(this.len);
    }
    this.speed = def.speed ?? this.pts.map(() => 1);
    this.flying = !!def.flying;
  }
  seg(d: number) {
    let i = 0;
    while (i < this.cum.length - 2 && d > this.cum[i + 1]) i++;
    return i;
  }
  at(d: number) {
    d = Math.max(0, Math.min(this.len, d));
    const i = this.seg(d);
    const a = this.pts[i],
      b = this.pts[i + 1];
    const sl = this.cum[i + 1] - this.cum[i] || 1;
    const t = (d - this.cum[i]) / sl;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / sl, dy: (b.y - a.y) / sl, seg: i };
  }
  /** Distance along the route closest to a point. */
  nearest(x: number, y: number) {
    let best = 0,
      bd = 1e9;
    for (let d = 0; d <= this.len; d += 0.25) {
      const p = this.at(d);
      const dd = Math.hypot(p.x - x, p.y - y);
      if (dd < bd) {
        bd = dd;
        best = d;
      }
    }
    return best;
  }
}

export interface Enemy {
  id: number;
  type: EnemyType;
  def: EnemyDef;
  route: Route;
  routeKey: string;
  d: number;
  x: number;
  y: number;
  face: 1 | -1;
  hp: number;
  maxHp: number;
  speed: number;
  elite: boolean;
  mini: boolean;
  queen: boolean;
  boss: boolean;
  flying: boolean;
  stain: boolean;
  reward: number;
  lives: number;
  r: number;
  armor: number;
  soapRes: number;
  wet: number;
  scorch: number;
  scorchDps: number;
  scorchTick: number;
  fastScorch: number;
  bleach: number;
  bleachLvl: number;
  bleachSrc: Tower | null;
  fluffy: number;
  stun: number;
  stunImm: number;
  root: number;
  push: number;
  silence: number;
  shield: number;
  shieldT: number;
  slow: number;
  slowSrc: Tower | null;
  slick: number;
  hop: number;
  castT: number;
  abilityT: number;
  anim: number;
  flash: number;
  dead: boolean;
  leaked: boolean;
  lastHit: Tower | null;
  benched: boolean;
}

export interface Pad {
  i: number;
  x: number;
  y: number;
  kind: 'pad' | 'girder' | 'fountain' | 'table';
  tower: Tower | null;
  splat: number;
}

export interface Tower {
  id: number;
  type: TowerType;
  v: Variant;
  pad: Pad;
  x: number;
  y: number;
  cd: number;
  spent: number;
  clean: number;
  face: 1 | -1;
  aim: number;
  fire: number;
  disabled: number;
  shots: number;
  beam: Enemy | null;
  beamT: number;
  clingT: number;
  cloudD: number;
  cloudDir: number;
  cloudLo: number;
  cloudHi: number;
  cloudRoute: Route | null;
  bonus: number;
  built: number;
}

export interface Shot {
  kind: 'bolt' | 'drop' | 'lob' | 'pod' | 'splat';
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  target: Enemy | null;
  speed: number;
  t: number;
  dur: number;
  src: Tower | null;
  v: Variant | null;
  /** For lobs: what lands. */
  land?: 'foam' | 'puddle' | 'mist' | 'pod' | 'splat';
  victim?: Tower | null;
  col: string;
}

export interface Area {
  kind: 'puddle' | 'foam' | 'mist' | 'storm' | 'slick';
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  slow: number;
  dps: number;
  fluffy: boolean;
  ground: boolean;
  bleachLvl: number;
  src: Tower | null;
  strikeT: number;
  dmg: number;
}

export interface Fx {
  k: 'jet' | 'bolt' | 'cone' | 'ring' | 'pop' | 'text' | 'p' | 'slam' | 'flash';
  x: number;
  y: number;
  x1?: number;
  y1?: number;
  pts?: { x: number; y: number }[];
  ang?: number;
  spread?: number;
  r?: number;
  t: number;
  dur: number;
  col: string;
  s?: string;
  vx?: number;
  vy?: number;
  size?: number;
  w?: number;
}

export interface Events {
  sfx(name: string): void;
  token(id: TokenId, x: number, y: number): void;
  bossDown(type: EnemyType, mini: boolean): void;
  waveClear(wave: number, bonus: number): void;
  lose(): void;
  shake(n: number): void;
}

export type Junction = 'split' | 'up' | 'down';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
};

export class World {
  routes: Record<string, Route> = {};
  enemies: Enemy[] = [];
  towers: Tower[] = [];
  pads: Pad[];
  shots: Shot[] = [];
  areas: Area[] = [];
  fx: Fx[] = [];
  suds: number;
  lives = 20;
  maxLives = 20;
  wave = 0;
  maxWave: number;
  def: WaveDef | null = null;
  waveT = 0;
  spawnIdx = 0;
  inWave = false;
  spillT = -1;
  junction: Junction = 'split';
  private flip = false;
  blocked = false;
  weather: 'sun' | 'rain' | null = null;
  mutators: Mutator[] = [];
  captain: { x: number; y: number; tx: number; ty: number; anim: number; cast: number; face: 1 | -1; spin: number };
  cd = { splash: 0, pod: 0 };
  t = 0;
  ids = 1;
  kills = 0;
  leaked = 0;
  god = false;
  over = false;
  won = false;
  queenT = 0;
  queenIdx = 0;
  hasToken: (id: TokenId) => boolean = () => false;

  constructor(
    public map: MapDef,
    public endless: boolean,
    public ev: Events,
  ) {
    for (const [k, r] of Object.entries(map.routes)) this.routes[k] = new Route(r);
    this.pads = map.pads.map((p, i) => ({ i, x: p.x, y: p.y, kind: p.kind ?? 'pad', tower: null, splat: 0 }));
    this.suds = endless ? map.startSuds + 400 : map.startSuds;
    this.maxWave = endless ? Infinity : 20;
    const [cx, cy] = map.captain;
    this.captain = { x: cx + 0.5, y: cy + 0.5, tx: cx + 0.5, ty: cy + 0.5, anim: 0, cast: 0, face: 1, spin: 0 };
    if (map.theme === 'yard') this.weather = weatherFor(1);
  }

  // ====================================================================== waves
  get spawning() {
    return !!this.def && this.spawnIdx < this.def.spawns.length;
  }

  startWave() {
    if (this.inWave || this.over || this.wave >= this.maxWave) return false;
    this.wave++;
    this.def = buildWave(this.map.id, this.map.boss, this.wave, this.endless);
    this.mutators = this.def.mutators;
    this.waveT = 0;
    this.spawnIdx = 0;
    this.inWave = true;
    this.spillT = this.def.spill ? 5 : -1;
    if (this.map.theme === 'yard') this.weather = weatherFor(this.wave);
    this.ev.sfx(this.def.boss ? 'bosswave' : 'wave');
    return true;
  }

  private groundRoute(): string {
    const g = this.map.ground;
    if (g.length === 1) return g[0];
    if (this.map.theme === 'mall') return this.blocked ? 'long' : 'short';
    if (this.junction === 'up') return 'up';
    if (this.junction === 'down') return 'down';
    this.flip = !this.flip;
    return this.flip ? 'up' : 'down';
  }

  spawn(s: Spawn, routeKey?: string, d = 0): Enemy {
    const def = ENEMIES[s.type];
    const key = routeKey ?? (def.flying ? this.map.fly : this.groundRoute());
    const route = this.routes[key];
    const heavy = this.mutators.includes('heavy');
    const hp = def.hp * s.hp * (s.elite ? (s.type === 'blob' ? 2 : s.type === 'demon' ? 2 : 3) : 1) * (heavy ? 1.2 : 1);
    const scale = s.elite ? 1.35 : s.mini ? 0.6 : 1;
    const e: Enemy = {
      id: this.ids++,
      type: s.type,
      def,
      route,
      routeKey: key,
      d,
      x: 0,
      y: 0,
      face: 1,
      hp,
      maxHp: hp,
      speed: def.speed * (s.mini ? 1.5 : 1) * rnd(0.95, 1.05),
      elite: !!s.elite,
      mini: !!s.mini,
      queen: !!s.queen,
      boss: !!def.boss && !s.mini,
      flying: !!def.flying,
      stain: !!def.stain,
      reward: Math.round(def.reward * (s.elite ? 4 : s.mini ? 0.35 : 1) * (this.endless ? 1 + this.wave * 0.02 : 1)),
      lives: s.elite || s.mini ? 5 : def.lives,
      r: def.r * scale,
      armor: (def.armor ?? 0) + (heavy ? 0.2 : 0),
      soapRes: def.soapRes ?? 0,
      wet: 0,
      scorch: 0,
      scorchDps: 0,
      scorchTick: 0,
      fastScorch: 0,
      bleach: 0,
      bleachLvl: 0,
      bleachSrc: null,
      fluffy: 0,
      stun: 0,
      stunImm: 0,
      root: 0,
      push: 1.5,
      silence: 0,
      shield: 0,
      shieldT: 0,
      slow: 0,
      slowSrc: null,
      slick: 0,
      hop: 0,
      castT: rnd(3, 6),
      abilityT: rnd(3, 5),
      anim: Math.random() * 10,
      flash: 0,
      dead: false,
      leaked: false,
      lastHit: null,
      benched: false,
    };
    const p = route.at(d);
    e.x = p.x;
    e.y = p.y;
    this.enemies.push(e);
    if (e.boss && !e.queen) this.ev.sfx('roar');
    return e;
  }

  // ====================================================================== economy
  vCost(k: VKey) {
    return V[k].cost;
  }

  build(pad: Pad, type: TowerType): Tower | null {
    const v = V[TINFO[type].t1];
    if (pad.tower || pad.kind === 'table' || pad.splat > 0 || this.suds < v.cost) return null;
    this.suds -= v.cost;
    const tw: Tower = {
      id: this.ids++,
      type,
      v,
      pad,
      x: pad.x + 0.5,
      y: pad.y + 0.5,
      cd: 0.3,
      spent: v.cost,
      clean: 0,
      face: 1,
      aim: 0,
      fire: 0,
      disabled: 0,
      shots: 0,
      beam: null,
      beamT: 0,
      clingT: 6,
      cloudD: 0,
      cloudDir: 1,
      cloudLo: 0,
      cloudHi: 0,
      cloudRoute: null,
      bonus: pad.kind === 'girder' ? 1 : 0,
      built: this.t,
    };
    pad.tower = tw;
    this.towers.push(tw);
    this.burst(tw.x, tw.y, '#ffffff', 10);
    this.ev.sfx('build');
    return tw;
  }

  upgradeOptions(tw: Tower): { k: VKey; ok: boolean; why: string }[] {
    const info = TINFO[tw.type];
    if (tw.v.tier === 1) return [{ k: info.t2, ok: this.suds >= V[info.t2].cost, why: this.suds >= V[info.t2].cost ? '' : 'NEED SUDS' }];
    if (tw.v.tier === 2)
      return [info.a, info.b].map((k) => {
        const v = V[k];
        if (v.clean && tw.clean < v.clean) return { k, ok: false, why: `CLEAN ${tw.clean}/${v.clean}` };
        if (v.token && !this.hasToken(v.token)) return { k, ok: false, why: 'NEED TOKEN' };
        if (this.suds < v.cost) return { k, ok: false, why: 'NEED SUDS' };
        return { k, ok: true, why: '' };
      });
    return [];
  }

  upgrade(tw: Tower, k: VKey) {
    const opt = this.upgradeOptions(tw).find((o) => o.k === k);
    if (!opt || !opt.ok) return false;
    const v = V[k];
    this.suds -= v.cost;
    tw.spent += v.cost;
    tw.v = v;
    tw.cd = Math.min(tw.cd, 0.4);
    tw.beam = null;
    tw.beamT = 0;
    if (k === 'soft3b') this.setupCloud(tw);
    this.burst(tw.x, tw.y, v.tier === 3 ? '#ffe066' : '#d6f1ff', 18);
    this.fx.push({ k: 'ring', x: tw.x, y: tw.y, r: 1.2, t: 0, dur: 0.5, col: '#ffe066' });
    this.ev.sfx(v.tier === 3 ? 'evolve' : 'upgrade');
    return true;
  }

  sell(tw: Tower) {
    this.suds += sellValue(tw.spent);
    tw.pad.tower = null;
    this.towers = this.towers.filter((t) => t !== tw);
    for (const a of this.areas) if (a.src === tw) a.src = null;
    for (const e of this.enemies) {
      if (e.bleachSrc === tw) e.bleachSrc = null;
      if (e.lastHit === tw) e.lastHit = null;
    }
    this.burst(tw.x, tw.y, '#ffe066', 10);
    this.ev.sfx('sell');
  }

  foldTable(pad: Pad) {
    if (pad.kind !== 'table' || this.suds < 40) return false;
    this.suds -= 40;
    pad.kind = 'pad';
    this.burst(pad.x + 0.5, pad.y + 0.5, '#ddb071', 12);
    this.ev.sfx('build');
    return true;
  }

  blockShortcut() {
    if (this.blocked || this.suds < 100 || !this.map.block) return false;
    this.suds -= 100;
    this.blocked = true;
    for (const e of this.enemies) if (e.routeKey === 'short' && e.d < 7.5) this.reroute(e, 'long');
    const [bx, by] = this.map.block;
    this.burst(bx + 0.5, by + 0.5, '#ffe066', 14);
    this.ev.sfx('build');
    return true;
  }

  private reroute(e: Enemy, key: string) {
    e.routeKey = key;
    e.route = this.routes[key];
  }

  toggleJunction() {
    if (this.inWave || !this.map.junction) return false;
    this.junction = this.junction === 'split' ? 'up' : this.junction === 'up' ? 'down' : 'split';
    this.ev.sfx('switch');
    return true;
  }

  // ====================================================================== captain
  castSplash(x: number, y: number) {
    if (this.cd.splash > 0) return false;
    const A = ABILITIES.splash;
    this.cd.splash = A.cd;
    const c = this.captain;
    c.tx = x;
    c.ty = y;
    c.spin = 0.6;
    c.face = x < c.x ? -1 : 1;
    const press = this.mutators.includes('press');
    for (const e of this.enemies) {
      if (e.dead || Math.hypot(e.x - x, e.y - y) > A.r + e.r) continue;
      this.hit(e, A.dmg, null, 'captain');
      this.setWet(e, A.wet);
      if (!press) e.d = Math.max(0, e.d - (e.boss ? 0.4 : e.elite || e.mini ? 1.5 : A.knock));
    }
    this.fx.push({ k: 'ring', x, y, r: A.r, t: 0, dur: 0.6, col: '#8acdf2', w: 3 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.fx.push({ k: 'p', x, y, vx: Math.cos(a) * 3.5, vy: Math.sin(a) * 3.5, t: 0, dur: 0.6, col: i % 2 ? '#d6f1ff' : '#4ea4e0', size: 2 });
    }
    this.ev.sfx('splash');
    this.ev.shake(4);
    return true;
  }

  castPod(x: number, y: number) {
    if (this.cd.pod > 0) return false;
    this.cd.pod = ABILITIES.pod.cd;
    const c = this.captain;
    c.cast = 0.4;
    c.face = x < c.x ? -1 : 1;
    this.shots.push({ kind: 'pod', x: c.x, y: c.y - 0.5, sx: c.x, sy: c.y - 0.5, tx: x, ty: y, target: null, speed: 0, t: 0, dur: 0.65, src: null, v: null, land: 'pod', col: '#5d86e8' });
    this.ev.sfx('throw');
    return true;
  }

  // ====================================================================== effects helpers
  burst(x: number, y: number, col: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        s = rnd(0.8, 2.6);
      this.fx.push({ k: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, t: 0, dur: rnd(0.3, 0.6), col, size: Math.random() < 0.5 ? 1 : 2 });
    }
  }

  text(x: number, y: number, s: string, col: string) {
    this.fx.push({ k: 'text', x, y, s, col, t: 0, dur: 0.9 });
  }

  setWet(e: Enemy, t: number) {
    if (e.type === 'grease' && !e.mini) return;
    if (e.type === 'grease') t *= 0.5;
    if (this.weather === 'sun') t *= 0.5;
    e.wet = Math.max(e.wet, t);
  }

  private slowed(e: Enemy) {
    return e.slow > 0.01 || e.root > 0;
  }

  /** Damage with resistances, armour, statuses and kill credit. Returns damage dealt. */
  hit(e: Enemy, dmg: number, src: Tower | null, family: TowerType | 'captain', o: { ignoreArmor?: boolean; ignoreResist?: boolean; quiet?: boolean } = {}) {
    if (e.dead) return 0;
    let m = 1;
    if (e.fluffy > 0) m *= 1.15;
    if (e.bleach > 0 && e.stain) m *= 1 + (e.bleachLvl >= 3 ? 1 : e.bleachLvl >= 2 ? 0.5 : 0.25);
    if (family === 'soap' && !o.ignoreResist) m *= 1 - e.soapRes;
    if (!o.ignoreArmor) {
      const armor = Math.max(0, e.armor - (e.bleach > 0 && e.bleachLvl >= 2 ? 0.2 : 0));
      m *= 1 - armor;
    }
    if (family === 'steam' && this.weather) m *= this.weather === 'sun' ? 1.25 : 0.75;
    if (e.benched) m *= 0.5;
    if (e.type === 'mud') {
      if (family === 'steam') e.armor = Math.min(0.7, e.armor + 0.02);
      if (family === 'soap') e.armor = Math.max(0.1, e.armor - 0.015);
    }
    let d = dmg * m;
    if (e.shield > 0) {
      const a = Math.min(e.shield, d);
      e.shield -= a;
      d -= a;
      if (e.shield <= 0) {
        e.shieldT = 0;
        this.fx.push({ k: 'ring', x: e.x, y: e.y, r: e.r + 0.3, t: 0, dur: 0.3, col: '#d6f1ff' });
        this.ev.sfx('shieldpop');
      }
    }
    e.hp -= d;
    e.flash = 0.08;
    if (src) e.lastHit = src;
    if (e.hp <= 0) this.kill(e);
    return d;
  }

  private kill(e: Enemy) {
    if (e.dead) return;
    e.dead = true;
    this.kills++;
    const pay = Math.round(e.reward * (this.def?.pay ?? 1));
    this.suds += pay;
    this.text(e.x, e.y - 0.4, `+${pay}`, '#ffe066');
    const k = e.lastHit;
    if (k && k.type !== 'bleach' && k.type !== 'soft') k.clean++;
    if (e.bleachSrc && e.bleach > 0 && e.stain && e.bleachSrc.type === 'bleach') e.bleachSrc.clean++;
    if (e.slowSrc && this.slowed(e) && e.slowSrc.type === 'soft') e.slowSrc.clean++;
    this.burst(e.x, e.y, e.stain ? '#dfdcea' : '#ffffff', e.boss ? 40 : 8);
    this.fx.push({ k: 'pop', x: e.x, y: e.y, t: 0, dur: 0.35, col: '#ffffff', size: e.r });
    this.ev.sfx(e.boss ? 'bossdie' : e.type === 'sock' ? 'popsm' : 'pop');
    if (e.type === 'golem') {
      for (let i = 0; i < 3; i++) {
        const b = this.spawn({ t: 0, type: 'blob', hp: hpScale(this.map.id, Math.max(1, this.wave), this.endless), elite: e.elite }, e.routeKey, Math.max(0, e.d - 0.35 + i * 0.35));
        b.stun = 0.3;
      }
      this.ev.sfx('split');
    }
    let tok: TokenId | undefined;
    if (e.elite && e.type === 'golem') tok = 'foam';
    if (e.elite && e.type === 'demon') tok = 'lavender';
    if (e.boss) tok = BOSS_TOKEN[e.type];
    if (tok) this.ev.token(tok, e.x, e.y);
    if (e.boss || e.mini) {
      this.ev.bossDown(e.type, e.mini);
      this.ev.shake(e.boss ? 10 : 5);
    }
  }

  private leak(e: Enemy) {
    e.dead = true;
    e.leaked = true;
    this.leaked++;
    if (!this.god) this.lives = Math.max(0, this.lives - e.lives);
    this.ev.sfx('leak');
    this.ev.shake(3);
    if (this.lives <= 0 && !this.over) {
      this.over = true;
      this.ev.lose();
    }
  }

  // ====================================================================== update
  update(dt: number) {
    if (this.over) return;
    this.t += dt;
    this.cd.splash = Math.max(0, this.cd.splash - dt);
    this.cd.pod = Math.max(0, this.cd.pod - dt);
    this.updCaptain(dt);
    this.updSpawns(dt);
    this.updQueen(dt);
    this.applyAreas(dt);
    this.updEnemies(dt);
    for (const tw of this.towers) this.updTower(tw, dt);
    this.updShots(dt);
    for (const p of this.pads) p.splat = Math.max(0, p.splat - dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.updFx(dt);
    if (this.inWave && !this.spawning && this.spillT < 0 && this.enemies.length === 0 && !this.over) {
      this.inWave = false;
      const bonus = 20 + 4 * this.wave;
      this.suds += bonus;
      this.ev.waveClear(this.wave, bonus);
      if (this.wave >= this.maxWave) this.won = true;
    }
  }

  private updCaptain(dt: number) {
    const c = this.captain;
    c.anim += dt;
    c.cast = Math.max(0, c.cast - dt);
    c.spin = Math.max(0, c.spin - dt);
    const dx = c.tx - c.x,
      dy = c.ty - c.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.05) {
      const s = Math.min(d, (c.spin > 0 ? 14 : 3) * dt);
      c.x += (dx / d) * s;
      c.y += (dy / d) * s;
      if (Math.abs(dx) > 0.1) c.face = dx < 0 ? -1 : 1;
    }
  }

  private updSpawns(dt: number) {
    if (!this.def) return;
    this.waveT += dt;
    while (this.spawnIdx < this.def.spawns.length && this.def.spawns[this.spawnIdx].t <= this.waveT) this.spawn(this.def.spawns[this.spawnIdx++]);
    if (this.spillT >= 0) {
      this.spillT -= dt;
      if (this.spillT < 0) {
        const hp = hpScale(this.map.id, this.wave, this.endless);
        for (const s of this.map.spills ?? []) {
          for (let i = 0; i < 3; i++) this.spawn({ t: 0, type: 'blob', hp }, s.route, s.at + i * 0.4);
          this.burst(s.x + 0.5, s.y + 0.8, '#dfdcea', 14);
        }
        this.ev.sfx('spill');
      }
    }
  }

  private updQueen(dt: number) {
    const q = this.enemies.filter((e) => e.queen && !e.dead);
    if (!q.length) return;
    this.queenT += dt;
    if (this.queenT > 10) {
      this.queenT = 0;
      this.queenIdx++;
      this.ev.sfx('tag');
    }
    const active = q[this.queenIdx % q.length];
    for (const e of q) e.benched = e !== active;
  }

  private applyAreas(dt: number) {
    for (const e of this.enemies) {
      e.slow = 0;
      e.slowSrc = null;
      e.slick = 0;
    }
    const slowBy = (e: Enemy, s: number, src: Tower | null) => {
      if (s > e.slow) {
        e.slow = s;
        e.slowSrc = src;
      }
    };
    for (const a of this.areas) {
      a.t += dt;
      if (a.kind === 'storm') {
        a.strikeT -= dt;
        if (a.strikeT <= 0) {
          a.strikeT += 0.5;
          const inside = this.enemies.filter((e) => !e.dead && Math.abs(e.x - a.x) <= a.r && Math.abs(e.y - a.y) <= a.r);
          const e = inside[Math.floor(Math.random() * inside.length)];
          if (e) {
            const n = e.wet > 0 ? 2 : 1;
            for (let i = 0; i < n; i++) this.hit(e, a.dmg, a.src, 'zap');
            this.fx.push({ k: 'bolt', x: e.x, y: e.y - 2.2, pts: this.zig(e.x + rnd(-0.3, 0.3), e.y - 2.2, e.x, e.y), t: 0, dur: 0.18, col: '#fff27a' });
            this.ev.sfx('strike');
          }
        }
        continue;
      }
      for (const e of this.enemies) {
        if (e.dead || (a.ground && e.flying)) continue;
        if (Math.hypot(e.x - a.x, e.y - a.y) > a.r + e.r * 0.5) continue;
        if (a.kind === 'slick') {
          if (e.type !== 'grease') e.slick = 0.3;
          continue;
        }
        if (a.slow) slowBy(e, a.slow, a.src);
        if (a.fluffy) e.fluffy = Math.max(e.fluffy, 0.5);
        if (a.bleachLvl) this.bleach(e, a.bleachLvl, 1, a.src);
        if (a.dps) this.hit(e, a.dps * dt, a.src, a.kind === 'mist' ? 'bleach' : a.kind === 'foam' ? 'soap' : 'soft', { quiet: true });
      }
    }
    this.areas = this.areas.filter((a) => a.t < a.dur);
    // Tower auras: fog, comfort cloud and the fountain pad's free puddle.
    for (const tw of this.towers) {
      if (tw.disabled > 0) continue;
      const v = tw.v;
      if (v.key === 'soft3a') {
        for (const e of this.enemies) {
          if (e.dead || e.flying || Math.hypot(e.x - tw.x, e.y - tw.y) > v.area!) continue;
          slowBy(e, v.slow!, tw);
          e.fluffy = Math.max(e.fluffy, 0.5);
          if (e.type === 'demon') e.silence = 0.5;
          this.hit(e, v.dmg * dt, tw, 'soft', { quiet: true });
        }
      } else if (v.key === 'soft3b' && tw.cloudRoute) {
        const p = tw.cloudRoute.at(tw.cloudD);
        for (const e of this.enemies) {
          if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > v.area!) continue;
          slowBy(e, v.slow!, tw);
          e.fluffy = Math.max(e.fluffy, 0.5);
          this.hit(e, v.dmg * dt, tw, 'soft', { quiet: true });
        }
      }
      if (tw.pad.kind === 'fountain') {
        for (const e of this.enemies) {
          if (e.dead || e.flying || Math.hypot(e.x - tw.x, e.y - tw.y) > 1.5) continue;
          slowBy(e, 0.3, tw.type === 'soft' ? tw : null);
        }
      }
    }
    const press = this.mutators.includes('press');
    for (const e of this.enemies) {
      if (e.type === 'grease' && !e.mini) {
        e.slow = 0;
        e.root = 0;
      }
      if (press) e.slow *= 0.5;
    }
  }

  private updEnemies(dt: number) {
    const hot = this.mutators.includes('hot');
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.anim += dt;
      e.flash = Math.max(0, e.flash - dt);
      e.hop = Math.max(0, e.hop - dt);
      e.push = Math.min(1.5, e.push + 0.2 * dt);
      e.stunImm = Math.max(0, e.stunImm - dt);
      // statuses
      if (this.weather === 'rain' && !(e.type === 'grease' && !e.mini)) e.wet = Math.max(e.wet, 0.5);
      if (e.wet > 0) {
        e.wet -= dt;
        if (e.type === 'demon' && e.bleach <= 0) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.03 * dt);
      }
      if (e.scorch > 0) {
        e.scorch -= dt;
        e.fastScorch = Math.max(0, e.fastScorch - dt);
        const step = e.fluffy > 0 || e.fastScorch > 0 ? 0.25 : 0.5;
        e.scorchTick -= dt;
        while (e.scorchTick <= 0 && !e.dead) {
          e.scorchTick += step;
          this.hit(e, e.scorchDps * 0.5, e.lastHit && e.lastHit.type === 'steam' ? e.lastHit : null, 'steam', { quiet: true });
        }
        if (e.dead) continue;
      }
      e.bleach = Math.max(0, e.bleach - dt);
      if (e.bleach <= 0) e.bleachLvl = 0;
      e.fluffy = Math.max(0, e.fluffy - dt);
      e.silence = Math.max(0, e.silence - dt);
      if (e.shieldT > 0) {
        e.shieldT -= dt;
        if (e.shieldT <= 0) e.shield = 0;
      }
      this.enemyAbility(e, dt);
      // movement
      if (e.stun > 0) {
        e.stun -= dt;
        continue;
      }
      if (e.root > 0) {
        e.root -= dt;
        continue;
      }
      const seg = e.route.seg(e.d);
      let sp = e.speed * (1 - e.slow) * (e.route.speed[seg] ?? 1) * (1 + e.slick);
      if (hot) sp *= 1.25;
      e.d += sp * dt;
      if (e.d >= e.route.len) {
        this.leak(e);
        continue;
      }
      const p = e.route.at(e.d);
      e.x = p.x;
      e.y = p.y;
      if (Math.abs(p.dx) > 0.1) e.face = p.dx < 0 ? -1 : 1;
    }
  }

  private enemyAbility(e: Enemy, dt: number) {
    if (e.type === 'demon') {
      e.castT -= dt;
      if (e.castT <= 0) {
        e.castT = 8;
        if (e.silence > 0) return;
        const amt = e.maxHp * (e.elite ? 0.2 : 0.15);
        for (const o of this.enemies) {
          if (o.dead || o.boss || Math.hypot(o.x - e.x, o.y - e.y) > 1.5) continue;
          o.shield = Math.max(o.shield, o === e ? amt : Math.min(amt, o.maxHp * 0.3));
          o.shieldT = 6;
        }
        this.fx.push({ k: 'ring', x: e.x, y: e.y, r: 1.5, t: 0, dur: 0.5, col: '#d9b8ff' });
        this.ev.sfx('shield');
      }
      return;
    }
    if (!e.def.boss || e.benched) return;
    e.abilityT -= dt * (e.mini ? 0.6 : 1);
    if (e.abilityT > 0) return;
    if (e.type === 'wine') {
      e.abilityT = 6;
      const near = this.towers.filter((t) => Math.hypot(t.x - e.x, t.y - e.y) < 4.5);
      const victim = near[Math.floor(Math.random() * near.length)];
      if (victim) {
        this.shots.push({ kind: 'splat', x: e.x, y: e.y - 0.6, sx: e.x, sy: e.y - 0.6, tx: victim.x, ty: victim.y, target: null, speed: 0, t: 0, dur: 0.8, src: null, v: null, land: 'splat', victim, col: '#981c29' });
        this.ev.sfx('splat');
      }
    } else if (e.type === 'grease') {
      e.abilityT = 5;
      this.areas.push({ kind: 'slick', x: e.x, y: e.y, r: 1.2, t: 0, dur: 8, slow: 0, dps: 0, fluffy: false, ground: true, bleachLvl: 0, src: null, strikeT: 0, dmg: 0 });
      this.ev.sfx('slick');
    } else if (e.type === 'mud') {
      e.abilityT = 8;
      for (const t of this.towers) if (Math.hypot(t.x - e.x, t.y - e.y) <= 2) t.disabled = Math.max(t.disabled, 3);
      this.fx.push({ k: 'slam', x: e.x, y: e.y, r: 2, t: 0, dur: 0.6, col: '#93673e' });
      this.ev.sfx('stomp');
      this.ev.shake(6);
    }
  }

  // ====================================================================== towers
  private canSee(tw: Tower, e: Enemy, range: number, fly: boolean) {
    return !e.dead && (fly || !e.flying) && Math.hypot(e.x - tw.x, e.y - tw.y) <= range + e.r * 0.5;
  }

  private targets(tw: Tower, range: number, fly: boolean) {
    const out: Enemy[] = [];
    for (const e of this.enemies) if (this.canSee(tw, e, range, fly)) out.push(e);
    out.sort((a, b) => a.route.len - a.d - (b.route.len - b.d));
    return out;
  }

  private flyOk(v: Variant) {
    return v.type === 'soap' || !!v.flying;
  }

  private aimAt(tw: Tower, x: number, y: number) {
    tw.aim = Math.atan2(y - tw.y, x - tw.x);
    if (Math.abs(x - tw.x) > 0.05) tw.face = x < tw.x ? -1 : 1;
    tw.fire = 0.18;
  }

  private bleach(e: Enemy, lvl: number, t: number, src: Tower | null) {
    if (lvl >= e.bleachLvl || e.bleach <= 0) {
      e.bleachLvl = lvl;
      if (src) e.bleachSrc = src;
    }
    e.bleach = Math.max(e.bleach, t);
  }

  private knock(e: Enemy, k: number) {
    if (e.boss || this.mutators.includes('press')) return;
    if (this.slowed(e)) k *= 2;
    if (e.elite || e.mini) k *= 0.5;
    // Tower knockback draws on a slowly refilling budget so steady pushing can't pin an enemy forever.
    k = Math.min(k, e.push);
    e.push -= k;
    e.d = Math.max(0, e.d - k);
  }

  private stun(e: Enemy, s: number) {
    if (this.mutators.includes('press')) s *= 0.5;
    if (e.boss) s *= 0.3;
    // A short immunity after each stun keeps chained zaps from locking an enemy in place.
    if (e.stunImm > 0) return;
    e.stun = Math.max(e.stun, s);
    e.stunImm = s + 1;
  }

  private setupCloud(tw: Tower) {
    let best: Route | null = null,
      bd = 1e9,
      bdist = 0;
    for (const k of this.map.ground) {
      const r = this.routes[k];
      const d = r.nearest(tw.x, tw.y);
      const p = r.at(d);
      const dist = Math.hypot(p.x - tw.x, p.y - tw.y);
      if (dist < bd) {
        bd = dist;
        best = r;
        bdist = d;
      }
    }
    if (!best) return;
    tw.cloudRoute = best;
    tw.cloudLo = Math.max(0, bdist - 2);
    tw.cloudHi = Math.min(best.len, bdist + 2);
    tw.cloudD = bdist;
  }

  private updTower(tw: Tower, dt: number) {
    tw.fire = Math.max(0, tw.fire - dt);
    if (tw.disabled > 0) {
      tw.disabled -= dt;
      tw.beam = null;
      tw.beamT = 0;
      return;
    }
    const v = tw.v;
    const range = v.range + tw.bonus;
    const fly = this.flyOk(v);
    if (v.key === 'soft3b' && tw.cloudRoute) {
      tw.cloudD += tw.cloudDir * 0.8 * dt;
      if (tw.cloudD > tw.cloudHi) tw.cloudDir = -1;
      if (tw.cloudD < tw.cloudLo) tw.cloudDir = 1;
      return;
    }
    if (v.key === 'soft3a') {
      tw.clingT -= dt;
      if (tw.clingT <= 0) {
        tw.clingT = 6;
        const inFog = this.enemies.filter((e) => !e.dead && !e.flying && Math.hypot(e.x - tw.x, e.y - tw.y) <= v.area! && !(e.type === 'grease' && !e.mini));
        const e = inFog[Math.floor(Math.random() * inFog.length)];
        if (e) {
          e.root = this.mutators.includes('press') ? 0.5 : 1;
          this.fx.push({ k: 'ring', x: e.x, y: e.y, r: 0.6, t: 0, dur: 0.4, col: '#f58fb7' });
          this.ev.sfx('cling');
        }
      }
      return;
    }
    if (v.key === 'bleach3a') {
      let e = tw.beam;
      if (!e || !this.canSee(tw, e, range, true)) {
        e = this.targets(tw, range, true)[0] ?? null;
        tw.beam = e;
        tw.beamT = 0;
      }
      if (!e) return;
      tw.beamT += dt;
      this.aimAt(tw, e.x, e.y);
      const dps = 10 + 30 * Math.min(1, tw.beamT / 3);
      this.bleach(e, 3, v.bleachT!, tw);
      this.hit(e, dps * dt, tw, 'bleach', { ignoreArmor: true, ignoreResist: true, quiet: true });
      if (e.dead) tw.beam = null;
      return;
    }
    tw.cd -= dt;
    if (tw.cd > 0) return;
    const list = this.targets(tw, range, fly && !(v.key === 'steam3b'));
    const ground = v.key === 'steam3b' || v.key === 'soft1' || v.key === 'soft2' ? list.filter((e) => !e.flying) : list;
    const tgt = ground[0];
    if (!tgt) return;
    tw.cd = 1 / v.rate;
    this.aimAt(tw, tgt.x, tgt.y);
    const mx = tw.x + Math.cos(tw.aim) * 0.35,
      my = tw.y - 0.35 + Math.sin(tw.aim) * 0.25;
    switch (v.key) {
      case 'soap1':
        this.shots.push({ kind: 'bolt', x: mx, y: my, sx: mx, sy: my, tx: tgt.x, ty: tgt.y, target: tgt, speed: 10, t: 0, dur: 0, src: tw, v, col: '#4ea4e0' });
        this.ev.sfx('squirt');
        break;
      case 'soap2':
      case 'soap3a':
        this.jet(tw, tgt, range);
        break;
      case 'soap3b': {
        const lead = tgt.stun > 0 || tgt.root > 0 ? 0 : tgt.speed * (1 - tgt.slow) * 0.6;
        const p = tgt.route.at(Math.min(tgt.route.len, tgt.d + lead));
        this.lob(tw, p.x, p.y, 'foam', 0.6, '#d6f1ff');
        this.ev.sfx('foam');
        break;
      }
      case 'steam1':
      case 'steam2':
        this.cone(tw, tgt, range, list);
        break;
      case 'steam3a': {
        const r = v.area!;
        this.fx.push({ k: 'jet', x: mx, y: my, x1: tgt.x, y1: tgt.y, t: 0, dur: 0.15, col: '#ffffff', w: 3 });
        this.fx.push({ k: 'ring', x: tgt.x, y: tgt.y, r, t: 0, dur: 0.45, col: '#ffd85c', w: 3 });
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.fx.push({ k: 'p', x: tgt.x, y: tgt.y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, t: 0, dur: 0.5, col: '#f4f6fb', size: 3 });
        }
        for (const e of [...this.enemies]) {
          if (e.dead || Math.hypot(e.x - tgt.x, e.y - tgt.y) > r + e.r * 0.5) continue;
          this.steamHit(e, tw);
          if (e.stain && !e.dead) this.stun(e, v.stun!);
        }
        this.ev.sfx('boiler');
        break;
      }
      case 'steam3b': {
        this.fx.push({ k: 'slam', x: tgt.x, y: tgt.y, r: v.area!, t: 0, dur: 0.4, col: '#c6cfdd' });
        for (const e of [...this.enemies]) {
          if (e.dead || e.flying || Math.hypot(e.x - tgt.x, e.y - tgt.y) > v.area! + e.r * 0.5) continue;
          if (e.shield > 0) {
            e.shield = 0;
            e.shieldT = 0;
            this.ev.sfx('shieldpop');
          }
          if (e.type === 'sock') {
            this.text(e.x, e.y - 0.3, 'FLAT!', '#ffffff');
            this.hit(e, e.hp + 999, tw, 'steam', { ignoreArmor: true });
          } else this.hit(e, v.dmg, tw, 'steam', { ignoreArmor: true });
        }
        this.ev.sfx('press');
        this.ev.shake(3);
        break;
      }
      case 'bleach1':
      case 'bleach2':
        this.shots.push({ kind: 'drop', x: mx, y: my, sx: mx, sy: my, tx: tgt.x, ty: tgt.y, target: tgt, speed: 11, t: 0, dur: 0, src: tw, v, col: '#b4f2b8' });
        this.ev.sfx('spritz');
        break;
      case 'bleach3b':
        this.lob(tw, tgt.x, tgt.y, 'mist', 0.7, '#6fd27a');
        this.ev.sfx('lob');
        break;
      case 'soft1':
      case 'soft2': {
        const own = this.areas.filter((a) => a.src === tw && a.kind === 'puddle');
        if (own.some((a) => Math.hypot(a.x - tgt.x, a.y - tgt.y) < a.r * 0.8) || own.length >= 2) {
          tw.cd = 0.3;
          return;
        }
        const lead = tgt.route.at(tgt.d + tgt.speed * 0.8);
        this.lob(tw, lead.x, lead.y, 'puddle', 0.7, '#b27ff0');
        this.ev.sfx('lob');
        break;
      }
      case 'zap1':
      case 'zap2':
      case 'zap3a':
        this.zap(tw, tgt, range);
        break;
      case 'zap3b':
        this.areas.push({ kind: 'storm', x: tgt.x, y: tgt.y, r: v.area!, t: 0, dur: v.dur!, slow: 0, dps: 0, fluffy: false, ground: false, bleachLvl: 0, src: tw, strikeT: 0.3, dmg: v.dmg });
        this.ev.sfx('storm');
        break;
    }
  }

  private jet(tw: Tower, tgt: Enemy, range: number) {
    const v = tw.v;
    const a = Math.atan2(tgt.y - tw.y, tgt.x - tw.x);
    const ux = Math.cos(a),
      uy = Math.sin(a);
    const hits: { e: Enemy; p: number }[] = [];
    for (const e of this.enemies) {
      if (e.dead) continue;
      const rx = e.x - tw.x,
        ry = e.y - tw.y;
      const p = rx * ux + ry * uy;
      if (p < 0 || p > range + 0.3) continue;
      if (Math.abs(rx * uy - ry * ux) > e.r + 0.25) continue;
      hits.push({ e, p });
    }
    hits.sort((x, y) => x.p - y.p);
    const n = 1 + (v.pierce ?? 0);
    let far = range;
    let landed = 0;
    for (const { e, p } of hits) {
      if (landed >= n) break;
      if (e.type === 'sock' && !v.noHop && Math.random() < 0.2) {
        e.hop = 0.35;
        this.text(e.x, e.y - 0.3, 'HOP', '#d6f1ff');
        continue;
      }
      landed++;
      far = p;
      this.hit(e, v.dmg, tw, 'soap');
      if (!e.dead) {
        this.setWet(e, v.wet!);
        this.knock(e, v.knock ?? 0);
      }
    }
    if (landed < n) far = range;
    const mx = tw.x + ux * 0.4,
      my = tw.y - 0.35 + uy * 0.3;
    this.fx.push({ k: 'jet', x: mx, y: my, x1: tw.x + ux * far, y1: tw.y + uy * far, t: 0, dur: 0.14, col: v.key === 'soap3a' ? '#8acdf2' : '#4ea4e0', w: v.key === 'soap3a' ? 4 : 2 });
    this.ev.sfx(v.key === 'soap3a' ? 'hydro' : 'jet');
  }

  private steamHit(e: Enemy, tw: Tower) {
    const v = tw.v;
    let dmg = v.dmg;
    if (e.wet > 0) {
      dmg *= 1.5;
      e.wet = 0;
      if (v.key === 'steam2') e.fastScorch = 2;
      this.text(e.x, e.y - 0.5, 'SCALD', '#ffa431');
    }
    this.hit(e, dmg, tw, 'steam');
    if (!e.dead) {
      e.scorchDps = Math.max(e.scorch > 0 ? e.scorchDps : 0, v.scorch!);
      e.scorch = Math.max(e.scorch, v.scorchT!);
      if (e.scorchTick <= 0) e.scorchTick = 0.25;
    }
  }

  private cone(tw: Tower, tgt: Enemy, range: number, list: Enemy[]) {
    const v = tw.v;
    const a = Math.atan2(tgt.y - tw.y, tgt.x - tw.x);
    const half = ((v.cone ?? 45) * Math.PI) / 360;
    let hit = list.filter((e) => angDiff(Math.atan2(e.y - tw.y, e.x - tw.x), a) <= half + 0.1);
    if (v.maxTargets) hit = hit.slice(0, v.maxTargets);
    for (const e of hit) this.steamHit(e, tw);
    this.fx.push({ k: 'cone', x: tw.x, y: tw.y - 0.3, ang: a, spread: half, r: range, t: 0, dur: 0.35, col: '#f4f6fb' });
    this.ev.sfx('steam');
  }

  zig(x0: number, y0: number, x1: number, y1: number) {
    const pts = [{ x: x0, y: y0 }];
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) * 3));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      pts.push({ x: x0 + (x1 - x0) * t + rnd(-0.15, 0.15), y: y0 + (y1 - y0) * t + rnd(-0.15, 0.15) });
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  private zapHit(e: Enemy, tw: Tower, dmg: number) {
    const v = tw.v;
    if (e.wet > 0) dmg *= 2;
    const rooted = e.root > 0;
    this.hit(e, dmg, tw, 'zap');
    if (!e.dead) {
      let s = v.stun ?? 0;
      if (rooted) s += 0.6;
      if (s > 0) this.stun(e, s);
    }
  }

  private zap(tw: Tower, tgt: Enemy, range: number) {
    const v = tw.v;
    tw.shots++;
    const fly = !!v.flying;
    const sx = tw.x,
      sy = tw.y - 0.55;
    if (v.arcEvery && tw.shots % v.arcEvery === 0) {
      const all = this.targets(tw, range, fly);
      for (const e of all) {
        this.fx.push({ k: 'bolt', x: sx, y: sy, pts: this.zig(sx, sy, e.x, e.y), t: 0, dur: 0.2, col: '#fff27a' });
        this.zapHit(e, tw, v.dmg);
      }
      this.fx.push({ k: 'ring', x: tw.x, y: tw.y, r: range, t: 0, dur: 0.35, col: '#fff27a' });
      this.ev.sfx('thunder');
      return;
    }
    const chain = [tgt];
    let last = tgt;
    for (let i = 0; i < (v.chain ?? 0); i++) {
      let best: Enemy | null = null,
        bd = 1.7;
      for (const e of this.enemies) {
        if (e.dead || chain.includes(e) || (!fly && e.flying)) continue;
        const d = Math.hypot(e.x - last.x, e.y - last.y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (!best) break;
      chain.push(best);
      last = best;
    }
    let px = sx,
      py = sy;
    chain.forEach((e, i) => {
      this.fx.push({ k: 'bolt', x: px, y: py, pts: this.zig(px, py, e.x, e.y), t: 0, dur: 0.16, col: e.wet > 0 ? '#ffffff' : '#fff27a' });
      px = e.x;
      py = e.y;
      this.zapHit(e, tw, v.dmg * Math.pow(0.75, i));
    });
    this.ev.sfx('zap');
  }

  private lob(tw: Tower, x: number, y: number, land: Shot['land'], dur: number, col: string) {
    const sx = tw.x,
      sy = tw.y - 0.5;
    this.shots.push({ kind: 'lob', x: sx, y: sy, sx, sy, tx: x, ty: y, target: null, speed: 0, t: 0, dur, src: tw, v: tw.v, land, col });
  }

  private updShots(dt: number) {
    for (const s of this.shots) {
      s.t += dt;
      if (s.kind === 'bolt' || s.kind === 'drop') {
        const e = s.target;
        if (e && !e.dead) {
          s.tx = e.x;
          s.ty = e.y;
        }
        const dx = s.tx - s.x,
          dy = s.ty - s.y;
        const d = Math.hypot(dx, dy);
        const step = s.speed * dt;
        if (d <= step + 0.05) {
          s.t = 99;
          if (e && !e.dead) this.boltHit(s, e);
        } else {
          s.x += (dx / d) * step;
          s.y += (dy / d) * step;
        }
        continue;
      }
      const k = Math.min(1, s.t / s.dur);
      s.x = s.sx + (s.tx - s.sx) * k;
      s.y = s.sy + (s.ty - s.sy) * k;
      if (k >= 1) {
        s.t = 99;
        this.land(s);
      }
    }
    this.shots = this.shots.filter((s) => s.t < 99);
  }

  private boltHit(s: Shot, e: Enemy) {
    const v = s.v!;
    if (e.type === 'sock' && Math.random() < 0.2) {
      e.hop = 0.35;
      this.text(e.x, e.y - 0.3, 'HOP', '#d6f1ff');
      this.ev.sfx('hop');
      return;
    }
    if (v.type === 'soap') {
      this.hit(e, v.dmg, s.src, 'soap');
      if (!e.dead) this.setWet(e, v.wet!);
      this.fx.push({ k: 'pop', x: e.x, y: e.y, t: 0, dur: 0.2, col: '#8acdf2', size: 0.2 });
    } else {
      this.bleach(e, v.bleachLvl!, v.bleachT!, s.src);
      this.hit(e, v.dmg, s.src, 'bleach');
      this.fx.push({ k: 'pop', x: e.x, y: e.y, t: 0, dur: 0.2, col: '#b4f2b8', size: 0.2 });
    }
  }

  private land(s: Shot) {
    const v = s.v;
    const base = { t: 0, slow: 0, dps: 0, fluffy: false, ground: true, bleachLvl: 0, src: s.src, strikeT: 0, dmg: 0 };
    switch (s.land) {
      case 'foam':
        for (const e of [...this.enemies]) {
          if (e.dead || Math.hypot(e.x - s.tx, e.y - s.ty) > v!.splash! + e.r * 0.5) continue;
          this.hit(e, v!.dmg, s.src, 'soap');
          if (!e.dead) this.setWet(e, v!.wet!);
        }
        this.areas.push({ ...base, kind: 'foam', x: s.tx, y: s.ty, r: 0.9, dur: v!.trail!, slow: v!.slow! });
        this.fx.push({ k: 'ring', x: s.tx, y: s.ty, r: v!.splash!, t: 0, dur: 0.35, col: '#ffffff', w: 2 });
        this.burst(s.tx, s.ty, '#ffffff', 10);
        this.ev.sfx('splat');
        break;
      case 'puddle':
        this.areas.push({ ...base, kind: 'puddle', x: s.tx, y: s.ty, r: v!.area!, dur: v!.dur! * (this.weather === 'rain' ? 1.5 : 1), slow: v!.slow!, dps: v!.dmg, fluffy: !!v!.fluffy });
        this.ev.sfx('puddle');
        break;
      case 'mist':
        this.areas.push({ ...base, kind: 'mist', x: s.tx, y: s.ty, r: v!.area!, dur: v!.dur!, dps: v!.dmg, ground: false, bleachLvl: v!.bleachLvl! });
        this.ev.sfx('mist');
        break;
      case 'pod': {
        const A = ABILITIES.pod;
        for (const e of [...this.enemies]) {
          if (e.dead || Math.hypot(e.x - s.tx, e.y - s.ty) > A.r + e.r * 0.5) continue;
          if (e.shield > 0) {
            e.shield = 0;
            e.shieldT = 0;
          }
          this.hit(e, A.dmg, null, 'captain');
        }
        this.fx.push({ k: 'ring', x: s.tx, y: s.ty, r: A.r, t: 0, dur: 0.5, col: '#ffd85c', w: 4 });
        this.fx.push({ k: 'flash', x: s.tx, y: s.ty, r: A.r, t: 0, dur: 0.25, col: '#ffffff' });
        this.burst(s.tx, s.ty, '#5d86e8', 16);
        this.burst(s.tx, s.ty, '#ffffff', 16);
        this.ev.sfx('boom');
        this.ev.shake(7);
        break;
      }
      case 'splat':
        if (s.victim && this.towers.includes(s.victim)) {
          s.victim.disabled = Math.max(s.victim.disabled, 5);
          s.victim.pad.splat = 5;
          this.burst(s.tx, s.ty, '#be2730', 12);
        }
        break;
    }
  }

  private updFx(dt: number) {
    for (const f of this.fx) {
      f.t += dt;
      if (f.k === 'p') {
        f.x += f.vx! * dt;
        f.y += f.vy! * dt;
        f.vy! += 4 * dt;
      } else if (f.k === 'text') f.y -= 0.8 * dt;
    }
    this.fx = this.fx.filter((f) => f.t < f.dur);
    if (this.fx.length > 900) this.fx.splice(0, this.fx.length - 900);
  }

  // ====================================================================== queries
  bosses() {
    return this.enemies.filter((e) => e.boss || e.mini);
  }

  padAt(x: number, y: number) {
    return this.pads.find((p) => p.x === x && p.y === y) ?? null;
  }
}
