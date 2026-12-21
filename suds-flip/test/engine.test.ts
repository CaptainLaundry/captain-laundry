import { describe, expect, it } from 'vitest';
import {
  CAPTAIN,
  CELLS,
  EMPTY,
  Game,
  IRONING,
  applyMove,
  boardToString,
  coord,
  flipsFor,
  fromCoord,
  hasMove,
  initialBoard,
  isGameOver,
  isLegal,
  legalMoves,
  nextTurn,
  parseBoard,
  score,
  winner,
} from '../src/engine';

const at = (...cs: string[]) => cs.map(fromCoord);
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

describe('initial setup', () => {
  it('places the four centre discs in the standard crossed pattern', () => {
    const b = initialBoard();
    expect(b).toHaveLength(CELLS);
    expect(b[fromCoord('d4')]).toBe(IRONING);
    expect(b[fromCoord('e5')]).toBe(IRONING);
    expect(b[fromCoord('e4')]).toBe(CAPTAIN);
    expect(b[fromCoord('d5')]).toBe(CAPTAIN);
    expect(score(b)).toEqual({ [CAPTAIN]: 2, [IRONING]: 2, empty: 60 });
  });

  it('gives Captain Laundry the first move with the four classic openings', () => {
    const g = new Game();
    expect(g.turn).toBe(CAPTAIN);
    expect(sorted(g.moves())).toEqual(sorted(at('d3', 'c4', 'f5', 'e6')));
    expect(sorted(legalMoves(initialBoard(), IRONING))).toEqual(sorted(at('e3', 'f4', 'c5', 'd6')));
  });

  it('round-trips coordinates and board pictures', () => {
    for (let i = 0; i < CELLS; i++) expect(fromCoord(coord(i))).toBe(i);
    expect(coord(0)).toBe('a1');
    expect(coord(63)).toBe('h8');
    const b = initialBoard();
    expect(parseBoard(boardToString(b))).toEqual(b);
  });
});

describe('legal moves and flipping', () => {
  it('flips the outflanked disc and leaves the input board alone', () => {
    const b = initialBoard();
    const { board, flipped } = applyMove(b, fromCoord('d3'), CAPTAIN);
    expect(flipped).toEqual(at('d4'));
    expect(board[fromCoord('d3')]).toBe(CAPTAIN);
    expect(board[fromCoord('d4')]).toBe(CAPTAIN);
    expect(score(board)).toEqual({ [CAPTAIN]: 4, [IRONING]: 1, empty: 59 });
    expect(b[fromCoord('d4')]).toBe(IRONING);
  });

  it('flips in all eight directions at once', () => {
    const b = parseBoard(`
      ........
      .X.X.X..
      ..OOO...
      .XO.OX..
      ..OOO...
      .X.X.X..
      ........
      ........`);
    const flips = flipsFor(b, fromCoord('d4'), CAPTAIN);
    expect(sorted(flips)).toEqual(sorted(at('c3', 'd3', 'e3', 'c4', 'e4', 'c5', 'd5', 'e5')));
    const { board } = applyMove(b, fromCoord('d4'), CAPTAIN);
    expect(score(board)[IRONING]).toBe(0);
  });

  it('flips long lines in several directions but stops at the anchoring disc', () => {
    const b = parseBoard(`
      X.......
      .O......
      ..O.....
      ....OOOX
      ...O....
      ...O....
      ...X....
      ........`);
    const flips = flipsFor(b, fromCoord('d4'), CAPTAIN);
    // Diagonal back to a1, the row east to h4 and the column south to d7.
    expect(sorted(flips)).toEqual(sorted(at('b2', 'c3', 'e4', 'f4', 'g4', 'd5', 'd6')));
  });

  it('does not flip a line that is not closed by the mover', () => {
    const b = parseBoard(`
      ........
      ........
      ........
      ...OOO..
      ........
      ........
      ........
      ........`);
    expect(isLegal(b, fromCoord('c4'), CAPTAIN)).toBe(false);
    expect(flipsFor(b, fromCoord('c4'), CAPTAIN)).toEqual([]);
  });

  it('does not jump over a gap', () => {
    const b = parseBoard(`
      ........
      ........
      ........
      ..O.OX..
      ........
      ........
      ........
      ........`);
    expect(isLegal(b, fromCoord('b4'), CAPTAIN)).toBe(false);
  });

  it('never wraps a line round the edge of the board', () => {
    const b = parseBoard(`
      .......O
      X.......
      ........
      ........
      ........
      ........
      ........
      ........`);
    expect(isLegal(b, fromCoord('g1'), CAPTAIN)).toBe(false);
    expect(legalMoves(b, CAPTAIN)).toEqual([]);
  });

  it('rejects occupied squares and illegal moves', () => {
    const b = initialBoard();
    expect(isLegal(b, fromCoord('d4'), CAPTAIN)).toBe(false);
    expect(isLegal(b, fromCoord('a1'), CAPTAIN)).toBe(false);
    expect(() => applyMove(b, fromCoord('a1'), CAPTAIN)).toThrow();
  });
});

