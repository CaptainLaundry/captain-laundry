// World layout. Overworld maps are 16x11 tiles; dungeon rooms list only their 12x7
// interior and get walls and doors from the frame.
import type { Track } from './audio';
import type { Dir } from './hero';
import type { ItemId } from './items';

export type EnemyType = 'lobber' | 'brute' | 'moth' | 'skeleton' | 'wizard' | 'mimic';
export type RoomKind = 'over' | 'dun' | 'cave' | 'house';

export interface Warp {
  room: string;
  x: number;
  y: number;
  dir: Dir;
}

/** Dungeon door spec: 'open' | 'wall' | 'exit' | 'locked:flag' | 'boss:flag' | 'shut:flag' */
export type DoorSpec = string;

export interface Prop {
  art: string;
  x: number;
  y: number;
  /** Sort line; defaults to the bottom of the image. */
  sy?: number;
}

export interface Npc {
  art: 'granny' | 'sage' | 'shopkeeper' | 'kid';
  x: number;
  y: number;
  talk: string[][];
  /** Item handed over on the first talk, with its flag. */
  give?: { item: ItemId | 'quarters'; flag: string; amount?: number };
  /** Text once the gift has been given. */
  after?: string[][];
}

export interface ShopItem {
  item: ItemId;
  price: number;
  x: number;
}

export interface RoomDef {
  id: string;
  kind: RoomKind;
  area: string;
  music: Track;
  map: string[];
  seed?: number;
  enemies?: [EnemyType, number, number][];
  warps?: Record<string, Warp>;
  props?: Prop[];
  signs?: Record<string, string[][]>;
  npc?: Npc;
  shop?: ShopItem[];
  groundSub?: Record<string, string>;
  doors?: { n: DoorSpec; s: DoorSpec; e: DoorSpec; w: DoorSpec };
  exitWarp?: Warp;
  chest?: { x: number; y: number; item: ItemId; flag: string; amount?: number };
  clearKey?: string;
  /** Push-block puzzle: 'any' opens on the first push, 'switch' when a block rests on every switch. */
  puzzle?: { kind: 'any' | 'switch'; flag: string };
  orbFlag?: string;
  boss?: 'dragon' | 'king';
  bossFlag?: string;
  theme?: 'lair' | 'keep' | 'cave' | 'house';
  dungeon?: 1 | 2;
  checkpoint?: Warp;
  /** Item pedestal in caves. */
  pedestal?: { item: ItemId; flag: string };
}

const OW = (x: number, y: number) => `ow:${x},${y}`;

const CAVE_MAP = [
  'XXXXXXXXXXXXXXXX',
  'XXXXXXXXXXXXXXXX',
  'XX............XX',
  'XX...f.NN.f...XX',
  'XX............XX',
  'XX............XX',
  'XX............XX',
  'XX............XX',
  'XX............XX',
  'XXXXXXXEEXXXXXXX',
  'XXXXXXXEEXXXXXXX',
];

const SUDSVILLE_START: Warp = { room: OW(1, 2), x: 7.5, y: 9.6, dir: 'up' };

export const ROOMS: Record<string, RoomDef> = {};
const add = (r: RoomDef) => (ROOMS[r.id] = r);

