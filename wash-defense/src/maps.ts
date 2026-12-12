// The four boards. Coordinates are tile cells on a 20 x 11 grid; routes run through cell centres.

export const T = 24;
export const COLS = 20;
export const ROWS = 11;

export type Pt = [number, number];
export type Theme = 'floor' | 'warehouse' | 'yard' | 'mall';
export type BossKind = 'wine' | 'grease' | 'mud' | 'queen';

export interface RouteDef {
  pts: Pt[];
  /** Speed multiplier per segment (between pts[i] and pts[i + 1]). */
  speed?: number[];
  flying?: boolean;
}

export interface PadDef {
  x: number;
  y: number;
  kind?: 'girder' | 'fountain' | 'table';
}

export interface Decor {
  kind: string;
  x: number;
  y: number;
  seed?: number;
}

export interface MapDef {
  id: number;
  name: string;
  short: string;
  blurb: string;
  theme: Theme;
  boss: BossKind;
  startSuds: number;
  routes: Record<string, RouteDef>;
  /** Routes ground enemies may take; the game picks one per spawn. */
  ground: string[];
  fly: string;
  pads: PadDef[];
  start: Pt;
  goal: Pt;
  captain: Pt;
  /** Washer doors that spill Lint Blobs onto the main route on waves 5, 10 and 15. */
  spills?: { x: number; y: number; route: string; at: number }[];
  junction?: Pt;
  block?: Pt;
  /** No-build ring (Drying Yard clothesline). */
  ring?: { x: number; y: number; r: number };
  pole?: Pt;
  fountain?: Pt;
  decor: Decor[];
  twist: string[];
}

