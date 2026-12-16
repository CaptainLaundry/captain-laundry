// Fold Stack: folded garments fall into a laundry basket. Fill a row to bag it and ship it out.
import { canvas, drawText, INK, scaled } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { bestMove, fits } from './ai';
import { ACCENT, Art, background, CellSet } from './art';
import { sound, Track } from './audio';
import { Input } from './input';
import { Bag, DETAIL, kicks, NAMES, PieceId, PIECES, SHAPES } from './pieces';

export const W = 320;
export const H = 384;
const CELL = 16;
const COLS = 10;
const ROWS = 22;
const HIDDEN = 2;
const WX = 80;
const WY = 44;
const LOCK_DELAY = 0.5;
const MAX_RESETS = 15;
const DAS = 0.16;
const ARR = 0.045;
const CLEAR_T = 0.42;
const MAX_START = 15;
const VAN_X = 254;
const VAN_Y = 222;
const HI_KEY = 'clfs-scores';

interface Cell {
  t: PieceId;
  id: number;
  d: boolean;
}
interface Piece {
  t: PieceId;
  rot: number;
  x: number;
  y: number;
  id: number;
}
interface Pop {
  text: string;
  x: number;
  y: number;
  col: string;
  t: number;
  size: number;
}
interface Flyer {
  x0: number;
  y0: number;
  t: number;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  col: string;
}
interface Drag {
  id: number;
  x0: number;
  y0: number;
  ax: number;
  ay: number;
  t0: number;
  moved: boolean;
}
export interface HiScore {
  s: number;
  l: number;
  v: number;
}
type Mode = 'title' | 'how' | 'scores' | 'play' | 'pause' | 'over';
type Phase = 'fall' | 'clear' | 'overflow';
type Rect = { x: number; y: number; w: number; h: number };

const CLEAR_NAME = ['', 'SINGLE BAG', 'DOUBLE BAG', 'TRIPLE BAG', 'FULL LOAD!'];
const LINE_PTS = [0, 100, 300, 500, 800];
const pad = (n: number, w = 7) => String(Math.floor(n)).padStart(w, '0');
const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

function loadScores(): HiScore[] {
  try {
    const v = JSON.parse(localStorage.getItem(HI_KEY) || '[]');
    if (Array.isArray(v)) return v.filter((s) => typeof s?.s === 'number').slice(0, 5);
  } catch {
    /* private mode */
  }
  return [];
}

export class Game {
  buf = canvas(W, H);
  g = this.buf.getContext('2d')!;
  mode: Mode = 'title';
  phase: Phase = 'fall';
  t = 0;
  modeT = 0;
  auto = false;

  grid: (Cell | null)[][] = [];
  cur: Piece | null = null;
  queue: PieceId[] = [];
  hold: PieceId | null = null;
  holdUsed = false;
  bag = new Bag();
  nextId = 1;

  score = 0;
  lines = 0;
  level = 1;
  startLevel = 1;
  combo = -1;
  b2b = false;
  shipped = 0;
  scores: HiScore[] = loadScores();
  rank = -1;

  private gravT = 0;
  private lockT = 0;
  private resets = 0;
  private lowest = 0;
  private dasDir = 0;
  private dasT = 0;
  private arrT = 0;
  private clearRows: number[] = [];
  private clearT = 0;
  private overT = 0;
  private shake = 0;
  private vanBump = 0;
  private cheerT = 0;
  private pops: Pop[] = [];
  private flyers: Flyer[] = [];
  private bits: Bit[] = [];
  private drag: Drag | null = null;
  private target: { rot: number; x: number } | null = null;
  private autoT = 0;
  private track: Track | null = null;
  private menuIdx = 0;
  private menuRects: Rect[] = [];
  private decor: { t: PieceId; x: number; y: number; v: number; rot: number }[] = [];

  private bg = background(W, H);
  private logoImg = logo('FOLD STACK', 16, 2, '#ffffff', '#b8f0e6');
  private heroIdle: HTMLCanvasElement[];
  private heroWin: HTMLCanvasElement;
  private heroHit: HTMLCanvasElement;
  private girlIdle: HTMLCanvasElement[];
  private girlWin: HTMLCanvasElement;
  private girlHit: HTMLCanvasElement;
  private pauseBtn: Rect = { x: W - 20, y: 2, w: 18, h: 18 };
  private holdBox: Rect = { x: 6, y: 44, w: 66, h: 50 };

  constructor(
    public art: Art,
    public input: Input,
    public debug = false,
  ) {
    this.heroIdle = art.hero.idle.down.map((f) => scaled(f, 2));
    this.heroWin = scaled(art.hero.victory, 2);
    this.heroHit = scaled(art.hero.hit, 2);
    this.girlIdle = art.partner.idle.down.map((f) => scaled(f, 2));
    this.girlWin = scaled(art.partner.victory, 2);
    this.girlHit = scaled(art.partner.hit, 2);
    this.clearGrid();
    for (let i = 0; i < 9; i++) this.decor.push(this.newDecor(Math.random() * H));
    if (debug) window.addEventListener('keydown', (e) => this.debugKey(e.code));
  }

  get hi() {
    return Math.max(this.scores[0]?.s ?? 0, this.score);
  }

  private newDecor(y = -60) {
    return { t: PIECES[Math.floor(Math.random() * 7)], x: Math.floor(Math.random() * 18) * 16 + 8, y, v: 14 + Math.random() * 18, rot: Math.floor(Math.random() * 4) };
  }

