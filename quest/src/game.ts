import type { Art } from './art';
import { sound, Track } from './audio';
import { Boss, Box, boxAt, DIRS, Dragon, Enemy, Fx, HitKind, King, overlap, Pickup, PickKind, rand, shadow, Shot, Tool } from './ents';
import { canvas, ctx, drawText, INK, scaled } from './gfx';
import type { Dir } from './hero';
import { drawHud, frame, HUD_H, HudState } from './hud';
import type { Input } from './input';
import { ItemId, ITEM_NAMES } from './items';
import { title as titleArt } from './mock';
import { Room, Side } from './room';
import { RH, RW, T } from './tiles';
import { gridPos, neighbor, Npc, roomAt, START, Warp } from './world';

export const W = RW;
export const H = RH + HUD_H;
const OY = HUD_H;
const SAVE_KEY = 'clq-save-v1';
const POD_MAX = 12;

export interface Save {
  v: 1;
  maxHearts: number;
  quarters: number;
  pods: number;
  keys: number;
  softener: number;
  crystals: number;
  items: Partial<Record<ItemId, boolean>>;
  flags: Record<string, boolean>;
  b: ItemId | null;
  check: Warp;
  seen: string[];
  time: number;
  deaths: number;
  won?: boolean;
}

const newSave = (): Save => ({
  v: 1,
  maxHearts: 3,
  quarters: 0,
  pods: 0,
  keys: 0,
  softener: 0,
  crystals: 0,
  items: {},
  flags: {},
  b: null,
  check: START,
  seen: [],
  time: 0,
  deaths: 0,
});

export function loadSave(): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return s && s.v === 1 ? { ...newSave(), ...s } : null;
  } catch {
    return null;
  }
}

type HeroState = 'walk' | 'attack' | 'use' | 'hook' | 'fall' | 'hold';

export class Hero {
  x = 0;
  y = 0;
  dir: Dir = 'up';
  state: HeroState = 'walk';
  anim = 0;
  moving = false;
  atk = 0;
  invuln = 0;
  kbT = 0;
  kbx = 0;
  kby = 0;
  pushT = 0;
  pushDir: Dir | null = null;
  fallT = 0;
  eatenBy: Enemy | null = null;
  pull: { x: number; y: number } | null = null;
  hitSet = new Set<object>();
  bladeKind: 'blade' | 'wand' = 'blade';

  knock(dx: number, dy: number, t: number) {
    this.kbT = t;
    this.kbx = dx;
    this.kby = dy;
  }
  startPull(tx: number, ty: number, dir: Dir) {
    const [dx, dy] = DIRS[dir];
    this.pull = { x: (tx - dx) * T + T / 2, y: (ty - dy) * T + T - 3 };
  }
  body(): Box {
    return boxAt(this.x, this.y, 7, 22);
  }
}

type Mode = 'title' | 'play' | 'dialog' | 'hold' | 'scroll' | 'fade' | 'menu' | 'dying' | 'over' | 'win';

const B_SLOTS: ItemId[] = ['frisbee', 'pod', 'spray', 'line', 'softener'];

const GET_TEXT: Partial<Record<ItemId, string[][]>> = {
  blade: [['You got the PLUNGER BLADE!', 'Press A to swing it.'], ['Cut bushes, whack lint, and', 'save Sudsville!']],
  wand: [['You got the WASH WAND!', 'Double power. At full health', 'it fires a stream of suds!']],
  frisbee: [['You got the FRISBEE SHEET!', 'Press B to throw it. It stuns', 'foes and fetches far-off loot.']],
  line: [['You got the CLOTHESLINE!', 'Press B to hook posts and', 'zip across gaps.']],
  shield: [['IRONING BOARD! It blocks small', 'shots while you face them.']],
  spray: [['SPRAY BOTTLE! Press B to squirt.', 'Static Wizards hate water.']],
  pod: [['You got POD BOMBS!', 'Press B to drop one. They blast', 'cracked rocks and foes.']],
  softener: [['FABRIC SOFTENER! Pick it with B', 'to refill your hearts. It saves', 'you automatically, too.']],
  key: [['You got a SMALL KEY!', 'Walk into a locked door to', 'open it.']],
  heartbig: [['HEART CONTAINER!', 'Your life grows by one heart.']],
};

const DESC: Record<string, [string, string]> = {
  frisbee: ['Toss it like a frisbee. It stuns', 'foes and fetches far-off loot.'],
  pod: ['Drop a pod bomb to blast foes', 'and cracked rocks.'],
  spray: ['Squirt a jet of water. Stuns', 'foes and shorts out wizards.'],
  line: ['Hook posts to zip over gaps.', 'It snags foes and loot, too.'],
  softener: ['Drink it to refill every heart.', 'One use. Restock at the shop.'],
  none: ['Find items, then pick one here', 'to use with the B button.'],
};

const MAJOR: (ItemId | 'quarters')[] = ['blade', 'wand', 'frisbee', 'line', 'heartbig', 'crystal'];

interface DialogState {
  pages: string[][];
  page: number;
  chars: number;
  done?: () => void;
}

export class Game {
  mode: Mode = 'title';
  buf = canvas(W, H);
  g = ctx(this.buf);
  t = 0;
  save: Save = newSave();
  hp = 6;
  hero = new Hero();
  room!: Room;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  pickups: Pickup[] = [];
  fx: Fx[] = [];
  tools: Tool[] = [];
  boss: Boss | null = null;
  cleared = new Set<string>();
  entry = { x: 0, y: 0, dir: 'up' as Dir };
  dlg: DialogState | null = null;
  holdS: { item: ItemId | 'quarters'; t: number; then?: () => void } | null = null;
  scrollS: { dir: Dir; t: number; from: HTMLCanvasElement; to: Room; x0: number; y0: number; x1: number; y1: number } | null = null;
  fadeS: { t: number; out: boolean; act: () => void; after?: () => void } | null = null;
  menuIdx = 0;
  titleIdx = 0;
  private winBg: HTMLCanvasElement | null = null;
  overIdx = 0;
  winIdx = 0;
  shakeT = 0;
  refill = 0;
  lowT = 0;
  taps: { x: number; y: number }[] = [];
  shopLock = -1;
  useCd = 0;
  dyingT = 0;
  private titleBg: HTMLCanvasElement | null = null;
  private hasSave = !!loadSave();
  onQuitToSurvivor: () => void = () => (location.href = '../');

  constructor(
    public art: Art,
    public input: Input,
  ) {
    sound.startMusic('title');
  }

  // ======================================================================
  // helpers used by entities
  // ======================================================================
  sfx(n: string) {
    sound.play(n);
  }
  shake(t: number) {
    this.shakeT = Math.max(this.shakeT, t);
  }
  text(s: string, x: number, y: number, col = '#ffffff', align: 'left' | 'center' | 'right' = 'left') {
    drawText(this.g, s, x, y, col, 8, align);
  }
  get flags() {
    return this.save.flags;
  }
  get maxHp() {
    return this.save.maxHearts * 2;
  }

