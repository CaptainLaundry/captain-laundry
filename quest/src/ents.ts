import type { Game } from './game';
import type { Dir } from './hero';
import type { ItemId } from './items';
import { T } from './tiles';
import type { EnemyType } from './world';

export const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_LIST: Dir[] = ['up', 'down', 'left', 'right'];
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <X>(a: X[]) => a[Math.floor(Math.random() * a.length)];

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const overlap = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
export const boxAt = (x: number, y: number, hw: number, h: number): Box => ({ x0: x - hw, y0: y - h, x1: x + hw, y1: y });

export function shadow(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number) {
  g.fillStyle = 'rgba(10,14,30,0.35)';
  const ry = Math.max(2, Math.round(rx * 0.35));
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - (y / ry) ** 2));
    g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}

/** Hit kinds the hero can deal. */
export type HitKind = 'blade' | 'beam' | 'bomb' | 'frisbee' | 'spray' | 'hook';

interface Stats {
  hp: number;
  dmg: number;
  speed: number;
  hw: number;
  h: number;
}
const STATS: Record<EnemyType, Stats> = {
  lobber: { hp: 1, dmg: 1, speed: 34, hw: 9, h: 18 },
  brute: { hp: 3, dmg: 1, speed: 30, hw: 10, h: 26 },
  moth: { hp: 1, dmg: 1, speed: 72, hw: 8, h: 12 },
  skeleton: { hp: 2, dmg: 1, speed: 40, hw: 9, h: 26 },
  wizard: { hp: 2, dmg: 2, speed: 0, hw: 9, h: 26 },
  mimic: { hp: 4, dmg: 2, speed: 22, hw: 11, h: 26 },
};

export class Enemy {
  hp: number;
  dir: Dir = pick(DIR_LIST);
  t = rand(0, 2);
  timer = rand(0.4, 1.4);
  shootT = rand(1.2, 3);
  flash = 0;
  stun = 0;
  kb = 0;
  kx = 0;
  ky = 0;
  dead = false;
  spawn = 0;
  /** Moth altitude / wizard visibility / mimic gulp. */
  alt = 0;
  vx = 0;
  vy = 0;
  state: 'idle' | 'move' | 'rest' | 'hidden' | 'fadein' | 'shown' | 'fadeout' | 'gulp' = 'move';
  stat: Stats;

  constructor(
    public type: EnemyType,
    public x: number,
    public y: number,
    poof: boolean,
  ) {
    this.stat = STATS[type];
    this.hp = this.stat.hp;
    if (poof) this.spawn = 0.45;
    if (type === 'wizard') {
      this.state = 'hidden';
      this.timer = rand(0.6, 1.6);
    }
    if (type === 'moth') {
      this.state = 'rest';
      this.timer = rand(0.3, 1.5);
    }
  }

  get visible() {
    return this.type !== 'wizard' || this.state === 'fadein' || this.state === 'shown' || this.state === 'fadeout';
  }

  body(): Box {
    const lift = this.type === 'moth' ? this.alt : 0;
    return boxAt(this.x, this.y - lift, this.stat.hw, this.stat.h);
  }

  get harmful() {
    if (this.spawn > 0 || this.dead) return false;
    if (this.type === 'wizard') return this.state === 'shown' || this.state === 'fadeout';
    return true;
  }

  private tryMove(g: Game, dx: number, dy: number): boolean {
    const mode = this.type === 'moth' ? 'fly' : 'walk';
    const hw = this.type === 'moth' ? 6 : 8;
    let moved = true;
    if (dx) {
      const nx = this.x + dx;
      if (nx > 14 && nx < 370 && g.room.boxFree(nx - hw, this.y - 10, nx + hw, this.y, mode)) this.x = nx;
      else moved = false;
    }
    if (dy) {
      const ny = this.y + dy;
      if (ny > 16 && ny < 258 && g.room.boxFree(this.x - hw, ny - 10, this.x + hw, ny, mode)) this.y = ny;
      else moved = false;
    }
    return moved;
  }

  hit(g: Game, dmg: number, sx: number, sy: number, kind: HitKind): boolean {
    if (this.dead || this.spawn > 0 || !this.visible || this.flash > 0) return false;
    if (this.state === 'gulp') this.release(g);
    const stunKinds: HitKind[] = ['frisbee', 'spray', 'hook'];
    if (stunKinds.includes(kind)) {
      if (this.type === 'moth' || (kind === 'spray' && this.type === 'wizard')) dmg = Math.max(dmg, kind === 'spray' ? 3 : 1);
      else {
        this.stun = kind === 'spray' ? 1.6 : 2.2;
        g.sfx('tink');
        if (!dmg) return true;
      }
    }
    if (dmg <= 0) return false;
    this.hp -= dmg;
    this.flash = 0.35;
    const d = Math.hypot(this.x - sx, this.y - sy) || 1;
    this.kx = (this.x - sx) / d;
    this.ky = (this.y - sy) / d;
    if (Math.abs(this.kx) > Math.abs(this.ky)) this.ky = 0;
    else this.kx = 0;
    this.kb = 0.16;
    if (this.hp <= 0) {
      this.dead = true;
      g.sfx('kill');
      g.fx.push(new Fx('poof', this.x, this.y - 10));
      g.enemyDied(this);
    } else g.sfx('hit');
    return true;
  }