  private clearGrid() {
    this.grid = Array.from({ length: ROWS }, () => new Array<Cell | null>(COLS).fill(null));
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.menuIdx = 0;
    this.menuRects = [];
  }

  private music(tr: Track | null) {
    if (tr === this.track) return;
    this.track = tr;
    if (tr) sound.startMusic(tr);
    else sound.stopMusic();
  }

  private levelTrack(): Track {
    return this.level < 5 ? 'calm' : this.level < 10 ? 'busy' : 'frantic';
  }

  // ------------------------------------------------------------------ game flow
  newGame(level = this.startLevel) {
    this.startLevel = Math.max(1, Math.min(MAX_START, level));
    this.clearGrid();
    this.bag = new Bag();
    this.queue = [this.bag.next(), this.bag.next(), this.bag.next()];
    this.hold = null;
    this.holdUsed = false;
    this.score = 0;
    this.lines = 0;
    this.level = this.startLevel;
    this.combo = -1;
    this.b2b = false;
    this.shipped = 0;
    this.rank = -1;
    this.pops = [];
    this.flyers = [];
    this.bits = [];
    this.phase = 'fall';
    this.setMode('play');
    this.track = null;
    this.music(this.levelTrack());
    this.spawn(this.takeNext());
  }

  private takeNext(): PieceId {
    const t = this.queue.shift()!;
    this.queue.push(this.bag.next());
    return t;
  }

  gravity() {
    return Math.max(0.03, 0.9 * Math.pow(0.85, this.level - 1));
  }

  private spawn(t: PieceId) {
    const p: Piece = { t, rot: 0, x: 3, y: 0, id: this.nextId++ };
    if (!fits(this.grid, t, 0, p.x, p.y)) {
      this.cur = p;
      this.topOut();
      return;
    }
    if (fits(this.grid, t, 0, p.x, p.y + 1)) p.y++;
    this.cur = p;
    this.gravT = 0;
    this.lockT = 0;
    this.resets = 0;
    this.lowest = p.y;
    this.target = null;
  }

  private fitsAt(p: Piece, dx: number, dy: number, rot = p.rot) {
    return fits(this.grid, p.t, rot, p.x + dx, p.y + dy);
  }

  private grounded() {
    return !!this.cur && !this.fitsAt(this.cur, 0, 1);
  }

  private bumpLock() {
    if (this.grounded() && this.resets < MAX_RESETS) {
      this.lockT = 0;
      this.resets++;
    }
  }

  tryMove(dx: number): boolean {
    const p = this.cur;
    if (!p || this.phase !== 'fall' || !this.fitsAt(p, dx, 0)) return false;
    p.x += dx;
    sound.play('move');
    this.bumpLock();
    return true;
  }

  tryRotate(dir: 1 | -1): boolean {
    const p = this.cur;
    if (!p || this.phase !== 'fall') return false;
    const to = (p.rot + dir + 4) % 4;
    for (const [dx, dy] of kicks(p.t, p.rot, to)) {
      if (this.fitsAt(p, dx, dy, to)) {
        p.x += dx;
        p.y += dy;
        p.rot = to;
        sound.play('rotate');
        this.bumpLock();
        return true;
      }
    }
    return false;
  }

  softStep(): boolean {
    const p = this.cur;
    if (!p || this.phase !== 'fall' || !this.fitsAt(p, 0, 1)) return false;
    p.y++;
    this.score += 1;
    this.gravT = 0;
    if (p.y > this.lowest) {
      this.lowest = p.y;
      this.resets = 0;
    }
    sound.play('soft');
    return true;
  }

  hardDrop() {
    const p = this.cur;
    if (!p || this.phase !== 'fall') return;
    let n = 0;
    while (this.fitsAt(p, 0, 1)) {
      p.y++;
      n++;
    }
    this.score += n * 2;
    this.shake = 0.12;
    sound.play('hard');
    for (const [cx, cy] of SHAPES[p.t][p.rot]) {
      const bx = WX + (p.x + cx) * CELL + 8,
        by = WY + (p.y + cy - HIDDEN) * CELL + 16;
      for (let k = 0; k < 2; k++) this.bits.push({ x: bx, y: by, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, t: 0.5, col: '#d8dde8' });
    }
    this.lock();
  }

  doHold() {
    const p = this.cur;
    if (!p || this.phase !== 'fall' || this.holdUsed) return;
    const prev = this.hold;
    this.hold = p.t;
    this.holdUsed = true;
    sound.play('hold');
    this.spawn(prev ?? this.takeNext());
  }

  private lock() {
    const p = this.cur!;
    let allHidden = true;
    SHAPES[p.t][p.rot].forEach(([cx, cy], i) => {
      const y = p.y + cy;
      if (y >= HIDDEN) allHidden = false;
      if (y >= 0) this.grid[y][p.x + cx] = { t: p.t, id: p.id, d: i === DETAIL[p.t] };
    });
    this.cur = null;
    this.holdUsed = false;
    if (allHidden) {
      this.topOut();
      return;
    }
    sound.play('lock');
    const full: number[] = [];
    for (let r = 0; r < ROWS; r++) if (this.grid[r].every(Boolean)) full.push(r);
    if (!full.length) {
      this.combo = -1;
      this.spawn(this.takeNext());
      return;
    }
    this.scoreClear(full.length);
    this.clearRows = full;
    this.clearT = 0;
    this.phase = 'clear';
    for (const r of full)
      for (let c = 0; c < COLS; c++) {
        const cell = this.grid[r][c]!;
        this.bits.push({ x: WX + c * CELL + 8, y: WY + (r - HIDDEN) * CELL + 8, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 80, t: 0.7, col: ACCENT[cell.t] });
      }
  }

