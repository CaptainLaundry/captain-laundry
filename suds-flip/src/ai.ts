// Suds Flip AI opponents.
//   Kevin:  deliberately terrible; hunts for the worst legal move (X-squares, C-squares, tiny flips,
//           handing the corner or lots of mobility to the human) and never takes a corner by choice.
//   Easy:   mostly random, sometimes greedy; happy to give away corners.
//   Medium: a shallow alpha-beta search on a positional table, with a little randomness.
//   Hard:   iterative-deepening alpha-beta (negamax) with move ordering, a positional / mobility /
//           frontier / corner-stability evaluation and an exact disc-count solve near the end.

import { CAPTAIN, CELLS, EMPTY, RAYS, isCorner, legalMoves, type Board, type Player } from './engine';

/** Every AI level, weakest first: this is the order the setup screen shows them in. */
export const DIFFICULTIES = ['kevin', 'easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export function isDifficulty(v: unknown): v is Difficulty {
  return (DIFFICULTIES as readonly unknown[]).includes(v);
}

export interface AiOptions {
  rng?: () => number;
  /** Search budget for Hard, in milliseconds. */
  timeMs?: number;
  /** Cap on the search depth (mainly for tests). */
  maxDepth?: number;
}

/** Classic positional weights: corners are gold, the squares next to them are traps. */
export const WEIGHTS = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];

/** For each corner, its X-square (diagonal neighbour) and C-squares (edge neighbours). */
const CORNER_NEIGHBOURS: [number, number, number[]][] = [
  [0, 9, [1, 8]],
  [7, 14, [6, 15]],
  [56, 49, [57, 48]],
  [63, 54, [62, 55]],
];

const NEIGHBOURS: number[][] = Array.from({ length: CELLS }, (_, i) => {
  const r = (i / 8) | 0;
  const c = i % 8;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) out.push(rr * 8 + cc);
    }
  return out;
});

class TimeUp extends Error {}

/** A mutable search board with in-place make / unmake. */
class Searcher {
  b: Int8Array;
  nodes = 0;
  deadline = Infinity;
  private flipBuf: Int8Array[] = Array.from({ length: 64 }, () => new Int8Array(24));

  constructor(board: Board) {
    this.b = Int8Array.from(board);
  }

  /** Flip discs for a move at `i` into the per-depth buffer; returns how many flipped (0 = illegal). */
  make(i: number, p: number, depth: number): number {
    const b = this.b;
    if (b[i] !== EMPTY) return 0;
    const opp = 3 - p;
    const buf = this.flipBuf[depth];
    let n = 0;
    for (const ray of RAYS[i]) {
      let k = 0;
      while (k < ray.length && b[ray[k]] === opp) k++;
      if (k > 0 && k < ray.length && b[ray[k]] === p) for (let j = 0; j < k; j++) buf[n++] = ray[j];
    }
    if (!n) return 0;
    b[i] = p;
    for (let j = 0; j < n; j++) b[buf[j]] = p;
    return n;
  }

  unmake(i: number, p: number, depth: number, n: number) {
    const b = this.b;
    const opp = 3 - p;
    const buf = this.flipBuf[depth];
    b[i] = EMPTY;
    for (let j = 0; j < n; j++) b[buf[j]] = opp;
  }

  legal(i: number, p: number): boolean {
    const b = this.b;
    if (b[i] !== EMPTY) return false;
    const opp = 3 - p;
    for (const ray of RAYS[i]) {
      let k = 0;
      while (k < ray.length && b[ray[k]] === opp) k++;
      if (k > 0 && k < ray.length && b[ray[k]] === p) return true;
    }
    return false;
  }