  release(g: Game) {
    if (this.state !== 'gulp') return;
    this.state = 'move';
    this.timer = 1.2;
    g.hero.eatenBy = null;
    g.hero.invuln = 1;
    const [dx, dy] = DIRS[g.hero.dir];
    g.hero.knock(-dx, -dy, 0.2);
  }

  update(g: Game, dt: number) {
    this.t += dt;
    if (this.spawn > 0) {
      this.spawn -= dt;
      return;
    }
    if (this.flash > 0) this.flash -= dt;
    if (this.kb > 0) {
      this.kb -= dt;
      this.tryMove(g, this.kx * 240 * dt, this.ky * 240 * dt);
      return;
    }
    if (this.stun > 0) {
      this.stun -= dt;
      return;
    }
    const s = this.stat.speed;
    const h = g.hero;
    switch (this.type) {
      case 'lobber':
      case 'brute':
      case 'skeleton': {
        this.timer -= dt;
        if (this.state === 'idle') {
          if (this.timer <= 0) {
            this.state = 'move';
            this.timer = rand(0.6, 1.6);
          }
          break;
        }
        const [dx, dy] = DIRS[this.dir];
        const ok = this.tryMove(g, dx * s * dt, dy * s * dt);
        if (!ok || this.timer <= 0) {
          this.dir = this.type === 'skeleton' && Math.random() < 0.35 ? this.towardHero(g) : pick(DIR_LIST);
          this.timer = rand(0.5, 1.6);
        }
        if (this.type !== 'skeleton') {
          this.shootT -= dt;
          const aligned = Math.abs(h.x - this.x) < 14 || Math.abs(h.y - this.y) < 14;
          if (this.shootT <= 0 && (this.type === 'lobber' || aligned)) {
            if (this.type === 'brute' && aligned) this.dir = this.towardHero(g);
            this.shootT = rand(1.8, 3.4);
            this.state = 'idle';
            this.timer = 0.45;
            const [fx, fy] = DIRS[this.dir];
            const kind = this.type === 'lobber' ? 'lint' : 'pin';
            g.shots.push(new Shot(kind, this.x + fx * 10, this.y - 10 + fy * 8, fx * 120, fy * 120, this.dir));
            g.sfx('shoot');
          }
        }
        break;
      }
      case 'moth': {
        this.timer -= dt;
        if (this.state === 'rest') {
          this.alt = Math.max(2, this.alt - dt * 30);
          if (this.timer <= 0) {
            this.state = 'move';
            this.timer = rand(1.6, 3.2);
            const a = Math.random() * Math.PI * 2;
            this.vx = Math.cos(a) * s;
            this.vy = Math.sin(a) * s;
          }
        } else {
          this.alt = Math.min(12, this.alt + dt * 30);
          const a = Math.atan2(this.vy, this.vx) + (Math.random() - 0.5) * 5 * dt + Math.sin(this.t * 3) * 1.5 * dt;
          const bias = Math.atan2(h.y - this.y, h.x - this.x);
          const mix = a + Math.sin(bias - a) * 0.6 * dt;
          this.vx = Math.cos(mix) * s;
          this.vy = Math.sin(mix) * s;
          if (!this.tryMove(g, this.vx * dt, 0)) this.vx = -this.vx;
          if (!this.tryMove(g, 0, this.vy * dt)) this.vy = -this.vy;
          if (this.timer <= 0) {
            this.state = 'rest';
            this.timer = rand(0.6, 1.6);
          }
        }
        break;
      }
      case 'wizard': {
        this.timer -= dt;
        if (this.state === 'hidden' && this.timer <= 0) {
          if (this.teleport(g)) {
            this.state = 'fadein';
            this.timer = 0.5;
          } else this.timer = 0.4;
        } else if (this.state === 'fadein' && this.timer <= 0) {
          this.state = 'shown';
          this.timer = 0.5;
          this.dir = this.towardHero(g);
          const [fx, fy] = DIRS[this.dir];
          g.shots.push(new Shot('zap', this.x + fx * 10, this.y - 14 + fy * 6, fx * 150, fy * 150, this.dir));
          g.sfx('zap');
        } else if (this.state === 'shown' && this.timer <= 0) {
          this.state = 'fadeout';
          this.timer = 0.4;
        } else if (this.state === 'fadeout' && this.timer <= 0) {
          this.state = 'hidden';
          this.timer = rand(0.8, 1.6);
        }
        break;
      }
      case 'mimic': {
        if (this.state === 'gulp') {
          this.timer -= dt;
          h.x = this.x;
          h.y = this.y - 1;
          if (this.timer <= 0) {
            g.hurtHero(2, this.x, this.y - 30, true);
            this.release(g);
          }
          break;
        }
        this.timer -= dt;
        const a = Math.atan2(h.y - this.y, h.x - this.x);
        const ok = this.tryMove(g, Math.cos(a) * s * dt, Math.sin(a) * s * dt);
        if (!ok && this.timer <= 0) {
          this.dir = pick(DIR_LIST);
          this.timer = 0.6;
        }
        break;
      }
    }
  }