  private scoreClear(n: number) {
    const lvl = this.level;
    let pts = LINE_PTS[n] * lvl;
    const full = n === 4;
    const midY = WY + 140;
    if (full && this.b2b) {
      pts = Math.floor(pts * 1.5);
      this.pop('BACK-TO-BACK', WX + 80, midY + 18, '#a8f4f8', 8);
    }
    this.b2b = full;
    this.combo++;
    if (this.combo > 0) {
      pts += 50 * this.combo * lvl;
      this.pop(`COMBO x${this.combo + 1}`, WX + 80, midY + 32, '#f58fb7', 8);
    }
    this.score += pts;
    this.pop(CLEAR_NAME[n], WX + 80, midY - 8, full ? '#ffe066' : '#ffffff', full ? 16 : 8);
    this.pop(`+${pts}`, WX + 80, midY + 6, '#7dff8a', 8);
    sound.play(full ? 'full' : (`clear${n}` as 'clear1'));
    this.cheerT = full ? 1.6 : 0.8;
    const before = this.level;
    this.lines += n;
    this.level = this.startLevel + Math.floor(this.lines / 10);
    if (this.level > before) {
      this.pop(`LEVEL ${this.level}!`, WX + 80, WY + 60, '#ffe066', 16);
      setTimeout(() => sound.play('level'), 350);
      this.music(this.levelTrack());
    }
  }

  private finishClear() {
    const rows = [...this.clearRows].sort((a, b) => a - b);
    rows.forEach((r, i) => this.flyers.push({ x0: WX + 80, y0: WY + (r - HIDDEN) * CELL + 8, t: -i * 0.08 }));
    for (const r of rows) {
      this.grid.splice(r, 1);
      this.grid.unshift(new Array<Cell | null>(COLS).fill(null));
    }
    this.clearRows = [];
    if (this.grid.every((row) => row.every((c) => !c))) {
      const bonus = 2000 * this.level;
      this.score += bonus;
      this.pop('SPOTLESS!', WX + 80, WY + 120, '#a8f4f8', 16);
      this.pop(`+${bonus}`, WX + 80, WY + 140, '#7dff8a', 8);
    }
    this.phase = 'fall';
    this.spawn(this.takeNext());
  }

  private topOut() {
    if (this.phase === 'overflow') return;
    this.phase = 'overflow';
    this.overT = 0;
    this.music(null);
    sound.play('overflow');
    const entry: HiScore = { s: this.score, l: this.lines, v: this.level };
    const list = [...this.scores, entry].sort((a, b) => b.s - a.s).slice(0, 5);
    this.rank = this.score > 0 ? list.indexOf(entry) : -1;
    this.scores = list;
    try {
      localStorage.setItem(HI_KEY, JSON.stringify(list));
    } catch {
      /* private mode */
    }
  }

  private pop(text: string, x: number, y: number, col: string, size: number) {
    this.pops.push({ text, x, y, col, t: 1.3, size });
  }

  // ------------------------------------------------------------------ input
  hidden() {
    if (this.mode === 'play') this.setMode('pause');
    this.input.release();
  }

  pointer(kind: 'down' | 'move' | 'up', x: number, y: number, id: number) {
    if (this.mode === 'play' && this.phase === 'fall') {
      if (kind === 'down') {
        if (inRect(this.pauseBtn, x, y)) {
          this.setMode('pause');
          sound.play('pause');
          return;
        }
        if (inRect(this.holdBox, x, y)) {
          this.doHold();
          return;
        }
        this.drag = { id, x0: x, y0: y, ax: x, ay: y, t0: this.t, moved: false };
        return;
      }
      const d = this.drag;
      if (!d || d.id !== id) return;
      if (kind === 'move') {
        const step = 14;
        while (x - d.ax >= step) {
          this.tryMove(1);
          d.ax += step;
          d.moved = true;
        }
        while (d.ax - x >= step) {
          this.tryMove(-1);
          d.ax -= step;
          d.moved = true;
        }
        if (Math.abs(y - d.y0) > Math.abs(x - d.x0))
          while (y - d.ay >= step) {
            this.softStep();
            d.ay += step;
            d.moved = true;
          }
        return;
      }
      this.drag = null;
      const dt = this.t - d.t0,
        dx = x - d.x0,
        dy = y - d.y0;
      if (dt < 0.3 && dy > 40 && dy > Math.abs(dx) * 1.5) this.hardDrop();
      else if (dt < 0.35 && dy < -36 && -dy > Math.abs(dx) * 1.5) this.doHold();
      else if (!d.moved && Math.hypot(dx, dy) < 10 && dt < 0.4) this.tryRotate(1);
      return;
    }
    if (kind !== 'up') return;
    if (this.mode === 'how' || this.mode === 'scores') {
      this.setMode('title');
      sound.play('back');
      return;
    }
    if (this.mode === 'over' && this.modeT < 0.8) return;
    const i = this.menuRects.findIndex((r) => inRect(r, x, y));
    if (i >= 0) {
      this.menuIdx = i;
      this.choose(true);
    }
  }

