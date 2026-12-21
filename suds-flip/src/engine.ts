// Suds Flip rules engine: standard 8x8 Othello / Reversi as pure functions over a 64-cell board,
// plus a small Game wrapper with turn order, forced passes, game-over detection and undo history.
// Captain Laundry plays the dark discs and moves first; Ironing Girl plays the light discs.

export const SIZE = 8;
export const CELLS = SIZE * SIZE;

export const EMPTY = 0;
export const CAPTAIN = 1;
export const IRONING = 2;

export type Player = typeof CAPTAIN | typeof IRONING;
export type Cell = typeof EMPTY | Player;
/** Row-major, index = row * 8 + col, row 0 at the top. */
export type Board = Cell[];

export const opponent = (p: Player): Player => (p === CAPTAIN ? IRONING : CAPTAIN);
export const rowOf = (i: number) => (i / SIZE) | 0;
export const colOf = (i: number) => i % SIZE;
export const idx = (row: number, col: number) => row * SIZE + col;

/** Standard notation, columns a-h left to right and rows 1-8 top to bottom (d3, f5, ...). */
export function coord(i: number): string {
  return `${'abcdefgh'[colOf(i)]}${rowOf(i) + 1}`;
}

export function fromCoord(s: string): number {
  const col = 'abcdefgh'.indexOf(s[0].toLowerCase());
  const row = Number(s.slice(1)) - 1;
  if (col < 0 || !(row >= 0 && row < SIZE)) throw new Error(`Bad coordinate: ${s}`);
  return idx(row, col);
}

export const DIRS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

/** For every cell, the eight rays of cell indices walking outward to the board edge. */
export const RAYS: number[][][] = Array.from({ length: CELLS }, (_, i) =>
  DIRS.map(([dr, dc]) => {
    const ray: number[] = [];
    let r = rowOf(i) + dr;
    let c = colOf(i) + dc;
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      ray.push(idx(r, c));
      r += dr;
      c += dc;
    }
    return ray;
  }).filter((ray) => ray.length >= 2),
);

export const CORNERS = [0, 7, 56, 63];
export const isCorner = (i: number) => i === 0 || i === 7 || i === 56 || i === 63;

/** The standard opening: light discs on d4 and e5, dark discs on e4 and d5. */
export function initialBoard(): Board {
  const b: Board = new Array(CELLS).fill(EMPTY);
  b[idx(3, 3)] = IRONING;
  b[idx(4, 4)] = IRONING;
  b[idx(3, 4)] = CAPTAIN;
  b[idx(4, 3)] = CAPTAIN;
  return b;
}

/** Parse an 8-line picture of a board: `X` Captain, `O` Ironing Girl, `.` empty (whitespace ignored). */
export function parseBoard(text: string): Board {
  const chars = text.replace(/\s+/g, '');
  if (chars.length !== CELLS) throw new Error(`Board needs ${CELLS} cells, got ${chars.length}`);
  return [...chars].map((ch) => (ch === 'X' ? CAPTAIN : ch === 'O' ? IRONING : EMPTY)) as Board;
}

export function boardToString(b: Board): string {
  const rows: string[] = [];
  for (let r = 0; r < SIZE; r++) rows.push(b.slice(r * SIZE, r * SIZE + SIZE).map((c) => '.XO'[c]).join(''));
  return rows.join('\n');
}

/** The discs that `player` would flip by playing at `i`; empty if the move is illegal. */
export function flipsFor(b: ArrayLike<number>, i: number, player: Player): number[] {
  if (b[i] !== EMPTY) return [];
  const opp = opponent(player);
  const out: number[] = [];
  for (const ray of RAYS[i]) {
    let n = 0;
    while (n < ray.length && b[ray[n]] === opp) n++;
    if (n > 0 && n < ray.length && b[ray[n]] === player) for (let k = 0; k < n; k++) out.push(ray[k]);
  }
  return out;
}

export function isLegal(b: ArrayLike<number>, i: number, player: Player): boolean {
  if (b[i] !== EMPTY) return false;
  const opp = opponent(player);
  for (const ray of RAYS[i]) {
    let n = 0;
    while (n < ray.length && b[ray[n]] === opp) n++;
    if (n > 0 && n < ray.length && b[ray[n]] === player) return true;
  }
  return false;
}