  gulp(g: Game) {
    this.state = 'gulp';
    this.timer = 1.3;
    g.hero.eatenBy = this;
    g.sfx('eat');
  }

  towardHero(g: Game): Dir {
    const dx = g.hero.x - this.x,
      dy = g.hero.y - this.y;
    return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  }

  private teleport(g: Game): boolean {
    const h = g.hero;
    const htx = Math.floor(h.x / T),
      hty = Math.floor((h.y - 4) / T);
    const opts: [number, number][] = [];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      for (let k = 3; k <= 5; k++) {
        const tx = htx + dx * k,
          ty = hty + dy * k;
        if (tx < 1 || ty < 1 || tx > 14 || ty > 9) continue;
        if (!g.room.solid(tx, ty, 'walk')) opts.push([tx, ty]);
      }
    if (!opts.length) return false;
    const [tx, ty] = pick(opts);
    this.x = tx * T + T / 2;
    this.y = ty * T + T - 2;
    return true;
  }

  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    const A = g.art;
    const x = ox + this.x,
      y = oy + this.y;
    if (this.spawn > 0) {
      c.drawImage(A.poof[Math.min(3, Math.floor((0.45 - this.spawn) * 9))], Math.round(x - 12), Math.round(y - 22));
      return;
    }
    const f = Math.floor(this.t * (this.type === 'moth' ? (this.state === 'rest' ? 3 : 12) : 5)) % 2;
    const flash = this.flash > 0 && Math.floor(this.flash * 20) % 2 === 0;
    let im: HTMLCanvasElement;
    const M = A.mon,
      F = A.monFlash;
    switch (this.type) {
      case 'lobber':
        im = (flash ? F.lobber : M.lobber)[f];
        break;
      case 'brute': {
        const left = this.dir === 'left' || (this.dir !== 'right' && g.hero.x < this.x);
        im = (flash ? (left ? F.bruteL : F.brute) : left ? M.bruteL : M.brute)[f];
        break;
      }
      case 'moth':
        im = (flash ? F.moth : M.moth)[f];
        break;
      case 'skeleton':
        im = (flash ? F.skeleton : M.skeleton)[f];
        break;
      case 'wizard':
        im = (flash ? F.wizard : M.wizard)[this.state === 'shown' ? 1 : 0];
        break;
      default:
        im = (flash ? F.mimic : M.mimic)[this.state === 'gulp' || Math.floor(this.t * 2) % 3 === 0 ? 1 : 0];
    }
    if (this.type === 'wizard') {
      if (!this.visible) return;
      const a = this.state === 'fadein' ? 1 - this.timer / 0.5 : this.state === 'fadeout' ? this.timer / 0.4 : 1;
      if (this.state !== 'shown' && Math.floor(this.t * 24) % 2 === 0 && a < 0.9) return;
      shadow(c, x, y - 1, 8);
      c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
      return;
    }
    if (this.type === 'moth') {
      shadow(c, x, y - 1, 6);
      c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - this.alt - im.height));
    } else {
      shadow(c, x, y - 1, im.width * 0.32);
      const bob = this.type === 'mimic' && this.state !== 'gulp' ? 0 : 0;
      c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height + bob));
    }
    if (this.stun > 0 && Math.floor(this.stun * 6) % 2 === 0) {
      c.fillStyle = '#ffe066';
      c.fillRect(Math.round(x - 6), Math.round(y - this.stat.h - 6), 2, 2);
      c.fillRect(Math.round(x + 4), Math.round(y - this.stat.h - 4), 2, 2);
    }
  }
}

// ---------------------------------------------------------------------------
// Enemy projectiles
// ---------------------------------------------------------------------------
export type ShotKind = 'lint' | 'pin' | 'zap' | 'fire' | 'sock';
const SHOT_DMG: Record<ShotKind, number> = { lint: 1, pin: 1, zap: 1, fire: 1, sock: 2 };

