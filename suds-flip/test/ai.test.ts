import { describe, expect, it } from 'vitest';
import { chooseMove, evaluate, type Difficulty } from '../src/ai';
import { CAPTAIN, Game, IRONING, applyMove, fromCoord, initialBoard, isLegal, legalMoves, nextTurn, opponent, parseBoard, score, type Board, type Player } from '../src/engine';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FAST = { timeMs: 60, maxDepth: 4 };

/** Brute-force final disc difference for `p` with perfect play (small endgames only). */
function solve(b: Board, p: Player, passed = false): number {
  const moves = legalMoves(b, p);
  if (!moves.length) {
    if (passed) {
      const s = score(b);
      return s[p] - s[opponent(p)];
    }
    return -solve(b, opponent(p), true);
  }
  let best = -Infinity;
  for (const m of moves) best = Math.max(best, -solve(applyMove(b, m, p).board, opponent(p)));
  return best;
}

/** Play random moves from the start until `empties` squares are left. */
function randomPosition(seed: number, empties: number): { board: Board; turn: Player } | null {
  const rng = mulberry32(seed);
  const g = new Game();
  while (!g.over && g.score().empty > empties) {
    const m = g.moves();
    g.play(m[Math.floor(rng() * m.length)]);
  }
  return g.over ? null : { board: g.board, turn: g.turn! };
}

describe('AI move validity', () => {
  for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) {
    it(`${d} always plays a legal move through a whole game`, () => {
      const rng = mulberry32(7);
      const g = new Game();
      while (!g.over) {
        const m = chooseMove(g.board, g.turn!, d, { ...FAST, rng });
        expect(isLegal(g.board, m, g.turn!)).toBe(true);
        g.play(m);
      }
    });
  }

  it('returns -1 when there is no move', () => {
    const b = parseBoard('X'.repeat(60) + '....');
    expect(chooseMove(b, IRONING, 'hard', FAST)).toBe(-1);
  });

  it('plays the only move straight away', () => {
    const b = parseBoard(`
      XO......
      ........
      ........
      ........
      ........
      ........
      ........
      ........`);
    expect(chooseMove(b, CAPTAIN, 'hard')).toBe(fromCoord('c1'));
  });
});

describe('AI strategy', () => {
  // a1 is a corner for Captain; e8 flips more discs along the bottom edge; d3 / c4 are the openers.
  const cornerBoard = () =>
    parseBoard(`
      .OX.....
      ........
      ........
      ...OX...
      ...XO...
      ........
      ........
      XOOO....`);

  it('Medium and Hard grab an available corner', () => {
    const b = cornerBoard();
    expect(isLegal(b, fromCoord('a1'), CAPTAIN)).toBe(true);
    expect(legalMoves(b, CAPTAIN).length).toBeGreaterThan(3);
    expect(chooseMove(b, CAPTAIN, 'hard', { timeMs: 300 })).toBe(fromCoord('a1'));
    for (let s = 1; s <= 5; s++) expect(chooseMove(b, CAPTAIN, 'medium', { rng: mulberry32(s) })).toBe(fromCoord('a1'));
  });

  it('Hard grabs a corner for Ironing Girl too', () => {
    const b = parseBoard(`
      .XO.....
      ........
      ........
      ...XO...
      ...OX...
      ........
      ........
      OXXX....`);
    expect(chooseMove(b, IRONING, 'hard', { timeMs: 300 })).toBe(fromCoord('a1'));
  });

  it('Hard does not hand over a corner by playing the X-square', () => {
    // b2 would give Ironing Girl a1 next turn along the long diagonal; f5 / f6 and friends are safe.
    const b = parseBoard(`
      ........
      ........
      ..O.....
      ...XX...
      ...XO...
      ........
      ........
      ........`);
    expect(isLegal(b, fromCoord('b2'), CAPTAIN)).toBe(true);
    expect(chooseMove(b, CAPTAIN, 'hard', { timeMs: 300 })).not.toBe(fromCoord('b2'));
  });

  it('values corners highly in the static evaluation', () => {
    const corner = parseBoard('X' + '.'.repeat(26) + 'OX......XO' + '.'.repeat(27));
    const xsq = parseBoard('.'.repeat(9) + 'X' + '.'.repeat(17) + 'OX......XO' + '.'.repeat(27));
    expect(evaluate(corner, CAPTAIN)).toBeGreaterThan(evaluate(xsq, CAPTAIN));
    expect(evaluate(corner, IRONING)).toBeLessThan(0);
  });

  it('Hard plays perfectly in small endgames', () => {
    let checked = 0;
    for (let seed = 1; checked < 6 && seed < 60; seed++) {
      const pos = randomPosition(seed, 9);
      if (!pos) continue;
      const { board, turn } = pos;
      const best = solve(board, turn);
      const m = chooseMove(board, turn, 'hard', { timeMs: 2000 });
      const after = applyMove(board, m, turn).board;
      const next = nextTurn(after, turn);
      const got = next.turn === null ? score(after)[turn] - score(after)[opponent(turn)] : next.turn === turn ? solve(after, turn) : -solve(after, next.turn);
      expect(got).toBe(best);
      checked++;
    }
    expect(checked).toBe(6);
  });

  function match(a: Difficulty, b: Difficulty, aPlays: Player, seed: number): Player | 0 {
    const rng = mulberry32(seed);
    const g = new Game();
    while (!g.over) {
      const p = g.turn!;
      const d = p === aPlays ? a : b;
      g.play(chooseMove(g.board, p, d, { timeMs: 40, maxDepth: 4, rng }));
    }
    const s = g.score();
    return s[CAPTAIN] > s[IRONING] ? CAPTAIN : s[IRONING] > s[CAPTAIN] ? IRONING : 0;
  }

  it('Hard beats Easy from either side', () => {
    let wins = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const side = seed % 2 ? CAPTAIN : IRONING;
      if (match('hard', 'easy', side, seed) === side) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(3);
  });

  it('Medium beats Easy more often than not', () => {
    let wins = 0;
    for (let seed = 11; seed <= 14; seed++) {
      const side = seed % 2 ? CAPTAIN : IRONING;
      if (match('medium', 'easy', side, seed) === side) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(3);
  });

  it('Hard stays inside its time budget in the opening and midgame', () => {
    const b = initialBoard();
    const t0 = performance.now();
    chooseMove(applyMove(b, fromCoord('d3'), CAPTAIN).board, IRONING, 'hard', { timeMs: 200 });
    expect(performance.now() - t0).toBeLessThan(600);
  });
});