describe('passing and game over', () => {
  // Captain can play c1; afterwards Ironing Girl has discs but no move, so she must pass.
  const passBoard = () =>
    parseBoard(`
      XO.O....
      ........
      ........
      ........
      ........
      ........
      ........
      ........`);

  it('reports a forced pass when the opponent has no legal move', () => {
    const { board } = applyMove(passBoard(), fromCoord('c1'), CAPTAIN);
    expect(hasMove(board, IRONING)).toBe(false);
    expect(hasMove(board, CAPTAIN)).toBe(true);
    expect(nextTurn(board, CAPTAIN)).toEqual({ turn: CAPTAIN, passed: IRONING });
  });

  it('keeps the turn with the mover through the Game wrapper and then ends the game', () => {
    const g = new Game(passBoard(), CAPTAIN);
    const r1 = g.play(fromCoord('c1'));
    expect(r1).toMatchObject({ player: CAPTAIN, passed: IRONING, over: false });
    expect(r1.flipped).toEqual(at('b1'));
    expect(g.turn).toBe(CAPTAIN);
    const r2 = g.play(fromCoord('e1'));
    expect(r2.over).toBe(true);
    expect(g.over).toBe(true);
    expect(g.turn).toBeNull();
    expect(g.moves()).toEqual([]);
    expect(winner(g.board)).toBe(CAPTAIN);
    expect(() => g.play(fromCoord('f1'))).toThrow();
  });

  it('starts with the other side when the side to move is stuck', () => {
    const g = new Game(passBoard(), IRONING);
    expect(g.turn).toBe(CAPTAIN);
  });

  it('ends the game on a full board', () => {
    const b = parseBoard('X'.repeat(40) + 'O'.repeat(24));
    expect(isGameOver(b)).toBe(true);
    expect(winner(b)).toBe(CAPTAIN);
    expect(score(b)).toEqual({ [CAPTAIN]: 40, [IRONING]: 24, empty: 0 });
  });

  it('ends the game early when neither side can move', () => {
    // Empty squares remain, but there is no Ironing Girl disc left to outflank.
    const b = parseBoard('X'.repeat(60) + '....');
    expect(score(b).empty).toBe(4);
    expect(isGameOver(b)).toBe(true);
    expect(nextTurn(b, CAPTAIN)).toEqual({ turn: null, passed: null });
    expect(new Game(b).over).toBe(true);
  });

  it('calls a draw on equal discs', () => {
    expect(winner(parseBoard('X'.repeat(32) + 'O'.repeat(32)))).toBe(0);
  });

  it('plays a whole game to the end without anyone getting stuck', () => {
    const g = new Game();
    let moves = 0;
    while (!g.over) {
      const m = g.moves();
      expect(m.length).toBeGreaterThan(0);
      g.play(m[(moves * 7) % m.length]);
      moves++;
      expect(moves).toBeLessThanOrEqual(60);
    }
    expect(isGameOver(g.board)).toBe(true);
    const s = score(g.board);
    expect(s[CAPTAIN] + s[IRONING] + s.empty).toBe(64);
  });
});

describe('undo', () => {
  it('takes back single moves in order', () => {
    const g = new Game();
    g.play(fromCoord('d3'));
    g.play(fromCoord('c3'));
    expect(g.last).toBe(fromCoord('c3'));
    expect(g.undo()).toBe(true);
    expect(g.turn).toBe(IRONING);
    expect(g.last).toBe(fromCoord('d3'));
    expect(g.undo()).toBe(true);
    expect(g.board).toEqual(initialBoard());
    expect(g.turn).toBe(CAPTAIN);
    expect(g.last).toBeNull();
    expect(g.undo()).toBe(false);
  });

  it("rewinds to the player's previous turn, skipping the AI reply", () => {
    const g = new Game();
    g.play(fromCoord('d3'));
    g.play(fromCoord('c3'));
    g.play(fromCoord('c4'));
    g.play(fromCoord('e3'));
    const before = g.history[2].board;
    expect(g.undoTo(CAPTAIN)).toBe(true);
    expect(g.turn).toBe(CAPTAIN);
    expect(g.board).toEqual(before);
    expect(g.history).toHaveLength(2);
    expect(g.undoTo(CAPTAIN)).toBe(true);
    expect(g.board).toEqual(initialBoard());
    expect(g.undoTo(CAPTAIN)).toBe(false);
  });

  it('never leaves a stray disc after undoing a flip', () => {
    const g = new Game();
    g.play(fromCoord('f5'));
    g.undo();
    expect(g.board.filter((c) => c !== EMPTY)).toHaveLength(4);
  });
});