  private debugKey(code: string) {
    if (this.mode !== 'play') return;
    if (code === 'KeyL') {
      this.lines += 10;
      this.level = this.startLevel + Math.floor(this.lines / 10);
      this.music(this.levelTrack());
      this.pop(`LEVEL ${this.level}!`, WX + 80, WY + 60, '#ffe066', 16);
    } else if (code === 'KeyK') this.topOut();
    else if (code === 'KeyN') this.clearGrid();
    else if (code === 'KeyG') {
      for (let k = 0; k < 4; k++) {
        this.grid.shift();
        const gap = Math.floor(Math.random() * COLS);
        const id = this.nextId++;
        this.grid.push(Array.from({ length: COLS }, (_, c) => (c === gap ? null : { t: PIECES[(c + k) % 7], id: id + c * 1000, d: false })));
      }
    } else if (/^Digit[1-7]$/.test(code) && this.cur) {
      const t = PIECES[Number(code.slice(5)) - 1];
      if (fits(this.grid, t, 0, this.cur.x, this.cur.y)) this.cur = { ...this.cur, t, rot: 0 };
    }
  }

  private menuItems(): string[] {
    if (this.mode === 'title') return ['PLAY', `LEVEL < ${this.startLevel} >`, 'HOW TO PLAY', 'HIGH SCORES', 'MAIN MENU'];
    if (this.mode === 'pause') return ['RESUME', 'RESTART', 'QUIT TO TITLE'];
    if (this.mode === 'over') return ['PLAY AGAIN', 'TITLE'];
    return [];
  }

  private choose(tap = false) {
    const item = this.menuItems()[this.menuIdx] ?? '';
    if (this.mode === 'title') {
      if (item === 'PLAY') {
        sound.play('select');
        this.newGame(this.startLevel);
      } else if (item.startsWith('LEVEL')) {
        if (tap) this.changeLevel(1, true);
      } else if (item === 'HOW TO PLAY') {
        sound.play('select');
        this.setMode('how');
      } else if (item === 'HIGH SCORES') {
        sound.play('select');
        this.setMode('scores');
      } else if (item === 'MAIN MENU') {
        sound.play('select');
        location.href = '../';
      }
    } else if (this.mode === 'pause') {
      sound.play('select');
      if (item === 'RESUME') this.mode = 'play';
      else if (item === 'RESTART') this.newGame(this.startLevel);
      else this.toTitle();
    } else if (this.mode === 'over') {
      sound.play('select');
      if (item === 'PLAY AGAIN') this.newGame(this.startLevel);
      else this.toTitle();
    }
  }

  private changeLevel(d: number, wrap = false) {
    let n = this.startLevel + d;
    if (wrap) n = ((n - 1 + MAX_START) % MAX_START) + 1;
    n = Math.max(1, Math.min(MAX_START, n));
    if (n !== this.startLevel) sound.play('cursor');
    this.startLevel = n;
  }

  toTitle() {
    this.setMode('title');
    this.cur = null;
    this.track = null;
    this.music('title');
  }

  // ------------------------------------------------------------------ update
  update(dt: number) {
    this.input.poll();
    this.t += dt;
    this.modeT += dt;
    const ev = this.input.events;
    for (const d of this.decor) {
      d.y += d.v * dt;
      if (d.y > H + 40) Object.assign(d, this.newDecor());
    }
    this.pops = this.pops.filter((p) => (p.t -= dt) > 0);
    this.bits = this.bits.filter((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 220 * dt;
      return (b.t -= dt) > 0;
    });
    this.shake = Math.max(0, this.shake - dt);
    this.vanBump = Math.max(0, this.vanBump - dt);
    this.cheerT = Math.max(0, this.cheerT - dt);

    if (this.mode === 'title' || this.mode === 'pause' || this.mode === 'over') {
      const items = this.menuItems();
      if (this.mode === 'title' && !this.track) this.music('title');
      if (this.mode === 'over' && this.modeT < 0.8) return;
      for (const e of ev) {
        if (e === 'up') {
          this.menuIdx = (this.menuIdx + items.length - 1) % items.length;
          sound.play('cursor');
        } else if (e === 'down') {
          this.menuIdx = (this.menuIdx + 1) % items.length;
          sound.play('cursor');
        } else if ((e === 'left' || e === 'right') && items[this.menuIdx]?.startsWith('LEVEL')) this.changeLevel(e === 'left' ? -1 : 1);
        else if (e === 'start' || e === 'drop' || e === 'cw') this.choose();
        else if (e === 'pause' && this.mode === 'pause') {
          this.mode = 'play';
          sound.play('pause');
        }
      }
      if (this.auto && this.mode === 'title' && this.modeT > 1) this.newGame(this.startLevel);
      if (this.auto && this.mode === 'over' && this.modeT > 3) this.newGame(this.startLevel);
      return;
    }
    if (this.mode === 'how' || this.mode === 'scores') {
      if (ev.length && this.modeT > 0.2) {
        this.setMode('title');
        sound.play('back');
      }
      return;
    }

    // play
    this.updateFlyers(dt);
    if (this.phase === 'overflow') {
      this.overT += dt;
      if (this.overT > 1.4) this.setMode('over');
      return;
    }
    if (this.phase !== 'fall' && ev.includes('pause')) {
      this.setMode('pause');
      sound.play('pause');
      return;
    }
    if (this.phase === 'clear') {
      this.clearT += dt;
      if (this.clearT >= CLEAR_T) this.finishClear();
      return;
    }
    if (!this.cur) return;
    if (this.auto) {
      if (ev.includes('pause')) {
        this.setMode('pause');
        return;
      }
      this.autoStep(dt);
    } else {
      for (const e of ev) {
        if (e === 'pause') {
          this.setMode('pause');
          sound.play('pause');
          return;
        }
        if (!this.cur || this.phase !== 'fall') continue;
        if (e === 'left' || e === 'right') {
          const d = e === 'left' ? -1 : 1;
          this.tryMove(d);
          this.dasDir = d;
          this.dasT = 0;
          this.arrT = 0;
        } else if (e === 'up' || e === 'cw') this.tryRotate(1);
        else if (e === 'ccw') this.tryRotate(-1);
        else if (e === 'drop') this.hardDrop();
        else if (e === 'hold') this.doHold();
      }
      this.updateDas(dt);
    }
    if (this.cur && this.phase === 'fall') this.fall(dt);
  }