export class Shot {
  dead = false;
  t = 0;
  constructor(
    public kind: ShotKind,
    public x: number,
    public y: number,
    public vx: number,
    public vy: number,
    public dir: Dir = 'down',
  ) {}
  get dmg() {
    return SHOT_DMG[this.kind];
  }
  get blockable() {
    return this.kind === 'lint' || this.kind === 'pin' || this.kind === 'sock';
  }
  box(): Box {
    const r = this.kind === 'fire' ? 5 : 4;
    return { x0: this.x - r, y0: this.y - r, x1: this.x + r, y1: this.y + r };
  }
  update(g: Game, dt: number) {
    this.t += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < -10 || this.y < -10 || this.x > 394 || this.y > 274) this.dead = true;
    else if (g.room.def.kind === 'dun' && g.room.tile(Math.floor(this.x / T), Math.floor(this.y / T)) === '#') {
      this.dead = true;
      g.fx.push(new Fx('spark', this.x, this.y));
    } else if (this.kind !== 'fire' && this.kind !== 'sock' && g.room.solid(Math.floor(this.x / T), Math.floor(this.y / T), 'shot')) {
      this.dead = true;
      g.fx.push(new Fx('spark', this.x, this.y));
    }
  }
  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    const A = g.art;
    let im: HTMLCanvasElement;
    switch (this.kind) {
      case 'lint':
        im = A.mon.lintWad;
        break;
      case 'pin':
        im = A.pin[this.dir];
        break;
      case 'zap':
        im = A.zap;
        break;
      case 'fire':
        im = A.fire[Math.floor(this.t * 10) % 2];
        break;
      default:
        im = A.sock;
    }
    c.drawImage(im, Math.round(ox + this.x - im.width / 2), Math.round(oy + this.y - im.height / 2));
  }
}

// ---------------------------------------------------------------------------
// Pickups
// ---------------------------------------------------------------------------
export type PickKind = 'quarter' | 'quarter5' | 'heart' | 'pods' | 'key' | 'heartbig' | 'crystal';

export class Pickup {
  dead = false;
  t = 0;
  vy = 0;
  z = 0;
  constructor(
    public kind: PickKind,
    public x: number,
    public y: number,
    public life = 9,
    public flag?: string,
    bounce = true,
  ) {
    if (bounce) {
      this.z = 0.1;
      this.vy = -90;
    }
  }
  box(): Box {
    return { x0: this.x - 7, y0: this.y - 12, x1: this.x + 7, y1: this.y };
  }
  update(dt: number) {
    this.t += dt;
    if (this.z > 0 || this.vy < 0) {
      this.vy += 400 * dt;
      this.z -= this.vy * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vy = 0;
      }
    }
    if (this.life < 90) {
      this.life -= dt;
      if (this.life <= 0) this.dead = true;
    }
  }
  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    if (this.life < 2 && Math.floor(this.t * 12) % 2 === 0) return;
    const A = g.art;
    let im: HTMLCanvasElement;
    switch (this.kind) {
      case 'quarter':
        im = A.coin;
        break;
      case 'quarter5':
        im = A.coinBig;
        break;
      case 'heart':
        im = A.hearts[2];
        break;
      case 'pods':
        im = A.icons.pod;
        break;
      case 'key':
        im = A.key;
        break;
      case 'heartbig':
        im = A.icons.heartbig;
        break;
      default:
        im = A.icons.crystal;
    }
    const bob = this.kind === 'crystal' || this.kind === 'heartbig' ? Math.round(Math.sin(this.t * 3) * 2) - 4 : 0;
    shadow(c, ox + this.x, oy + this.y - 1, 5);
    c.drawImage(im, Math.round(ox + this.x - im.width / 2), Math.round(oy + this.y - im.height - this.z + bob));
    if (this.kind === 'crystal' && Math.floor(this.t * 4) % 2 === 0) {
      c.fillStyle = '#ffffff';
      c.fillRect(Math.round(ox + this.x + 6), Math.round(oy + this.y - 20 + bob), 1, 3);
      c.fillRect(Math.round(ox + this.x + 5), Math.round(oy + this.y - 19 + bob), 3, 1);
    }
  }
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------
export class Fx {
  t = 0;
  dead = false;
  constructor(
    public kind: 'poof' | 'blast' | 'spark' | 'leaf' | 'text' | 'sparkle',
    public x: number,
    public y: number,
    public text = '',
  ) {}
  get dur() {
    return { poof: 0.36, blast: 0.5, spark: 0.15, leaf: 0.4, text: 0.9, sparkle: 0.8 }[this.kind];
  }
  update(dt: number) {
    this.t += dt;
    if (this.t >= this.dur) this.dead = true;
  }
  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    const x = ox + this.x,
      y = oy + this.y;
    const k = this.t / this.dur;
    switch (this.kind) {
      case 'poof': {
        const im = g.art.poof[Math.min(3, Math.floor(k * 4))];
        c.drawImage(im, Math.round(x - 12), Math.round(y - 12));
        break;
      }
      case 'blast': {
        const im = g.art.blast[Math.min(3, Math.floor(k * 4))];
        c.drawImage(im, Math.round(x - 24), Math.round(y - 24));
        break;
      }
      case 'spark':
        c.fillStyle = '#ffffff';
        c.fillRect(Math.round(x - 3), Math.round(y), 7, 1);
        c.fillRect(Math.round(x), Math.round(y - 3), 1, 7);
        break;
      case 'leaf': {
        const cols = ['#4ea648', '#74c35c', '#286830'];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          c.fillStyle = cols[i % 3];
          c.fillRect(Math.round(x + Math.cos(a) * k * 16), Math.round(y + Math.sin(a) * k * 10 + k * k * 8), 3, 2);
        }
        break;
      }
      case 'sparkle':
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + k * 3;
          c.fillStyle = i % 2 ? '#ffe066' : '#ffffff';
          c.fillRect(Math.round(x + Math.cos(a) * (6 + k * 14)), Math.round(y - k * 10 + Math.sin(a) * (4 + k * 8)), 2, 2);
        }
        break;
      case 'text':
        g.text(this.text, x, y - k * 12, '#ffffff', 'center');
        break;
    }
  }
}

