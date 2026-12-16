// Sock Match: swap socks to line up three or more of a kind, pair up lone socks and clean the lint.
import { canvas, drawText, INK } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { Art, background, CELL, SOCK_COL, SOCK_NAMES } from './art';
import { matchSound, sound, Track } from './audio';
import { allMoves, blast, Cell, fresh, findGroups, findMove, Grid, inside, N, piece, Piece, shuffle, Sp, specialFor, swappable, swapWorks } from './board';
import { Input } from './input';
import { Goal, Level, LEVELS, lintCount } from './levels';

export const W = 256;
export const H = 384;
const BX = 16;
const BY = 104;
const SAVE_KEY = 'clsm-save';
const SWAP_T = 0.16;
const CLEAR_T = 0.24;
const WORDS = ['', '', 'FRESH!', 'SQUEAKY CLEAN!', 'SPOTLESS!', 'SUDS-TASTIC!'];

type Mode = 'title' | 'how' | 'map' | 'intro' | 'play' | 'pause' | 'win' | 'lose';
type Phase = 'idle' | 'swap' | 'unswap' | 'clear' | 'fall' | 'bonus';
type Rect = { x: number; y: number; w: number; h: number };
interface Button {
  key: string;
  r: Rect;
  act: () => void;
}
interface Fx {
  kind: 'row' | 'col' | 'ring' | 'bolt';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  t: number;
  col: string;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  col: string;
}
interface Pop {
  text: string;
  x: number;
  y: number;
  col: string;
  t: number;
  size: number;
}
export interface Save {
  unlocked: number;
  stars: number[];
  best: number[];
}

const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const key = ([r, c]: Cell) => `${r},${c}`;
const pad = (n: number, w = 7) => String(Math.floor(n)).padStart(w, '0');

function loadSave(): Save {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v.unlocked === 'number') return { unlocked: v.unlocked, stars: v.stars ?? [], best: v.best ?? [] };
  } catch {
    /* private mode */
  }
  return { unlocked: 1, stars: [], best: [] };
}

export class Game {
  buf = canvas(W, H);
  g = this.buf.getContext('2d')!;
  mode: Mode = 'title';
  phase: Phase = 'idle';
  t = 0;
  modeT = 0;
  auto = false;
  save = loadSave();

  idx = 0;
  lv: Level = LEVELS[0];
  grid: Grid = [];
  lint: number[][] = [];
  moves = 0;
  score = 0;
  cascade = 0;
  collected: number[] = [0, 0, 0, 0, 0, 0];
  paired = 0;
  cleaned = 0;
  private dripLeft = 0;

  private sel: Cell | null = null;
  private cursor: Cell = [4, 3];
  private drag: { x: number; y: number; cell: Cell } | null = null;
  private swap: { a: Cell; b: Cell; t: number; ok: boolean } | null = null;
  private phaseT = 0;
  private idleT = 0;
  private hint: [Cell, Cell] | null = null;
  private fx: Fx[] = [];
  private bits: Bit[] = [];
  private pops: Pop[] = [];
  private word: { text: string; t: number } | null = null;
  private cheerT = 0;
  private buttons: Button[] = [];
  private focus = '';
  private kb = false;
  private winStars = 0;
  private decor: { k: number; x: number; y: number; v: number }[] = [];

  private bg = background(W, H);
  private logoImg = logo('SOCK MATCH', 16, 1, '#ffffff', '#ffd0e6');
  private bigLogo: HTMLCanvasElement;
  private smallSock: HTMLCanvasElement[];
  private smallLone: HTMLCanvasElement[];

  constructor(
    public art: Art,
    public input: Input,
    public debug = false,
  ) {
    this.bigLogo = logo('SOCK', 16, 2, '#ffffff', '#ffd0e6');
    this.smallSock = art.socks.map((s) => this.shrink(s, 16));
    this.smallLone = art.lone.map((s) => this.shrink(s, 16));
    for (let i = 0; i < 10; i++) this.decor.push({ k: i % 6, x: Math.random() * W, y: Math.random() * H, v: 10 + Math.random() * 14 });
    if (debug) window.addEventListener('keydown', (e) => this.debugKey(e.code));
  }

