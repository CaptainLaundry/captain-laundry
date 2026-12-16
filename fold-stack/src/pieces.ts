// The seven folded-garment pieces, their rotation states and wall kicks.

export type PieceId = 'towel' | 'jeans' | 'shirt' | 'sockG' | 'sockP' | 'hoodie' | 'sweater';
export const PIECES: PieceId[] = ['towel', 'jeans', 'shirt', 'sockG', 'sockP', 'hoodie', 'sweater'];

export const NAMES: Record<PieceId, string> = {
  towel: 'TOWEL',
  jeans: 'JEANS',
  shirt: 'T-SHIRT',
  sockG: 'GREEN SOCKS',
  sockP: 'PINK SOCKS',
  hoodie: 'HOODIE',
  sweater: 'SWEATER',
};

/** Spawn-state cells [x, y] inside each piece's box (y grows downward). */
const BASE: Record<PieceId, [number, number][]> = {
  towel: [
    [1, 0],
    [2, 0],
    [1, 1],
    [2, 1],
  ],
  jeans: [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
  ],
  shirt: [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
  sockG: [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1],
  ],
  sockP: [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
  ],
  hoodie: [
    [2, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
  sweater: [
    [0, 0],
    [0, 1],
    [1, 1],
    [2, 1],
  ],
};

/** Which cell of the spawn state carries the garment's detail (collar, waistband, hood...). */
export const DETAIL: Record<PieceId, number> = { towel: -1, jeans: 3, shirt: 0, sockG: 3, sockP: 0, hoodie: 0, sweater: 0 };

export const BOX: Record<PieceId, number> = { towel: 4, jeans: 4, shirt: 3, sockG: 3, sockP: 3, hoodie: 3, sweater: 3 };

function rotateCW(cells: [number, number][], n: number): [number, number][] {
  return cells.map(([x, y]) => [n - 1 - y, x]);
}

/** SHAPES[id][rot] = cells; rotation keeps each cell's index so details follow the garment. */
export const SHAPES = {} as Record<PieceId, [number, number][][]>;
for (const id of PIECES) {
  const r: [number, number][][] = [BASE[id]];
  for (let i = 1; i < 4; i++) r.push(id === 'towel' ? BASE[id] : rotateCW(r[i - 1], BOX[id]));
  SHAPES[id] = r;
}

type Kicks = Record<string, [number, number][]>;
// Offsets are [dx, dy] with y down.
const JLSTZ: Kicks = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};
const IK: Kicks = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export function kicks(id: PieceId, from: number, to: number): [number, number][] {
  if (id === 'towel') return [[0, 0]];
  return (id === 'jeans' ? IK : JLSTZ)[`${from}>${to}`];
}

/** Seven-bag randomizer: every garment once per bag, shuffled. */
export class Bag {
  private q: PieceId[] = [];
  constructor(private rnd: () => number = Math.random) {}
  next(): PieceId {
    if (!this.q.length) {
      const b = [...PIECES];
      for (let i = b.length - 1; i > 0; i--) {
        const j = Math.floor(this.rnd() * (i + 1));
        [b[i], b[j]] = [b[j], b[i]];
      }
      this.q = b;
    }
    return this.q.shift()!;
  }
}