// ---------------------------------------------------------------------------
// Hero tools
// ---------------------------------------------------------------------------
export type ToolKind = 'beam' | 'frisbee' | 'bomb' | 'jet' | 'hook';

export class Tool {
  dead = false;
  t = 0;
  vx = 0;
  vy = 0;
  back = false;
  carried: Pickup[] = [];
  hitSet = new Set<object>();
  ox: number;
  oy: number;
  constructor(
    public kind: ToolKind,
    public x: number,
    public y: number,
    public dir: Dir,
  ) {
    const [dx, dy] = DIRS[dir];
    const sp = { beam: 230, frisbee: 210, bomb: 0, jet: 200, hook: 300 }[kind];
    this.vx = dx * sp;
    this.vy = dy * sp;
    this.ox = x;
    this.oy = y;
  }
  box(): Box {
    const r = this.kind === 'bomb' ? (this.t > 1.2 ? 34 : 0) : this.kind === 'beam' ? 7 : 6;
    return { x0: this.x - r, y0: this.y - r, x1: this.x + r, y1: this.y + r };
  }
  get dmg() {
    return { beam: 2, frisbee: 0, bomb: 3, jet: 1, hook: 0 }[this.kind];
  }
  get hitKind(): HitKind {
    return { beam: 'beam', frisbee: 'frisbee', bomb: 'bomb', jet: 'spray', hook: 'hook' }[this.kind] as HitKind;
  }