  private updateDas(dt: number) {
    const l = this.input.held('left'),
      r = this.input.held('right');
    if (this.dasDir === -1 && !l) this.dasDir = r ? 1 : 0;
    if (this.dasDir === 1 && !r) this.dasDir = l ? -1 : 0;
    if (!this.dasDir) return;
    this.dasT += dt;
    if (this.dasT < DAS) return;
    this.arrT += dt;
    while (this.arrT >= ARR) {
      this.arrT -= ARR;
      if (!this.tryMove(this.dasDir)) break;
    }
  }

  private fall(dt: number) {
    const p = this.cur!;
    const soft = !this.auto && this.input.held('down');
    const interval = soft ? Math.min(this.gravity(), 0.035) : this.gravity();
    if (this.fitsAt(p, 0, 1)) {
      this.lockT = 0;
      this.gravT += dt;
      while (this.gravT >= interval && this.fitsAt(p, 0, 1)) {
        this.gravT -= interval;
        p.y++;
        if (soft) this.score += 1;
        if (p.y > this.lowest) {
          this.lowest = p.y;
          this.resets = 0;
        }
      }
      if (!this.fitsAt(p, 0, 1)) this.gravT = 0;
    } else {
      this.lockT += dt;
      if (this.lockT >= LOCK_DELAY) this.lock();
    }
  }

  private autoStep(dt: number) {
    const p = this.cur!;
    if (!this.target) this.target = bestMove(this.grid, p.t);
    this.autoT -= dt;
    if (this.autoT > 0) return;
    this.autoT = Math.max(0.02, 0.07 - this.level * 0.004);
    const tg = this.target;
    if (p.rot !== tg.rot) {
      if (!this.tryRotate(1)) tg.rot = p.rot;
    } else if (p.x !== tg.x) {
      if (!this.tryMove(p.x < tg.x ? 1 : -1)) tg.x = p.x;
    } else this.hardDrop();
  }

  private updateFlyers(dt: number) {
    this.flyers = this.flyers.filter((f) => {
      f.t += dt;
      if (f.t >= 0.7) {
        this.shipped++;
        this.vanBump = 0.25;
        sound.play('cinch');
        return false;
      }
      return true;
    });
  }