export function legalMoves(b: ArrayLike<number>, player: Player): number[] {
  const out: number[] = [];
  for (let i = 0; i < CELLS; i++) if (isLegal(b, i, player)) out.push(i);
  return out;
}

export function hasMove(b: ArrayLike<number>, player: Player): boolean {
  for (let i = 0; i < CELLS; i++) if (isLegal(b, i, player)) return true;
  return false;
}

export interface MoveOutcome {
  board: Board;
  flipped: number[];
}

/** Play `player` at `i` and return the new board (the input is not modified). Throws on an illegal move. */
export function applyMove(b: Board, i: number, player: Player): MoveOutcome {
  const flipped = flipsFor(b, i, player);
  if (!flipped.length) throw new Error(`Illegal move ${coord(i)} for player ${player}`);
  const board = b.slice() as Board;
  board[i] = player;
  for (const f of flipped) board[f] = player;
  return { board, flipped };
}

export interface Score {
  [CAPTAIN]: number;
  [IRONING]: number;
  empty: number;
}

export function score(b: ArrayLike<number>): Score {
  const s: Score = { [CAPTAIN]: 0, [IRONING]: 0, empty: 0 };
  for (let i = 0; i < CELLS; i++) {
    if (b[i] === CAPTAIN) s[CAPTAIN]++;
    else if (b[i] === IRONING) s[IRONING]++;
    else s.empty++;
  }
  return s;
}

/** The game ends when the board is full or neither side can move. */
export function isGameOver(b: ArrayLike<number>): boolean {
  return !hasMove(b, CAPTAIN) && !hasMove(b, IRONING);
}

/** The player with more discs, or 0 for a draw. */
export function winner(b: ArrayLike<number>): Player | 0 {
  const s = score(b);
  return s[CAPTAIN] > s[IRONING] ? CAPTAIN : s[IRONING] > s[CAPTAIN] ? IRONING : 0;
}

/**
 * Whose turn it is after `mover` has played: the opponent if they can move, otherwise `mover`
 * again (the opponent is forced to pass), otherwise nobody (game over).
 */
export function nextTurn(b: ArrayLike<number>, mover: Player): { turn: Player | null; passed: Player | null } {
  const opp = opponent(mover);
  if (hasMove(b, opp)) return { turn: opp, passed: null };
  if (hasMove(b, mover)) return { turn: mover, passed: opp };
  return { turn: null, passed: null };
}

export interface Snapshot {
  board: Board;
  turn: Player | null;
  last: number | null;
}

export interface PlayResult {
  player: Player;
  move: number;
  flipped: number[];
  /** The player forced to pass after this move, if any. */
  passed: Player | null;
  over: boolean;
}

/** One game of Suds Flip with its move history (for undo). */
export class Game {
  board: Board;
  turn: Player | null;
  last: number | null = null;
  history: Snapshot[] = [];

  constructor(board: Board = initialBoard(), turn: Player = CAPTAIN) {
    this.board = board.slice() as Board;
    // A position where the side to move is stuck passes straight to the other side.
    this.turn = hasMove(this.board, turn) ? turn : hasMove(this.board, opponent(turn)) ? opponent(turn) : null;
  }

  get over() {
    return this.turn === null;
  }

  moves(): number[] {
    return this.turn === null ? [] : legalMoves(this.board, this.turn);
  }

  play(i: number): PlayResult {
    if (this.turn === null) throw new Error('The game is over');
    const player = this.turn;
    const { board, flipped } = applyMove(this.board, i, player);
    this.history.push({ board: this.board, turn: player, last: this.last });
    this.board = board;
    this.last = i;
    const next = nextTurn(board, player);
    this.turn = next.turn;
    return { player, move: i, flipped, passed: next.passed, over: next.turn === null };
  }

  canUndo() {
    return this.history.length > 0;
  }

  /** Take back one move. */
  undo(): boolean {
    const s = this.history.pop();
    if (!s) return false;
    this.board = s.board;
    this.turn = s.turn;
    this.last = s.last;
    return true;
  }

  /** Take back moves until it is `player`'s turn again (undoing the AI's reply and the player's move). */
  undoTo(player: Player): boolean {
    const i = this.history.map((s) => s.turn).lastIndexOf(player);
    if (i < 0) return false;
    const s = this.history[i];
    this.history.length = i;
    this.board = s.board;
    this.turn = s.turn;
    this.last = s.last;
    return true;
  }

  score() {
    return score(this.board);
  }
}