  update(g: Game, dt: number) {
    this.t += dt;
    const room = g.room;
    const tileSolid = (x: number, y: number) => room.solid(Math.floor(x / T), Math.floor(y / T), 'shot');
    switch (this.kind) {
      case 'beam':
      case 'jet': {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        const range = this.kind === 'jet' ? 64 : 999;
        if (this.x < 0 || this.y < 0 || this.x > 384 || this.y > 264 || tileSolid(this.x, this.y) || Math.hypot(this.x - this.ox, this.y - this.oy) > range) {
          this.dead = true;
          g.fx.push(new Fx(this.kind === 'beam' ? 'sparkle' : 'spark', this.x, this.y));
          g.toolHitsTile(this);
        }
        break;
      }
      case 'frisbee': {
        const h = g.hero;
        if (!this.back) {
          this.x += this.vx * dt;
          this.y += this.vy * dt;
          if (this.t > 0.55 || this.x < 4 || this.y < 4 || this.x > 380 || this.y > 260 || tileSolid(this.x, this.y)) {
            if (tileSolid(this.x, this.y)) {
              g.toolHitsTile(this);
              g.sfx('tink');
            }
            this.back = true;
          }
        } else {
          const hx = h.x,
            hy = h.y - 14;
          const d = Math.hypot(hx - this.x, hy - this.y);
          if (d < 10) {
            this.dead = true;
            for (const p of this.carried) g.collect(p);
            break;
          }
          this.x += ((hx - this.x) / d) * 230 * dt;
          this.y += ((hy - this.y) / d) * 230 * dt;
        }
        for (const p of this.carried) {
          p.x = this.x;
          p.y = this.y + 6;
        }
        if (Math.floor(this.t * 10) !== Math.floor((this.t - dt) * 10)) g.sfx('frisbee');
        break;
      }
      case 'hook': {
        const h = g.hero;
        if (h.state !== 'hook') {
          this.dead = true;
          break;
        }
        if (this.back) {
          if (h.pull) {
            break;
          }
          const d = Math.hypot(h.x - this.x, h.y - 12 - this.y);
          if (d < 10) {
            this.dead = true;
            h.state = 'walk';
            for (const p of this.carried) g.collect(p);
            break;
          }
          this.x += ((h.x - this.x) / d) * 320 * dt;
          this.y += ((h.y - 12 - this.y) / d) * 320 * dt;
        } else {
          this.x += this.vx * dt;
          this.y += this.vy * dt;
          const tx = Math.floor(this.x / T),
            ty = Math.floor(this.y / T);
          if (room.tile(tx, ty) === 'P') {
            this.back = true;
            h.startPull(tx, ty, this.dir);
            g.sfx('tink');
          } else if (Math.hypot(this.x - this.ox, this.y - this.oy) > 132 || tileSolid(this.x, this.y) || this.x < 2 || this.y < 2 || this.x > 382 || this.y > 262) {
            if (tileSolid(this.x, this.y)) g.sfx('tink');
            this.back = true;
          }
        }
        for (const p of this.carried) {
          p.x = this.x;
          p.y = this.y + 6;
        }
        if (Math.floor(this.t * 20) !== Math.floor((this.t - dt) * 20) && !this.back) g.sfx('hook');
        break;
      }
      case 'bomb': {
        if (this.t > 1.2 && !this.back) {
          this.back = true;
          g.sfx('boom');
          g.shake(0.3);
          g.fx.push(new Fx('blast', this.x, this.y));
          g.bombAt(this.x, this.y);
        } else if (this.t < 1.2 && Math.floor(this.t * 6) !== Math.floor((this.t - dt) * 6)) g.sfx('bomb');
        if (this.t > 1.35) this.dead = true;
        break;
      }
    }
  }

  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    const A = g.art;
    const x = ox + this.x,
      y = oy + this.y;
    switch (this.kind) {
      case 'beam': {
        const im = A.beam[this.dir];
        if (Math.floor(this.t * 20) % 3 !== 0) c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height / 2));
        else c.drawImage(im, Math.round(x - im.width / 2) + 1, Math.round(y - im.height / 2) + 1);
        break;
      }
      case 'jet': {
        const im = A.jet[this.dir];
        c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height / 2));
        break;
      }
      case 'frisbee': {
        const im = A.icons.frisbee;
        c.save();
        c.translate(Math.round(x), Math.round(y));
        c.rotate(Math.floor(this.t * 16) * (Math.PI / 2));
        c.drawImage(im, -8, -8);
        c.restore();
        break;
      }
      case 'hook': {
        const h = g.hero;
        const hx = ox + h.x + DIRS[this.dir][0] * 8,
          hy = oy + h.y - 12 + DIRS[this.dir][1] * 4;
        c.fillStyle = '#efe7d4';
        const n = Math.ceil(Math.hypot(x - hx, y - hy) / 2);
        for (let i = 0; i <= n; i++) c.fillRect(Math.round(hx + ((x - hx) * i) / n), Math.round(hy + ((y - hy) * i) / n), 1, 1);
        c.fillStyle = '#16131f';
        c.fillRect(Math.round(x - 3), Math.round(y - 3), 6, 6);
        c.fillStyle = '#e2ae1e';
        c.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
        break;
      }
      case 'bomb': {
        if (this.back) break;
        const im = A.icons.pod;
        const pulse = this.t > 0.8 && Math.floor(this.t * 14) % 2 === 0;
        shadow(c, x, y + 6, 6);
        c.drawImage(im, Math.round(x - 8), Math.round(y - 9));
        if (pulse) {
          c.globalAlpha = 0.5;
          c.fillStyle = '#ffffff';
          c.fillRect(Math.round(x - 6), Math.round(y - 7), 12, 12);
          c.globalAlpha = 1;
        }
        break;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Bosses
// ---------------------------------------------------------------------------
export abstract class Boss {
  hp = 0;
  maxHp = 0;
  flash = 0;
  dead = false;
  dying = 0;
  t = 0;
  touchDmg = 2;
  abstract update(g: Game, dt: number): void;
  abstract draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number): void;
  /** Boxes that hurt the hero on touch. */
  abstract hurtBoxes(): Box[];
  /** Boxes the hero cannot walk through. */
  abstract solidBoxes(): Box[];
  /** Try to damage; returns true when the hit landed (or was blocked with a tink). */
  abstract hit(g: Game, box: Box, dmg: number, kind: HitKind, sx: number, sy: number): boolean;
  baseY = 0;

  protected dieTick(g: Game, dt: number, cx: number, cy: number, w: number, h: number) {
    this.dying += dt;
    if (Math.floor(this.dying * 7) !== Math.floor((this.dying - dt) * 7)) {
      g.fx.push(new Fx('blast', cx + rand(-w, w), cy + rand(-h, h)));
      g.shake(0.15);
    }
    if (this.dying > 2.2 && !this.dead) {
      this.dead = true;
      g.bossDefeated();
    }
  }
}