  // ======================================================================
  // save / load / start
  // ======================================================================
  persist() {
    const d = this.room?.def;
    if (d) this.save.check = d.kind === 'dun' && d.checkpoint ? d.checkpoint : START;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
      this.hasSave = true;
    } catch {
      /* storage full or blocked: play on without saving */
    }
  }

  newGame() {
    this.save = newSave();
    this.hp = this.maxHp;
    this.cleared.clear();
    this.fadeTo(
      () => this.enterRoom(START.room, START.x * T, START.y * T, START.dir),
      () =>
        this.dialog([
          ['Laundry day in Sudsville...', 'until a LINT STORM rolled in', 'over the hills!'],
          ['Captain Laundry! Go see Granny', 'Gloria at the laundromat.'],
        ]),
    );
  }

  continueGame() {
    const s = loadSave();
    if (!s) return this.newGame();
    this.save = s;
    this.hp = Math.min(this.maxHp, 6);
    this.cleared.clear();
    const c = s.check;
    this.fadeTo(() => this.enterRoom(c.room, c.x * T, c.y * T, c.dir));
  }

  toTitle() {
    this.mode = 'title';
    this.titleIdx = 0;
    this.hasSave = !!loadSave();
    sound.startMusic('title');
  }

  // ======================================================================
  // rooms
  // ======================================================================
  enterRoom(id: string, x: number, y: number, dir: Dir, via?: Side) {
    const prevKind = this.room?.def.kind;
    const prevDungeon = this.room?.def.dungeon;
    this.room = new Room(id, this.save.flags);
    const d = this.room.def;
    if (d.kind === 'dun' && (prevKind !== 'dun' || prevDungeon !== d.dungeon)) this.cleared.clear();
    const h = this.hero;
    h.x = x;
    h.y = y;
    h.dir = dir;
    h.state = 'walk';
    h.kbT = 0;
    h.pull = null;
    h.eatenBy = null;
    h.pushT = 0;
    this.entry = { x, y, dir };
    this.enemies = [];
    this.shots = [];
    this.tools = [];
    this.fx = [];
    this.pickups = [];
    this.boss = null;
    this.shopLock = -1;
    this.room.graceSide = via ?? null;
    if (!this.cleared.has(id))
      for (const [type, tx, ty] of d.enemies ?? []) this.enemies.push(new Enemy(type, tx * T + T / 2, ty * T + T - 2, d.kind === 'over'));
    if (d.clearKey && this.cleared.has(id) && !this.flags[d.clearKey]) this.spawnKey();
    if (d.boss) {
      if (!this.flags[d.bossFlag!]) this.boss = d.boss === 'dragon' ? new Dragon() : new King();
      else this.spawnBossRewards();
    }
    if (!this.save.seen.includes(id)) this.save.seen.push(id);
    sound.startMusic(this.musicFor());
    this.persist();
  }

  musicFor(): Track {
    const d = this.room.def;
    if (d.boss && this.flags[d.bossFlag!]) return 'dungeon';
    return d.music;
  }

  spawnKey() {
    const d = this.room.def;
    this.pickups.push(new Pickup('key', 192, 150, 999, d.clearKey));
    this.sfx('secret');
  }

  spawnBossRewards() {
    const d = this.room.def;
    const hf = d.bossFlag + '-heart';
    if (!this.flags[hf]) this.pickups.push(new Pickup('heartbig', 152, 190, 999, hf, false));
    const cf = 'crystal' + d.dungeon;
    if (!this.flags[cf]) this.pickups.push(new Pickup('crystal', 232, 190, 999, cf, false));
  }

  fadeTo(act: () => void, after?: () => void) {
    this.mode = 'fade';
    this.fadeS = { t: 0, out: true, act, after };
  }

  warp(w: Warp) {
    this.sfx('door');
    this.fadeTo(() => this.enterRoom(w.room, w.x * T, w.y * T, w.dir), () => this.afterWarp());
  }

  /** Auto-talk when walking into a house or cave for the first time. */
  afterWarp() {
    const d = this.room.def;
    const n = d.npc;
    if (!n || d.kind === 'over') return;
    if (n.give && !this.flags[n.give.flag]) return this.talk(n);
    if (d.pedestal && !this.flags[d.pedestal.flag]) return this.dialog(n.talk);
    if (d.shop && !this.flags['shop-hello']) {
      this.flags['shop-hello'] = true;
      this.dialog(n.talk);
    }
  }

  startScroll(dir: Dir) {
    const next = neighbor(this.room.id, dir);
    if (!next) return false;
    const h = this.hero;
    const from = canvas(RW, RH);
    this.renderRoom(ctx(from), this.room, 0, 0, false);
    const to = new Room(next, this.save.flags);
    let x1 = h.x,
      y1 = h.y;
    if (dir === 'left') x1 = RW - 8;
    if (dir === 'right') x1 = 8;
    if (dir === 'up') y1 = RH - 2;
    if (dir === 'down') y1 = 12;
    this.scrollS = { dir, t: 0, from, to, x0: h.x, y0: h.y, x1, y1 };
    this.mode = 'scroll';
    this.tools = [];
    this.shots = [];
    return true;
  }

  // ======================================================================
  // main update
  // ======================================================================
  update(dt: number) {
    this.input.poll();
    this.t += dt;
    if (this.shakeT > 0) this.shakeT -= dt;
    switch (this.mode) {
      case 'title':
        this.updTitle();
        break;
      case 'play':
        this.save.time += dt;
        this.updPlay(dt);
        break;
      case 'dialog':
        this.updDialog(dt);
        break;
      case 'hold':
        this.updHold(dt);
        break;
      case 'scroll':
        this.updScroll(dt);
        break;
      case 'fade':
        this.updFade(dt);
        break;
      case 'menu':
        this.updMenu();
        break;
      case 'dying':
        this.updDying(dt);
        break;
      case 'over':
        this.updOver();
        break;
      case 'win':
        this.updWin();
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

  updTitle() {
    const opts = 3;
    const prev = this.titleIdx;
    this.titleIdx = this.menuNav(this.titleIdx, opts);
    if (this.titleIdx === 1 && !this.hasSave) this.titleIdx = prev === 0 ? 2 : 0;
    const tapped = this.tapRow(16, 152, 132, 16, opts);
    if (tapped >= 0) this.titleIdx = tapped;
    if (this.input.confirm() || tapped >= 0) {
      if (this.titleIdx === 1 && !this.hasSave) return this.sfx('tink');
      this.sfx('select');
      if (this.titleIdx === 0) this.newGame();
      else if (this.titleIdx === 1) this.continueGame();
      else this.onQuitToSurvivor();
    }
  }

  updFade(dt: number) {
    const f = this.fadeS!;
    f.t += dt;
    if (f.out && f.t >= 0.25) {
      f.act();
      f.out = false;
      f.t = 0;
    } else if (!f.out && f.t >= 0.25) {
      this.fadeS = null;
      if (this.mode === 'fade') this.mode = 'play';
      f.after?.();
    }
  }

  updScroll(dt: number) {
    const s = this.scrollS!;
    s.t += dt / 0.6;
    const h = this.hero;
    h.anim += dt;
    h.moving = true;
    if (s.t >= 1) {
      this.scrollS = null;
      const via: Side = { up: 's', down: 'n', left: 'e', right: 'w' }[s.dir] as Side;
      this.enterRoom(s.to.id, s.x1, s.y1, s.dir, via);
      this.mode = 'play';
    }
  }

  updDialog(dt: number) {
    const d = this.dlg!;
    const page = d.pages[d.page];
    const total = page.reduce((a, l) => a + l.length, 0);
    if (d.chars < total) {
      const before = Math.floor(d.chars);
      d.chars += dt * 50;
      if (Math.floor(d.chars) !== before && before % 2 === 0) this.sfx('text');
      if (this.input.confirm() || this.input.pressed('b') || this.taps.length) d.chars = total;
      return;
    }
    if (this.input.confirm() || this.input.pressed('b') || this.taps.length) {
      this.sfx('cursor');
      d.page++;
      d.chars = 0;
      if (d.page >= d.pages.length) {
        this.dlg = null;
        this.mode = 'play';
        d.done?.();
      }
    }
  }

  dialog(pages: string[][], done?: () => void) {
    this.dlg = { pages, page: 0, chars: 0, done };
    this.mode = 'dialog';
    this.input.release();
  }

  updHold(dt: number) {
    const s = this.holdS!;
    s.t += dt;
    if (s.t > 1.3) {
      this.holdS = null;
      this.hero.state = 'walk';
      this.mode = 'play';
      s.then?.();
    }
  }

  // ======================================================================
  // gameplay
  // ======================================================================
  updPlay(dt: number) {
    if (this.input.pressed('start')) {
      this.mode = 'menu';
      this.menuIdx = Math.max(0, B_SLOTS.indexOf(this.save.b ?? 'frisbee'));
      this.sfx('select');
      return;
    }
    const h = this.hero;
    if (this.useCd > 0) this.useCd -= dt;
    if (this.refill > 0) {
      this.refill -= dt;
      if (Math.floor(this.refill * 12) !== Math.floor((this.refill + dt) * 12) && this.hp < this.maxHp) {
        this.hp++;
        this.sfx('heart');
      }
    }
    if (this.hp <= 2 && this.hp > 0) {
      this.lowT -= dt;
      if (this.lowT <= 0) {
        this.lowT = 1.1;
        this.sfx('low');
      }
    }
    this.updHero(dt);
    if (this.mode !== 'play') return;

    const room = this.room;
    if (room.graceSide) {
      // the hero's whole feet box must be inside, or a closing door would pin them
      const x0 = Math.floor((h.x - 6) / T),
        x1 = Math.floor((h.x + 6 - 0.01) / T),
        y0 = Math.floor((h.y - 8) / T),
        y1 = Math.floor((h.y - 0.01) / T);
      if (x0 >= 2 && x1 <= 13 && y0 >= 2 && y1 <= 8) {
        const wasOpen = room.doorState(room.graceSide) === 'open';
        room.graceSide = null;
        if (room.def.boss && this.boss) room.trapArmed = true;
        if (wasOpen && room.doorState({ up: 's', down: 'n', left: 'e', right: 'w' }[h.dir] as Side) !== 'open') this.sfx('door');
      }
    }

    for (const e of this.enemies) e.update(this, dt);
    this.boss?.update(this, dt);
    for (const s of this.shots) s.update(this, dt);
    for (const tl of this.tools) tl.update(this, dt);
    for (const p of this.pickups) p.update(dt);
    for (const f of this.fx) f.update(dt);
    this.updBlocks(dt);
    this.collide();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.shots = this.shots.filter((s) => !s.dead);
    this.tools = this.tools.filter((tl) => !tl.dead);
    this.pickups = this.pickups.filter((p) => !p.dead);
    this.fx = this.fx.filter((f) => !f.dead);
  }

  /** `safe` also refuses pits, so corner nudging never slides the hero into one. */
  private heroFree(x: number, y: number, safe = false) {
    if (!this.room.boxFree(x - 6, y - 8, x + 6, y, safe ? 'walk' : 'hero')) return false;
    if (this.boss) {
      const b = boxAt(x, y, 6, 8);
      for (const s of this.boss.solidBoxes()) if (overlap(b, s)) return false;
    }
    return true;
  }

  /** Move with sliding and corner nudging; returns whether any progress was made. */
  private moveHero(dx: number, dy: number, nudge = true, safe = false): boolean {
    const h = this.hero;
    let moved = false;
    if (dx) {
      if (this.heroFree(h.x + dx, h.y, safe)) {
        h.x += dx;
        moved = true;
      } else if (nudge && !dy) {
        for (let k = 1; k <= 11; k++) {
          const s = [k, -k].find((o) => this.heroFree(h.x + dx, h.y + o, true) && this.heroFree(h.x, h.y + Math.sign(o), true));
          if (s !== undefined) {
            h.y += Math.sign(s) * Math.min(Math.abs(dx), k);
            moved = true;
            break;
          }
        }
      }
    }
    if (dy) {
      if (this.heroFree(h.x, h.y + dy, safe)) {
        h.y += dy;
        moved = true;
      } else if (nudge && !dx) {
        for (let k = 1; k <= 11; k++) {
          const s = [k, -k].find((o) => this.heroFree(h.x + o, h.y + dy, true) && this.heroFree(h.x + Math.sign(o), h.y, true));
          if (s !== undefined) {
            h.x += Math.sign(s) * Math.min(Math.abs(dy), k);
            moved = true;
            break;
          }
        }
      }
    }
    return moved;
  }

  private frontTile(): [number, number] {
    const h = this.hero;
    const [dx, dy] = DIRS[h.dir];
    return [Math.floor((h.x + dx * 13) / T), Math.floor((h.y - 4 + dy * 12) / T)];
  }

  updHero(dt: number) {
    const h = this.hero;
    const inp = this.input;
    if (h.invuln > 0) h.invuln -= dt;
    if (h.eatenBy) {
      if (inp.pressed('a') || inp.pressed('b')) h.eatenBy.timer -= 0.22;
      return;
    }
    if (h.state === 'fall') {
      h.fallT += dt;
      if (h.fallT > 0.7) {
        h.state = 'walk';
        h.x = this.entry.x;
        h.y = this.entry.y;
        h.dir = this.entry.dir;
        // nudge back inside from the doorway
        const [dx, dy] = DIRS[h.dir];
        for (let i = 0; i < 20 && !this.room.boxFree(h.x - 6, h.y - 8, h.x + 6, h.y, 'walk'); i++) {
          h.x += dx * 2;
          h.y += dy * 2;
        }
        this.hurtHero(2, h.x, h.y, true);
      }
      return;
    }
    if (h.state === 'hold') return;
    if (h.state === 'hook') {
      if (h.pull) {
        const d = Math.hypot(h.pull.x - h.x, h.pull.y - h.y);
        const step = 260 * dt;
        if (d <= step) {
          h.x = h.pull.x;
          h.y = h.pull.y;
          h.pull = null;
          h.state = 'walk';
          this.entry = { x: h.x, y: h.y, dir: h.dir };
        } else {
          h.x += ((h.pull.x - h.x) / d) * step;
          h.y += ((h.pull.y - h.y) / d) * step;
        }
      }
      return;
    }
    if (h.kbT > 0) {
      h.kbT -= dt;
      this.moveHero(h.kbx * 210 * dt, 0, false, true);
      this.moveHero(0, h.kby * 210 * dt, false, true);
      this.checkPit();
      return;
    }
    if (h.state === 'attack' || h.state === 'use') {
      h.atk += dt;
      if (h.state === 'attack') this.bladeHits();
      if (h.atk >= (h.state === 'attack' ? 0.26 : 0.16)) h.state = 'walk';
      return;
    }

    // walking
    const [mx, my] = inp.move();
    const pd = inp.primaryDir() as Dir | null;
    if (pd) h.dir = pd;
    h.moving = !!(mx || my);
    if (h.moving) {
      h.anim += dt;
      const sp = 88 * dt * (mx && my ? 0.7071 : 1);
      const before = [h.x, h.y];
      this.moveHero(mx * sp, my * sp);
      const stuck = before[0] === h.x && before[1] === h.y;
      this.bump(stuck, mx, my, dt);
    } else h.pushT = 0;

    // edges and warps
    this.checkEdges();
    if (this.mode !== 'play') return;
    const tx = Math.floor(h.x / T),
      ty = Math.floor((h.y - 4) / T);
    const tile = this.room.tile(tx, ty);
    const def = this.room.def;
    if (tile === 'D' && def.warps?.[`${tx},${ty}`]) return this.warp(def.warps[`${tx},${ty}`]);
    if (tile === 'E' && def.exitWarp) return this.warp(def.exitWarp);
    this.checkPit();
    if (h.state !== 'walk') return;
    this.checkTouches();

    if (inp.pressed('a')) this.pressA();
    else if (inp.pressed('b')) this.useB();
  }

  private checkPit() {
    const h = this.hero;
    const t = this.room.tile(Math.floor(h.x / T), Math.floor((h.y - 4) / T));
    if ((t === 'p' || t === 'g') && h.state !== 'hook') {
      h.state = 'fall';
      h.fallT = 0;
      h.kbT = 0;
      this.sfx('fall');
    }
  }

  private checkEdges() {
    const h = this.hero;
    const d = this.room.def;
    let dir: Dir | null = null;
    if (h.x < 5) dir = 'left';
    else if (h.x > RW - 5) dir = 'right';
    else if (h.y < 10) dir = 'up';
    else if (h.y > RH - 2) dir = 'down';
    if (!dir) return;
    if (d.kind === 'dun' && dir === 'down' && d.doors?.s === 'exit') return this.warp(d.exitWarp!);
    if (!this.startScroll(dir)) {
      h.x = Math.max(5, Math.min(RW - 5, h.x));
      h.y = Math.max(10, Math.min(RH - 2, h.y));
    }
  }

  /** Walking into things: push blocks, open locks and chests. */
  private bump(stuck: boolean, mx: number, my: number, dt: number) {
    const h = this.hero;
    if (!stuck || (mx && my)) {
      h.pushT = 0;
      return;
    }
    const [tx, ty] = this.frontTile();
    const room = this.room;
    const t = room.tile(tx, ty);
    if (t === 'd') {
      const side = room.doorSide(tx, ty);
      if (!side) return;
      const st = room.doorState(side);
      const spec = room.def.doors![side];
      if ((st === 'locked' || st === 'boss') && this.save.keys > 0) {
        this.save.keys--;
        this.flags[spec.split(':')[1]] = true;
        this.sfx('unlock');
        this.persist();
      }
      return;
    }
    if (t === 'C') return this.openChest();
    const b = room.blockAt(tx, ty);
    if (b && !b.fixed && !b.t) {
      if (h.pushDir !== h.dir) {
        h.pushDir = h.dir;
        h.pushT = 0;
      }
      h.pushT += dt;
      if (h.pushT > 0.3) {
        h.pushT = 0;
        const [dx, dy] = DIRS[h.dir];
        const nx = tx + dx,
          ny = ty + dy;
        const dest = room.tile(nx, ny);
        const free = (dest === '.' || dest === 's' || dest === 'L') && !room.blockAt(nx, ny) && !this.enemies.some((e) => Math.floor(e.x / T) === nx && Math.floor((e.y - 4) / T) === ny);
        if (free) {
          b.t = 0.0001;
          b.ox = -dx * T;
          b.oy = -dy * T;
          b.tx = nx;
          b.ty = ny;
          this.sfx('push');
        }
      }
    }
  }

  private updBlocks(dt: number) {
    const room = this.room;
    for (const b of room.blocks) {
      if (!b.t) continue;
      b.t += dt;
      const k = Math.min(1, b.t / 0.28);
      const sx = Math.sign(b.ox),
        sy = Math.sign(b.oy);
      b.ox = sx * T * (1 - k);
      b.oy = sy * T * (1 - k);
      if (k >= 1) {
        b.t = 0;
        b.ox = b.oy = 0;
        this.blockMoved();
      }
    }
  }

  private blockMoved() {
    const room = this.room;
    const pz = room.def.puzzle;
    if (!pz || this.flags[pz.flag]) return;
    let solved = false;
    if (pz.kind === 'any') solved = true;
    else {
      const sw = room.switches();
      solved = sw.length > 0 && sw.every(([x, y]) => room.blockAt(x, y));
      if (sw.some(([x, y]) => room.blockAt(x, y))) this.sfx('switch');
    }
    if (solved) {
      this.flags[pz.flag] = true;
      for (const b of room.blocks) b.fixed = true;
      this.sfx('secret');
      this.persist();
    }
  }

  private openChest() {
    const c = this.room.def.chest;
    if (!c || this.flags[c.flag]) return;
    this.flags[c.flag] = true;
    this.sfx('door');
    this.giveItem(c.item, c.amount);
  }

  private pressA() {
    const h = this.hero;
    const [tx, ty] = this.frontTile();
    const room = this.room;
    const t = room.tile(tx, ty);
    const key = `${tx},${ty}`;
    if (t === 'S' || t === 'W') {
      const pages = room.def.signs?.[key];
      if (t === 'W' && this.hp < this.maxHp) {
        this.refill = (this.maxHp - this.hp) / 12 + 0.1;
        this.fx.push(new Fx('sparkle', h.x, h.y - 20));
      }
      if (pages) return this.dialog(pages);
    }
    if (t === 'N' && room.def.npc) return this.talk(room.def.npc);
    if (t === 'C') return this.openChest();
    if (!this.save.items.blade) return;
    h.state = 'attack';
    h.atk = 0;
    h.hitSet.clear();
    h.bladeKind = this.save.items.wand ? 'wand' : 'blade';
    this.sfx('swing');
    if (this.save.items.wand && this.hp >= this.maxHp && !this.tools.some((x) => x.kind === 'beam')) {
      const [dx, dy] = DIRS[h.dir];
      this.tools.push(new Tool('beam', h.x + dx * 16, h.y - 13 + dy * 12, h.dir));
      this.sfx('beam');
    }
  }

  talk(n: Npc) {
    if (n.give) {
      if (!this.flags[n.give.flag]) {
        const gv = n.give;
        return this.dialog(n.talk, () => {
          this.flags[gv.flag] = true;
          if (gv.item === 'quarters') this.giveQuarters(gv.amount ?? 0);
          else this.giveItem(gv.item);
        });
      }
      return this.dialog(n.after ?? n.talk);
    }
    if (n.after && this.save.items.blade) return this.dialog(n.after);
    this.dialog(n.talk);
  }

  private useB() {
    const s = this.save;
    const b = s.b;
    const h = this.hero;
    if (!b || this.useCd > 0) return;
    const [dx, dy] = DIRS[h.dir];
    switch (b) {
      case 'frisbee':
        if (this.tools.some((x) => x.kind === 'frisbee')) return;
        this.tools.push(new Tool('frisbee', h.x + dx * 10, h.y - 13 + dy * 8, h.dir));
        break;
      case 'pod':
        if (s.pods <= 0 || this.tools.filter((x) => x.kind === 'bomb').length >= 2) return this.sfx('tink');
        s.pods--;
        this.tools.push(new Tool('bomb', h.x + dx * 18, h.y - 7 + dy * 16, h.dir));
        break;
      case 'spray':
        this.tools.push(new Tool('jet', h.x + dx * 14, h.y - 13 + dy * 10, h.dir));
        this.sfx('spray');
        this.useCd = 0.35;
        break;
      case 'line':
        if (this.tools.some((x) => x.kind === 'hook')) return;
        this.tools.push(new Tool('hook', h.x + dx * 10, h.y - 12 + dy * 6, h.dir));
        h.state = 'hook';
        return;
      case 'softener':
        if (s.softener <= 0) return;
        s.softener = 0;
        this.refill = (this.maxHp - this.hp) / 12 + 0.1;
        this.fx.push(new Fx('sparkle', h.x, h.y - 20));
        this.sfx('heart');
        s.b = this.firstB();
        break;
      default:
        return;
    }
    h.state = 'use';
    h.atk = 0;
  }

  private ownsB(id: ItemId) {
    return id === 'softener' ? this.save.softener > 0 : !!this.save.items[id];
  }
  private firstB(): ItemId | null {
    return B_SLOTS.find((x) => this.ownsB(x)) ?? null;
  }

  /** Blade hitbox, relative to the hero's feet. */
  bladeBox(): Box {
    const h = this.hero;
    const { x, y } = h;
    switch (h.dir) {
      case 'down':
        return { x0: x - 3, y0: y - 6, x1: x + 14, y1: y + 16 };
      case 'up':
        return { x0: x - 2, y0: y - 48, x1: x + 15, y1: y - 18 };
      case 'right':
        return { x0: x + 4, y0: y - 22, x1: x + 33, y1: y - 5 };
      default:
        return { x0: x - 33, y0: y - 22, x1: x - 4, y1: y - 5 };
    }
  }

  private bladeHits() {
    const h = this.hero;
    if (h.atk < 0.04 || h.atk > 0.2) return;
    const bx = this.bladeBox();
    const dmg = h.bladeKind === 'wand' ? 2 : 1;
    for (const e of this.enemies) {
      if (h.hitSet.has(e) || !overlap(bx, e.body())) continue;
      if (e.hit(this, dmg, h.x, h.y - 10, 'blade')) h.hitSet.add(e);
    }
    if (this.boss && !h.hitSet.has(this.boss) && this.boss.hit(this, bx, dmg, 'blade', h.x, h.y)) {
      h.hitSet.add(this.boss);
      if (this.boss instanceof King && this.boss.mode === 'spin') {
        const [dx, dy] = DIRS[h.dir];
        h.knock(-dx, -dy, 0.18);
      }
    }
    // cut bushes
    const room = this.room;
    for (let ty = Math.floor(bx.y0 / T); ty <= Math.floor((bx.y1 - 1) / T); ty++)
      for (let tx = Math.floor(bx.x0 / T); tx <= Math.floor((bx.x1 - 1) / T); tx++) {
        const c = room.tile(tx, ty);
        if (c !== 'B' && c !== '!') continue;
        const cx = tx * T + T / 2,
          cy = ty * T + T / 2;
        if (cx < bx.x0 - 4 || cx > bx.x1 + 4 || cy < bx.y0 - 4 || cy > bx.y1 + 4) continue;
        this.fx.push(new Fx('leaf', cx, cy));
        this.sfx('cut');
        if (c === '!') {
          room.tiles[ty][tx] = 'D';
          this.flags[room.secretFlag(tx, ty)] = true;
          this.sfx('secret');
          this.persist();
        } else {
          room.tiles[ty][tx] = '.';
          if (Math.random() < 0.22) this.dropAt(cx, cy + 10);
        }
      }
    if (room.tile(Math.floor((bx.x0 + bx.x1) / 2 / T), Math.floor((bx.y0 + bx.y1) / 2 / T)) === 'o') this.hitOrb();
  }

  hitOrb() {
    const def = this.room.def;
    if (!def.orbFlag || this.flags[def.orbFlag]) return;
    this.flags[def.orbFlag] = true;
    const room = this.room;
    room.tiles.forEach((r, y) => r.forEach((c, x) => c === 'g' && (room.tiles[y][x] = '.')));
    this.sfx('switch');
    setTimeout(() => this.sfx('secret'), 250);
    this.shake(0.2);
    this.persist();
  }

  toolHitsTile(tl: Tool) {
    const tx = Math.floor(tl.x / T),
      ty = Math.floor(tl.y / T);
    if (this.room.tile(tx, ty) === 'o' && tl.kind !== 'hook') this.hitOrb();
  }

  bombAt(x: number, y: number) {
    const r = 36;
    const box: Box = { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
    for (const e of this.enemies) if (overlap(box, e.body())) e.hit(this, 3, x, y, 'bomb');
    this.boss?.hit(this, box, 2, 'bomb', x, y);
    const room = this.room;
    let opened = false;
    room.tiles.forEach((row, ty) =>
      row.forEach((c, tx) => {
        if (c !== 'k') return;
        if (Math.hypot(tx * T + T / 2 - x, ty * T + T / 2 - y) < 44) opened = true;
      }),
    );
    if (opened) {
      this.flags['crack:' + room.id] = true;
      room.tiles.forEach((row, ty) => row.forEach((c, tx) => c === 'k' && (room.tiles[ty][tx] = room.def.warps?.[`${tx},${ty}`] ? 'D' : ',')));
      setTimeout(() => this.sfx('secret'), 200);
      this.persist();
    }
  }

  private checkTouches() {
    const h = this.hero;
    const room = this.room;
    // the rinse spring heals on touch
    const [tx, ty] = this.frontTile();
    if (room.tile(tx, ty) === 'h' && this.hp < this.maxHp && this.refill <= 0) {
      this.refill = (this.maxHp - this.hp) / 12 + 0.1;
      this.fx.push(new Fx('sparkle', h.x, h.y - 20));
      if (!this.flags['spring-told']) {
        this.flags['spring-told'] = true;
        this.dialog([['The Rinse Spring!', 'Its fresh water refills', 'your hearts.']]);
      }
    }
    // shop items
    const shop = room.def.shop;
    if (shop) {
      const hb = h.body();
      let on = -1;
      shop.forEach((it, i) => {
        if (!this.shopVisible(it.item)) return;
        const ix = it.x * T,
          iy = 6 * T + 4;
        if (overlap(hb, { x0: ix - 8, y0: iy - 14, x1: ix + 8, y1: iy })) on = i;
      });
      if (on !== this.shopLock) {
        this.shopLock = on;
        if (on >= 0) this.buy(shop[on].item, shop[on].price);
      }
    }
    // cave pedestal
    const ped = room.def.pedestal;
    if (ped && !this.flags[ped.flag] && overlap(h.body(), { x0: 184, y0: 140, x1: 200, y1: 156 })) {
      this.flags[ped.flag] = true;
      this.giveItem(ped.item);
    }
  }

  shopVisible(item: ItemId) {
    return !((item === 'shield' || item === 'spray') && this.save.items[item]);
  }

  private buy(item: ItemId, price: number) {
    const s = this.save;
    if (item === 'pod' && s.pods >= POD_MAX) return this.dialog([['Your pod bag is full!']]);
    if (item === 'softener' && s.softener > 0) return this.dialog([['You can only carry one bottle', 'of softener at a time.']]);
    if (s.quarters < price) {
      this.sfx('tink');
      return this.dialog([[`That's ${price} quarters, Captain.`, 'Come back when you have more!']]);
    }
    s.quarters -= price;
    this.sfx('coins');
    this.giveItem(item, item === 'pod' ? 4 : undefined);
  }

  giveQuarters(n: number) {
    this.save.quarters = Math.min(999, this.save.quarters + n);
    this.hold('quarters', () => this.dialog([[`You got ${n} QUARTERS!`]]));
  }

  giveItem(item: ItemId, amount?: number) {
    const s = this.save;
    switch (item) {
      case 'pod':
        s.items.pod = true;
        s.pods = Math.min(POD_MAX, s.pods + (amount ?? 4));
        if (!s.b) s.b = 'pod';
        break;
      case 'softener':
        s.softener = 1;
        if (!s.b) s.b = 'softener';
        break;
      case 'key':
        s.keys++;
        break;
      case 'heartbig':
        s.maxHearts = Math.min(16, s.maxHearts + 1);
        this.hp = this.maxHp;
        break;
      default:
        s.items[item] = true;
        if (!s.b && B_SLOTS.includes(item)) s.b = item;
    }
    const text = GET_TEXT[item] ?? [[`You got the ${ITEM_NAMES[item]}!`]];
    const pages = item === 'pod' && amount && s.flags['told-pod'] ? [[`You got ${amount} POD BOMBS!`]] : text;
    if (item === 'pod') s.flags['told-pod'] = true;
    this.persist();
    this.hold(item, () => this.dialog(pages));
  }

  hold(item: ItemId | 'quarters', then?: () => void) {
    this.holdS = { item, t: 0, then };
    this.mode = 'hold';
    this.hero.state = 'hold';
    this.hero.kbT = 0;
    this.sfx(MAJOR.includes(item) ? 'fanfare' : 'item');
    sound.duckFor(MAJOR.includes(item) ? 1.4 : 1);
  }

  collect(p: Pickup) {
    if (p.dead) return;
    p.dead = true;
    const s = this.save;
    const h = this.hero;
    if (p.flag) s.flags[p.flag] = true;
    switch (p.kind) {
      case 'quarter':
        s.quarters = Math.min(999, s.quarters + 1);
        this.sfx('coin');
        break;
      case 'quarter5':
        s.quarters = Math.min(999, s.quarters + 5);
        this.sfx('coins');
        break;
      case 'heart':
        this.hp = Math.min(this.maxHp, this.hp + 2);
        this.sfx('heart');
        break;
      case 'pods':
        s.pods = Math.min(POD_MAX, s.pods + 2);
        this.sfx('key');
        break;
      case 'key':
        this.giveItem('key');
        break;
      case 'heartbig':
        this.giveItem('heartbig');
        break;
      case 'crystal': {
        s.crystals++;
        const dn = this.room.def.dungeon;
        this.persist();
        this.hold('crystal', () => {
          if (dn === 2) {
            s.won = true;
            this.persist();
            this.dialog([['The FINAL FRESH CRYSTAL!', 'The Spin Cycle King is rinsed', 'and the lint storm clears!']], () => this.win());
          } else
            this.dialog([['You got a FRESH CRYSTAL!', 'The lint storm is weakening...'], ['One more crystal waits in', 'Spin Cycle Keep, on the', 'peaks to the north-west.']], () =>
              this.warp(this.room.def.exitWarp ?? roomAt('d1:1,3').exitWarp!),
            );
        });
        break;
      }
    }
    void h;
  }

  dropAt(x: number, y: number) {
    const r = Math.random();
    let k: PickKind = 'quarter';
    if (r < 0.32) k = 'heart';
    else if (r < 0.42) k = 'quarter5';
    else if (r < 0.56 && this.save.items.pod) k = 'pods';
    this.pickups.push(new Pickup(k, x, y));
  }

  enemyDied(e: Enemy) {
    if (Math.random() < 0.45) this.dropAt(e.x, e.y);
    const d = this.room.def;
    if (this.enemies.every((x) => x.dead)) {
      if (d.kind === 'dun') this.cleared.add(this.room.id);
      if (d.clearKey && !this.flags[d.clearKey]) this.spawnKey();
    }
  }

  bossDefeated() {
    const d = this.room.def;
    this.flags[d.bossFlag!] = true;
    this.room.trapArmed = false;
    this.spawnBossRewards();
    this.boss = null;
    this.sfx('door');
    sound.startMusic('dungeon');
    this.persist();
  }

  hurtHero(dmg: number, sx: number, sy: number, noKnock = false) {
    const h = this.hero;
    if (h.invuln > 0 || h.state === 'hold' || this.mode !== 'play') return;
    this.hp -= dmg;
    h.invuln = 1.1;
    this.sfx('hurt');
    this.shake(0.12);
    if (!noKnock) {
      const dx = h.x - sx,
        dy = h.y - 10 - sy;
      if (Math.abs(dx) > Math.abs(dy)) h.knock(Math.sign(dx) || 1, 0, 0.16);
      else h.knock(0, Math.sign(dy) || 1, 0.16);
      if (h.state === 'attack' || h.state === 'use') h.state = 'walk';
    }
    if (this.hp <= 0) {
      if (this.save.softener > 0) {
        this.save.softener = 0;
        if (this.save.b === 'softener') this.save.b = this.firstB();
        this.hp = 0;
        this.refill = this.maxHp / 12 + 0.1;
        this.hp = 1;
        this.fx.push(new Fx('text', h.x, h.y - 36, 'SOFTENED!'));
        this.fx.push(new Fx('sparkle', h.x, h.y - 20));
        return;
      }
      this.hp = 0;
      this.die();
    }
  }

  die() {
    this.mode = 'dying';
    this.dyingT = 0;
    this.save.deaths++;
    sound.stopMusic();
    this.sfx('gameover');
  }

  updDying(dt: number) {
    this.dyingT += dt;
    const h = this.hero;
    const order: Dir[] = ['down', 'left', 'up', 'right'];
    h.dir = order[Math.floor(this.dyingT * 10) % 4];
    if (this.dyingT > 2) {
      this.mode = 'over';
      this.overIdx = 0;
      this.persist();
    }
  }

  updOver() {
    this.overIdx = this.menuNav(this.overIdx, 2);
    const tapped = this.tapRow(W / 2 - 70, 196, 140, 18, 2);
    if (tapped >= 0) this.overIdx = tapped;
    if (this.input.confirm() || tapped >= 0) {
      this.sfx('select');
      if (this.overIdx === 0) {
        this.hp = Math.min(this.maxHp, 6);
        const c = this.save.check;
        this.fadeTo(() => this.enterRoom(c.room, c.x * T, c.y * T, c.dir));
      } else {
        this.persist();
        this.toTitle();
      }
    }
  }

  win() {
    this.mode = 'win';
    this.winIdx = 0;
    sound.startMusic('win');
  }

  updWin() {
    this.winIdx = this.menuNav(this.winIdx, 2);
    const tapped = this.tapRow(W / 2 - 90, 236, 180, 18, 2);
    if (tapped >= 0) this.winIdx = tapped;
    if ((this.input.confirm() || tapped >= 0) && this.t > 0) {
      this.sfx('select');
      if (this.winIdx === 0) this.onQuitToSurvivor();
      else this.toTitle();
    }
  }

  // ------------------------------------------------------------- collisions
  private collide() {
    const h = this.hero;
    const hb = h.body();
    const canHurt = h.invuln <= 0 && h.state !== 'fall' && h.state !== 'hold' && !h.eatenBy;
    for (const e of this.enemies) {
      if (!e.harmful || e.stun > 0 || !overlap(hb, e.body())) continue;
      if (e.type === 'mimic' && canHurt && e.state !== 'gulp') {
        e.gulp(this);
        continue;
      }
      if (canHurt && e.state !== 'gulp') this.hurtHero(e.stat.dmg, e.x, e.y - 10);
    }
    if (this.boss && canHurt) for (const b of this.boss.hurtBoxes()) if (overlap(hb, b)) this.hurtHero(this.boss.touchDmg, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    for (const s of this.shots) {
      if (s.dead || !overlap(hb, s.box())) continue;
      const [fx, fy] = DIRS[h.dir];
      const facing = s.vx * fx + s.vy * fy < 0;
      const busy = h.state === 'attack' || h.state === 'use';
      if (s.blockable && this.save.items.shield && facing && !busy) {
        s.dead = true;
        this.sfx('tink');
        this.fx.push(new Fx('spark', s.x, s.y));
        continue;
      }
      if (canHurt) {
        s.dead = true;
        this.hurtHero(s.dmg, s.x - s.vx, s.y - s.vy);
      }
    }
    for (const tl of this.tools) {
      if (tl.dead || tl.kind === 'bomb') continue;
      const tb = tl.box();
      for (const e of this.enemies) {
        if (e.dead || tl.hitSet.has(e) || !overlap(tb, e.body())) continue;
        if (!e.hit(this, tl.dmg, tl.x, tl.y, tl.hitKind as HitKind)) continue;
        tl.hitSet.add(e);
        if (tl.kind === 'beam' || tl.kind === 'jet') tl.dead = true;
        else tl.back = true;
        break;
      }
      if (!tl.dead && this.boss && !tl.hitSet.has(this.boss) && this.boss.hit(this, tb, tl.dmg, tl.hitKind, tl.x, tl.y)) {
        tl.hitSet.add(this.boss);
        if (tl.kind === 'beam' || tl.kind === 'jet') tl.dead = true;
        else tl.back = true;
      }
      if (tl.kind === 'frisbee' || tl.kind === 'hook')
        for (const p of this.pickups) if (!p.dead && !tl.carried.includes(p) && overlap(tb, p.box())) tl.carried.push(p);
    }
    for (const p of this.pickups) if (!p.dead && p.z <= 0 && overlap(hb, p.box()) && !this.tools.some((tl) => tl.carried.includes(p))) this.collect(p);
  }

  // ======================================================================
  // menus
  // ======================================================================
  updMenu() {
    const inp = this.input;
    if (inp.pressed('start')) {
      this.mode = 'play';
      this.sfx('select');
      return;
    }
    let i = this.menuIdx;
    if (i < 8) {
      const col = i % 4,
        row = Math.floor(i / 4);
      if (inp.pressed('left')) i = row * 4 + ((col + 3) % 4);
      if (inp.pressed('right')) i = row * 4 + ((col + 1) % 4);
      if (inp.pressed('up')) i = row === 0 ? 8 : i - 4;
      if (inp.pressed('down')) i = row === 1 ? 8 : i + 4;
    } else {
      if (inp.pressed('left') || inp.pressed('right')) i = i === 8 ? 9 : 8;
      if (inp.pressed('up')) i = 4;
      if (inp.pressed('down')) i = 0;
    }
    for (const tp of this.taps) {
      for (let k = 0; k < 8; k++) {
        const x = 146 + (k % 4) * 56,
          y = 34 + Math.floor(k / 4) * 38;
        if (tp.x >= x - 4 && tp.x <= x + 34 && tp.y >= y - 4 && tp.y <= y + 34) {
          i = k;
          this.menuAct(k);
        }
      }
      if (tp.y >= 238 && tp.y <= 258) {
        if (tp.x >= 16 && tp.x < 130) this.menuAct((i = 8));
        else if (tp.x >= 130 && tp.x < 270) this.menuAct((i = 9));
        else if (tp.x >= 270) this.mode = 'play';
      }
    }
    if (i !== this.menuIdx) this.sfx('cursor');
    this.menuIdx = i;
    if (inp.pressed('a') || inp.pressed('b')) this.menuAct(i);
  }

  private menuAct(i: number) {
    if (i < 8) {
      const id = B_SLOTS[i];
      if (id && this.ownsB(id)) {
        this.save.b = id;
        this.sfx('select');
      } else this.sfx('tink');
    } else if (i === 8) {
      sound.setMuted(!sound.muted);
      sound.unlock();
      this.sfx('select');
    } else {
      this.persist();
      this.toTitle();
    }
  }

  // ======================================================================
  // drawing
  // ======================================================================
  hudState(): HudState {
    const s = this.save;
    const d = this.room.def;
    const gp = gridPos(this.room.id) ?? gridPos(d.exitWarp?.room ?? 'ow:1,2')!;
    const prefix = this.room.id.startsWith('d') ? this.room.id.slice(0, 2) : 'ow';
    return {
      hp: this.hp,
      maxHearts: s.maxHearts,
      quarters: s.quarters,
      keys: s.keys,
      pods: s.pods,
      a: s.items.wand ? 'wand' : s.items.blade ? 'blade' : null,
      b: s.b,
      area: d.area,
      map: { cols: gp.cols, rows: gp.rows, x: gp.x, y: gp.y, seen: (x, y) => s.seen.includes(`${prefix}:${x},${y}`) },
    };
  }

  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    switch (this.mode) {
      case 'title':
        return this.drawTitle();
      case 'over':
        return this.drawOver();
      case 'win':
        return this.drawWin();
      case 'menu':
        return this.drawMenu();
    }
    if (!this.room) {
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      return;
    }
    g.save();
    if (this.shakeT > 0) g.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    g.beginPath();
    g.rect(0, OY, RW, RH);
    g.clip();
    if (this.scrollS) this.drawScroll();
    else this.renderRoom(g, this.room, 0, OY, true);
    if (this.mode === 'dying') {
      g.fillStyle = `rgba(120,0,20,${Math.min(0.6, this.dyingT * 0.5)})`;
      g.fillRect(0, OY, RW, RH);
      this.drawHero(g, 0, OY);
    }
    g.restore();
    drawHud(g, 0, 0, W, this.hudState(), this.art.icons, this.t);
    if (this.boss && !this.boss.dying) this.drawBossBar();
    if (this.mode === 'dialog' && this.dlg) this.drawDialog();
    if (this.fadeS) {
      const a = this.fadeS.out ? this.fadeS.t / 0.25 : 1 - this.fadeS.t / 0.25;
      g.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(1, a))})`;
      g.fillRect(0, 0, W, H);
    }
  }

  private drawBossBar() {
    const b = this.boss!;
    const g = this.g;
    const w = 120;
    const x = W / 2 - w / 2,
      y = OY + 6;
    g.fillStyle = INK;
    g.fillRect(x - 2, y - 2, w + 4, 8);
    g.fillStyle = '#3a0d18';
    g.fillRect(x, y, w, 4);
    g.fillStyle = '#ef4b4f';
    g.fillRect(x, y, Math.round((w * Math.max(0, b.hp)) / b.maxHp), 4);
    g.fillStyle = '#ffd0c4';
    g.fillRect(x, y, Math.round((w * Math.max(0, b.hp)) / b.maxHp), 1);
  }

  private drawScroll() {
    const s = this.scrollS!;
    const g = this.g;
    const k = Math.min(1, s.t);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const [dx, dy] = DIRS[s.dir];
    const ax = -dx * RW * e,
      ay = -dy * RH * e;
    g.drawImage(s.from, Math.round(ax), Math.round(OY + ay));
    const bx = ax + dx * RW,
      by = ay + dy * RH;
    this.renderRoom(g, s.to, Math.round(bx), Math.round(OY + by), false);
    const h = this.hero;
    const hx0 = s.x0 + ax,
      hy0 = s.y0 + ay;
    const hx1 = s.x1 + bx,
      hy1 = s.y1 + by;
    const kk = Math.min(1, k * 1.15);
    const sx = h.x,
      sy = h.y;
    h.x = hx0 + (hx1 - hx0) * kk;
    h.y = hy0 + (hy1 - hy0) * kk;
    this.drawHero(g, 0, OY);
    h.x = sx;
    h.y = sy;
  }

  renderRoom(g: CanvasRenderingContext2D, room: Room, ox: number, oy: number, live: boolean) {
    const A = this.art;
    g.drawImage(room.background(), ox, oy);
    room.drawFlat(g, A, ox, oy, this.t);
    const d = room.def;
    const list: { y: number; f: (c: CanvasRenderingContext2D) => void }[] = [];
    room.tallDraws(A, ox, oy, this.t, list);
    if (d.theme === 'house' && d.id === 'house:laundromat')
      for (let i = 0; i < 12; i++) {
        const im = i % 3 === 2 ? A.dryer : A.washer;
        list.push({ y: oy + 72, f: (c) => c.drawImage(im, ox + 48 + i * 24, oy + 42) });
      }
    if (d.npc) {
      const n = d.npc;
      const im = n.art === 'granny' ? A.mon.granny : n.art === 'sage' ? A.sage : n.art === 'kid' ? A.kid : A.shopkeeper;
      const x = ox + n.x * T,
        y = oy + n.y * T;
      list.push({
        y,
        f: (c) => {
          shadow(c, x, y - 1, 8);
          c.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
        },
      });
    }
    if (d.kind === 'cave') {
      for (const fx of [5, 10]) void fx;
    }
    if (d.pedestal && !this.flags[d.pedestal.flag]) {
      const im = d.pedestal.item === 'heartbig' ? A.icons.heartbig : A.icons[d.pedestal.item];
      list.push({ y: oy + 150, f: (c) => c.drawImage(im, ox + 184, oy + 134 + Math.round(Math.sin(this.t * 3) * 2)) });
    }
    if (d.shop) {
      for (const it of d.shop) {
        if (!this.shopVisible(it.item)) continue;
        const x = ox + it.x * T,
          y = oy + 6 * T + 4;
        list.push({
          y,
          f: (c) => {
            shadow(c, x, y - 1, 7);
            c.drawImage(A.icons[it.item], Math.round(x - 8), y - 16);
            drawText(c, String(it.price), x, y + 6, '#ffe066', 8, 'center');
          },
        });
      }
    }
    if (live) {
      for (const p of this.pickups) list.push({ y: oy + p.y - 0.5, f: (c) => p.draw(this, c, ox, oy) });
      for (const e of this.enemies) list.push({ y: oy + e.y + (e.type === 'moth' ? 30 : 0), f: (c) => e.draw(this, c, ox, oy) });
      if (this.boss) {
        const b = this.boss;
        list.push({ y: oy + (b instanceof Dragon ? b.by : (b as King).y), f: (c) => b.draw(this, c, ox, oy) });
      }
      if (this.mode !== 'dying') list.push({ y: oy + this.hero.y, f: (c) => this.drawHero(c, ox, oy) });
    }
    list.sort((a, b) => a.y - b.y);
    for (const it of list) it.f(g);
    if (live) {
      for (const tl of this.tools) tl.draw(this, g, ox, oy);
      for (const s of this.shots) s.draw(this, g, ox, oy);
      for (const f of this.fx) f.draw(this, g, ox, oy);
      this.drawPrompt(g, ox, oy);
    }
  }

  /** A little "A" bubble over things the hero can read or talk to. */
  private drawPrompt(g: CanvasRenderingContext2D, ox: number, oy: number) {
    if (this.mode !== 'play' || this.hero.state !== 'walk') return;
    const [tx, ty] = this.frontTile();
    const t = this.room.tile(tx, ty);
    const ok = (t === 'S' && this.room.def.signs?.[`${tx},${ty}`]) || (t === 'N' && this.room.def.npc) || (t === 'W' && this.room.def.signs?.[`${tx},${ty}`]);
    if (!ok) return;
    const x = ox + this.hero.x,
      y = oy + this.hero.y - 46 + (Math.floor(this.t * 3) % 2);
    frame(g, x - 9, y - 9, 18, 16, '#ffffff', '#1c3488');
    drawText(g, 'A', x, y - 4, '#be2730', 8, 'center', null);
  }

  drawHero(g: CanvasRenderingContext2D, ox: number, oy: number) {
    const h = this.hero;
    const A = this.art;
    if (h.eatenBy) return;
    if (h.invuln > 0 && this.mode === 'play' && Math.floor(h.invuln * 16) % 2 === 0) return;
    const x = Math.round(ox + h.x),
      y = Math.round(oy + h.y);
    if (h.state === 'fall') {
      const k = Math.max(0.1, 1 - h.fallT / 0.6);
      const im = A.hero.hit;
      g.drawImage(im, x - (im.width * k) / 2, y - 6 - im.height * k * 0.8, im.width * k, im.height * k);
      return;
    }
    let im: HTMLCanvasElement;
    const st = h.state;
    if (st === 'hold' || (this.mode === 'hold' && this.holdS)) im = A.hero.victory;
    else if (st === 'attack' || st === 'use' || st === 'hook') im = A.hero.attack[h.dir];
    else if (h.kbT > 0 || this.mode === 'dying') im = this.mode === 'dying' ? A.hero.idle[h.dir][0] : A.hero.hit;
    else if (h.moving) im = A.hero.walk[h.dir][Math.floor(h.anim * 8) % 4];
    else im = A.hero.idle[h.dir][Math.floor(this.t * 1.5) % 2];
    const atk = st === 'attack';
    const blade = () => {
      const B = A.blade[h.dir];
      const ext = h.atk < 0.05 ? 7 : h.atk > 0.21 ? 5 : 0;
      const [dx, dy] = DIRS[h.dir];
      const off = { down: [2, -10], up: [3, -47], right: [8, -19], left: [-32, -19] }[h.dir];
      g.drawImage(B, x + off[0] - dx * ext, y + off[1] - dy * ext);
      if (h.atk >= 0.05 && h.atk <= 0.2) {
        g.strokeStyle = h.bladeKind === 'wand' ? 'rgba(140,220,255,0.9)' : 'rgba(220,240,255,0.85)';
        g.lineWidth = 2;
        g.beginPath();
        const a0 = { right: -1.2, left: Math.PI - 0.5, up: -Math.PI + 0.3, down: 0.3 }[h.dir];
        g.arc(x + dx * 6, y - 12 + dy * 4, 22, a0, a0 + 1.7);
        g.stroke();
      }
    };
    if (atk && h.dir === 'up') blade();
    shadow(g, x, y - 1, 9);
    g.drawImage(im, x - im.width / 2, y - im.height);
    if (atk && h.dir !== 'up') blade();
    if (this.save.items.shield && !atk && st !== 'hold' && h.dir !== 'up' && this.mode !== 'dying') {
      const sh = A.shield;
      if (h.dir === 'down') g.drawImage(sh, x - 14, y - 16);
      else if (h.dir === 'left') g.drawImage(sh, x - 13, y - 17);
      else g.drawImage(sh, x + 2, y - 17);
    }
    if (this.mode === 'hold' && this.holdS) {
      const it = this.holdS.item;
      const icon = it === 'quarters' ? A.coinBig : A.icons[it];
      g.drawImage(icon, x - icon.width / 2, y - 46);
      if (Math.floor(this.t * 6) % 2 === 0) {
        g.fillStyle = '#ffffff';
        g.fillRect(x + 9, y - 46, 1, 5);
        g.fillRect(x + 7, y - 44, 5, 1);
      }
    }
  }

  private drawDialog() {
    const d = this.dlg!;
    const g = this.g;
    const top = this.hero.y > RH * 0.55;
    const y = top ? OY + 8 : OY + RH - 70;
    frame(g, 10, y, W - 20, 62, '#0d1330', '#e2ae1e');
    let left = Math.floor(d.chars);
    d.pages[d.page].forEach((line, i) => {
      const s = line.slice(0, Math.max(0, left));
      left -= line.length;
      if (s) drawText(g, s, 22, y + 10 + i * 15, '#ffffff');
    });
    const total = d.pages[d.page].reduce((a, l) => a + l.length, 0);
    if (d.chars >= total && Math.floor(this.t * 3) % 2 === 0) {
      g.fillStyle = '#ffe066';
      for (let i = 0; i < 4; i++) g.fillRect(W - 30 + i, y + 50 + i, 7 - i * 2, 1);
    }
  }

  private drawTitle() {
    const g = this.g;
    if (!this.titleBg) this.titleBg = titleArt(0, false);
    g.drawImage(this.titleBg, 0, 0);
    const y0 = 152;
    frame(g, 16, y0 - 6, 132, 64, 'rgba(10,15,40,0.88)');
    const opts = ['NEW GAME', 'CONTINUE', 'SURVIVOR'];
    opts.forEach((o, i) => {
      const dim = i === 1 && !this.hasSave;
      drawText(g, o, 36, y0 + 6 + i * 16, dim ? '#5d6b9a' : i === this.titleIdx ? '#ffffff' : '#9aa3c8');
    });
    if (Math.floor(this.t * 3) % 3 !== 0) drawText(g, '>', 24, y0 + 6 + this.titleIdx * 16, '#ffe066');
    drawText(g, this.input.touchUsed ? 'TAP TO CHOOSE' : 'ENTER TO START', 82, y0 + 64, Math.floor(this.t * 2) % 2 ? '#ffffff' : '#ffe066', 8, 'center');
  }

  private drawMenu() {
    const g = this.g;
    const A = this.art;
    const s = this.save;
    g.fillStyle = '#070a1a';
    g.fillRect(0, 0, W, H);
    drawText(g, 'INVENTORY', W / 2, 8, '#ffe066', 8, 'center');
    frame(g, 12, 24, 110, 92);
    drawText(g, 'USE ON B', 67, 32, '#9fc2ff', 8, 'center');
    frame(g, 47, 46, 40, 40, '#0d1330', '#3d66d1');
    const sel = s.b;
    if (sel) {
      g.drawImage(scaled(A.icons[sel], 2), 51, 50);
      const words = ITEM_NAMES[sel].split(' ');
      words.slice(0, 2).forEach((w, i) => drawText(g, w, 67, 92 + i * 10, '#ffffff', 8, 'center'));
    }
    frame(g, 130, 24, 242, 92);
    for (let i = 0; i < 8; i++) {
      const id = B_SLOTS[i];
      const x = 146 + (i % 4) * 56,
        y = 34 + Math.floor(i / 4) * 38;
      g.fillStyle = '#1a2450';
      g.fillRect(x, y, 30, 30);
      g.fillStyle = '#0d1330';
      g.fillRect(x + 1, y + 1, 28, 28);
      if (id && this.ownsB(id)) {
        g.drawImage(A.icons[id], x + 7, y + 7);
        if (id === 'pod') drawText(g, String(s.pods), x + 30, y + 22, '#ffffff', 8, 'right');
      }
      if (i === this.menuIdx) {
        g.strokeStyle = '#ffe066';
        g.lineWidth = 2;
        g.strokeRect(x - 2, y - 2, 34, 34);
        g.fillStyle = '#ffe066';
        for (const [cx, cy] of [
          [x - 3, y - 3],
          [x + 31, y - 3],
          [x - 3, y + 31],
          [x + 31, y + 31],
        ])
          g.fillRect(cx, cy, 4, 4);
      }
    }
    frame(g, 12, 124, 176, 76);
    drawText(g, 'EQUIPMENT', 100, 132, '#9fc2ff', 8, 'center');
    const eq: [ItemId, string, boolean][] = [
      ['blade', 'BLADE', !!s.items.blade],
      ['shield', 'BOARD', !!s.items.shield],
      ['wand', 'WAND', !!s.items.wand],
    ];
    eq.forEach(([id, name, have], i) => {
      const x = 28 + i * 54;
      g.fillStyle = '#0d1330';
      g.fillRect(x, 146, 30, 30);
      g.globalAlpha = have ? 1 : 0.25;
      g.drawImage(A.icons[id], x + 7, 153);
      g.globalAlpha = 1;
      drawText(g, have ? name : '???', x + 15, 182, have ? '#ffffff' : '#5d6b9a', 8, 'center');
    });
    frame(g, 196, 124, 176, 76);
    drawText(g, 'FRESH CRYSTALS', 284, 132, '#9fc2ff', 8, 'center');
    for (let i = 0; i < 2; i++) {
      const x = 236 + i * 64;
      g.fillStyle = '#0d1330';
      g.fillRect(x, 146, 32, 32);
      if (i < s.crystals) g.drawImage(scaled(A.icons.crystal, 2), x, 146);
      else drawText(g, '?', x + 16, 158, '#5d6b9a', 8, 'center');
    }
    drawText(g, `${s.crystals} / 2`, 284, 184, '#ffffff', 8, 'center');
    frame(g, 12, 206, 360, 54, '#121a3a');
    const cur = this.menuIdx < 8 ? B_SLOTS[this.menuIdx] : null;
    const desc = cur && this.ownsB(cur) ? DESC[cur] : this.menuIdx < 8 ? DESC.none : ['Turn the music and sound', 'effects on or off, or save and quit.'];
    drawText(g, desc[0], 24, 216, '#dfe8ff');
    drawText(g, desc[1], 24, 228, '#dfe8ff');
    const o1 = `SOUND:${sound.muted ? 'OFF' : 'ON'}`;
    drawText(g, o1, 34, 244, this.menuIdx === 8 ? '#ffffff' : '#9aa3c8');
    drawText(g, 'SAVE & QUIT', 150, 244, this.menuIdx === 9 ? '#ffffff' : '#9aa3c8');
    if (this.menuIdx >= 8) drawText(g, '>', this.menuIdx === 8 ? 24 : 140, 244, '#ffe066');
    drawText(g, 'PAUSED', 360, 244, '#ffe066', 8, 'right');
    if (this.room) drawHud(g, 0, RH, W, this.hudState(), A.icons, this.t);
  }

  private drawOver() {
    const g = this.g;
    g.fillStyle = '#05060d';
    g.fillRect(0, 0, W, H);
    drawText(g, 'GAME OVER', W / 2, 56, '#ef4b4f', 16, 'center');
    const im = scaled(this.art.hero.hit, 2);
    shadow(g, W / 2, 168, 22);
    g.drawImage(im, W / 2 - im.width / 2, 170 - im.height);
    drawText(g, 'Even heroes need a rinse.', W / 2, 92, '#9aa3c8', 8, 'center');
    frame(g, W / 2 - 74, 188, 148, 50, '#0d1330');
    ['CONTINUE', 'SAVE & QUIT'].forEach((o, i) => drawText(g, o, W / 2 - 50, 200 + i * 18, i === this.overIdx ? '#ffffff' : '#9aa3c8'));
    drawText(g, '>', W / 2 - 62, 200 + this.overIdx * 18, '#ffe066');
    drawText(g, `FALLS: ${this.save.deaths}`, W / 2, 262, '#5d6b9a', 8, 'center');
  }

  private drawWin() {
    const g = this.g;
    if (!this.winBg) this.winBg = titleArt(0, false, true);
    g.drawImage(this.winBg, 0, 0);
    g.fillStyle = 'rgba(5,8,25,0.55)';
    g.fillRect(0, 0, W, H);
    drawText(g, 'THE LINT STORM', W / 2, 26, '#ffe066', 16, 'center');
    drawText(g, 'IS OVER!', W / 2, 48, '#ffe066', 16, 'center');
    const im = scaled(this.art.hero.victory, 3);
    shadow(g, W / 2, 168, 30);
    g.drawImage(im, W / 2 - im.width / 2, 170 - im.height);
    for (let i = 0; i < 8; i++) {
      const a = this.t * 1.5 + (i * Math.PI) / 4;
      g.fillStyle = i % 2 ? '#ffe066' : '#ffffff';
      g.fillRect(Math.round(W / 2 + Math.cos(a) * 70), Math.round(120 + Math.sin(a) * 40), 2, 2);
    }
    const s = this.save;
    const tm = Math.floor(s.time);
    const ts = `${Math.floor(tm / 3600)}:${String(Math.floor(tm / 60) % 60).padStart(2, '0')}:${String(tm % 60).padStart(2, '0')}`;
    drawText(g, `TIME ${ts}   FALLS ${s.deaths}   HEARTS ${s.maxHearts}`, W / 2, 184, '#dfe8ff', 8, 'center');
    drawText(g, 'Sudsville is fresh again. Thanks for playing!', W / 2, 202, '#9fc2ff', 8, 'center');
    frame(g, W / 2 - 94, 228, 188, 50, '#0d1330');
    ['PLAY SURVIVOR GAME', 'BACK TO TITLE'].forEach((o, i) => drawText(g, o, W / 2 - 70, 240 + i * 18, i === this.winIdx ? '#ffffff' : '#9aa3c8'));
    drawText(g, '>', W / 2 - 82, 240 + this.winIdx * 18, '#ffe066');
    drawText(g, 'CURBSIDE LAUNDRIES', W / 2, H - 14, '#5d6b9a', 8, 'center');
  }
}