// ---------------------------------------------------------------------------
// Overworld (3x3)
// ---------------------------------------------------------------------------
add({
  id: OW(1, 2),
  kind: 'over',
  area: 'SUDSVILLE',
  music: 'over',
  seed: 3,
  map: [
    'XXXXXXXT,,TTTTTT',
    'XXXXXXXX,,XXXXXT',
    'XXXXXXXX,,XXXXXT',
    'XXXXXXXX,,XXXXXT',
    'XXXXXDXX,,XXDXXT',
    ',,,,,,ccccc,,,,,',
    'TS.F..cWWWc..F.T',
    'T.....cWWWc..N.T',
    'TX.F.Xccccc..~~T',
    'T....B.....B~~~T',
    'TTTTTTTTTTTTTTTT',
  ],
  props: [
    { art: 'laundromat', x: 12, y: 4 },
    { art: 'shop', x: 252, y: 28 },
    { art: 'fountain', x: 168, y: 132 },
    { art: 'line0', x: 32, y: 174 },
  ],
  warps: {
    '5,4': { room: 'house:laundromat', x: 8, y: 8.7, dir: 'up' },
    '12,4': { room: 'house:shop', x: 8, y: 8.7, dir: 'up' },
  },
  signs: {
    '1,6': [['SUDSVILLE', 'Home of the Curbside Laundromat.'], ['Lint Woods: north, then east.', 'Sock Swamp: east of town.']],
    '7,6': [['The fountain bubbles with', 'fresh suds. You feel renewed!']],
    '8,6': [['The fountain bubbles with', 'fresh suds. You feel renewed!']],
    '9,6': [['The fountain bubbles with', 'fresh suds. You feel renewed!']],
  },
  npc: {
    art: 'kid',
    x: 13.5,
    y: 8,
    talk: [["Captain! Granny Gloria's waiting", 'for you inside the laundromat!']],
    give: undefined,
    after: [['The lint storm started up in', "Lint Woods. Don't forget your", 'pod bombs for cracked rocks!']],
  },
});

add({
  id: OW(1, 1),
  kind: 'over',
  area: 'SUDS ROAD',
  music: 'over',
  seed: 11,
  map: [
    'TTTTTTTT,,TTTTTT',
    'T..B....,,....BT',
    'T.RR....,,..R..T',
    'T.......,,.....T',
    'T..B..,,,,,,...T',
    ',,,,,,,,..,,,,,,',
    'T....,,,,,,..B.T',
    'T..R....,,.....T',
    'T.B.....,,..RR.T',
    'TB......,,....BT',
    'TTTTTTTT,,TTTTTT',
  ],
  enemies: [
    ['lobber', 4, 3],
    ['lobber', 12, 7],
    ['lobber', 11, 3],
  ],
});

add({
  id: OW(2, 1),
  kind: 'over',
  area: 'LINT WOODS',
  music: 'over',
  seed: 21,
  map: [
    'TTTTTTTT,,TTTTTT',
    'TT.T....,,..TTTT',
    'T..T....,,XXXXTT',
    'T.......,,XDDXTT',
    'T..T....,,,,,..T',
    ',,,,,,,,,,..T..T',
    'T..T....,,..T..T',
    'T.....T.,,.....T',
    'T.T.....,,..T..T',
    'TT..T...,,...TTT',
    'TTTTTTTT,,TTTTTT',
  ],
  props: [{ art: 'vent', x: 238, y: 44 }],
  warps: {
    '11,3': { room: 'd1:1,3', x: 8, y: 8.8, dir: 'up' },
    '12,3': { room: 'd1:1,3', x: 8, y: 8.8, dir: 'up' },
  },
  enemies: [
    ['brute', 4, 7],
    ['brute', 11, 8],
    ['moth', 6, 3],
    ['moth', 13, 5],
  ],
});

add({
  id: OW(2, 2),
  kind: 'over',
  area: 'SOCK SWAMP',
  music: 'over',
  seed: 31,
  map: [
    'TTTTTTTT,,TTRRRT',
    'T~~.....,,..RkRT',
    'T~~~..B.,,.....T',
    'T.~~~...,,..~~.T',
    'T..~~...,,.~~~.T',
    ',,,,,,,,,,..~~.T',
    'T..B....~~....BT',
    'T.~~...~~~~...BT',
    'T~~~~...~~..B..T',
    'T~~~~~.....~~~.T',
    'TTTTTTTTTTTTTTTT',
  ],
  props: [{ art: 'cave', x: 13 * 24 + 12 - 28, y: 2 * 24 - 40, sy: 30 }],
  warps: { '13,1': { room: 'cave:wand', x: 8, y: 8.7, dir: 'up' } },
  enemies: [
    ['lobber', 5, 3],
    ['lobber', 11, 7],
    ['moth', 6, 8],
    ['lobber', 5, 6],
  ],
});