export class Dragon extends Boss {
  touchDmg = 1;
  hp = 6;
  maxHp = 6;
  hx = 192;
  hy = 150;
  mouth = 0;
  fireT = 2;
  stun = 0;
  roared = false;
  /** Body base point. */
  bx = 192;
  by = 108;

  headBox(): Box {
    return { x0: this.hx - 15, y0: this.hy - 26, x1: this.hx + 15, y1: this.hy - 2 };
  }
  bodyBox(): Box {
    return { x0: this.bx - 34, y0: this.by - 50, x1: this.bx + 34, y1: this.by - 4 };
  }
  hurtBoxes() {
    return this.dying ? [] : [this.headBox(), this.bodyBox()];
  }
  solidBoxes() {
    return this.dead ? [] : [this.bodyBox()];
  }
  get phase2() {
    return this.hp <= this.maxHp / 2;
  }

  update(g: Game, dt: number) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dying) {
      this.dieTick(g, dt, this.bx, this.by - 30, 40, 30);
      return;
    }
    if (this.stun > 0) {
      this.stun -= dt;
    } else {
      const sp = this.phase2 ? 1.35 : 1;
      const tt = this.t * sp;
      this.hx = 192 + Math.sin(tt * 0.9) * 72;
      const lunge = this.phase2 ? Math.max(0, Math.sin(tt * 0.7)) ** 6 * 46 : 0;
      this.hy = 150 + Math.sin(tt * 1.7) * 14 + lunge;
    }
    if (this.phase2 && !this.roared) {
      this.roared = true;
      g.sfx('roar');
      g.shake(0.5);
    }
    this.fireT -= dt;
    if (this.mouth > 0) {
      this.mouth -= dt;
      if (this.mouth <= 0) {
        const h = g.hero;
        const base = Math.atan2(h.y - 12 - (this.hy - 6), h.x - this.hx);
        const n = this.phase2 ? 5 : 3;
        const sp = this.phase2 ? 115 : 95;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.32;
          g.shots.push(new Shot('fire', this.hx, this.hy - 6, Math.cos(a) * sp, Math.sin(a) * sp));
        }
        g.sfx('fire');
      }
    } else if (this.fireT <= 0 && this.stun <= 0) {
      this.mouth = 0.55;
      this.fireT = this.phase2 ? 2.1 : 3;
    }
  }

  hit(g: Game, box: Box, dmg: number, kind: HitKind, sx: number, sy: number): boolean {
    if (this.dying) return false;
    if (overlap(box, this.headBox())) {
      if (kind === 'frisbee' || kind === 'hook' || kind === 'spray') {
        this.stun = 1.6;
        this.mouth = 0;
        this.fireT = Math.max(this.fireT, 2.4);
        g.sfx('tink');
        return true;
      }
      if (this.flash > 0) return false;
      this.hp -= Math.min(dmg, 2);
      this.flash = 0.5;
      this.stun = 0.25;
      g.sfx('hit');
      if (this.hp > 0 && g.hp <= 2) g.pickups.push(new Pickup('heart', this.hx, Math.min(200, this.hy + 30)));
      if (this.hp <= 0) {
        this.dying = 0.001;
        g.sfx('bossdie');
        g.shots.length = 0;
      }
      return true;
    }
    if (overlap(box, this.bodyBox())) {
      if (kind !== 'bomb') g.sfx('tink');
      void sx;
      void sy;
      return kind !== 'bomb';
    }
    return false;
  }

  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    const A = g.art.dragon;
    if (this.dead) return;
    if (this.dying && Math.floor(this.dying * 16) % 2 === 0) return;
    const body = A.body[Math.floor(this.t * 2) % 2];
    shadow(c, ox + this.bx, oy + this.by - 2, 36);
    c.drawImage(body, Math.round(ox + this.bx - body.width / 2), Math.round(oy + this.by - body.height));
    // neck from body to head
    const nx = this.bx,
      ny = this.by - 30;
    for (let i = 1; i <= 4; i++) {
      const k = i / 5;
      const x = nx + (this.hx - nx) * k,
        y = ny + (this.hy - 14 - ny) * k + Math.sin(k * Math.PI) * 6;
      c.drawImage(A.neck, Math.round(ox + x - 8), Math.round(oy + y - 7));
    }
    const open = this.mouth > 0 && this.mouth < 0.45;
    const hurt = this.flash > 0 && Math.floor(this.flash * 20) % 2 === 0;
    const head = (hurt ? A.headHurt : A.head)[open ? 1 : 0];
    c.drawImage(head, Math.round(ox + this.hx - head.width / 2), Math.round(oy + this.hy - head.height));
  }
}