export const MAPS: MapDef[] = [
  {
    id: 0,
    name: 'LAUNDROMAT FLOOR',
    short: 'FLOOR',
    blurb: 'An S-shaped aisle with three hairpins.',
    theme: 'floor',
    boss: 'wine',
    startSuds: 260,
    routes: {
      main: {
        pts: [
          [4, 1],
          [13, 1],
          [13, 4],
          [6, 4],
          [6, 7],
          [13, 7],
          [13, 9],
          [7, 9],
        ],
      },
      fly: {
        flying: true,
        pts: [
          [4, 1],
          [12, 1.6],
          [7, 4],
          [7, 6.4],
          [12.4, 7.4],
          [12.4, 8.6],
          [7, 9],
        ],
      },
    },
    ground: ['main'],
    fly: 'fly',
    pads: [
      { x: 8, y: 2 },
      { x: 11, y: 3 },
      { x: 15, y: 3 },
      { x: 4, y: 5 },
      { x: 9, y: 5 },
      { x: 11, y: 6 },
      { x: 15, y: 8 },
      { x: 10, y: 8 },
      { x: 2, y: 2, kind: 'table' },
      { x: 16, y: 6, kind: 'table' },
    ],
    start: [3, 1],
    goal: [7, 9],
    captain: [5, 9],
    spills: [
      { x: 13, y: 0, route: 'main', at: 9 },
      { x: 4, y: 7, route: 'main', at: 22 },
    ],
    decor: [
      { kind: 'washer', x: 0, y: 0 },
      { kind: 'washer', x: 1, y: 0 },
      { kind: 'dryer', x: 6, y: 0 },
      { kind: 'washer', x: 7, y: 0 },
      { kind: 'washer', x: 8, y: 0 },
      { kind: 'dryer', x: 9, y: 0 },
      { kind: 'washer', x: 10, y: 0 },
      { kind: 'washer', x: 11, y: 0 },
      { kind: 'washer', x: 15, y: 0 },
      { kind: 'dryer', x: 16, y: 0 },
      { kind: 'washer', x: 17, y: 0 },
      { kind: 'washer', x: 18, y: 0 },
      { kind: 'washer', x: 19, y: 0 },
      { kind: 'bench', x: 17, y: 9 },
      { kind: 'cart', x: 1, y: 9 },
      { kind: 'basketPile', x: 18, y: 4 },
      { kind: 'vending', x: 0, y: 4 },
      { kind: 'plant', x: 19, y: 10 },
      { kind: 'plant', x: 0, y: 10 },
    ],
    twist: ['3 hairpins, 8 pads', 'Fold a table for 40 Suds', 'Washers spill Lint Blobs on waves 5/10/15'],
  },
  {
    id: 1,
    name: 'COMMERCIAL WAREHOUSE',
    short: 'WAREHOUSE',
    blurb: 'A conveyor junction splits the line.',
    theme: 'warehouse',
    boss: 'grease',
    startSuds: 300,
    routes: {
      up: {
        pts: [
          [0, 5],
          [3, 5],
          [3, 2],
          [15, 2],
          [15, 5],
          [19, 5],
        ],
        speed: [1, 1.3, 1.3, 1.3, 1],
      },
      down: {
        pts: [
          [0, 5],
          [3, 5],
          [3, 8],
          [15, 8],
          [15, 5],
          [19, 5],
        ],
        speed: [1, 0.8, 0.8, 0.8, 1],
      },
      fly: {
        flying: true,
        pts: [
          [0, 5],
          [4, 3],
          [14, 3],
          [19, 5],
        ],
      },
    },
    ground: ['up', 'down'],
    fly: 'fly',
    pads: [
      { x: 7, y: 4 },
      { x: 11, y: 4 },
      { x: 7, y: 6 },
      { x: 11, y: 6 },
      { x: 6, y: 0, kind: 'girder' },
      { x: 12, y: 0, kind: 'girder' },
      { x: 6, y: 10, kind: 'girder' },
      { x: 12, y: 10, kind: 'girder' },
      { x: 1, y: 3, kind: 'girder' },
      { x: 17, y: 7, kind: 'girder' },
    ],
    start: [0, 5],
    goal: [19, 5],
    captain: [17, 4],
    junction: [3, 5],
    decor: [
      { kind: 'crates', x: 0, y: 0 },
      { kind: 'crates', x: 18, y: 0 },
      { kind: 'forklift', x: 17, y: 9 },
      { kind: 'crates', x: 0, y: 9 },
      { kind: 'barrel', x: 9, y: 0 },
      { kind: 'barrel', x: 9, y: 10 },
      { kind: 'belt', x: 5, y: 5 },
      { kind: 'belt', x: 9, y: 5 },
      { kind: 'belt', x: 13, y: 5 },
      { kind: 'pallet', x: 16, y: 0 },
      { kind: 'pallet', x: 2, y: 10 },
    ],
    twist: ['Upper lane +30% speed, lower -20%', 'Flip the junction switch between waves', 'Girder pads give +1 range'],
  },
  {
    id: 2,
    name: 'OUTDOOR DRYING YARD',
    short: 'YARD',
    blurb: 'A wide loop around the clothesline pole.',
    theme: 'yard',
    boss: 'mud',
    startSuds: 320,
    routes: {
      main: {
        pts: [
          [0, 1],
          [17, 1],
          [17, 9],
          [2, 9],
          [2, 4],
          [6, 4],
          [6, 6],
        ],
      },
      fly: {
        flying: true,
        pts: [
          [0, 1],
          [10, 1.2],
          [16, 2],
          [10, 4],
          [6, 6],
        ],
      },
    },
    ground: ['main'],
    fly: 'fly',
    pads: [
      { x: 5, y: 2 },
      { x: 9, y: 3 },
      { x: 15, y: 3 },
      { x: 15, y: 7 },
      { x: 9, y: 7 },
      { x: 4, y: 7 },
      { x: 19, y: 5 },
      { x: 0, y: 6 },
      { x: 4, y: 5 },
    ],
    start: [0, 1],
    goal: [6, 6],
    captain: [7, 7],
    ring: { x: 11, y: 5.5, r: 2 },
    pole: [11, 5],
    decor: [
      { kind: 'tree', x: 19, y: 0, seed: 3 },
      { kind: 'tree', x: 0, y: 9, seed: 7 },
      { kind: 'bush', x: 19, y: 10, seed: 2 },
      { kind: 'bush', x: 8, y: 10, seed: 5 },
      { kind: 'bush', x: 13, y: 10, seed: 9 },
      { kind: 'basketPile', x: 19, y: 8 },
      { kind: 'flowers', x: 2, y: 0 },
      { kind: 'flowers', x: 12, y: 0 },
      { kind: 'flowers', x: 7, y: 0 },
      { kind: 'puddle', x: 0, y: 4 },
    ],
    twist: ['Sheets fly straight over the loop', 'Weather swaps every 5 waves', 'No building inside the clothesline ring'],
  },
  {
    id: 3,
    name: 'MALL CORRIDOR',
    short: 'MALL',
    blurb: 'A long hall with a fountain shortcut.',
    theme: 'mall',
    boss: 'queen',
    startSuds: 340,
    routes: {
      short: {
        pts: [
          [0, 2],
          [8, 2],
          [8, 8],
          [1, 8],
        ],
      },
      long: {
        pts: [
          [0, 2],
          [17, 2],
          [17, 8],
          [1, 8],
        ],
      },
      fly: {
        flying: true,
        pts: [
          [0, 2],
          [5, 3],
          [8, 6],
          [4, 8],
          [1, 8],
        ],
      },
    },
    ground: ['short', 'long'],
    fly: 'fly',
    pads: [
      { x: 4, y: 4 },
      { x: 6, y: 6 },
      { x: 10, y: 5, kind: 'fountain' },
      { x: 14, y: 3 },
      { x: 15, y: 6 },
      { x: 19, y: 5 },
      { x: 4, y: 10 },
      { x: 13, y: 10 },
    ],
    start: [0, 2],
    goal: [1, 8],
    captain: [3, 7],
    block: [8, 3],
    fountain: [12, 5],
    decor: [
      { kind: 'store', x: 1, y: 0, seed: 0 },
      { kind: 'store', x: 5, y: 0, seed: 1 },
      { kind: 'store', x: 9, y: 0, seed: 2 },
      { kind: 'store', x: 13, y: 0, seed: 3 },
      { kind: 'escalator', x: 18, y: 0 },
      { kind: 'planter', x: 2, y: 5 },
      { kind: 'planter', x: 17, y: 10 },
      { kind: 'bench', x: 8, y: 10 },
      { kind: 'kiosk', x: 15, y: 4 },
      { kind: 'planter', x: 10, y: 10 },
    ],
    twist: ['Block the fountain shortcut for 100 Suds', 'Fountain pad adds a free Softener puddle', 'Flash Sale waves: 2x Suds, +50% shoppers'],
  },
];

/** Every cell a ground route passes through. */
export function pathCells(m: MapDef): Set<string> {
  const s = new Set<string>();
  for (const k of m.ground) {
    const pts = m.routes[k].pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i],
        [x1, y1] = pts[i + 1];
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let j = 0; j <= n; j++) s.add(`${Math.round(x0 + ((x1 - x0) * j) / n)},${Math.round(y0 + ((y1 - y0) * j) / n)}`);
    }
  }
  return s;
}