add({
  id: OW(0, 2),
  kind: 'over',
  area: 'LINE FIELD',
  music: 'over',
  seed: 41,
  map: [
    'TTTTTTTT,,TTTTTT',
    'T.......,,.....T',
    'T.!B....,,..F..T',
    'T.BB.F..,,.....T',
    'T...S...,,..F..T',
    'T....,,,,,,,,,,,',
    'T..F...........T',
    'T.....F....F...T',
    'T.X..X...X..X..T',
    'T....F.........T',
    'TTTTTTTTTTTTTTTT',
  ],
  props: [
    { art: 'line1', x: 48, y: 174 },
    { art: 'line2', x: 216, y: 174 },
  ],
  warps: { '2,2': { room: 'cave:heart', x: 8, y: 8.7, dir: 'up' } },
  signs: { '4,4': [['Some bushes hide more', 'than leaves...']] },
  enemies: [
    ['lobber', 11, 2],
    ['lobber', 6, 6],
    ['brute', 12, 6],
  ],
});

add({
  id: OW(0, 1),
  kind: 'over',
  area: 'PINE RINSE',
  music: 'over',
  seed: 51,
  map: [
    'TRRRRRTT,,TTTTTT',
    'TRXDXRT.,,..T..T',
    'T......,,,.....T',
    'T.T..T..,,..T..T',
    'T.......,,.....T',
    'T..T....,,,,,,,,',
    'T.....T.,,..T..T',
    'T.T.....,,.....T',
    'T....T..,,..T..T',
    'TT......,,....TT',
    'TTTTTTTT,,TTTTTT',
  ],
  props: [{ art: 'cave', x: 3 * 24 + 12 - 28, y: 2 * 24 - 40, sy: 49 }],
  warps: { '3,1': { room: 'cave:hint', x: 8, y: 8.7, dir: 'up' } },
  enemies: [
    ['brute', 4, 4],
    ['brute', 12, 4],
    ['brute', 5, 7],
  ],
});

add({
  id: OW(0, 0),
  kind: 'over',
  area: 'SPIN PEAKS',
  music: 'over',
  seed: 61,
  groundSub: { '.': ',', X: ',', D: ',', k: ',' },
  map: [
    'RXXXXXXRRRRRRRRR',
    'RXXXXXXR...R..RR',
    'RXXDDXX....R...R',
    'R..kk.S........R',
    'R.R....R....R..R',
    'R....R.........,',
    'R..R.....R...R.R',
    'RR.....R.......R',
    'R...R.......R..R',
    'RR......,,...RRR',
    'RRRRRRRR,,RRRRRR',
  ],
  props: [{ art: 'gate', x: 31, y: 16 }],
  warps: {
    '3,2': { room: 'd2:1,3', x: 8, y: 8.8, dir: 'up' },
    '4,2': { room: 'd2:1,3', x: 8, y: 8.8, dir: 'up' },
  },
  signs: { '6,3': [['SPIN CYCLE KEEP', 'Rubble jams the gate.'], ['Those rocks look cracked.', 'Something explosive, maybe?']] },
  enemies: [
    ['brute', 9, 4],
    ['brute', 10, 7],
    ['lobber', 5, 6],
    ['lobber', 13, 3],
  ],
});

add({
  id: OW(1, 0),
  kind: 'over',
  area: 'SOAP FALLS',
  music: 'over',
  seed: 71,
  map: [
    'TTTT~~~~~~~~TTTT',
    'T...~~~~~~~~...T',
    'T..F.~~~~~~.F..T',
    'T.....~~~~.....T',
    'T.B..........B.T',
    ',,,,,,,,,,,,,,,,',
    'T...S....,.....T',
    'T.F....,,,...F.T',
    'T..B...,,,..B..T',
    'T.......,,.....T',
    'TTTTTTTT,,TTTTTT',
  ],
  signs: { '4,6': [['SOAP FALLS', 'West: Spin Peaks.', 'East: The Spring.']] },
  enemies: [
    ['moth', 5, 7],
    ['moth', 11, 3],
    ['lobber', 12, 7],
    ['lobber', 3, 3],
  ],
});

add({
  id: OW(2, 0),
  kind: 'over',
  area: 'THE SPRING',
  music: 'over',
  seed: 81,
  groundSub: { '.': ',', h: '~' },
  map: [
    'RRRRRRRRRRRRRRRR',
    'RR....hhhh....RR',
    'R....hhhhhh....R',
    'R.....hhhh.....R',
    'R..R........R..R',
    ',.........R....R',
    'R...R..........R',
    'R.......R...R..R',
    'R..R...........R',
    'RR......,,...RRR',
    'RRRRRRRR,,RRRRRR',
  ],
  enemies: [
    ['lobber', 12, 8],
    ['lobber', 3, 6],
    ['wizard', 9, 7],
  ],
});

