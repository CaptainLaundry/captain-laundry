import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, chooseMove, evaluate, isDifficulty, kevinScore, type Difficulty } from '../src/ai';
import { CAPTAIN, Game, IRONING, applyMove, isCorner, fromCoord, initialBoard, isLegal, legalMoves, nextTurn, opponent, parseBoard, score, type Board, type Player } from '../src/engine';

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
  for (const d of ['kevin', 'easy', 'medium', 'hard'] as Difficulty[]) {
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

describe('Kevin (super easy)', () => {
  it('is listed first, before Easy, and is a recognised level', () => {
    expect([...DIFFICULTIES]).toEqual(['kevin', 'easy', 'medium', 'hard']);
    expect(isDifficulty('kevin')).toBe(true);
    expect(isDifficulty('expert')).toBe(false);
  });

  // Captain to move: a1 is a corner, b2 is the X-square, and there are several ordinary moves.
  const board = () =>
    parseBoard(`
      .OX.....
      .O......
      ..X.....
      ...OX...
      ...XO...
      ........
      ........
      ........`);

  it('never takes an available corner when another move exists', () => {
    const b = parseBoard(`
      .OX.....
      ........
      ........
      ...OX...
      ...XO...
      ........
      ........
      XOOO....`);
    expect(isLegal(b, fromCoord('a1'), CAPTAIN)).toBe(true);
    expect(legalMoves(b, CAPTAIN).length).toBeGreaterThan(2);
    for (let s = 1; s <= 40; s++) expect(isCorner(chooseMove(b, CAPTAIN, 'kevin', { rng: mulberry32(s) }))).toBe(false);
  });

  it('takes a corner only when it is the sole legal move', () => {
    const b = parseBoard(`
      .OX.....
      ........
      ........
      ........
      ........
      ........
      ........
      ........`);
    expect(legalMoves(b, CAPTAIN)).toEqual([fromCoord('a1')]);
    expect(chooseMove(b, CAPTAIN, 'kevin')).toBe(fromCoord('a1'));
  });

  it('plays its lowest-scoring (worst) move, and the X-square is worse than every safe move', () => {
    const b = cornerHandout();
    const moves = legalMoves(b, CAPTAIN);
    expect(moves).toContain(fromCoord('b2'));
    expect(moves.length).toBeGreaterThan(2);
    const worst = moves.reduce((a, m) => (kevinScore(b, CAPTAIN, m) < kevinScore(b, CAPTAIN, a) ? m : a));
    expect(chooseMove(b, CAPTAIN, 'kevin', { rng: () => 0 })).toBe(worst);
    for (const m of moves.filter((m) => m !== fromCoord('b2'))) expect(kevinScore(b, CAPTAIN, fromCoord('b2'))).toBeLessThan(kevinScore(b, CAPTAIN, m));
  });

  it('scores corners and corner-handing moves worse than quiet moves', () => {
    const b = cornerHandout();
    const give = fromCoord('b2');
    expect(isLegal(b, give, CAPTAIN)).toBe(true);
    const quiet = legalMoves(b, CAPTAIN).filter((m) => !isCorner(m) && m !== give);
    expect(quiet.length).toBeGreaterThan(0);
    for (const m of quiet) expect(kevinScore(b, CAPTAIN, give)).toBeLessThan(kevinScore(b, CAPTAIN, m));
    for (const c of legalMoves(b, CAPTAIN).filter(isCorner)) expect(kevinScore(b, CAPTAIN, c)).toBeGreaterThan(kevinScore(b, CAPTAIN, give));
  });

  function cornerHandout() {
    return parseBoard(`
      ........
      ........
      ..O.....
      ...XX...
      ...XO...
      ........
      ........
      ........`);
  }

  it('gives the corner away: the human can grab it right after Kevin plays b2', () => {
    const b = cornerHandout();
    expect(chooseMove(b, CAPTAIN, 'kevin', { rng: () => 0 })).toBe(fromCoord('b2'));
    const after = applyMove(b, fromCoord('b2'), CAPTAIN).board;
    expect(isLegal(after, fromCoord('a1'), IRONING)).toBe(true);
  });

  it('is deterministic for the same rng and varies only among its worst moves', () => {
    const b = board();
    const moves = legalMoves(b, CAPTAIN);
    const ranked = [...moves].sort((a, c) => kevinScore(b, CAPTAIN, a) - kevinScore(b, CAPTAIN, c));
    const allowed = new Set(ranked.slice(0, 3));
    for (let s = 1; s <= 60; s++) {
      const m = chooseMove(b, CAPTAIN, 'kevin', { rng: mulberry32(s) });
      expect(allowed.has(m)).toBe(true);
      expect(chooseMove(b, CAPTAIN, 'kevin', { rng: mulberry32(s) })).toBe(m);
    }
  });

  function kevinMatch(other: Difficulty, otherPlays: Player, seed: number) {
    const rng = mulberry32(seed);
    const g = new Game();
    while (!g.over) {
      const p = g.turn!;
      g.play(chooseMove(g.board, p, p === otherPlays ? other : 'kevin', { timeMs: 40, maxDepth: 4, rng }));
    }
    const s = g.score();
    return s[otherPlays] - s[opponent(otherPlays)];
  }

  it('loses to Easy, Medium and Hard from either side', () => {
    for (const d of ['easy', 'medium', 'hard'] as Difficulty[])
      for (let seed = 1; seed <= 6; seed++) {
        const side = seed % 2 ? CAPTAIN : IRONING;
        expect(kevinMatch(d, side, seed)).toBeGreaterThan(0);
      }
  });

  it('never beats Easy across several games', () => {
    let kevinWins = 0;
    for (let seed = 21; seed <= 28; seed++) {
      const side = seed % 2 ? CAPTAIN : IRONING;
      if (kevinMatch('easy', side, seed) <= 0) kevinWins++;
    }
    expect(kevinWins).toBe(0);
  });

  it('is crushed by a naive greedy player who just takes the most discs', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const rng = mulberry32(seed);
      const human: Player = seed % 2 ? CAPTAIN : IRONING;
      const g = new Game();
      while (!g.over) {
        const p = g.turn!;
        if (p === human) {
          const moves = g.moves();
          g.play(moves.reduce((a, m) => (applyMove(g.board, m, p).flipped.length > applyMove(g.board, a, p).flipped.length ? m : a)));
        } else g.play(chooseMove(g.board, p, 'kevin', { rng }));
      }
      const s = g.score();
      expect(s[human]).toBeGreaterThan(s[opponent(human)]);
    }
  });
});