  private shrink(src: HTMLCanvasElement, s: number) {
    const c = canvas(s, s);
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, s, s);
    return c;
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.focus = '';
  }

  private music(tr: Track | null) {
    if (tr) sound.startMusic(tr);
    else sound.stopMusic();
  }

  private persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* private mode */
    }
  }

  // ------------------------------------------------------------------ level setup
  openLevel(i: number) {
    this.idx = Math.max(0, Math.min(LEVELS.length - 1, i));
    this.lv = LEVELS[this.idx];
    this.moves = this.lv.moves;
    this.score = 0;
    this.setMode('intro');
  }

  startLevel(i = this.idx) {
    this.idx = Math.max(0, Math.min(LEVELS.length - 1, i));
    const lv = (this.lv = LEVELS[this.idx]);
    this.grid = fresh(lv.colours);
    this.lint = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => Number(lv.lint?.[r]?.[c]) || 0));
    const loneGoal = lv.goals.find((g) => g.type === 'lone');
    this.dripLeft = lv.drip ?? 0;
    const lones = loneGoal ? loneGoal.n - this.dripLeft : 0;
    const spots: Cell[] = [];
    for (let r = 0; r < 6; r++) for (let c = 0; c < N; c++) spots.push([r, c]);
    for (let placed = 0, tries = 0; placed < lones && tries < 500; tries++) {
      const [r, c] = spots[Math.floor(Math.random() * spots.length)];
      const near = [-1, 0, 1].some((dr) => [-1, 0, 1].some((dc) => inside(r + dr, c + dc) && this.grid[r + dr][c + dc]?.lone));
      if (near) continue;
      this.grid[r][c] = piece(Math.floor(Math.random() * lv.colours), c, r, 'none', true);
      placed++;
    }
    if (!findMove(this.grid)) shuffle(this.grid);
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const p = this.grid[r][c]!;
        p.px = c;
        p.py = r - N - 1 - (N - r) * 0.2;
      }
    this.moves = lv.moves;
    this.score = 0;
    this.collected = [0, 0, 0, 0, 0, 0];
    this.paired = 0;
    this.cleaned = 0;
    this.cascade = 0;
    this.sel = null;
    this.swap = null;
    this.hint = null;
    this.fx = [];
    this.bits = [];
    this.pops = [];
    this.word = null;
    this.idleT = 0;
    this.phase = 'fall';
    this.setMode('play');
    this.music(this.idx % 2 ? 'play2' : 'play');
  }

  private remaining(g: Goal): number {
    if (g.type === 'score') return Math.max(0, g.n - this.score);
    if (g.type === 'collect') return Math.max(0, g.n - this.collected[g.sock]);
    if (g.type === 'lone') return Math.max(0, g.n - this.paired);
    return Math.max(0, lintCount(this.lv) - this.cleaned);
  }

  private goalsDone() {
    return this.lv.goals.every((g) => this.remaining(g) === 0);
  }

  // ------------------------------------------------------------------ moves
  private trySwap(a: Cell, b: Cell) {
    if (this.phase !== 'idle' || this.moves <= 0) return;
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1 || !inside(b[0], b[1])) return;
    const pa = this.grid[a[0]][a[1]],
      pb = this.grid[b[0]][b[1]];
    if (!swappable(pa) || !swappable(pb)) {
      sound.play('bad');
      return;
    }
    this.swap = { a, b, t: 0, ok: swapWorks(this.grid, a, b) };
    this.phase = 'swap';
    this.sel = null;
    this.hint = null;
    this.idleT = 0;
    sound.play('swap');
  }

  private commitSwap() {
    const { a, b } = this.swap!;
    const pa = this.grid[a[0]][a[1]]!,
      pb = this.grid[b[0]][b[1]]!;
    this.grid[a[0]][a[1]] = pb;
    this.grid[b[0]][b[1]] = pa;
    this.moves--;
    this.cascade = 1;
    const combo = pa.sp === 'color' || pb.sp === 'color' || (pa.sp !== 'none' && pb.sp !== 'none');
    if (combo) this.comboBlast(pa, pb, b);
    else this.resolve([a, b]);
  }

  /** Two specials swapped together, or a washer swapped with anything. */
  private comboBlast(pa: Piece, pb: Piece, at: Cell) {
    const [r, c] = at;
    const cells: Cell[] = [];
    const triggered = new Set<number>([pa.id, pb.id]);
    const all = () => {
      for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) cells.push([rr, cc]);
    };
    const line = (s: Sp) => s === 'row' || s === 'col';
    if (pa.sp === 'color' && pb.sp === 'color') {
      all();
      sound.play('color');
      this.fx.push({ kind: 'ring', x: BX + c * CELL + 14, y: BY + r * CELL + 14, t: 0.6, col: '#ffffff' });
    } else if (pa.sp === 'color' || pb.sp === 'color') {
      const other = pa.sp === 'color' ? pb : pa;
      const bombP = pa.sp === 'color' ? pa : pb;
      const bombCell = this.find(bombP)!;
      sound.play('color');
      for (let rr = 0; rr < N; rr++)
        for (let cc = 0; cc < N; cc++) {
          const p = this.grid[rr][cc];
          if (!p || p.lone || p.kind !== other.kind || p.sp === 'color') continue;
          if (other.sp !== 'none') p.sp = line(other.sp) ? (Math.random() < 0.5 ? 'row' : 'col') : other.sp;
          cells.push([rr, cc]);
          this.fx.push({ kind: 'bolt', x: BX + bombCell[1] * CELL + 14, y: BY + bombCell[0] * CELL + 14, x2: BX + cc * CELL + 14, y2: BY + rr * CELL + 14, t: 0.4, col: SOCK_COL[other.kind] });
        }
      cells.push(bombCell);
      if (other.sp !== 'none') triggered.delete(other.id);
    } else if (line(pa.sp) && line(pb.sp)) {
      cells.push(...blast(this.grid, r, c, 'row'), ...blast(this.grid, r, c, 'col'));
      this.lineFx(r, c, 'row');
      this.lineFx(r, c, 'col');
      sound.play('line');
    } else if (pa.sp === 'bomb' && pb.sp === 'bomb') {
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (inside(r + dr, c + dc)) cells.push([r + dr, c + dc]);
      this.fx.push({ kind: 'ring', x: BX + c * CELL + 14, y: BY + r * CELL + 14, t: 0.5, col: '#ffffff' });
      sound.play('bomb');
    } else {
      for (let d = -1; d <= 1; d++) {
        if (inside(r + d, c)) {
          cells.push(...blast(this.grid, r + d, c, 'row'));
          this.lineFx(r + d, c, 'row');
        }
        if (inside(r, c + d)) {
          cells.push(...blast(this.grid, r, c + d, 'col'));
          this.lineFx(r, c + d, 'col');
        }
      }
      sound.play('bomb');
    }
    this.clearCells(cells, triggered, new Set());
    this.cheer(2);
  }

  private find(p: Piece): Cell | null {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c] === p) return [r, c];
    return null;
  }

  private lineFx(r: number, c: number, dir: 'row' | 'col') {
    this.fx.push({ kind: dir, x: BX + c * CELL + 14, y: BY + r * CELL + 14, t: 0.35, col: '#ffffff' });
  }

  /** Find matches, make specials and start the clear animation. Returns false when nothing matched. */
  private resolve(priority: Cell[]): boolean {
    const groups = findGroups(this.grid);
    if (!groups.length) return false;
    const cells: Cell[] = [];
    const keep = new Set<string>();
    let made = false;
    for (const gr of groups) {
      const sp = specialFor(gr);
      const pts = gr.cells.length * 60 * this.cascade;
      this.score += pts;
      const [cr, cc] = gr.cells[Math.floor(gr.cells.length / 2)];
      this.pops.push({ text: `+${pts}`, x: BX + cc * CELL + 14, y: BY + cr * CELL + 8, col: SOCK_COL[gr.kind], t: 0.9, size: 8 });
      let spot: Cell | null = null;
      if (sp !== 'none') {
        spot = gr.cells.find((x) => priority.some((p) => p[0] === x[0] && p[1] === x[1])) ?? gr.cells[Math.floor(gr.cells.length / 2)];
        const existing = this.grid[spot[0]][spot[1]]!;
        if (existing.sp !== 'none') spot = gr.cells.find((x) => this.grid[x[0]][x[1]]!.sp === 'none') ?? null;
      }
      for (const cell of gr.cells) {
        if (spot && cell[0] === spot[0] && cell[1] === spot[1]) continue;
        cells.push(cell);
        for (const [dr, dc] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ]) {
          const nr = cell[0] + dr,
            nc = cell[1] + dc;
          const n = inside(nr, nc) ? this.grid[nr][nc] : null;
          if (n?.lone && n.kind === gr.kind && !n.dying) cells.push([nr, nc]);
        }
      }
      if (spot) {
        const p = this.grid[spot[0]][spot[1]]!;
        if (this.lint[spot[0]][spot[1]] > 0) {
          this.lint[spot[0]][spot[1]]--;
          this.cleaned++;
        }
        this.collected[p.kind]++;
        p.sp = sp;
        keep.add(key(spot));
        made = true;
        this.score += sp === 'color' ? 600 : sp === 'bomb' ? 400 : 200;
      }
    }
    if (made) sound.play('make');
    matchSound(this.cascade);
    this.clearCells(cells, new Set(), keep);
    return true;
  }

  /** Clear cells, setting off any specials among them, then animate. */
  private clearCells(start: Cell[], triggered: Set<number>, keep: Set<string>) {
    const done = new Set<string>();
    const queue = [...start];
    let pairs = 0;
    while (queue.length) {
      const cell = queue.shift()!;
      const k = key(cell);
      if (done.has(k) || keep.has(k)) continue;
      const p = this.grid[cell[0]][cell[1]];
      if (!p || p.dying) continue;
      done.add(k);
      if (p.sp !== 'none' && !triggered.has(p.id)) {
        triggered.add(p.id);
        const [r, c] = cell;
        if (p.sp === 'row' || p.sp === 'col') {
          this.lineFx(r, c, p.sp);
          sound.play('line');
        } else if (p.sp === 'bomb') {
          this.fx.push({ kind: 'ring', x: BX + c * CELL + 14, y: BY + r * CELL + 14, t: 0.4, col: '#ffffff' });
          sound.play('bomb');
        } else sound.play('color');
        const area = blast(this.grid, r, c, p.sp);
        if (p.sp === 'color')
          for (const [rr, cc] of area) this.fx.push({ kind: 'bolt', x: BX + c * CELL + 14, y: BY + r * CELL + 14, x2: BX + cc * CELL + 14, y2: BY + rr * CELL + 14, t: 0.35, col: '#ffffff' });
        queue.push(...area);
        this.score += area.length * 30 * this.cascade;
      }
      p.dying = CLEAR_T;
      if (p.lone) {
        this.paired++;
        pairs++;
        this.score += 500;
        this.pops.push({ text: 'PAIRED!', x: BX + cell[1] * CELL + 14, y: BY + cell[0] * CELL, col: '#ffe066', t: 1.1, size: 8 });
      } else if (p.sp !== 'color') this.collected[p.kind]++;
      if (this.lint[cell[0]][cell[1]] > 0) {
        this.lint[cell[0]][cell[1]]--;
        this.cleaned++;
        this.score += 100;
        sound.play('lint');
      }
      const x = BX + cell[1] * CELL + 14,
        y = BY + cell[0] * CELL + 14;
      for (let i = 0; i < 4; i++) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 140, vy: -30 - Math.random() * 90, t: 0.6, col: p.lone ? '#ffe066' : SOCK_COL[p.kind] ?? '#ffffff' });
    }
    if (pairs) sound.play('pair');
    if (this.cascade >= 2) {
      this.word = { text: WORDS[Math.min(5, this.cascade)], t: 1.2 };
      this.cheer(1.2);
    }
    this.phase = 'clear';
    this.phaseT = 0;
  }

  private cheer(t: number) {
    this.cheerT = Math.max(this.cheerT, t);
  }

  private gravity() {
    const lv = this.lv;
    for (let c = 0; c < N; c++) {
      let write = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        const p = this.grid[r][c];
        if (!p) continue;
        this.grid[r][c] = null;
        this.grid[write][c] = p;
        write--;
      }
      const m = write + 1;
      for (let r = write; r >= 0; r--) {
        const lone = this.dripLeft > 0 && Math.random() < 0.12;
        if (lone) this.dripLeft--;
        const p = piece(Math.floor(Math.random() * lv.colours), c, r, 'none', lone);
        p.py = r - m - 0.4;
        this.grid[r][c] = p;
      }
    }
  }

  private settled(dt: number): boolean {
    let ok = true;
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const p = this.grid[r][c];
        if (!p) continue;
        if (p.py < r) {
          p.vy += 70 * dt;
          p.py = Math.min(r, p.py + p.vy * dt);
          ok = false;
        } else {
          p.py = r;
          p.vy = 0;
        }
        p.px = c;
      }
    return ok;
  }

  private afterCascade() {
    if (this.goalsDone()) {
      this.phase = 'bonus';
      this.phaseT = 0;
      this.word = { text: 'LOAD DONE!', t: 1.4 };
      this.cheer(3);
      sound.play('win');
      return;
    }
    if (this.moves <= 0) {
      this.lose();
      return;
    }
    if (!findMove(this.grid)) {
      shuffle(this.grid);
      sound.play('shuffle');
      this.word = { text: 'SHUFFLE!', t: 1 };
    }
    this.phase = 'idle';
    this.idleT = 0;
  }

  private win() {
    const s = this.lv.stars;
    this.winStars = this.score >= s[2] ? 3 : this.score >= s[1] ? 2 : 1;
    const sv = this.save;
    sv.unlocked = Math.max(sv.unlocked, Math.min(LEVELS.length, this.idx + 2));
    sv.stars[this.idx] = Math.max(sv.stars[this.idx] ?? 0, this.winStars);
    sv.best[this.idx] = Math.max(sv.best[this.idx] ?? 0, this.score);
    this.persist();
    this.setMode('win');
    this.music(null);
  }

  private lose() {
    this.setMode('lose');
    this.music(null);
    sound.play('lose');
  }

  // ------------------------------------------------------------------ input
  hidden() {
    if (this.mode === 'play') this.setMode('pause');
  }

  private cellAt(x: number, y: number): Cell | null {
    const c = Math.floor((x - BX) / CELL),
      r = Math.floor((y - BY) / CELL);
    return inside(r, c) ? [r, c] : null;
  }

  pointer(kind: 'down' | 'move' | 'up', x: number, y: number) {
    if (this.mode === 'play') {
      if (kind === 'down') {
        this.kb = false;
        const pb = this.buttons.find((b) => inRect(b.r, x, y));
        if (pb) {
          pb.act();
          return;
        }
        const cell = this.cellAt(x, y);
        if (!cell || this.phase !== 'idle') return;
        const s = this.sel;
        if (s && Math.abs(s[0] - cell[0]) + Math.abs(s[1] - cell[1]) === 1) {
          this.trySwap(s, cell);
          return;
        }
        this.sel = swappable(this.grid[cell[0]][cell[1]]) ? cell : null;
        if (!this.sel) sound.play('bad');
        this.drag = { x, y, cell };
        this.cursor = cell;
      } else if (kind === 'move' && this.drag) {
        const dx = x - this.drag.x,
          dy = y - this.drag.y;
        if (Math.hypot(dx, dy) < 12) return;
        const [r, c] = this.drag.cell;
        const to: Cell = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
        this.drag = null;
        if (inside(to[0], to[1])) this.trySwap([r, c], to);
      } else if (kind === 'up') this.drag = null;
      return;
    }
    if (kind !== 'down') return;
    this.kb = false;
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      if (inRect(b.r, x, y)) {
        this.focus = b.key;
        b.act();
        return;
      }
    }
    if (this.mode === 'how') this.back();
  }

  private back() {
    this.setMode('title');
    sound.play('back');
  }

  private nav(dir: 'up' | 'down' | 'left' | 'right') {
    this.kb = true;
    const cur = this.buttons.find((b) => b.key === this.focus);
    if (!cur) {
      this.focus = this.buttons[0]?.key ?? '';
      return;
    }
    const cx = cur.r.x + cur.r.w / 2,
      cy = cur.r.y + cur.r.h / 2;
    let best: Button | null = null,
      bestD = Infinity;
    for (const b of this.buttons) {
      if (b === cur) continue;
      const dx = b.r.x + b.r.w / 2 - cx,
        dy = b.r.y + b.r.h / 2 - cy;
      const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 2) continue;
      const d = along + across * 2.5;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best) {
      this.focus = best.key;
      sound.play('cursor');
    }
  }

  private playKey(e: 'up' | 'down' | 'left' | 'right' | 'act') {
    this.kb = true;
    if (e === 'act') {
      if (this.phase !== 'idle') return;
      const [r, c] = this.cursor;
      if (this.sel && this.sel[0] === r && this.sel[1] === c) this.sel = null;
      else if (swappable(this.grid[r][c])) {
        this.sel = [r, c];
        sound.play('cursor');
      } else sound.play('bad');
      return;
    }
    const d: Cell = e === 'up' ? [-1, 0] : e === 'down' ? [1, 0] : e === 'left' ? [0, -1] : [0, 1];
    const to: Cell = [this.cursor[0] + d[0], this.cursor[1] + d[1]];
    if (!inside(to[0], to[1])) return;
    if (this.sel) {
      this.trySwap(this.sel, to);
      this.cursor = to;
      return;
    }
    this.cursor = to;
  }

  private debugKey(code: string) {
    if (this.mode !== 'play') return;
    if (code === 'KeyY') {
      for (const g of this.lv.goals) {
        if (g.type === 'score') this.score = Math.max(this.score, g.n);
        if (g.type === 'collect') this.collected[g.sock] = g.n;
        if (g.type === 'lone') this.paired = g.n;
        if (g.type === 'lint') this.cleaned = lintCount(this.lv);
      }
      if (this.phase === 'idle') this.afterCascade();
    } else if (code === 'KeyL') {
      this.moves = 0;
      if (this.phase === 'idle') this.afterCascade();
    } else if (code === 'KeyH') shuffle(this.grid);
    else if (/^Digit[1-4]$/.test(code)) {
      const p = this.grid[this.cursor[0]][this.cursor[1]];
      if (p && !p.lone) p.sp = (['row', 'col', 'bomb', 'color'] as Sp[])[Number(code.slice(5)) - 1];
    }
  }

  // ------------------------------------------------------------------ update
  update(dt: number) {
    this.input.poll();
    this.t += dt;
    this.modeT += dt;
    this.pops = this.pops.filter((p) => (p.t -= dt) > 0);
    this.fx = this.fx.filter((f) => (f.t -= dt) > 0);
    this.bits = this.bits.filter((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 260 * dt;
      return (b.t -= dt) > 0;
    });
    if (this.word && (this.word.t -= dt) <= 0) this.word = null;
    this.cheerT = Math.max(0, this.cheerT - dt);
    for (const d of this.decor) {
      d.y += d.v * dt;
      if (d.y > H + 30) Object.assign(d, { y: -30, x: Math.random() * W });
    }

    for (const e of this.input.events) {
      if (e === 'pause') {
        if (this.mode === 'play') {
          this.setMode('pause');
          sound.play('pause');
        } else if (this.mode === 'pause') {
          this.mode = 'play';
          sound.play('pause');
        } else if (this.mode === 'how') this.back();
        continue;
      }
      if (this.mode === 'play') {
        this.playKey(e);
        continue;
      }
      if (this.mode === 'how') {
        if (this.modeT > 0.2) this.back();
        continue;
      }
      if (e === 'act') {
        const b = this.buttons.find((x) => x.key === this.focus);
        if (b) {
          this.kb = true;
          b.act();
        } else this.nav('down');
      } else this.nav(e);
    }
    if (this.mode === 'title' && this.modeT < dt * 2) this.music('title');
    if (this.auto) this.autoMenus();
    if (this.mode !== 'play') return;
    this.updatePlay(dt);
  }

  private updatePlay(dt: number) {
    this.phaseT += dt;
    if (this.phase === 'swap' || this.phase === 'unswap') {
      const s = this.swap!;
      s.t += dt / SWAP_T;
      const k = Math.min(1, s.t);
      const e = this.phase === 'swap' ? k : 1 - k;
      const pa = this.phase === 'swap' ? this.grid[s.a[0]][s.a[1]]! : this.grid[s.a[0]][s.a[1]]!;
      const pb = this.grid[s.b[0]][s.b[1]]!;
      pa.px = s.a[1] + (s.b[1] - s.a[1]) * e;
      pa.py = s.a[0] + (s.b[0] - s.a[0]) * e;
      pb.px = s.b[1] + (s.a[1] - s.b[1]) * e;
      pb.py = s.b[0] + (s.a[0] - s.b[0]) * e;
      if (k < 1) return;
      if (this.phase === 'unswap') {
        pa.px = s.a[1];
        pa.py = s.a[0];
        pb.px = s.b[1];
        pb.py = s.b[0];
        this.phase = 'idle';
        this.swap = null;
        return;
      }
      if (!s.ok) {
        this.phase = 'unswap';
        s.t = 0;
        sound.play('bad');
        return;
      }
      this.commitSwap();
      this.swap = null;
      return;
    }
    if (this.phase === 'clear') {
      let any = false;
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const p = this.grid[r][c];
          if (p?.dying) {
            p.dying -= dt;
            if (p.dying <= 0) this.grid[r][c] = null;
            else any = true;
          }
        }
      if (!any) {
        this.gravity();
        this.phase = 'fall';
      }
      return;
    }
    if (this.phase === 'fall') {
      if (!this.settled(dt)) return;
      this.cascade++;
      if (!this.resolve([])) this.afterCascade();
      return;
    }
    if (this.phase === 'bonus') {
      if (this.phaseT < 1) return;
      if (this.phaseT > 0.12 + 1 && this.moves > 0) {
        this.phaseT = 1;
        this.moves--;
        this.score += 200;
        sound.play('tick');
        const r = Math.floor(Math.random() * N),
          c = Math.floor(Math.random() * N);
        this.pops.push({ text: '+200', x: BX + c * CELL + 14, y: BY + r * CELL + 10, col: '#ffe066', t: 0.8, size: 8 });
        for (let i = 0; i < 5; i++) this.bits.push({ x: BX + c * CELL + 14, y: BY + r * CELL + 14, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 60, t: 0.5, col: '#ffe066' });
      } else if (this.moves <= 0 && this.phaseT > 1.6) this.win();
      return;
    }
    // idle
    this.settled(dt);
    this.idleT += dt;
    if (this.idleT > 6 && !this.hint) this.hint = findMove(this.grid);
    if (this.auto && this.idleT > 0.35) {
      const moves = allMoves(this.grid);
      if (moves.length) {
        const best = moves.reduce((a, b) => (b.score + Math.random() * 2 > a.score ? b : a));
        this.trySwap(best.a, best.b);
      }
    }
  }

  private autoMenus() {
    if (this.modeT < 0.8) return;
    if (this.mode === 'title') this.setMode('map');
    else if (this.mode === 'map') this.openLevel(Math.min(this.save.unlocked, LEVELS.length) - 1);
    else if (this.mode === 'intro') this.startLevel();
    else if (this.mode === 'win' && this.modeT > 2) this.openLevel(Math.min(this.idx + 1, LEVELS.length - 1));
    else if (this.mode === 'lose' && this.modeT > 2) this.startLevel();
  }

  // ------------------------------------------------------------------ drawing
  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    this.buttons = [];
    if (this.mode === 'title' || this.mode === 'how' || this.mode === 'map') return this.drawTitle();
    this.drawPlay();
    if (this.mode === 'intro') this.drawIntro();
    else if (this.mode === 'pause') {
      g.fillStyle = 'rgba(7,10,26,0.72)';
      g.fillRect(0, 0, W, H);
      this.menu('PAUSED', [
        ['RESUME', () => (this.mode = 'play')],
        ['RESTART', () => this.startLevel()],
        ['LEVEL MAP', () => this.toMap()],
      ]);
    } else if (this.mode === 'win') this.drawWin();
    else if (this.mode === 'lose') this.drawLose();
  }

  private toMap() {
    this.setMode('map');
    this.music('title');
  }

  private button(k: string, r: Rect, act: () => void) {
    this.buttons.push({ key: k, r, act });
  }

  private menu(title: string, items: [string, () => void][], y0 = 130, w = 180) {
    const g = this.g;
    const h = (title ? 34 : 16) + items.length * 20;
    const x = Math.round(W / 2 - w / 2);
    frame(g, x, y0, w, h);
    if (title) drawText(g, title, W / 2, y0 + 10, '#ffe066', 8, 'center');
    const top = y0 + (title ? 26 : 8);
    if (!items.some(([s]) => s === this.focus)) this.focus = items[0][0];
    items.forEach(([s, act], i) => {
      const r = { x: x + 12, y: top + i * 20, w: w - 24, h: 16 };
      const on = s === this.focus;
      g.fillStyle = on ? '#2848ad' : '#1a2246';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = on ? '#ffe066' : '#3a4a85';
      g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      drawText(g, s, W / 2, r.y + 4, on ? '#ffffff' : '#c9d3ef', 8, 'center');
      this.button(s, r, () => {
        sound.play('select');
        act();
      });
    });
  }

  private drawPlay() {
    const g = this.g,
      A = this.art;
    g.drawImage(this.bg, 0, 0);
    this.drawHud();
    frame(g, BX - 6, BY - 6, N * CELL + 12, N * CELL + 12, '#0e1534');
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        g.fillStyle = (r + c) % 2 ? '#1a2856' : '#22346c';
        g.fillRect(BX + c * CELL, BY + r * CELL, CELL, CELL);
        const l = this.lint[r]?.[c] ?? 0;
        if (l) g.drawImage(A.lint[l - 1], BX + c * CELL, BY + r * CELL);
      }
    if (this.mode === 'play' || this.mode === 'pause' || this.mode === 'win' || this.mode === 'lose') this.drawPieces();
    for (const f of this.fx) this.drawFx(f);
    for (const b of this.bits) {
      g.fillStyle = b.col;
      g.fillRect(Math.round(b.x), Math.round(b.y), 2, 2);
    }
    for (const p of this.pops) {
      if (p.t < 0.25 && Math.floor(p.t * 20) % 2) continue;
      drawText(g, p.text, Math.round(Math.max(24, Math.min(W - 24, p.x))), Math.round(p.y - (1 - p.t) * 16), p.col, p.size, 'center');
    }
    if (this.word) {
      const s = this.word.text.length > 9 ? 8 : 16;
      const bob = Math.round(Math.sin(this.t * 10) * 2);
      drawText(g, this.word.text, W / 2, BY + 96 + bob, '#ffe066', s, 'center');
    }
    this.drawBottom();
  }

  private drawPieces() {
    const g = this.g,
      A = this.art;
    g.save();
    g.beginPath();
    g.rect(BX, BY, N * CELL, N * CELL);
    g.clip();
    const hintIds = new Set(this.hint && this.phase === 'idle' ? this.hint.map(([r, c]) => this.grid[r][c]?.id) : []);
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const p = this.grid[r][c];
        if (!p) continue;
        let x = BX + p.px * CELL + 2,
          y = BY + p.py * CELL + 2;
        if (hintIds.has(p.id)) x += Math.round(Math.sin(this.t * 18) * 1.5);
        if (p.lone) y += Math.round(Math.sin(this.t * 3 + p.id) * 1);
        if (p.lone && !p.dying) {
          const pulse = 0.35 + 0.2 * Math.sin(this.t * 4 + p.id);
          g.fillStyle = `rgba(255,224,102,${pulse.toFixed(2)})`;
          g.fillRect(Math.round(BX + p.px * CELL), Math.round(BY + p.py * CELL), CELL, CELL);
          g.fillStyle = '#121a3a';
          g.fillRect(Math.round(BX + p.px * CELL) + 2, Math.round(BY + p.py * CELL) + 2, CELL - 4, CELL - 4);
        }
        const img = p.sp === 'color' ? A.washer : p.lone ? A.lone[p.kind] : A.socks[p.kind];
        if (p.dying) {
          const k = Math.max(0, p.dying / CLEAR_T);
          const s = 24 * (0.4 + 0.6 * k);
          g.globalAlpha = 0.4 + 0.6 * k;
          g.drawImage(img, Math.round(x + 12 - s / 2), Math.round(y + 12 - s / 2), Math.round(s), Math.round(s));
          g.globalAlpha = 1;
          continue;
        }
        g.drawImage(img, Math.round(x), Math.round(y));
        if (p.sp === 'color') this.drawSwirl(x + 12, y + 16.5);
        else if (p.sp === 'row' || p.sp === 'col') this.drawArrows(x, y, p.sp);
        else if (p.sp === 'bomb') this.drawSuds(x + 12, y + 12, p.id);
        if (p.lone && Math.floor(this.t * 1.5 + p.id) % 3 === 0) drawText(g, '?', x + 20, y - 1, '#ffe066', 8, 'center');
      }
    g.restore();
    const sel = this.sel;
    if (sel) this.cellBox(sel, '#ffffff', true);
    if (this.kb && this.mode === 'play') this.cellBox(this.cursor, '#ffe066', false);
  }

  private cellBox([r, c]: Cell, col: string, solid: boolean) {
    const g = this.g;
    const x = BX + c * CELL,
      y = BY + r * CELL;
    if (!solid && Math.floor(this.t * 4) % 2) return;
    g.fillStyle = col;
    g.fillRect(x, y, CELL, 2);
    g.fillRect(x, y + CELL - 2, CELL, 2);
    g.fillRect(x, y, 2, CELL);
    g.fillRect(x + CELL - 2, y, 2, CELL);
  }

  private drawSwirl(cx: number, cy: number) {
    const g = this.g;
    for (let i = 0; i < 6; i++) {
      const a = this.t * 6 + (i * Math.PI) / 3;
      g.fillStyle = SOCK_COL[i];
      g.fillRect(Math.round(cx + Math.cos(a) * 3.2 - 1), Math.round(cy + Math.sin(a) * 3.2 - 1), 2, 2);
    }
  }

  private drawArrows(x: number, y: number, sp: 'row' | 'col') {
    const g = this.g;
    const pulse = Math.floor(this.t * 6) % 2;
    g.fillStyle = pulse ? '#ffffff' : '#ffe066';
    const tri = (pts: number[][]) => {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
      g.closePath();
      g.fill();
    };
    g.strokeStyle = INK;
    if (sp === 'row') {
      tri([
        [x - 1, y + 12],
        [x + 4, y + 7],
        [x + 4, y + 17],
      ]);
      tri([
        [x + 25, y + 12],
        [x + 20, y + 7],
        [x + 20, y + 17],
      ]);
    } else {
      tri([
        [x + 12, y - 1],
        [x + 7, y + 4],
        [x + 17, y + 4],
      ]);
      tri([
        [x + 12, y + 25],
        [x + 7, y + 20],
        [x + 17, y + 20],
      ]);
    }
  }

  private drawSuds(cx: number, cy: number, id: number) {
    const g = this.g;
    for (let i = 0; i < 5; i++) {
      const a = this.t * 2.5 + (i * Math.PI * 2) / 5 + id;
      const x = cx + Math.cos(a) * 10,
        y = cy + Math.sin(a) * 10;
      g.fillStyle = INK;
      g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
      g.fillStyle = '#e7f6ff';
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1);
    }
  }

  private drawFx(f: Fx) {
    const g = this.g;
    const a = Math.min(1, f.t / 0.2);
    g.globalAlpha = a;
    g.fillStyle = f.col;
    if (f.kind === 'row') {
      g.fillRect(BX, f.y - 5, N * CELL, 10);
      g.fillStyle = '#a8f4f8';
      g.fillRect(BX, f.y - 2, N * CELL, 4);
    } else if (f.kind === 'col') {
      g.fillRect(f.x - 5, BY, 10, N * CELL);
      g.fillStyle = '#a8f4f8';
      g.fillRect(f.x - 2, BY, 4, N * CELL);
    } else if (f.kind === 'ring') {
      const r = (1 - f.t / 0.5) * 50 + 10;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(f.x, f.y, Math.max(1, r), 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1;
    } else if (f.kind === 'bolt' && f.x2 !== undefined && f.y2 !== undefined) {
      g.strokeStyle = f.col;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(f.x, f.y);
      const mx = (f.x + f.x2) / 2 + Math.sin(this.t * 40 + f.x2) * 6,
        my = (f.y + f.y2) / 2 + Math.cos(this.t * 40 + f.y2) * 6;
      g.lineTo(mx, my);
      g.lineTo(f.x2, f.y2);
      g.stroke();
      g.lineWidth = 1;
    }
    g.globalAlpha = 1;
  }

  private goalIcon(goal: Goal, x: number, y: number) {
    const g = this.g,
      A = this.art;
    if (goal.type === 'collect') g.drawImage(this.smallSock[goal.sock], x, y);
    else if (goal.type === 'lone') g.drawImage(this.smallLone[0], x, y);
    else if (goal.type === 'lint') g.drawImage(A.lint[0], 6, 6, 16, 16, x, y, 16, 16);
    else drawText(g, '*', x + 8, y + 2, '#ffe066', 16, 'center');
  }

  private drawHud() {
    const g = this.g,
      A = this.art;
    frame(g, 4, 4, 248, 58);
    const girl = this.cheerT > 0 ? A.partner.victory : this.moves <= 3 && this.mode === 'play' ? A.partner.hit : A.partner.idle.down[Math.floor(this.t * 2) % 2];
    g.drawImage(girl, 10, 16);
    drawText(g, `LEVEL ${this.idx + 1}`, 48, 12, '#ffe066', 8);
    drawText(g, pad(this.score), 48, 23, '#ffffff', 8);
    const s = this.lv.stars;
    const bx = 48,
      bw = 136;
    g.fillStyle = INK;
    g.fillRect(bx, 44, bw, 8);
    g.fillStyle = '#26315e';
    g.fillRect(bx + 1, 45, bw - 2, 6);
    g.fillStyle = '#f58fb7';
    g.fillRect(bx + 1, 45, Math.round((bw - 2) * Math.min(1, this.score / s[2])), 6);
    s.forEach((v, i) => {
      const mx = bx + Math.round(((bw - 2) * v) / s[2]);
      drawText(g, '*', Math.min(bx + bw - 4, mx), 35, this.score >= v ? '#ffe066' : '#5a6aa5', 8, 'center');
    });
    frame(g, 194, 8, 54, 50, '#1f2f6e');
    drawText(g, 'MOVES', 221, 14, '#a8f4f8', 8, 'center');
    drawText(g, String(this.moves), 221, 30, this.moves <= 5 ? '#ff8a7a' : '#ffffff', 16, 'center');
    frame(g, 4, 66, 248, 30);
    const goals = this.lv.goals;
    const gw = 248 / goals.length;
    goals.forEach((goal, i) => {
      const x = 4 + i * gw + gw / 2 - 28;
      this.goalIcon(goal, x, 73);
      const rem = this.remaining(goal);
      if (rem === 0) drawText(g, 'OK!', x + 20, 77, '#7dff8a', 8);
      else drawText(g, goal.type === 'score' ? `${(rem / 1000).toFixed(1)}K` : String(rem), x + 20, 77, '#ffffff', 8);
    });
  }

  private drawBottom() {
    const g = this.g,
      A = this.art;
    const y = BY + N * CELL + 10;
    const hero = this.mode === 'lose' ? A.hero.hit : this.cheerT > 0 ? A.hero.victory : A.hero.idle.down[Math.floor(this.t * 2) % 2];
    g.drawImage(hero, W - 44, y + 4 - (this.cheerT > 0 ? Math.round(Math.abs(Math.sin(this.t * 10)) * 3) : 0));
    const pb = { x: 8, y: y + 12, w: 22, h: 20 };
    g.fillStyle = INK;
    g.fillRect(pb.x, pb.y, pb.w, pb.h);
    g.fillStyle = '#26315e';
    g.fillRect(pb.x + 1, pb.y + 1, pb.w - 2, pb.h - 2);
    g.fillStyle = '#c9d3ef';
    g.fillRect(pb.x + 7, pb.y + 5, 3, 10);
    g.fillRect(pb.x + 12, pb.y + 5, 3, 10);
    if (this.mode === 'play')
      this.button('pause', pb, () => {
        this.setMode('pause');
        sound.play('pause');
      });
    if (this.auto) drawText(g, 'AUTO', W / 2, y + 18, '#ffe066', 8, 'center');
  }

  private wrap(s: string, cx: number, y: number, maxW: number, col: string) {
    const words = s.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (t.length * 8 > maxW && line) {
        lines.push(line);
        line = w;
      } else line = t;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => drawText(this.g, l, cx, y + i * 11, col, 8, 'center'));
    return lines.length;
  }

  private goalText(goal: Goal): string {
    if (goal.type === 'score') return `SCORE ${goal.n}`;
    if (goal.type === 'collect') return `${goal.n} ${SOCK_NAMES[goal.sock]}`;
    if (goal.type === 'lone') return `PAIR ${goal.n} LONE SOCKS`;
    return `CLEAN ${lintCount(this.lv)} LINT`;
  }

  private drawIntro() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.72)';
    g.fillRect(0, 0, W, H);
    frame(g, 12, 96, W - 24, 214);
    drawText(g, `LEVEL ${this.idx + 1}`, W / 2, 108, '#ffe066', 16, 'center');
    drawText(g, `${this.lv.moves} MOVES`, W / 2, 130, '#a8f4f8', 8, 'center');
    this.lv.goals.forEach((goal, i) => {
      const y = 148 + i * 20;
      this.goalIcon(goal, 26, y - 4);
      drawText(g, this.goalText(goal), 48, y, '#ffffff', 8);
    });
    const n = this.wrap(this.lv.tip, W / 2, 214, W - 48, '#c9d3ef');
    this.menu(
      '',
      [
        ['PLAY', () => this.startLevel()],
        ['LEVEL MAP', () => this.toMap()],
      ],
      Math.max(240, 220 + n * 11),
      150,
    );
  }

  private stars(n: number, cx: number, y: number, size = 16) {
    for (let i = 0; i < 3; i++) drawText(this.g, '*', cx + (i - 1) * size * 1.2, y, i < n ? '#ffe066' : '#3a4a85', size, 'center');
  }

  private drawWin() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.72)';
    g.fillRect(0, 0, W, H);
    frame(g, 20, 104, W - 40, 196);
    const last = this.idx >= LEVELS.length - 1;
    drawText(g, last ? 'ALL SOCKS PAIRED!' : 'LOAD COMPLETE!', W / 2, 116, '#ffe066', 8, 'center');
    const shown = Math.min(this.winStars, Math.floor(this.modeT / 0.35));
    if (shown > 0 && Math.floor((this.modeT - 0.016) / 0.35) < shown && this.modeT % 0.35 < 0.02) sound.play('star');
    this.stars(shown, W / 2, 134, 16);
    drawText(g, `SCORE ${pad(this.score)}`, W / 2, 160, '#ffffff', 8, 'center');
    drawText(g, `BEST  ${pad(this.save.best[this.idx] ?? 0)}`, W / 2, 174, '#c9d3ef', 8, 'center');
    g.drawImage(this.art.partner.victory, W / 2 - 40, 188);
    g.drawImage(this.art.hero.victory, W / 2 + 8, 188);
    const items: [string, () => void][] = [];
    if (!last) items.push(['NEXT LEVEL', () => this.openLevel(this.idx + 1)]);
    items.push(['LEVEL MAP', () => this.toMap()]);
    if (this.modeT > 0.6) this.menu('', items, 226, 150);
  }

  private drawLose() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.72)';
    g.fillRect(0, 0, W, H);
    frame(g, 20, 110, W - 40, 180);
    drawText(g, 'OUT OF MOVES', W / 2, 122, '#ff8a7a', 8, 'center');
    let y = 144;
    for (const goal of this.lv.goals) {
      const rem = this.remaining(goal);
      this.goalIcon(goal, 40, y - 4);
      drawText(g, rem ? `${goal.type === 'score' ? rem + ' PTS' : rem} TO GO` : 'DONE!', 62, y, rem ? '#ffffff' : '#7dff8a', 8);
      y += 20;
    }
    g.drawImage(this.art.partner.hit, W / 2 - 16, y);
    if (this.modeT > 0.6)
      this.menu(
        '',
        [
          ['TRY AGAIN', () => this.startLevel()],
          ['LEVEL MAP', () => this.toMap()],
        ],
        232,
        150,
      );
  }

  private drawTitle() {
    const g = this.g,
      A = this.art;
    g.drawImage(this.bg, 0, 0);
    for (const d of this.decor) {
      g.globalAlpha = 0.3;
      g.drawImage(A.socks[d.k], Math.round(d.x), Math.round(d.y));
      g.globalAlpha = 1;
    }
    if (this.mode === 'how') return this.drawHow();
    if (this.mode === 'map') return this.drawMap();
    drawText(g, 'CAPTAIN LAUNDRY PRESENTS', W / 2, 18, '#c9d3ef', 8, 'center');
    g.drawImage(this.bigLogo, Math.round(W / 2 - this.bigLogo.width / 2), 34);
    const m = logo('MATCH', 16, 2, '#ffffff', '#ffd0e6');
    g.drawImage(m, Math.round(W / 2 - m.width / 2), 76);
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    g.drawImage(A.partner.victory, 20, 132 + bob);
    g.drawImage(A.hero.idle.down[Math.floor(this.t * 2) % 2], W - 52, 132 - bob);
    for (let i = 0; i < 3; i++) g.drawImage(A.socks[i * 2 + (Math.floor(this.t) % 2)], W / 2 - 40 + i * 28, 136 + Math.round(Math.sin(this.t * 3 + i) * 3));
    this.menu(
      '',
      [
        ['PLAY', () => this.setMode('map')],
        ['HOW TO PLAY', () => this.setMode('how')],
        ['MAIN MENU', () => (location.href = '../')],
      ],
      180,
      170,
    );
    const total = this.save.stars.reduce((a, b) => a + (b || 0), 0);
    drawText(g, `STARS ${total} / ${LEVELS.length * 3}`, W / 2, 264, '#ffe066', 8, 'center');
    drawText(g, 'Brought to you by', W / 2, H - 28, '#8fa0d8', 8, 'center');
    drawText(g, 'Curbside Laundries', W / 2, H - 16, '#8fa0d8', 8, 'center');
    void this.logoImg;
  }

  private drawMap() {
    const g = this.g;
    drawText(g, 'PICK A LOAD', W / 2, 12, '#ffe066', 8, 'center');
    const total = this.save.stars.reduce((a, b) => a + (b || 0), 0);
    drawText(g, `STARS ${total} / ${LEVELS.length * 3}`, W / 2, 26, '#ffffff', 8, 'center');
    LEVELS.forEach((_, i) => {
      const col = i % 3,
        row = Math.floor(i / 3);
      const r = { x: 18 + col * 76, y: 42 + row * 50, w: 68, h: 44 };
      const open = i < this.save.unlocked;
      const on = this.focus === `L${i}`;
      frame(g, r.x, r.y, r.w, r.h, open ? (on ? '#2848ad' : '#1a2a66') : '#1a1e30', on ? '#ffe066' : open ? '#e2ae1e' : '#4a4e60');
      if (open) {
        drawText(g, String(i + 1), r.x + r.w / 2, r.y + 8, '#ffffff', 16, 'center');
        this.stars(this.save.stars[i] ?? 0, r.x + r.w / 2, r.y + 28, 8);
        this.button(`L${i}`, r, () => {
          sound.play('select');
          this.openLevel(i);
        });
      } else {
        g.fillStyle = '#4a4e60';
        g.fillRect(r.x + r.w / 2 - 6, r.y + 18, 12, 10);
        g.strokeStyle = '#4a4e60';
        g.strokeRect(r.x + r.w / 2 - 3.5, r.y + 12.5, 7, 7);
      }
    });
    const bb = { x: W / 2 - 50, y: 346, w: 100, h: 20 };
    frame(g, bb.x, bb.y, bb.w, bb.h, this.focus === 'back' ? '#2848ad' : '#1a2246');
    drawText(g, 'BACK', W / 2, bb.y + 6, '#ffffff', 8, 'center');
    this.button('back', bb, () => this.back());
    if (!this.focus || !this.buttons.some((b) => b.key === this.focus)) this.focus = `L${Math.min(this.save.unlocked, LEVELS.length) - 1}`;
  }

  private drawHow() {
    const g = this.g,
      A = this.art;
    frame(g, 6, 6, W - 12, H - 12);
    drawText(g, 'HOW TO PLAY', W / 2, 16, '#ffe066', 8, 'center');
    const lines = ['Swap two socks next to', 'each other to line up 3', 'or more of a kind.'];
    lines.forEach((s, i) => drawText(g, s, W / 2, 32 + i * 11, '#ffffff', 8, 'center'));
    g.drawImage(A.socks[0], 18, 68);
    this.drawArrows(18, 68, 'row');
    g.drawImage(A.socks[1], 18, 106);
    this.drawSuds(30, 118, 1);
    g.drawImage(A.washer, 18, 144);
    this.drawSwirl(30, 160.5);
    g.drawImage(A.lone[2], 18, 188);
    g.drawImage(A.lint[1], 16, 230);
    const rows: [number, string, string[]][] = [
      [70, 'LINE UP 4', ['Spin sock: clears', 'a row or column']],
      [108, 'L OR T SHAPE', ['Suds bomb: 3x3']],
      [146, 'LINE UP 5', ['Washer: swap it to', 'wash a whole colour']],
      [190, 'LONE SOCK', ['Match its colour', 'right next to it']],
      [232, 'LINT', ['Match on top of it']],
    ];
    for (const [y, head, body] of rows) {
      drawText(g, head, 50, y, '#a8f4f8', 8);
      body.forEach((t, i) => drawText(g, t, 50, y + 11 + i * 11, '#ffffff', 8));
    }
    const ctrl = ['MOUSE/TOUCH: drag a sock,', 'or tap one then a neighbour.', 'KEYS: arrows move, SPACE', 'picks, then arrow to swap.'];
    ctrl.forEach((s, i) => drawText(g, s, W / 2, 278 + i * 12, '#c9d3ef', 8, 'center'));
    if (Math.floor(this.t * 2) % 2) drawText(g, 'TAP OR PRESS ANY KEY', W / 2, H - 22, '#ffe066', 8, 'center');
  }
}