  moves(p: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < CELLS; i++) if (this.legal(i, p)) out.push(i);
    return out;
  }

  mobility(p: number): number {
    let n = 0;
    for (let i = 0; i < CELLS; i++) if (this.legal(i, p)) n++;
    return n;
  }

  empties(): number {
    let n = 0;
    for (let i = 0; i < CELLS; i++) if (this.b[i] === EMPTY) n++;
    return n;
  }

  discDiff(p: number): number {
    let d = 0;
    for (let i = 0; i < CELLS; i++) if (this.b[i] === p) d++;
    else if (this.b[i] !== EMPTY) d--;
    return d;
  }

  /** Heuristic value of the position for `p` (positive is good for `p`). */
  evaluate(p: number): number {
    const b = this.b;
    const opp = 3 - p;
    let pos = 0;
    let frontMe = 0;
    let frontOpp = 0;
    let discsMe = 0;
    let discsOpp = 0;
    for (let i = 0; i < CELLS; i++) {
      const v = b[i];
      if (v === EMPTY) continue;
      const w = WEIGHTS[i];
      let front = false;
      for (const n of NEIGHBOURS[i])
        if (b[n] === EMPTY) {
          front = true;
          break;
        }
      if (v === p) {
        pos += w;
        discsMe++;
        if (front) frontMe++;
      } else {
        pos -= w;
        discsOpp++;
        if (front) frontOpp++;
      }
    }
    // Once a corner is taken, its X- and C-squares stop being dangerous: undo their penalty.
    for (const [corner, x, cs] of CORNER_NEIGHBOURS) {
      if (b[corner] === EMPTY) continue;
      for (const s of [x, ...cs]) {
        if (b[s] === p) pos -= WEIGHTS[s];
        else if (b[s] === opp) pos += WEIGHTS[s];
      }
    }
    const stab = this.edgeStability(p) - this.edgeStability(opp);
    const mMe = this.mobility(p);
    const mOpp = this.mobility(opp);
    const mob = mMe + mOpp ? (100 * (mMe - mOpp)) / (mMe + mOpp + 2) : 0;
    const frontier = frontMe + frontOpp ? (-60 * (frontMe - frontOpp)) / (frontMe + frontOpp + 2) : 0;
    const empties = CELLS - discsMe - discsOpp;
    const parity = empties < 16 ? ((16 - empties) * 3 * (discsMe - discsOpp)) / 4 : 0;
    return pos + 1.4 * mob + frontier + 18 * stab + parity;
  }

  /** Discs anchored in an unbroken run from an owned corner along an edge: they can never flip. */
  edgeStability(p: number): number {
    const b = this.b;
    let n = 0;
    const run = (start: number, step: number) => {
      if (b[start] !== p) return;
      for (let k = 0, i = start; k < 7 && b[i] === p; k++, i += step) n++;
    };
    run(0, 1);
    run(0, 8);
    run(7, -1);
    run(7, 8);
    run(56, 1);
    run(56, -8);
    run(63, -1);
    run(63, -8);
    return n;
  }

  /** Order moves best-first so alpha-beta prunes more: corners first, traps last, low reply mobility. */
  order(moves: number[], p: number, depth: number): number[] {
    const scored = moves.map((m) => {
      let s = WEIGHTS[m] * 10;
      const n = this.make(m, p, depth);
      s -= this.mobility(3 - p) * 12;
      this.unmake(m, p, depth, n);
      return [m, s] as const;
    });
    scored.sort((a, b) => b[1] - a[1]);
    return scored.map((x) => x[0]);
  }

  negamax(p: number, depth: number, ply: number, alpha: number, beta: number, passed: boolean): number {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new TimeUp();
    const moves = this.moves(p);
    if (!moves.length) {
      if (passed) return this.final(p);
      return -this.negamax(3 - p, depth, ply + 1, -beta, -alpha, true);
    }
    if (depth <= 0) return this.evaluate(p);
    const ordered = depth >= 3 ? this.order(moves, p, ply) : moves.sort((a, b) => WEIGHTS[b] - WEIGHTS[a]);
    let best = -Infinity;
    for (const m of ordered) {
      const n = this.make(m, p, ply);
      const v = -this.negamax(3 - p, depth - 1, ply + 1, -beta, -alpha, false);
      this.unmake(m, p, ply, n);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  /** Exact end-of-game value: a win beats any heuristic score, and bigger margins are better. */
  final(p: number): number {
    const d = this.discDiff(p);
    return d > 0 ? 100000 + d : d < 0 ? -100000 + d : 0;
  }

  /** Exact solve: maximise the final disc difference. */
  solve(p: number, ply: number, alpha: number, beta: number, passed: boolean): number {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new TimeUp();
    const moves = this.moves(p);
    if (!moves.length) {
      if (passed) return this.discDiff(p);
      return -this.solve(3 - p, ply + 1, -beta, -alpha, true);
    }
    // Fastest-first: try replies that leave the opponent fewest options.
    const ordered = moves.length > 1 && this.empties() > 6 ? this.order(moves, p, ply) : moves;
    let best = -Infinity;
    for (const m of ordered) {
      const n = this.make(m, p, ply);
      const v = -this.solve(3 - p, ply + 1, -beta, -alpha, false);
      this.unmake(m, p, ply, n);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  /**
   * Root search at a fixed depth; returns the best move and its value. With `full`, every move is
   * searched with an open window so all values are exact; otherwise moves that can't beat the best
   * so far only get an upper bound (still good enough to order the next iteration).
   */
  root(p: number, moves: number[], depth: number, exact: boolean, full = false): { move: number; value: number; values: Map<number, number> } {
    let alpha = -Infinity;
    let best = moves[0];
    let bestV = -Infinity;
    const values = new Map<number, number>();
    for (const m of moves) {
      const n = this.make(m, p, 0);
      const beta = full ? Infinity : -alpha;
      const v = exact ? -this.solve(3 - p, 1, -Infinity, beta, false) : -this.negamax(3 - p, depth - 1, 1, -Infinity, beta, false);
      this.unmake(m, p, 0, n);
      values.set(m, v);
      if (v > bestV) {
        bestV = v;
        best = m;
      }
      if (v > alpha) alpha = v;
    }
    return { move: best, value: bestV, values };
  }
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/**
 * How sensible a move is for the mover (higher is better); Kevin plays the lowest score. Corners and
 * edges score high so he dodges them, X- and C-squares score lowest, and a move is penalised further
 * for every reply it gives the human, especially a corner. Flipping fewer discs is also "worse".
 */
export function kevinScore(board: Board, p: Player, m: number): number {
  const s = new Searcher(board);
  const flips = s.make(m, p, 0);
  const opp = 3 - p;
  const replies = s.moves(opp);
  let gift = 0;
  for (const r of replies) {
    if (isCorner(r)) gift += 500;
    gift += WEIGHTS[r];
  }
  return WEIGHTS[m] * 4 + flips * 3 - replies.length * 6 - gift;
}

function kevinMove(board: Board, p: Player, moves: number[], rng: () => number): number {
  const nonCorner = moves.filter((m) => !isCorner(m));
  const pool = nonCorner.length ? nonCorner : moves;
  const ranked = pool.map((m) => [m, kevinScore(board, p, m)] as const).sort((a, b) => a[1] - b[1]);
  // Almost always the very worst move; occasionally one of the next-worst so he isn't a robot.
  const worst = ranked.slice(0, Math.min(3, ranked.length));
  return rng() < 0.85 ? worst[0][0] : pick(worst, rng)[0];
}

function easyMove(board: Board, p: Player, moves: number[], rng: () => number): number {
  if (rng() < 0.35) {
    let best = -1;
    let bestN = -1;
    for (const m of moves) {
      const s = new Searcher(board);
      const n = s.make(m, p, 0);
      if (n > bestN || (n === bestN && rng() < 0.5)) {
        bestN = n;
        best = m;
      }
    }
    return best;
  }
  return pick(moves, rng);
}

function mediumMove(board: Board, p: Player, moves: number[], rng: () => number, maxDepth?: number): number {
  const s = new Searcher(board);
  const depth = Math.min(maxDepth ?? 3, 3);
  const { values } = s.root(p, s.order(moves, p, 0), depth, false, true);
  const ranked = [...values.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0][1];
  // Usually the best move; now and then a near-best one so Medium feels human. Never skip a corner.
  if (isCorner(ranked[0][0])) return ranked[0][0];
  const close = ranked.filter(([, v]) => v >= top - 12).map(([m]) => m);
  return rng() < 0.75 || close.length === 1 ? ranked[0][0] : pick(close, rng);
}

function hardMove(board: Board, p: Player, moves: number[], opts: AiOptions): number {
  const s = new Searcher(board);
  const start = performance.now();
  s.deadline = start + (opts.timeMs ?? 700);
  const empties = s.empties();
  let ordered = s.order(moves, p, 0);
  let best = ordered[0];
  // Exact solve when the end is near enough to search to the last disc.
  if (empties <= 12 && (opts.maxDepth ?? Infinity) >= empties) {
    try {
      s.deadline = start + Math.max(opts.timeMs ?? 700, 1500);
      return s.root(p, ordered, empties, true).move;
    } catch (e) {
      if (!(e instanceof TimeUp)) throw e;
      s.deadline = start + (opts.timeMs ?? 700);
    }
  }
  const maxDepth = Math.min(opts.maxDepth ?? 12, empties);
  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      const r = s.root(p, ordered, depth, false);
      best = r.move;
      // Search the previous iteration's best moves first next time.
      ordered = [...r.values.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
      if (Math.abs(r.value) >= 100000) break;
    } catch (e) {
      if (e instanceof TimeUp) break;
      throw e;
    }
  }
  return best;
}

/** Choose a move for `player`, or -1 if there is none. */
export function chooseMove(board: Board, player: Player, difficulty: Difficulty, opts: AiOptions = {}): number {
  const moves = legalMoves(board, player);
  if (!moves.length) return -1;
  if (moves.length === 1) return moves[0];
  const rng = opts.rng ?? Math.random;
  if (difficulty === 'kevin') return kevinMove(board, player, moves, rng);
  if (difficulty === 'easy') return easyMove(board, player, moves, rng);
  if (difficulty === 'medium') return mediumMove(board, player, moves, rng, opts.maxDepth);
  return hardMove(board, player, moves, opts);
}

/** The static evaluation from `player`'s point of view (exposed for tests and tuning). */
export function evaluate(board: Board, player: Player = CAPTAIN): number {
  return new Searcher(board).evaluate(player);
}