// ---------------------------------------------------------------------------
// Houses and caves
// ---------------------------------------------------------------------------
add({
  id: 'house:laundromat',
  kind: 'house',
  theme: 'house',
  area: 'LAUNDROMAT',
  music: 'house',
  map: [
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXX',
    'XX............XX',
    'XX.....NN.....XX',
    'XX............XX',
    'XX............XX',
    'XX............XX',
    'XX............XX',
    'XXXXXXXEEXXXXXXX',
    'XXXXXXXEEXXXXXXX',
  ],
  exitWarp: { room: OW(1, 2), x: 5.5, y: 5.7, dir: 'down' },
  npc: {
    art: 'granny',
    x: 8,
    y: 5,
    talk: [
      ['Captain! The Spin Cycle King', 'has whipped up a lint storm!'],
      ["Out there, alone? Not on my", 'watch. Take this, dear.'],
    ],
    give: { item: 'blade', flag: 'got-blade' },
    after: [
      ['Two Fresh Crystals can calm the', 'storm. One is in the Lint Lair,'],
      ['in Lint Woods north-east of here.', 'The other sits in the Keep on', 'Spin Peaks, far to the north-west.'],
    ],
  },
});

add({
  id: 'house:shop',
  kind: 'house',
  theme: 'house',
  area: 'THE SHOP',
  music: 'house',
  map: CAVE_MAP.map((r, i) => (i === 3 ? 'XX.....NN.....XX' : r)),
  exitWarp: { room: OW(1, 2), x: 12.5, y: 5.7, dir: 'down' },
  npc: {
    art: 'shopkeeper',
    x: 8,
    y: 4,
    talk: [['Welcome! Step on whatever', 'you want to buy.']],
  },
  shop: [
    { item: 'shield', price: 30, x: 4 },
    { item: 'pod', price: 20, x: 6.67 },
    { item: 'softener', price: 40, x: 9.33 },
    { item: 'spray', price: 60, x: 12 },
  ],
});

add({
  id: 'cave:heart',
  kind: 'cave',
  theme: 'cave',
  area: 'BUSH CAVE',
  music: 'house',
  map: CAVE_MAP,
  exitWarp: { room: OW(0, 2), x: 2.5, y: 3.7, dir: 'down' },
  npc: { art: 'sage', x: 8, y: 4, talk: [['You found my hiding spot!', 'A brave heart needs room. Take it.']], after: [['Grow strong, Captain.']] },
  pedestal: { item: 'heartbig', flag: 'cave-heart' },
});

add({
  id: 'cave:wand',
  kind: 'cave',
  theme: 'cave',
  area: 'SWAMP CAVE',
  music: 'house',
  map: CAVE_MAP,
  exitWarp: { room: OW(2, 2), x: 13.5, y: 2.7, dir: 'down' },
  npc: {
    art: 'sage',
    x: 8,
    y: 4,
    talk: [['Ah, a fellow fan of the rinse.', 'The WASH WAND is yours.'], ['At full health it fires suds!']],
    after: [['Keep your hearts full and', 'the suds will fly.']],
  },
  pedestal: { item: 'wand', flag: 'cave-wand' },
});

add({
  id: 'cave:hint',
  kind: 'cave',
  theme: 'cave',
  area: 'PINE CAVE',
  music: 'house',
  map: CAVE_MAP,
  exitWarp: { room: OW(0, 1), x: 3.5, y: 2.7, dir: 'down' },
  npc: {
    art: 'kid',
    x: 8,
    y: 4,
    talk: [['I found these in a dryer!', 'Spend them at the Quarter Shop.']],
    give: { item: 'quarters', flag: 'cave-hint', amount: 25 },
    after: [['Rumor has it a cracked rock', 'in Sock Swamp hides a cave.'], ['And a bush in Line Fields', 'hides a secret stair!']],
  },
});

