// Sock Match levels: move limits, goals and obstacles.

export type Goal =
  | { type: 'score'; n: number }
  | { type: 'collect'; sock: number; n: number }
  | { type: 'lone'; n: number }
  | { type: 'lint'; n: number };

export interface Level {
  moves: number;
  colours: number;
  goals: Goal[];
  /** Lint patches: rows of '.', '1' (one layer) or '2' (two layers), 8x8. */
  lint?: string[];
  /** Extra lone socks that drop in from the top during the level. */
  drip?: number;
  stars: [number, number, number];
  tip: string;
}

const L = (s: string) => s.trim().split('\n').map((r) => r.trim());

export const LEVELS: Level[] = [
  { moves: 20, colours: 5, goals: [{ type: 'score', n: 2500 }], stars: [2500, 4500, 7000], tip: 'Swap two socks to line up 3 of a kind.' },
  { moves: 20, colours: 5, goals: [{ type: 'collect', sock: 0, n: 18 }], stars: [2500, 5000, 8000], tip: 'Collect red striped socks by matching them.' },
  { moves: 20, colours: 5, goals: [{ type: 'score', n: 5000 }], stars: [5000, 8000, 12000], tip: 'Line up 4 for a SPIN SOCK. Match it to clear a whole row or column!' },
  { moves: 22, colours: 5, goals: [{ type: 'lone', n: 3 }], stars: [3000, 6000, 9000], tip: 'Lone socks are stuck. Match socks of the same colour right next to one to pair it up.' },
  {
    moves: 22,
    colours: 5,
    goals: [{ type: 'lint', n: 12 }],
    lint: L(`
      ........
      ........
      ..1111..
      .1....1.
      .1....1.
      ..1111..
      ........
      ........`),
    stars: [3500, 7000, 10000],
    tip: 'Make matches on top of the lint to clean it away.',
  },
  { moves: 24, colours: 5, goals: [{ type: 'collect', sock: 1, n: 20 }, { type: 'collect', sock: 2, n: 20 }], stars: [5000, 9000, 14000], tip: 'Line up 5 for a WASHER. Swap it with any sock to wash every sock of that colour!' },
  { moves: 24, colours: 6, goals: [{ type: 'lone', n: 5 }, { type: 'score', n: 6000 }], stars: [6000, 10000, 15000], tip: 'Make an L or T shape for a SUDS BOMB that clears the socks around it.' },
  {
    moves: 25,
    colours: 6,
    goals: [{ type: 'lint', n: 16 }],
    lint: L(`
      11....11
      1......1
      ........
      ...11...
      ...11...
      ........
      1......1
      11....11`),
    stars: [5000, 9000, 14000],
    tip: 'Corners are tricky. Spin socks reach all the way across!',
  },
  { moves: 24, colours: 6, goals: [{ type: 'collect', sock: 3, n: 28 }], stars: [6000, 11000, 16000], tip: 'Swap two specials together for a giant combo.' },
  {
    moves: 28,
    colours: 6,
    goals: [{ type: 'lone', n: 6 }, { type: 'lint', n: 8 }],
    lint: L(`
      ........
      ........
      ........
      ........
      11....11
      11....11
      ........
      ........`),
    stars: [6000, 11000, 16000],
    tip: 'Every lone sock has a match somewhere. Find it!',
  },
  { moves: 20, colours: 6, goals: [{ type: 'score', n: 14000 }], stars: [14000, 20000, 28000], tip: 'Cascades multiply your points. Work from the bottom!' },
  { moves: 26, colours: 6, goals: [{ type: 'lone', n: 8 }], drip: 3, stars: [7000, 12000, 18000], tip: 'More lone socks will tumble in from the top.' },
  {
    moves: 30,
    colours: 6,
    goals: [{ type: 'lint', n: 44 }],
    lint: L(`
      ........
      .222222.
      .2....2.
      .2.11.2.
      .2.11.2.
      .2....2.
      .222222.
      ........`),
    stars: [8000, 14000, 20000],
    tip: 'Thick lint takes two matches to clean.',
  },
  { moves: 26, colours: 6, goals: [{ type: 'collect', sock: 4, n: 25 }, { type: 'lone', n: 4 }], stars: [8000, 14000, 20000], tip: 'Purple chevrons are hiding behind the lone socks.' },
  {
    moves: 28,
    colours: 6,
    goals: [{ type: 'lint', n: 24 }, { type: 'lone', n: 6 }],
    lint: L(`
      ........
      ........
      1.1.1.1.
      .1.1.1.1
      1.1.1.1.
      .1.1.1.1
      1.1.1.1.
      .1.1.1.1`),
    stars: [9000, 15000, 22000],
    tip: 'A checkerboard of lint. Suds bombs help!',
  },
  { moves: 24, colours: 6, goals: [{ type: 'score', n: 22000 }], stars: [22000, 30000, 40000], tip: 'Go for washers and combos.' },
  { moves: 30, colours: 6, goals: [{ type: 'lone', n: 10 }], drip: 4, stars: [10000, 17000, 25000], tip: 'The great sock reunion!' },
  {
    moves: 34,
    colours: 6,
    goals: [{ type: 'lint', n: 36 }, { type: 'lone', n: 6 }, { type: 'collect', sock: 5, n: 20 }],
    lint: L(`
      22....22
      21....12
      ........
      ..1111..
      ..1111..
      ........
      21....12
      22....22`),
    stars: [12000, 20000, 30000],
    tip: 'The final load. Clean everything!',
  },
];

export function lintCount(lv: Level): number {
  return (lv.lint ?? []).join('').split('').reduce((a, ch) => a + (ch === '1' ? 1 : ch === '2' ? 2 : 0), 0);
}