  // ------------------------------------------------------------------ drawing
  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    if (this.mode === 'title' || this.mode === 'how' || this.mode === 'scores') {
      this.drawTitle();
      return;
    }
    g.save();
    if (this.shake > 0) g.translate(0, Math.round(Math.sin(this.shake * 90) * 2));
    this.drawPlay();
    g.restore();
    if (this.mode === 'pause') {
      g.fillStyle = 'rgba(7,10,26,0.7)';
      g.fillRect(0, 0, W, H);
      this.drawMenuBox('PAUSED', this.menuItems(), 130);
    } else if (this.mode === 'over') this.drawOver();
  }

  /** Paints cells as whole garments: seams only where a neighbour belongs to another piece. */
  private drawCells(list: { x: number; y: number; c: Cell }[], ox: number, oy: number, s: number, set: CellSet, alpha = 1) {
    const g = this.g;
    const key = new Map<string, number>();
    for (const e of list) key.set(`${e.x},${e.y}`, e.c.id);
    g.globalAlpha = alpha;
    for (const { x, y, c } of list) {
      const px = ox + x * s,
        py = oy + y * s;
      g.drawImage(c.d ? set[c.t].detail : set[c.t].plain, px, py);
      const same = (dx: number, dy: number) => key.get(`${x + dx},${y + dy}`) === c.id;
      g.fillStyle = INK;
      if (!same(0, -1)) g.fillRect(px, py, s, 1);
      if (!same(0, 1)) g.fillRect(px, py + s - 1, s, 1);
      if (!same(-1, 0)) g.fillRect(px, py, 1, s);
      if (!same(1, 0)) g.fillRect(px + s - 1, py, 1, s);
      g.fillStyle = 'rgba(255,255,255,0.28)';
      if (!same(0, -1)) g.fillRect(px + 1, py + 1, s - 2, 1);
      if (!same(-1, 0)) g.fillRect(px + 1, py + 1, 1, s - 2);
    }
    g.globalAlpha = 1;
  }

  private pieceCells(t: PieceId, rot: number, id = 0) {
    return SHAPES[t][rot].map(([x, y], i) => ({ x, y, c: { t, id, d: i === DETAIL[t] } }));
  }

  /** Draw a piece preview centred on (cx, cy). */
  private drawMini(t: PieceId, cx: number, cy: number, s = 10, set = this.art.mini, alpha = 1) {
    const cells = this.pieceCells(t, 0);
    const xs = cells.map((c) => c.x),
      ys = cells.map((c) => c.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const ox = Math.round(cx - ((maxX - minX + 1) * s) / 2 - minX * s),
      oy = Math.round(cy - ((maxY - minY + 1) * s) / 2 - minY * s);
    this.drawCells(cells, ox, oy, s, set, alpha);
  }

  private drawBasket() {
    const g = this.g;
    g.fillStyle = '#0d1330';
    g.fillRect(WX, WY, COLS * CELL, (ROWS - HIDDEN) * CELL);
    g.fillStyle = 'rgba(255,255,255,0.035)';
    for (let c = 1; c < COLS; c++) g.fillRect(WX + c * CELL, WY, 1, (ROWS - HIDDEN) * CELL);
    for (let r = 1; r < ROWS - HIDDEN; r++) g.fillRect(WX, WY + r * CELL, COLS * CELL, 1);
    const danger = this.grid.slice(0, HIDDEN + 4).some((row) => row.some(Boolean));
    if (danger && this.phase !== 'overflow') {
      g.fillStyle = `rgba(255,60,60,${0.08 + 0.06 * Math.sin(this.t * 8)})`;
      g.fillRect(WX, WY, COLS * CELL, 4 * CELL);
    }
  }

  private drawWalls() {
    const g = this.g,
      A = this.art;
    for (let y = WY - 4; y < WY + 320; y += 64) {
      const h = Math.min(64, WY + 320 - y);
      g.drawImage(A.wicker, 0, 0, 8, h, WX - 8, y, 8, h);
      g.drawImage(A.wicker, 0, 0, 8, h, WX + COLS * CELL, y, 8, h);
    }
    g.drawImage(A.rim, WX - 10, WY + 318);
    g.drawImage(A.rim, WX - 10, WY - 8);
  }

  private drawPlay() {
    const g = this.g,
      A = this.art;
    g.drawImage(this.bg, 0, 0);
    this.drawBasket();

    g.save();
    g.beginPath();
    g.rect(WX, WY, COLS * CELL, (ROWS - HIDDEN) * CELL);
    g.clip();
    const list: { x: number; y: number; c: Cell }[] = [];
    const clearing = new Set(this.phase === 'clear' ? this.clearRows : []);
    for (let r = 0; r < ROWS; r++) {
      if (clearing.has(r)) continue;
      for (let c = 0; c < COLS; c++) {
        const cell = this.grid[r][c];
        if (cell) list.push({ x: c, y: r - HIDDEN, c: cell });
      }
    }
    this.drawCells(list, WX, WY, CELL, A.cell);
    if (this.phase === 'clear') this.drawClearing();
    const p = this.cur;
    if (p && this.phase === 'fall') {
      let gy = p.y;
      while (fits(this.grid, p.t, p.rot, p.x, gy + 1)) gy++;
      if (gy !== p.y) this.drawGhost(p, gy);
      const cells = this.pieceCells(p.t, p.rot, p.id).map((e) => ({ ...e, x: e.x + p.x, y: e.y + p.y - HIDDEN }));
      const flash = this.grounded() ? 0.75 + 0.25 * Math.cos(this.lockT * 30) : 1;
      this.drawCells(cells, WX, WY, CELL, A.cell, flash);
    }
    if (this.phase === 'overflow') {
      const rows = Math.min(ROWS - HIDDEN, Math.floor(this.overT / 0.05));
      g.fillStyle = 'rgba(40,44,70,0.72)';
      g.fillRect(WX, WY + (ROWS - HIDDEN - rows) * CELL, COLS * CELL, rows * CELL);
    }
    g.restore();
    this.drawWalls();

    this.drawPanels();
    for (const b of this.bits) {
      g.fillStyle = b.col;
      g.fillRect(Math.round(b.x), Math.round(b.y), 2, 2);
    }
    for (const f of this.flyers) {
      if (f.t < 0) continue;
      const k = f.t / 0.7;
      const x = f.x0 + (VAN_X + 18 - f.x0) * k;
      const y = f.y0 + (VAN_Y + 6 - f.y0) * k - Math.sin(k * Math.PI) * 50;
      g.drawImage(A.bag[Math.floor(this.t * 12) % 4], Math.round(x - 10), Math.round(y - 11));
    }
    for (const pp of this.pops) {
      const rise = (1.3 - pp.t) * 14;
      if (pp.t < 0.3 && Math.floor(pp.t * 20) % 2) continue;
      drawText(g, pp.text, pp.x, Math.round(pp.y - rise), pp.col, pp.size, 'center');
    }
    drawText(g, 'FOLD STACK', W / 2, 8, '#ffffff', 8, 'center');
    g.fillStyle = '#26315e';
    g.fillRect(this.pauseBtn.x, this.pauseBtn.y, this.pauseBtn.w, this.pauseBtn.h);
    g.fillStyle = '#c9d3ef';
    g.fillRect(this.pauseBtn.x + 5, this.pauseBtn.y + 4, 3, 10);
    g.fillRect(this.pauseBtn.x + 10, this.pauseBtn.y + 4, 3, 10);
    if (this.auto) drawText(g, 'AUTO', 4, 8, '#ffe066', 8);
  }

  private drawGhost(p: Piece, gy: number) {
    const g = this.g;
    const col = ACCENT[p.t];
    const cells = SHAPES[p.t][p.rot];
    const set = new Set(cells.map(([x, y]) => `${x},${y}`));
    g.globalAlpha = 0.18;
    g.fillStyle = col;
    for (const [cx, cy] of cells) g.fillRect(WX + (p.x + cx) * CELL, WY + (gy + cy - HIDDEN) * CELL, CELL, CELL);
    g.globalAlpha = 0.7;
    for (const [cx, cy] of cells) {
      const px = WX + (p.x + cx) * CELL,
        py = WY + (gy + cy - HIDDEN) * CELL;
      for (let i = 0; i < CELL; i += 2) {
        if (!set.has(`${cx},${cy - 1}`)) g.fillRect(px + i, py, 1, 1);
        if (!set.has(`${cx},${cy + 1}`)) g.fillRect(px + i, py + CELL - 1, 1, 1);
        if (!set.has(`${cx - 1},${cy}`)) g.fillRect(px, py + i, 1, 1);
        if (!set.has(`${cx + 1},${cy}`)) g.fillRect(px + CELL - 1, py + i, 1, 1);
      }
    }
    g.globalAlpha = 1;
  }

  private drawClearing() {
    const g = this.g,
      A = this.art;
    const k = Math.min(1, this.clearT / CLEAR_T);
    const squeeze = 1 - Math.pow(k, 1.6);
    const cx = WX + (COLS * CELL) / 2;
    for (const r of this.clearRows) {
      const y = WY + (r - HIDDEN) * CELL;
      for (let c = 0; c < COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        const x = cx + (WX + c * CELL - cx) * squeeze;
        const w = Math.max(1, CELL * squeeze);
        g.drawImage(cell.d ? A.cell[cell.t].detail : A.cell[cell.t].plain, Math.round(x), y, Math.ceil(w), CELL);
      }
      if (k < 0.3) {
        g.fillStyle = `rgba(255,255,255,${0.7 * (1 - k / 0.3)})`;
        g.fillRect(WX, y, COLS * CELL, CELL);
      }
      if (k > 0.45) {
        const s = Math.min(1, (k - 0.45) / 0.35);
        const b = A.bag[0];
        g.drawImage(b, Math.round(cx - (b.width * s) / 2), Math.round(y + 8 - (b.height * s) / 2), Math.ceil(b.width * s), Math.ceil(b.height * s));
      }
    }
  }

  private drawPanels() {
    const g = this.g,
      A = this.art;
    const hb = this.holdBox;
    frame(g, hb.x, hb.y, hb.w, hb.h);
    drawText(g, 'HOLD', hb.x + hb.w / 2, hb.y + 6, '#ffe066', 8, 'center');
    if (this.hold) this.drawMini(this.hold, hb.x + hb.w / 2, hb.y + 31, 10, A.mini, this.holdUsed ? 0.35 : 1);

    frame(g, 6, 100, 66, 128);
    const stat = (label: string, val: string, y: number, col = '#ffffff') => {
      drawText(g, label, 39, y, '#a8f4f8', 8, 'center');
      drawText(g, val, 39, y + 12, col, 8, 'center');
    };
    stat('SCORE', pad(this.score), 108);
    stat('LEVEL', String(this.level), 138);
    stat('LINES', String(this.lines), 168);
    stat('HI', pad(this.hi), 198, '#ffe066');

    frame(g, 248, 44, 66, 118);
    drawText(g, 'NEXT', 281, 50, '#ffe066', 8, 'center');
    this.queue.slice(0, 3).forEach((t, i) => this.drawMini(t, 281, 76 + i * 30, 10, A.mini, i === 0 ? 1 : 0.75));

    frame(g, 248, 168, 66, 48);
    drawText(g, 'SHIPPED', 281, 175, '#a8f4f8', 8, 'center');
    g.drawImage(A.bag[0], 256, 189);
    drawText(g, String(this.shipped), 282, 196, '#ffffff', 8);

    const vy = VAN_Y - (this.vanBump > 0 ? Math.round(Math.sin(this.vanBump * 25) * 2) : 0);
    g.drawImage(A.van[Math.floor(this.t * 4) % 2], VAN_X, vy);

    const over = this.phase === 'overflow';
    const bob = Math.floor(this.t * 2) % 2;
    const hero = over ? this.heroHit : this.cheerT > 0 ? this.heroWin : this.heroIdle[bob];
    g.drawImage(hero, 7, 272 - (this.cheerT > 0 ? Math.round(Math.abs(Math.sin(this.t * 10)) * 4) : 0));
    const danger = this.grid.slice(0, HIDDEN + 4).some((row) => row.some(Boolean));
    const girl = over || (danger && !this.cheerT) ? this.girlHit : this.cheerT > 0 ? this.girlWin : this.girlIdle[1 - bob];
    g.drawImage(girl, 250, 272 - (this.cheerT > 0 ? Math.round(Math.abs(Math.sin(this.t * 10 + 1)) * 4) : 0));
  }

  private drawMenuBox(title: string, items: string[], y0: number, w = 180) {
    const g = this.g;
    const h = (title ? 34 : 16) + items.length * 20;
    const x = W / 2 - w / 2;
    frame(g, x, y0, w, h);
    if (title) drawText(g, title, W / 2, y0 + 10, '#ffe066', 8, 'center');
    const top = y0 + (title ? 26 : 8);
    this.menuRects = items.map((s, i) => {
      const r = { x: x + 14, y: top + i * 20, w: w - 28, h: 16 };
      const on = i === this.menuIdx;
      g.fillStyle = on ? '#2848ad' : '#1a2246';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = on ? '#ffe066' : '#3a4a85';
      g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      drawText(g, s, W / 2, r.y + 4, on ? '#ffffff' : '#c9d3ef', 8, 'center');
      return r;
    });
  }

  private drawOver() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.78)';
    g.fillRect(0, 0, W, H);
    drawText(g, 'BASKET', W / 2, 40, '#ff8a7a', 16, 'center');
    drawText(g, 'OVERFLOW!', W / 2, 60, '#ff8a7a', 16, 'center');
    g.drawImage(this.heroHit, W / 2 - 70, 86);
    g.drawImage(this.girlHit, W / 2 + 6, 86);
    drawText(g, `SCORE  ${pad(this.score)}`, W / 2, 160, '#ffffff', 8, 'center');
    drawText(g, `LINES  ${this.lines}   LEVEL  ${this.level}`, W / 2, 174, '#c9d3ef', 8, 'center');
    drawText(g, `BAGS SHIPPED  ${this.lines}`, W / 2, 188, '#a8f4f8', 8, 'center');
    if (this.rank === 0 && Math.floor(this.t * 3) % 2) drawText(g, 'NEW HIGH SCORE!', W / 2, 206, '#ffe066', 8, 'center');
    else if (this.rank > 0) drawText(g, `#${this.rank + 1} ON THE BOARD`, W / 2, 206, '#ffe066', 8, 'center');
    else if (this.rank < 0) drawText(g, `HI ${pad(this.hi)}`, W / 2, 206, '#ffe066', 8, 'center');
    if (this.modeT > 0.8) this.drawMenuBox('', this.menuItems(), 226, 160);
  }

  private drawTitle() {
    const g = this.g,
      A = this.art;
    g.drawImage(this.bg, 0, 0);
    for (const d of this.decor) {
      const cells = this.pieceCells(d.t, d.rot).map((e) => ({ ...e, c: { ...e.c, id: 1 } }));
      this.drawCells(cells, d.x, Math.round(d.y), CELL, A.cell, 0.35);
    }
    g.fillStyle = 'rgba(7,10,26,0.45)';
    g.fillRect(0, 0, W, H);
    if (this.mode === 'how') return this.drawHow();
    if (this.mode === 'scores') return this.drawScores();
    drawText(g, 'CAPTAIN LAUNDRY PRESENTS', W / 2, 14, '#c9d3ef', 8, 'center');
    g.drawImage(this.logoImg, Math.round(W / 2 - this.logoImg.width / 2), 28);
    drawText(g, 'Stack the folded laundry.', W / 2, 82, '#ffffff', 8, 'center');
    drawText(g, 'Full rows get bagged!', W / 2, 94, '#ffffff', 8, 'center');
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    g.drawImage(this.heroIdle[Math.floor(this.t * 2) % 2], 4, 296 + bob);
    g.drawImage(this.girlWin, W - 68, 296 - bob);
    g.drawImage(A.van[Math.floor(this.t * 4) % 2], W / 2 - 28, 304);
    this.drawMenuBox(`HI ${pad(this.hi)}`, this.menuItems(), 112, 200);
    drawText(g, 'Brought to you by Curbside Laundries', W / 2, H - 12, '#8fa0d8', 8, 'center');
  }

  private drawHow() {
    const g = this.g;
    frame(g, 6, 6, W - 12, H - 12);
    drawText(g, 'HOW TO PLAY', W / 2, 16, '#ffe066', 8, 'center');
    const lines: [string, string][] = [
      ['LEFT/RIGHT', 'move'],
      ['UP / X', 'rotate'],
      ['Z', 'rotate back'],
      ['DOWN', 'soft drop'],
      ['SPACE', 'hard drop'],
      ['C / SHIFT', 'hold a piece'],
      ['ESC / P', 'pause   M mute'],
      ['TOUCH', 'tap = rotate'],
      ['', 'drag = move/drop'],
      ['', 'flick down = drop'],
      ['', 'flick up = hold'],
    ];
    lines.forEach(([a, b], i) => {
      drawText(g, a, 16, 34 + i * 13, '#a8f4f8', 8);
      drawText(g, b, 112, 34 + i * 13, '#ffffff', 8);
    });
    drawText(g, 'Fill a row to bag it and', W / 2, 184, '#ffffff', 8, 'center');
    drawText(g, 'ship it. 4 rows = FULL LOAD!', W / 2, 196, '#ffe066', 8, 'center');
    PIECES.forEach((t, i) => {
      const col = i % 4,
        row = Math.floor(i / 4);
      const cx = 46 + col * 76,
        cy = 232 + row * 56;
      this.drawMini(t, cx, cy, 10, this.art.mini);
      drawText(g, NAMES[t].replace(' SOCKS', ''), cx, cy + 18, '#c9d3ef', 8, 'center');
    });
    if (Math.floor(this.t * 2) % 2) drawText(g, 'PRESS ANY KEY OR TAP', W / 2, H - 26, '#ffe066', 8, 'center');
  }

  private drawScores() {
    const g = this.g;
    frame(g, 30, 60, W - 60, 200);
    drawText(g, 'HIGH SCORES', W / 2, 72, '#ffe066', 8, 'center');
    drawText(g, 'RANK  SCORE   LINES LV', 44, 96, '#a8f4f8', 8);
    for (let i = 0; i < 5; i++) {
      const s = this.scores[i];
      const row = s ? `${i + 1}.  ${pad(s.s)}  ${String(s.l).padStart(4)} ${String(s.v).padStart(2)}` : `${i + 1}.  -------  ---- --`;
      drawText(g, row, 44, 116 + i * 18, i === 0 && s ? '#ffe066' : '#ffffff', 8);
    }
    drawText(g, 'Scores are saved on', W / 2, 220, '#8fa0d8', 8, 'center');
    drawText(g, 'this device.', W / 2, 232, '#8fa0d8', 8, 'center');
    if (Math.floor(this.t * 2) % 2) drawText(g, 'PRESS ANY KEY OR TAP', W / 2, 280, '#ffe066', 8, 'center');
  }
}