// ---------------------------------------------------------------------------
// Dungeon 1: Lint Lair
// ---------------------------------------------------------------------------
const D1_EXIT: Warp = { room: OW(2, 1), x: 12, y: 4.8, dir: 'down' };
const d1 = (x: number, y: number, r: Partial<RoomDef> & { interior: string[] }) =>
  add({
    id: `d1:${x},${y}`,
    kind: 'dun',
    theme: 'lair',
    dungeon: 1,
    area: 'LINT LAIR',
    music: 'dungeon',
    checkpoint: { room: 'd1:1,3', x: 8, y: 8.8, dir: 'up' },
    doors: { n: 'wall', s: 'wall', e: 'wall', w: 'wall' },
    ...r,
    ...{ map: r.interior },
  });

d1(1, 3, {
  doors: { n: 'open', s: 'exit', e: 'wall', w: 'wall' },
  exitWarp: D1_EXIT,
  interior: ['u..........u', '............', '..f......f..', '............', '..f......f..', '............', 'u..........u'],
  enemies: [
    ['moth', 5, 4],
    ['moth', 10, 5],
  ],
});
d1(1, 2, {
  doors: { n: 'locked:d1a', s: 'open', e: 'open', w: 'open' },
  interior: ['u....LL....u', '............', '..q......q..', '............', '..q......q..', '.L........L.', 'u..........u'],
  enemies: [
    ['skeleton', 5, 4],
    ['skeleton', 10, 6],
  ],
});
d1(0, 2, {
  doors: { n: 'wall', s: 'wall', e: 'open', w: 'wall' },
  interior: ['u..........u', '.C..........', '....q..q....', '............', '....q..q....', '............', 'u..........u'],
  chest: { x: 3, y: 3, item: 'pod', flag: 'd1-pods', amount: 4 },
  clearKey: 'd1-key1',
  enemies: [
    ['skeleton', 7, 4],
    ['skeleton', 10, 6],
    ['skeleton', 4, 7],
    ['moth', 9, 3],
  ],
});
d1(2, 2, {
  doors: { n: 'shut:d1-blocks', s: 'wall', e: 'wall', w: 'open' },
  interior: ['u..........u', '............', '.qqqqbqqqqq.', '............', '..u......u..', '............', 'u..........u'],
  puzzle: { kind: 'any', flag: 'd1-blocks' },
  enemies: [
    ['skeleton', 5, 7],
    ['skeleton', 10, 7],
  ],
});
d1(2, 1, {
  doors: { n: 'wall', s: 'open', e: 'wall', w: 'wall' },
  interior: ['u..........u', '............', '.....C......', '............', '..L......L..', '............', 'u..........u'],
  chest: { x: 7, y: 4, item: 'frisbee', flag: 'd1-frisbee' },
  enemies: [
    ['moth', 4, 3],
    ['moth', 11, 4],
    ['moth', 8, 7],
  ],
});
d1(1, 1, {
  doors: { n: 'shut:d1-orb', s: 'locked:d1a', e: 'wall', w: 'wall' },
  interior: ['............', '..o.........', 'pppppggppppp', 'pppppggppppp', '............', '.f........f.', '............'],
  orbFlag: 'd1-orb',
  enemies: [
    ['moth', 5, 3],
    ['moth', 11, 7],
  ],
});
d1(1, 0, {
  music: 'boss',
  doors: { n: 'wall', s: 'shut:d1-orb', e: 'wall', w: 'wall' },
  interior: ['............', '............', '............', '............', '............', 'u..........u', '............'],
  boss: 'dragon',
  bossFlag: 'd1-boss',
});

// ---------------------------------------------------------------------------
// Dungeon 2: Spin Cycle Keep
// ---------------------------------------------------------------------------
const D2_EXIT: Warp = { room: OW(0, 0), x: 4, y: 3.8, dir: 'down' };
const d2 = (x: number, y: number, r: Partial<RoomDef> & { interior: string[] }) =>
  add({
    id: `d2:${x},${y}`,
    kind: 'dun',
    theme: 'keep',
    dungeon: 2,
    area: 'SPIN KEEP',
    music: 'dungeon',
    checkpoint: { room: 'd2:1,3', x: 8, y: 8.8, dir: 'up' },
    doors: { n: 'wall', s: 'wall', e: 'wall', w: 'wall' },
    ...r,
    ...{ map: r.interior },
  });

