// The Suds Flip game screen: board, hero cards, turn flow, AI turns, animations, setup and results.

import { DIFFICULTIES, chooseMove, isDifficulty, type Difficulty } from './ai';
import { FIG_ID, figureSVG, portraitSVG, setMood, type Mood } from './art';
import { flipTicks, sfx, sound } from './audio';
import { CAPTAIN, CELLS, EMPTY, Game, IRONING, colOf, coord, flipsFor, isCorner, opponent, rowOf, type PlayResult, type Player } from './engine';

export type Mode = '1p' | '2p' | 'auto';

export interface Settings {
  mode: Mode;
  /** The side the human plays in 1-player mode. */
  human: Player;
  difficulty: Difficulty;
  hints: boolean;
}

const NAME: Record<Player, string> = { 1: 'Captain Laundry', 2: 'Ironing Girl' };
const SIDE: Record<Player, 'cap' | 'iron'> = { 1: 'cap', 2: 'iron' };
const LEVEL: Record<Difficulty, string> = { kevin: 'Kevin', easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const LEVEL_INFO: Record<Difficulty, string> = {
  kevin: 'Plays the worst moves he can find and hands you the corners. Super easy.',
  easy: 'Plays loosely and gives away corners. Great for learning.',
  medium: 'Looks a few moves ahead and grabs every corner it can.',
  hard: 'Alpha-beta search with corner, mobility and edge tactics, and perfect endgames.',
};

const LINES: Record<string, Record<Player, string[]>> = {
  start: { 1: ["Let's get spinning!", 'Suds up, partner!'], 2: ['Ready to press!', "Let's smooth this out!"] },
  big: { 1: ['Spin cycle!', 'Suds-tastic sweep!', 'Whirlpool wash!'], 2: ['Pressed to perfection!', 'Steam ahead!', 'Crease-free sweep!'] },
  corner: { 1: ['Corner secured!', "That corner's spotless!"], 2: ['Corner pressed flat!', 'My corner now!'] },
  lostCorner: { 1: ['Not my corner!', 'Whoa, a wrinkle!'], 2: ["Hey, that's my corner!", 'Oh, crumpled!'] },
  shocked: { 1: ['What a wash!', 'Yikes, that stung!'], 2: ['Wrinkles!', 'Oh, steam!'] },
  pass: { 1: ['No moves... I pass.', 'Tangled up! Pass.'], 2: ['Nothing to press. Pass!', 'All folded in... pass.'] },
  extra: { 1: ['Another spin for me!', "I'll go again!"], 2: ['Back-to-back press!', 'My turn again!'] },
  win: { 1: ['Spotless victory!', 'Clean sweep!'], 2: ['Pressed to win!', 'Wrinkle-free win!'] },
  lose: { 1: ['Good game, partner!', 'Rinse and repeat?'], 2: ['Good game, Captain!', 'Next load is mine!'] },
  draw: { 1: ['A perfect tie!', 'Even wash!'], 2: ['Dead even!', 'A tie? Rematch!'] },
};

const BIG_FLIP = 6;
const DROP_MS = 320;
const FIRST_FLIP_MS = 170;
const STEP_MS = 85;
const FLIP_MS = 560;

const SETTINGS_KEY = 'suds-flip-settings';
const DEFAULTS: Settings = { mode: '1p', human: CAPTAIN, difficulty: 'medium', hints: true };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const pickLine = (kind: string, p: Player) => {
  const l = LINES[kind][p];
  return l[Math.floor(Math.random() * l.length)];
};

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
}

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return {
      mode: s.mode === '2p' ? '2p' : '1p',
      human: s.human === IRONING ? IRONING : CAPTAIN,
      difficulty: isDifficulty(s.difficulty) ? s.difficulty : DEFAULTS.difficulty,
      hints: s.hints !== false,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveSettings(s: Settings) {
  if (s.mode === 'auto') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
}

/** A disc as markup: two emblem faces with a stack of rim layers between them. */
const discHTML = '<div class="coin"><i class="rim r1"></i><i class="rim r2"></i><i class="rim r3"></i><i class="face f-cap"></i><i class="face f-iron"></i></div>';

export interface Elements {
  board: HTMLElement;
  frame: HTMLElement;
  notice: HTMLElement;
  status: HTMLElement;
  overlay: HTMLElement;
  p1: HTMLElement;
  p2: HTMLElement;
  modeTag: HTMLElement;
  undo: HTMLButtonElement;
  restart: HTMLButtonElement;
  hints: HTMLButtonElement;
  mute: HTMLButtonElement;
  menu: HTMLButtonElement;
}

interface Card {
  root: HTMLElement;
  svg: SVGElement;
  count: HTMLElement;
  role: HTMLElement;
  turn: HTMLElement;
  bubble: HTMLElement;
  bubbleTimer: number;
  moodTimer: number;
}

export class App {
  game = new Game();
  settings: Settings = loadSettings();
  private cells: HTMLButtonElement[] = [];
  private discs: (HTMLElement | null)[] = new Array(CELLS).fill(null);
  private cards = {} as Record<Player, Card>;
  private ghost = h('div', 'pv-disc');
  /** Bumped on every new game / undo so stale timers and AI replies are ignored. */
  private gen = 0;
  private animating = false;
  private thinking = false;
  private preview: number | null = null;
  private lastFlips = 0;
  private pointer = 'mouse';
  private started = false;

  constructor(private el: Elements) {}

  boot(opts: { auto?: boolean } = {}) {
    this.buildBoard();
    this.buildCards();
    this.el.undo.addEventListener('click', () => this.undo());
    this.el.restart.addEventListener('click', () => {
      sfx('select');
      this.start(this.settings);
    });
    this.el.hints.addEventListener('click', () => this.toggleHints());
    this.el.mute.addEventListener('click', () => {
      sound.toggleMute();
      sfx('select');
      this.refreshTools();
    });
    this.el.menu.addEventListener('click', () => {
      sfx('select');
      this.showSetup();
    });
    window.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
    window.addEventListener('keydown', (e) => this.onKey(e));
    this.el.notice.addEventListener('click', () => this.el.notice.classList.remove('show'));
    if (opts.auto) this.start({ ...this.settings, mode: 'auto', difficulty: 'medium' });
    else {
      this.render();
      this.showSetup();
    }
  }

  // ---------------------------------------------------------------- building

  private buildBoard() {
    const { board, frame } = this.el;
    for (let i = 0; i < CELLS; i++) {
      const c = h('button', 'cell');
      c.type = 'button';
      c.dataset.i = String(i);
      c.setAttribute('role', 'gridcell');
      c.addEventListener('pointerdown', (e) => (this.pointer = e.pointerType || 'mouse'));
      c.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') this.setPreview(i);
      });
      c.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && this.preview === i) this.setPreview(null);
      });
      c.addEventListener('focus', () => {
        if (!c.matches(':focus-visible')) return;
        this.pointer = 'mouse';
        this.setPreview(i);
      });
      c.addEventListener('blur', () => {
        if (this.preview === i && this.pointer !== 'touch') this.setPreview(null);
      });
      c.addEventListener('click', () => this.onCell(i));
      board.append(c);
      this.cells.push(c);
    }
    const files = h('div', 'coords files');
    const ranks = h('div', 'coords ranks');
    for (let k = 0; k < 8; k++) {
      files.append(h('span', '', 'abcdefgh'[k]));
      ranks.append(h('span', '', String(k + 1)));
    }
    frame.append(files, ranks);
  }

  private buildCards() {
    for (const p of [CAPTAIN, IRONING] as Player[]) {
      const root = p === CAPTAIN ? this.el.p1 : this.el.p2;
      root.classList.add(SIDE[p]);
      root.innerHTML = `<div class="pc-art">${portraitSVG(p, 'fig pc-fig')}<div class="bubble"></div></div>
        <div class="pc-info">
          <div class="pc-name">${NAME[p]}</div>
          <div class="pc-role"></div>
          <div class="pc-score"><span class="mini-disc ${SIDE[p]}"></span><b class="pc-count">2</b></div>
          <div class="pc-turn"></div>
        </div>`;
      this.cards[p] = {
        root,
        svg: root.querySelector('svg')!,
        count: root.querySelector('.pc-count')!,
        role: root.querySelector('.pc-role')!,
        turn: root.querySelector('.pc-turn')!,
        bubble: root.querySelector('.bubble')!,
        bubbleTimer: 0,
        moodTimer: 0,
      };
    }
  }

  // ---------------------------------------------------------------- game flow

  isAI(p: Player | null): boolean {
    if (p === null) return false;
    return this.settings.mode === 'auto' || (this.settings.mode === '1p' && p !== this.settings.human);
  }

  private get humanToMove() {
    return !this.game.over && !this.isAI(this.game.turn) && !this.animating;
  }

  start(settings: Settings) {
    this.settings = { ...settings };
    saveSettings(this.settings);
    this.game = new Game();
    this.started = true;
    this.reset();
    this.render();
    const gen = this.gen;
    setTimeout(() => {
      if (gen !== this.gen) return;
      this.say(CAPTAIN, pickLine('start', CAPTAIN), 'grin', 1900);
      setTimeout(() => gen === this.gen && this.say(IRONING, pickLine('start', IRONING), 'grin', 1900), 650);
    }, 250);
    this.next(this.settings.mode === 'auto' || this.isAI(CAPTAIN) ? 1100 : 0);
  }

  /** Hand the turn to whoever is next; schedules the AI if it is its move. */
  private next(delay = 0) {
    this.render();
    if (this.game.over) return;
    const p = this.game.turn!;
    if (!this.isAI(p)) return;
    const gen = this.gen;
    this.thinking = true;
    this.mood(p, 'think');
    this.render();
    const pause = { kevin: 700, easy: 650, medium: 520, hard: 300 }[this.settings.difficulty] + delay;
    setTimeout(() => {
      if (gen !== this.gen) return;
      const t0 = performance.now();
      const move = chooseMove(this.game.board, p, this.settings.mode === 'auto' ? 'medium' : this.settings.difficulty);
      const spent = performance.now() - t0;
      setTimeout(() => {
        if (gen !== this.gen) return;
        this.thinking = false;
        this.mood(p, 'idle');
        this.play(move);
      }, Math.max(0, 260 - spent));
    }, pause);
  }

  private onCell(i: number) {
    if (!this.started) return;
    if (!this.humanToMove) {
      if (!this.game.over && !this.animating) sfx('invalid');
      return;
    }
    const flips = flipsFor(this.game.board, i, this.game.turn!);
    if (!flips.length) {
      if (this.game.board[i] === EMPTY) {
        sfx('invalid');
        this.cells[i].classList.remove('nope');
        void this.cells[i].offsetWidth;
        this.cells[i].classList.add('nope');
      }
      this.setPreview(null);
      return;
    }
    // On touch screens the first tap previews the move and a second tap on the same square plays it.
    if (this.pointer !== 'mouse' && this.preview !== i) {
      this.setPreview(i);
      sfx('preview');
      return;
    }
    this.play(i);
  }

  private async play(i: number) {
    this.setPreview(null);
    const res = this.game.play(i);
    const gen = this.gen;
    this.animating = true;
    this.lastFlips = res.flipped.length;
    this.render();
    const ms = this.animateMove(res);
    this.react(res);
    await wait(ms);
    if (gen !== this.gen) return;
    this.cleanupAnimations();
    this.animating = false;
    if (res.passed) {
      this.render();
      sfx('pass');
      this.say(res.passed, pickLine('pass', res.passed), 'sad', 2200);
      setTimeout(() => gen === this.gen && this.say(res.player, pickLine('extra', res.player), 'grin', 1800), 500);
      await this.showNotice(
        `<div class="nt-head">${figureSVG(res.passed, 'nt-fig')}</div><div><b>${NAME[res.passed]} has no moves!</b><span>Pass &mdash; ${NAME[res.player]} goes again.</span></div>`,
        1900,
      );
      if (gen !== this.gen) return;
    }
    if (res.over) {
      this.render();
      await wait(450);
      if (gen !== this.gen) return;
      this.finish();
      return;
    }
    if (!this.isAI(this.game.turn)) sfx('turn');
    this.next();
  }

  undo() {
    if (!this.game.canUndo()) return;
    const ok = this.settings.mode === '1p' ? this.game.undoTo(this.settings.human) : this.game.undo();
    if (!ok) return;
    sfx('undo');
    this.reset();
    this.next();
  }

  /** Cancel pending turns and animations, clear callouts and redraw the discs for the current position. */
  private reset() {
    this.gen++;
    this.animating = false;
    this.thinking = false;
    this.preview = null;
    this.closeOverlay();
    this.el.notice.classList.remove('show');
    for (const p of [CAPTAIN, IRONING] as Player[]) {
      const card = this.cards[p];
      clearTimeout(card.bubbleTimer);
      card.bubble.classList.remove('show');
      card.root.classList.remove('react-grin', 'react-shock', 'react-sad');
      this.mood(p, 'idle');
    }
    this.syncDiscs();
  }

  private finish() {
    const s = this.game.score();
    const a = s[CAPTAIN];
    const b = s[IRONING];
    const win: Player | 0 = a > b ? CAPTAIN : b > a ? IRONING : 0;
    if (win) {
      this.say(win, pickLine('win', win), 'grin', 4000);
      this.say(opponent(win), pickLine('lose', opponent(win)), 'sad', 4000);
    } else {
      this.say(CAPTAIN, pickLine('draw', CAPTAIN), 'grin', 4000);
      this.say(IRONING, pickLine('draw', IRONING), 'grin', 4000);
    }
    const humanLost = this.settings.mode === '1p' && win && win !== this.settings.human;
    sfx(!win ? 'draw' : humanLost ? 'lose' : 'victory');
    this.render();
    const gen = this.gen;
    setTimeout(() => gen === this.gen && this.showResults(), 900);
  }

  // ---------------------------------------------------------------- reactions

  private react(res: PlayResult) {
    const opp = opponent(res.player);
    const n = res.flipped.length;
    if (isCorner(res.move)) {
      setTimeout(() => sfx('corner'), DROP_MS - 80);
      this.say(res.player, pickLine('corner', res.player), 'grin');
      this.say(opp, pickLine('lostCorner', opp), 'shock');
    } else if (n >= BIG_FLIP) {
      setTimeout(() => sfx('big'), DROP_MS);
      this.say(res.player, pickLine('big', res.player), 'grin');
      this.say(opp, pickLine('shocked', opp), 'shock');
    }
  }

  private mood(p: Player, m: Mood, ms = 0) {
    const card = this.cards[p];
    clearTimeout(card.moodTimer);
    setMood(card.svg, p, m);
    card.root.dataset.mood = m;
    if (ms) card.moodTimer = window.setTimeout(() => this.mood(p, this.thinking && this.game.turn === p ? 'think' : 'idle'), ms);
  }

  /** A speech bubble and expression on a hero card. */
  say(p: Player, text: string, mood: Mood = 'grin', ms = 2300) {
    const card = this.cards[p];
    clearTimeout(card.bubbleTimer);
    card.bubble.textContent = text;
    card.bubble.classList.remove('show');
    void card.bubble.offsetWidth;
    card.bubble.classList.add('show');
    card.root.classList.remove('react-grin', 'react-shock', 'react-sad');
    void card.root.offsetWidth;
    card.root.classList.add(`react-${mood}`);
    this.mood(p, mood, ms);
    card.bubbleTimer = window.setTimeout(() => {
      card.bubble.classList.remove('show');
      card.root.classList.remove(`react-${mood}`);
    }, ms);
  }

  // ---------------------------------------------------------------- board rendering

  private ensureDisc(i: number, p: Player): HTMLElement {
    let d = this.discs[i];
    if (!d) {
      d = h('div', `disc ${SIDE[p]}`, discHTML);
      this.cells[i].append(d);
      this.discs[i] = d;
    }
    return d;
  }

  /** Make every disc match the board instantly (after undo / new game). */
  private syncDiscs() {
    const b = this.game.board;
    for (let i = 0; i < CELLS; i++) {
      const v = b[i];
      const d = this.discs[i];
      if (v === EMPTY) {
        if (d) {
          d.remove();
          this.discs[i] = null;
        }
        continue;
      }
      const el = this.ensureDisc(i, v);
      el.className = `disc ${SIDE[v]}`;
    }
    this.board().querySelectorAll('.float').forEach((f) => f.remove());
  }

  private board() {
    return this.el.board;
  }

  /** Drop the new disc and flip the captured ones in a cascade outward from it. Returns the duration. */
  private animateMove(res: PlayResult): number {
    const side = SIDE[res.player];
    const placed = this.ensureDisc(res.move, res.player);
    placed.className = `disc ${side} drop`;
    const cell = this.cells[res.move];
    cell.classList.remove('ripple');
    void cell.offsetWidth;
    cell.classList.add('ripple');
    sfx('place');
    const r0 = rowOf(res.move);
    const c0 = colOf(res.move);
    const delays: number[] = [];
    let end = DROP_MS;
    for (const f of res.flipped) {
      const dr = rowOf(f) - r0;
      const dc = colOf(f) - c0;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      const delay = FIRST_FLIP_MS + (dist - 1) * STEP_MS;
      const d = this.discs[f]!;
      d.style.setProperty('--d', `${delay}ms`);
      d.style.setProperty('--ax', String(-Math.sign(dr)));
      d.style.setProperty('--ay', String(Math.sign(dc)));
      d.className = `disc ${side === 'cap' ? 'iron' : 'cap'}`;
      void d.offsetWidth;
      d.className = `disc ${side} flipping`;
      delays.push((delay + FLIP_MS * 0.45) / 1000);
      end = Math.max(end, delay + FLIP_MS);
    }
    flipTicks(delays.sort((a, b) => a - b));
    this.floatText(res.move, res.flipped.length, res.player);
    return end + 40;
  }

  private floatText(i: number, n: number, p: Player) {
    const big = n >= BIG_FLIP;
    const corner = isCorner(i);
    const f = h('div', `float ${SIDE[p]}${big ? ' big' : ''}`, `+${n}<small>${corner ? 'CORNER!' : big ? 'BIG FLIP!' : n === 1 ? 'flip' : 'flips'}</small>`);
    f.style.setProperty('--x', String(colOf(i)));
    f.style.setProperty('--y', String(rowOf(i)));
    this.board().append(f);
    setTimeout(() => f.remove(), 1500);
  }

  private cleanupAnimations() {
    for (const d of this.discs) if (d) d.classList.remove('flipping', 'drop');
    for (const c of this.cells) c.classList.remove('ripple');
  }

  private setPreview(i: number | null) {
    for (const d of this.discs) d?.classList.remove('will-flip');
    this.cells.forEach((c) => c.classList.remove('previewing'));
    this.ghost.remove();
    this.preview = null;
    if (i === null || !this.humanToMove) {
      this.renderStatus();
      return;
    }
    const p = this.game.turn!;
    const flips = flipsFor(this.game.board, i, p);
    if (!flips.length) {
      this.renderStatus();
      return;
    }
    this.preview = i;
    for (const f of flips) this.discs[f]?.classList.add('will-flip');
    this.ghost.className = `pv-disc ${SIDE[p]}`;
    this.ghost.innerHTML = `<i class="face f-${SIDE[p]}"></i><b>+${flips.length}</b>`;
    this.cells[i].classList.add('previewing');
    this.cells[i].append(this.ghost);
    this.renderStatus();
  }

  render() {
    const g = this.game;
    const turn = g.turn;
    const legal = this.humanToMove ? new Set(g.moves()) : new Set<number>();
    const b = g.board;
    this.cells.forEach((c, i) => {
      c.classList.toggle('legal', legal.has(i));
      c.classList.toggle('last', g.last === i);
      const v = b[i];
      c.setAttribute('aria-label', `${coord(i)}: ${v === EMPTY ? (legal.has(i) ? 'legal move' : 'empty') : NAME[v as Player]}`);
    });
    const board = this.board();
    board.classList.toggle('no-hints', !this.settings.hints);
    board.classList.toggle('turn-cap', turn === CAPTAIN);
    board.classList.toggle('turn-iron', turn === IRONING);
    board.classList.toggle('locked', !this.humanToMove);
    const s = g.score();
    for (const p of [CAPTAIN, IRONING] as Player[]) {
      const card = this.cards[p];
      const n = s[p];
      if (card.count.textContent !== String(n)) {
        card.count.textContent = String(n);
        card.count.classList.remove('bump');
        void card.count.offsetWidth;
        card.count.classList.add('bump');
      }
      const active = turn === p;
      card.root.classList.toggle('active', active && this.started);
      card.root.classList.toggle('thinking', active && this.thinking);
      const mode = this.settings.mode;
      card.role.textContent =
        mode === 'auto' ? 'AI demo' : mode === '2p' ? (p === CAPTAIN ? 'Player 1 · dark discs' : 'Player 2 · light discs') : this.isAI(p) ? `AI · ${LEVEL[this.settings.difficulty]}` : 'You';
      let t = '';
      if (g.over && !this.animating) {
        const w = s[CAPTAIN] === s[IRONING] ? 0 : s[CAPTAIN] > s[IRONING] ? CAPTAIN : IRONING;
        t = w === p ? 'Winner!' : w === 0 ? 'Draw' : '';
      } else if (active && this.started) t = this.thinking ? 'Thinking' : this.isAI(p) ? 'Moving' : 'Your turn';
      card.turn.textContent = t;
      card.turn.classList.toggle('dots', active && this.thinking);
    }
    const tag = this.settings.mode === 'auto' ? 'AI vs AI' : this.settings.mode === '2p' ? '2 Players' : `1P · ${LEVEL[this.settings.difficulty]}`;
    this.el.modeTag.textContent = tag;
    this.renderStatus();
    this.refreshTools();
  }

  private renderStatus() {
    const g = this.game;
    const st = this.el.status;
    if (!this.started) {
      st.textContent = '';
      return;
    }
    const s = g.score();
    if (this.animating && g.last !== null) {
      const mover = g.board[g.last] as Player;
      const n = this.lastFlips;
      st.innerHTML = `<span class="who ${SIDE[mover]}">${NAME[mover]}</span> plays <b>${coord(g.last)}</b> &middot; ${n} flip${n === 1 ? '' : 's'}`;
      return;
    }
    if (g.over) {
      const a = s[CAPTAIN];
      const b = s[IRONING];
      st.innerHTML = a === b ? `It's a draw, <b>${a}&ndash;${b}</b>!` : `<b>${a > b ? NAME[CAPTAIN] : NAME[IRONING]}</b> wins <b>${Math.max(a, b)}&ndash;${Math.min(a, b)}</b>`;
      return;
    }
    const p = g.turn!;
    const name = `<span class="who ${SIDE[p]}">${NAME[p]}</span>`;
    if (this.thinking) {
      st.innerHTML = `${name} is thinking<span class="dots"></span>`;
      return;
    }
    if (this.isAI(p)) {
      st.innerHTML = name;
      return;
    }
    if (this.preview !== null) {
      const n = flipsFor(g.board, this.preview, p).length;
      st.innerHTML = this.pointer !== 'mouse' ? `Tap <b>${coord(this.preview)}</b> again to flip <b>${n}</b>` : `<b>${coord(this.preview)}</b> flips <b>${n}</b> disc${n === 1 ? '' : 's'}`;
      return;
    }
    const n = g.moves().length;
    const you = this.settings.mode === '1p' ? 'Your move' : `${name}'s move`;
    st.innerHTML = `${you} &middot; ${n} option${n === 1 ? '' : 's'}`;
  }

  private refreshTools() {
    const { hints, mute, undo, restart } = this.el;
    hints.innerHTML = `Hints <b>${this.settings.hints ? 'On' : 'Off'}</b>`;
    hints.classList.toggle('off', !this.settings.hints);
    mute.innerHTML = `Sound <b>${sound.muted ? 'Off' : 'On'}</b>`;
    mute.classList.toggle('off', sound.muted);
    const canUndo =
      this.started &&
      this.settings.mode !== 'auto' &&
      (this.settings.mode === '1p' ? this.game.history.some((s) => s.turn === this.settings.human) : this.game.canUndo());
    undo.disabled = !canUndo;
    restart.disabled = !this.started;
  }

  toggleHints() {
    this.settings.hints = !this.settings.hints;
    saveSettings(this.settings);
    sfx('select');
    this.render();
  }

  private onKey(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const overlayOpen = this.el.overlay.classList.contains('show');
    const k = e.key.toLowerCase();
    if (k === 'm') {
      sound.toggleMute();
      this.refreshTools();
    } else if (overlayOpen) {
      return;
    } else if (k === 'u') this.undo();
    else if (k === 'h') this.toggleHints();
    else if (e.key.startsWith('Arrow')) {
      const at = this.cells.indexOf(document.activeElement as HTMLButtonElement);
      const from = at < 0 ? 27 : at;
      const r = rowOf(from) + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0);
      const c = colOf(from) + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
      if (r >= 0 && r < 8 && c >= 0 && c < 8) {
        e.preventDefault();
        this.cells[r * 8 + c].focus();
      }
    }
  }

  // ---------------------------------------------------------------- overlays

  private showNotice(html: string, ms: number): Promise<void> {
    const n = this.el.notice;
    n.innerHTML = `<div class="nt-box">${html}</div>`;
    n.classList.add('show');
    return wait(ms).then(() => n.classList.remove('show'));
  }

  private openOverlay(content: HTMLElement, cls: string) {
    const o = this.el.overlay;
    o.className = `overlay ${cls}`;
    o.replaceChildren(content);
    requestAnimationFrame(() => o.classList.add('show'));
  }

  private closeOverlay() {
    const o = this.el.overlay;
    o.classList.remove('show');
    o.replaceChildren();
  }

  showSetup() {
    const s: Settings = { ...this.settings, mode: this.settings.mode === 'auto' ? '1p' : this.settings.mode };
    const card = h('div', 'setup-card');
    card.innerHTML = `
      <div class="setup-hero">
        ${portraitSVG(CAPTAIN, 'fig hero-l')}
        <div class="spin-disc">${discHTML}</div>
        ${portraitSVG(IRONING, 'fig hero-r')}
      </div>
      <h1 class="title"><small>Captain Laundry &amp; Ironing Girl</small><span>SUDS FLIP</span></h1>
      <p class="tag">The classic disc-flipping strategy game. Outflank your rival, flip their discs and own the corners!</p>
      <div class="field"><label>Mode</label><div class="seg" data-k="mode">
        <button type="button" class="btn" data-v="1p">1 Player <small>vs AI</small></button>
        <button type="button" class="btn" data-v="2p">2 Players <small>pass &amp; play</small></button>
      </div></div>
      <div class="field only-1p"><label>Play as</label><div class="seg pick" data-k="human">
        <button type="button" class="btn hero-pick cap" data-v="1">${figureSVG(CAPTAIN, 'pick-fig')}<span><b>Captain Laundry</b><small>dark discs &middot; moves first</small></span></button>
        <button type="button" class="btn hero-pick iron" data-v="2">${figureSVG(IRONING, 'pick-fig')}<span><b>Ironing Girl</b><small>light discs &middot; moves second</small></span></button>
      </div></div>
      <div class="field only-1p"><label>AI level</label><div class="seg" data-k="difficulty">
        ${DIFFICULTIES.map((d) => `<button type="button" class="btn" data-v="${d}">${LEVEL[d]}</button>`).join('\n        ')}
      </div><p class="level-info"></p></div>
      <div class="field"><label>Move hints</label><div class="seg" data-k="hints">
        <button type="button" class="btn" data-v="true">Show</button>
        <button type="button" class="btn" data-v="false">Hide</button>
      </div></div>
      <div class="setup-go">
        <a class="btn big ghost" href="../" title="Back to the Captain Laundry arcade">&#8249; Arcade</a>
        ${this.started && !this.game.over ? '<button type="button" class="btn big" data-act="resume">Resume</button>' : ''}
        <button type="button" class="btn primary big" data-act="start">Start Game</button>
      </div>
      <details class="how"><summary>How to play</summary>
        <ul>
          <li>Captain Laundry (dark discs) moves first. Place a disc so that it <b>outflanks</b> a straight line of your rival's discs, across, down or diagonally, between your new disc and one you already have.</li>
          <li>Every outflanked disc flips to your side. One move can flip lines in several directions at once.</li>
          <li>If you can't outflank anything you must <b>pass</b>. The game ends when the board is full or nobody can move, and the most discs wins.</li>
          <li>Corners can never be flipped back, so they are the strongest squares. Be careful with the squares right next to an empty corner.</li>
          <li>Hover a glowing square (or tap it once on a phone) to preview which discs will flip. Keys: <b>U</b> undo, <b>H</b> hints, <b>M</b> sound, arrows + Enter to play.</li>
        </ul>
      </details>`;
    const sync = () => {
      card.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
        const k = seg.dataset.k as keyof Settings;
        seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
          const on = String(s[k]) === b.dataset.v;
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', String(on));
        });
      });
      card.classList.toggle('two-p', s.mode === '2p');
      card.querySelector('.level-info')!.textContent = LEVEL_INFO[s.difficulty];
    };
    card.querySelectorAll<HTMLElement>('.seg').forEach((seg) => {
      const k = seg.dataset.k as keyof Settings;
      seg.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
        b.addEventListener('click', () => {
          const v = b.dataset.v!;
          if (k === 'human') s.human = Number(v) as Player;
          else if (k === 'hints') s.hints = v === 'true';
          else if (k === 'mode') s.mode = v as Mode;
          else if (k === 'difficulty') s.difficulty = v as Difficulty;
          sfx('select');
          sync();
        }),
      );
    });
    card.querySelector('[data-act="start"]')!.addEventListener('click', () => {
      sound.unlock();
      sfx('select');
      this.start(s);
    });
    card.querySelector('[data-act="resume"]')?.addEventListener('click', () => {
      sfx('back');
      this.closeOverlay();
    });
    sync();
    this.openOverlay(card, 'setup');
    setMood(card.querySelector('.hero-l'), CAPTAIN, 'grin');
    setMood(card.querySelector('.hero-r'), IRONING, 'grin');
    (card.querySelector('[data-act="start"]') as HTMLButtonElement).focus({ preventScroll: true });
  }

  private showResults() {
    const s = this.game.score();
    const a = s[CAPTAIN];
    const b = s[IRONING];
    const win: Player | 0 = a > b ? CAPTAIN : b > a ? IRONING : 0;
    const margin = Math.abs(a - b);
    const mode = this.settings.mode;
    let title: string;
    if (!win) title = "It's a draw!";
    else if (mode === '1p') title = win === this.settings.human ? 'You win!' : `${NAME[win]} wins!`;
    else title = `${NAME[win]} wins!`;
    const sub = !win
      ? 'Dead even. Time for a rematch?'
      : a === 0 || b === 0
        ? `A perfect wipeout! Every disc belongs to ${NAME[win]}.`
        : `Won by ${margin} disc${margin === 1 ? '' : 's'}${s.empty ? ` with ${s.empty} square${s.empty === 1 ? '' : 's'} left empty` : ''}.`;
    const card = h('div', `results-card ${win ? SIDE[win] : 'draw'}`);
    const fig = (p: Player) => `<div class="rs-hero ${win === p ? 'won' : win ? 'lost' : ''}">${portraitSVG(p, `fig rs-fig rs-${FIG_ID[p]}`)}</div>`;
    card.innerHTML = `
      <div class="confetti" aria-hidden="true"></div>
      <h2>${title}</h2>
      <div class="rs-stage">${fig(CAPTAIN)}
        <div class="rs-score"><div><span class="mini-disc cap"></span><b>${a}</b></div><i>&ndash;</i><div><b>${b}</b><span class="mini-disc iron"></span></div></div>
        ${fig(IRONING)}</div>
      <p class="rs-sub">${sub}</p>
      <div class="rs-actions">
        <button type="button" class="btn primary big" data-act="again">Play Again</button>
        <button type="button" class="btn big" data-act="mode">Change Mode</button>
        <button type="button" class="btn big ghost" data-act="board">View Board</button>
      </div>`;
    if (win) {
      const conf = card.querySelector('.confetti')!;
      const colors = ['#2b5fd9', '#ff7a64', '#f2c14e', '#4fdae6', '#ffffff', '#1fa55a'];
      for (let k = 0; k < 46; k++) {
        const c = h('i', k % 5 === 0 ? 'bub' : '');
        c.style.left = `${Math.random() * 100}%`;
        c.style.background = k % 5 === 0 ? '' : colors[k % colors.length];
        c.style.animationDelay = `${Math.random() * 1.6}s`;
        c.style.animationDuration = `${2.4 + Math.random() * 2}s`;
        c.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
        c.style.setProperty('--dx', `${Math.random() * 80 - 40}px`);
        conf.append(c);
      }
    }
    card.querySelector('[data-act="again"]')!.addEventListener('click', () => {
      sfx('select');
      this.start(this.settings);
    });
    card.querySelector('[data-act="mode"]')!.addEventListener('click', () => {
      sfx('select');
      this.showSetup();
    });
    card.querySelector('[data-act="board"]')!.addEventListener('click', () => {
      sfx('back');
      this.closeOverlay();
    });
    this.openOverlay(card, 'results');
    if (win) {
      setMood(card.querySelector(`.rs-${FIG_ID[win]}`), win, 'grin');
      setMood(card.querySelector(`.rs-${FIG_ID[opponent(win)]}`), opponent(win), 'sad');
    } else {
      setMood(card.querySelector('.rs-captain'), CAPTAIN, 'grin');
      setMood(card.querySelector('.rs-ironing'), IRONING, 'grin');
    }
    (card.querySelector('[data-act="again"]') as HTMLButtonElement).focus({ preventScroll: true });
  }
}