export class King extends Boss {
  hp = 6;
  maxHp = 6;
  x = 192;
  y = 150;
  vx = 60;
  vy = 40;
  mode: 'spin' | 'dizzy' | 'shoot' = 'spin';
  timer = 3.2;
  volleyT = 1.6;
  frame = 0;

  bodyBox(): Box {
    return { x0: this.x - 26, y0: this.y - 56, x1: this.x + 26, y1: this.y - 4 };
  }
  hurtBoxes() {
    return this.dying || this.mode === 'dizzy' ? [] : [this.bodyBox()];
  }
  solidBoxes() {
    return [];
  }

  dizzy(t: number) {
    this.mode = 'dizzy';
    this.timer = t;
  }

  update(g: Game, dt: number) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dying) {
      this.dieTick(g, dt, this.x, this.y - 30, 26, 24);
      return;
    }
    const low = this.hp <= 3;
    this.timer -= dt;
    if (this.mode === 'spin') {
      this.frame += dt * (low ? 14 : 10);
      const h = g.hero;
      const sp = low ? 92 : 70;
      const a = Math.atan2(h.y - this.y, h.x - this.x);
      this.vx += Math.cos(a) * 60 * dt;
      this.vy += Math.sin(a) * 60 * dt;
      const m = Math.hypot(this.vx, this.vy) || 1;
      this.vx = (this.vx / m) * sp;
      this.vy = (this.vy / m) * sp;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.x < 80) (this.x = 80), (this.vx = Math.abs(this.vx));
      if (this.x > 304) (this.x = 304), (this.vx = -Math.abs(this.vx));
      if (this.y < 116) (this.y = 116), (this.vy = Math.abs(this.vy));
      if (this.y > 214) (this.y = 214), (this.vy = -Math.abs(this.vy));
      this.volleyT -= dt;
      if (this.volleyT <= 0) {
        this.volleyT = low ? 1.3 : 1.8;
        const n = low ? 12 : 8;
        const off = Math.random() * Math.PI;
        for (let i = 0; i < n; i++) {
          const ang = off + (i / n) * Math.PI * 2;
          g.shots.push(new Shot('sock', this.x, this.y - 30, Math.cos(ang) * 95, Math.sin(ang) * 95));
        }
        g.sfx('shoot');
      }
      if (this.timer <= 0) this.dizzy(low ? 2 : 2.6);
    } else if (this.mode === 'dizzy') {
      if (this.timer <= 0) {
        this.mode = 'spin';
        this.timer = low ? 3 : 3.6;
        this.volleyT = 0.6;
      }
    }
  }

  hit(g: Game, box: Box, dmg: number, kind: HitKind): boolean {
    if (this.dying || !overlap(box, this.bodyBox())) return false;
    if (this.mode === 'spin') {
      if (kind === 'hook' || kind === 'bomb') {
        this.dizzy(3);
        g.sfx('switch');
        return true;
      }
      g.sfx('tink');
      return true;
    }
    if (kind === 'hook' || kind === 'frisbee') {
      this.timer = Math.max(this.timer, 1.5);
      g.sfx('tink');
      return true;
    }
    if (this.flash > 0) return false;
    this.hp -= Math.min(2, Math.max(1, dmg));
    this.flash = 0.5;
    g.sfx('hit');
    g.shake(0.15);
    if (this.hp <= 0) {
      this.dying = 0.001;
      g.sfx('bossdie');
      g.shots.length = 0;
    }
    return true;
  }

  draw(g: Game, c: CanvasRenderingContext2D, ox: number, oy: number) {
    if (this.dead) return;
    if (this.dying && Math.floor(this.dying * 16) % 2 === 0) return;
    const A = g.art.king;
    const hurt = this.flash > 0 && Math.floor(this.flash * 20) % 2 === 0;
    const im = hurt ? A.hurt : this.mode === 'dizzy' ? A.dizzy[Math.floor(this.t * 3) % 2] : A.spin[Math.floor(this.frame) % 4];
    const wob = this.mode === 'spin' ? Math.round(Math.sin(this.t * 30)) : 0;
    shadow(c, ox + this.x, oy + this.y - 2, 26);
    c.drawImage(im, Math.round(ox + this.x - im.width / 2 + wob), Math.round(oy + this.y - im.height));
    if (this.mode === 'dizzy') {
      for (let i = 0; i < 3; i++) {
        const a = this.t * 4 + (i * Math.PI * 2) / 3;
        c.fillStyle = '#ffe066';
        const sx = Math.round(ox + this.x + Math.cos(a) * 18),
          sy = Math.round(oy + this.y - 70 + Math.sin(a) * 4);
        c.fillRect(sx - 1, sy, 3, 1);
        c.fillRect(sx, sy - 1, 1, 3);
      }
    }
  }
}

export type DropKind = PickKind | ItemId;