d2(1, 3, {
  doors: { n: 'open', s: 'exit', e: 'open', w: 'wall' },
  exitWarp: D2_EXIT,
  interior: ['u..........u', '............', '..f......f..', '............', '..f......f..', '............', 'u..........u'],
  enemies: [
    ['skeleton', 5, 4],
    ['skeleton', 10, 4],
  ],
});
d2(2, 3, {
  doors: { n: 'wall', s: 'wall', e: 'wall', w: 'open' },
  interior: ['u..........u', '............', '...q....q...', '............', '...q....q...', '............', 'u..........u'],
  clearKey: 'd2-key1',
  enemies: [
    ['mimic', 7, 4],
    ['mimic', 10, 7],
    ['skeleton', 11, 3],
  ],
});
d2(1, 2, {
  doors: { n: 'locked:d2a', s: 'open', e: 'wall', w: 'open' },
  interior: ['u....LL....u', '............', '..q......q..', '............', '..q......q..', '.L........L.', 'u..........u'],
  enemies: [
    ['wizard', 5, 4],
    ['wizard', 10, 6],
  ],
});
d2(0, 2, {
  doors: { n: 'shut:d2-switch', s: 'wall', e: 'open', w: 'wall' },
  interior: ['u..........u', '............', '...b..q.....', '......q.....', '..q.....s...', '............', 'u..........u'],
  puzzle: { kind: 'switch', flag: 'd2-switch' },
  enemies: [['skeleton', 10, 7]],
});
d2(0, 1, {
  doors: { n: 'wall', s: 'open', e: 'wall', w: 'wall' },
  interior: ['u..........u', '............', '.....C......', '............', '..L......L..', '............', 'u..........u'],
  chest: { x: 7, y: 4, item: 'line', flag: 'd2-line' },
  enemies: [
    ['wizard', 4, 6],
    ['moth', 11, 4],
    ['moth', 8, 7],
  ],
});
d2(1, 1, {
  doors: { n: 'boss:d2b', s: 'locked:d2a', e: 'wall', w: 'wall' },
  interior: ['..P.........', '........C...', 'pppppppppppp', 'pppppppppppp', 'pppppppppppp', '............', '.........P..'],
  chest: { x: 10, y: 3, item: 'key', flag: 'd2-key2' },
  enemies: [
    ['moth', 5, 7],
    ['moth', 11, 3],
  ],
});
d2(1, 0, {
  music: 'boss',
  doors: { n: 'wall', s: 'boss:d2b', e: 'wall', w: 'wall' },
  interior: ['u..........u', '............', '............', '............', '............', '............', 'u..........u'],
  boss: 'king',
  bossFlag: 'd2-boss',
});

/** Expand dungeon interiors into full 16x11 maps with walls and door gaps. */
for (const r of Object.values(ROOMS)) {
  if (r.kind !== 'dun') continue;
  const inner = r.map;
  const full: string[] = [];
  for (let y = 0; y < 11; y++) {
    let row = '';
    for (let x = 0; x < 16; x++) {
      if (x >= 2 && x < 14 && y >= 2 && y < 9) row += inner[y - 2][x - 2];
      else row += '#';
    }
    full.push(row);
  }
  r.map = full;
}

for (const r of Object.values(ROOMS)) {
  if (r.map.length !== 11 || r.map.some((row) => row.length !== 16)) throw new Error('bad map ' + r.id);
}

export const START = SUDSVILLE_START;
export const roomAt = (id: string) => ROOMS[id];

export function neighbor(id: string, dir: Dir): string | null {
  const m = /^(ow|d1|d2):(\d+),(\d+)$/.exec(id);
  if (!m) return null;
  const x = +m[2] + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
  const y = +m[3] + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
  const n = `${m[1]}:${x},${y}`;
  return ROOMS[n] ? n : null;
}

export function gridPos(id: string): { x: number; y: number; cols: number; rows: number } | null {
  const m = /^(ow|d1|d2):(\d+),(\d+)$/.exec(id);
  if (!m) return null;
  return { x: +m[2], y: +m[3], cols: 3, rows: m[1] === 'ow' ? 3 : 4 };
}
