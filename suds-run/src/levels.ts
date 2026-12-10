// Level layouts, built with a tiny builder so each level reads top to bottom as a route.
// Coordinates are in 16px tiles; row 0 is the top of the screen and rows 13-14 are the floor.
import type { Track } from './audio';
import type { ThemeId } from './art';

export const ROWS = 15;
export const FLOOR = 13;

export type Content = 'coin' | 'power' | 'charge' | 'life' | 'multi';
export type EnemyKind = 'sock' | 'pin' | 'bunny' | 'hamper' | 'sheet' | 'chutePin';
export type BossKind = 'golem' | 'iron';

export interface EnemySpawn {
  kind: EnemyKind;
  tx: number;
  /** Row the enemy stands on (its feet touch the top of this row). */
  floor: number;
}
export interface ChuteDef {
  tx: number;
  /** Top row of the chute. */
  ty: number;
  /** Where pressing down on this chute leads: another chute (index) or a drop point. */
  to?: { chute: number } | { tx: number; ty: number };
  pin?: boolean;
}
export interface MoverDef {
  tx: number;
  ty: number;
  w: number;
  axis: 'x' | 'y';
  /** Travel distance in tiles (positive = right/down first). */
  range: number;
  speed: number;
}
export interface Area {
  x0: number;
  x1: number;
  theme: ThemeId;
}
export interface LevelDef {
  id: string;
  name: string;
  world: number;
  theme: ThemeId;
  music: Track;
  time: number;
  w: number;
  grid: string[][];
  contents: Map<string, Content>;
  enemies: EnemySpawn[];
  coins: { tx: number; ty: number }[];
  chutes: ChuteDef[];
  movers: MoverDef[];
  vents: { tx: number; phase: number }[];
  areas: Area[];
  start: { tx: number; ty: number };
  checkpoint: number | null;
  goal: number | null;
  boss: { kind: BossKind; arena: number } | null;
}

class LB {
  grid: string[][];
  contents = new Map<string, Content>();
  enemies: EnemySpawn[] = [];
  coins: { tx: number; ty: number }[] = [];
  chutes: ChuteDef[] = [];
  movers: MoverDef[] = [];
  vents: { tx: number; phase: number }[] = [];
  areas: Area[] = [];
  start = { tx: 3, ty: FLOOR };
  checkpoint: number | null = null;
  goal: number | null = null;
  boss: { kind: BossKind; arena: number } | null = null;

  constructor(public w: number) {
    this.grid = Array.from({ length: ROWS }, () => new Array(w).fill('.'));
  }
  set(x: number, y: number, c: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < ROWS) this.grid[y][x] = c;
  }
  fill(x0: number, y0: number, x1: number, y1: number, c: string) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
  ground(x0: number, x1: number, top = FLOOR) {
    this.fill(x0, top, x1, ROWS - 1, 'G');
  }
  /** Suds pit: a deadly vat of boiling suds in the floor. */
  suds(x0: number, x1: number) {
    this.fill(x0, FLOOR, x1, FLOOR, '.');
    this.fill(x0, FLOOR + 1, x1, ROWS - 1, 'L');
  }
  /**
   * A row of things starting at (x, y):
   * ? coin box, p power box, 1 extra-life box, B towel block, m multi-coin towel block,
   * s Static Charge towel block, H hard block, - shelf, o quarter, space = skip.
   */
  row(x: number, y: number, s: string) {
    [...s].forEach((ch, i) => {
      const tx = x + i;
      const key = `${tx},${y}`;
      switch (ch) {
        case '?':
          this.set(tx, y, 'Q');
          this.contents.set(key, 'coin');
          break;
        case 'p':
          this.set(tx, y, 'Q');
          this.contents.set(key, 'power');
          break;
        case '1':
          this.set(tx, y, 'Q');
          this.contents.set(key, 'life');
          break;
        case 'B':
          this.set(tx, y, 'B');
          break;
        case 'm':
          this.set(tx, y, 'B');
          this.contents.set(key, 'multi');
          break;
        case 's':
          this.set(tx, y, 'B');
          this.contents.set(key, 'charge');
          break;
        case 'H':
          this.set(tx, y, 'H');
          break;
        case '-':
          this.set(tx, y, '-');
          break;
        case 'o':
          this.coins.push({ tx, ty: y });
          break;
      }
    });
  }
  coinRow(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) this.coins.push({ tx: x + i, ty: y });
  }
  /** Staircase of hard blocks; dir 1 climbs to the right, -1 descends. */
  stairs(x: number, n: number, dir: 1 | -1, base = FLOOR - 1) {
    for (let i = 0; i < n; i++) {
      const h = dir > 0 ? i + 1 : n - i;
      this.fill(x + i, base - h + 1, x + i, base, 'H');
    }
  }
  /** Laundry chute standing on the floor (or on `base`), `h` tiles tall. Returns its index. */
  chute(x: number, h: number, o: { to?: ChuteDef['to']; pin?: boolean; base?: number } = {}) {
    const base = o.base ?? FLOOR - 1;
    const ty = base - h + 1;
    this.fill(x, ty, x + 1, base, 'C');
    this.chutes.push({ tx: x, ty, to: o.to, pin: o.pin });
    return this.chutes.length - 1;
  }
  enemy(kind: EnemyKind, tx: number, floor = FLOOR) {
    this.enemies.push({ kind, tx, floor });
  }
  mover(tx: number, ty: number, w: number, axis: 'x' | 'y', range: number, speed = 40) {
    this.movers.push({ tx, ty, w, axis, range, speed });
  }
  vent(tx: number, phase = 0) {
    this.vents.push({ tx, phase });
  }
  area(x0: number, x1: number, theme: ThemeId) {
    this.areas.push({ x0, x1, theme });
  }
  /** Walled bonus room: floor, ceiling, coins and an exit chute leading to `exitTo`. */
  bonusRoom(x0: number, w: number, exitTo: number) {
    const x1 = x0 + w - 1;
    this.fill(x0, 0, x0, ROWS - 1, 'H');
    this.fill(x1, 0, x1, ROWS - 1, 'H');
    this.ground(x0, x1);
    this.fill(x0 + 1, 1, x1 - 1, 1, 'B');
    const mid = x0 + 3;
    for (let i = 0; i < w - 8; i++) this.fill(mid + i, 10, mid + i, 12, 'B');
    this.coinRow(mid, 6, w - 8);
    this.coinRow(mid, 8, w - 8);
    this.coinRow(mid, 9, w - 8);
    this.chute(x1 - 3, 2, { to: { chute: exitTo } });
    return { tx: x0 + 2, ty: 2 };
  }
  build(meta: Pick<LevelDef, 'id' | 'name' | 'world' | 'theme' | 'music' | 'time'>): LevelDef {
    if (!this.areas.length) this.areas.push({ x0: 0, x1: this.w - 1, theme: meta.theme });
    return {
      ...meta,
      w: this.w,
      grid: this.grid,
      contents: this.contents,
      enemies: this.enemies,
      coins: this.coins,
      chutes: this.chutes,
      movers: this.movers,
      vents: this.vents,
      areas: this.areas,
      start: this.start,
      checkpoint: this.checkpoint,
      goal: this.goal,
      boss: this.boss,
    };
  }
}

// ---------------------------------------------------------------------------
// World 1: Suds City
// ---------------------------------------------------------------------------
function level11(): LevelDef {
  const b = new LB(232);
  b.area(0, 211, 'mat');
  b.area(212, 231, 'cellar');
  b.ground(0, 68);
  b.row(15, 9, '?');
  b.row(19, 9, 'B?BpB');
  b.row(21, 5, '?');
  b.enemy('sock', 22);
  b.chute(27, 2);
  b.chute(36, 3);
  b.enemy('sock', 40);
  const enter = b.chute(45, 4);
  b.enemy('sock', 50);
  b.enemy('sock', 52);
  b.chute(56, 4);
  b.row(62, 9, 'o o o');
  b.ground(71, 86);
  b.row(76, 9, 'BpB');
  b.row(79, 5, 'BBBBBBBB');
  b.enemy('sock', 82, 5);
  b.enemy('sock', 84, 5);
  b.ground(90, 150);
  b.row(90, 5, 'BBB?');
  b.row(93, 9, 'm');
  b.enemy('sock', 97);
  b.enemy('sock', 99);
  b.checkpoint = 102;
  b.row(100, 9, 'Bs');
  b.row(106, 9, '?');
  b.row(109, 9, '?');
  b.row(109, 5, 'p');
  b.row(112, 9, '?');
  b.enemy('hamper', 108);
  b.enemy('sock', 115);
  b.enemy('sock', 117);
  b.row(118, 9, 'B');
  b.row(121, 5, 'BBB');
  b.row(126, 5, 'B??B');
  b.row(127, 9, 'BB');
  b.enemy('sock', 125);
  b.enemy('sock', 127);
  b.stairs(132, 4, 1);
  b.stairs(138, 4, -1);
  b.stairs(145, 4, 1);
  b.fill(149, FLOOR - 4, 150, FLOOR - 1, 'H');
  b.ground(153, 211);
  b.stairs(153, 4, -1);
  const exit = b.chute(163, 2);
  b.enemy('sock', 168);
  b.enemy('sock', 170);
  b.row(166, 9, 'BB?B');
  b.chute(176, 2);
  b.stairs(179, 8, 1);
  b.fill(187, FLOOR - 8, 187, FLOOR - 1, 'H');
  b.goal = 196;
  const drop = b.bonusRoom(212, 20, exit);
  b.chutes[enter].to = drop;
  return b.build({ id: '1-1', name: 'LAUNDROMAT FLOOR', world: 1, theme: 'mat', music: 'field', time: 400 });
}

function level12(): LevelDef {
  const b = new LB(212);
  b.ground(0, 79);
  b.fill(0, 0, 0, FLOOR - 1, 'H');
  b.fill(6, 1, 150, 1, 'B');
  b.row(10, 9, '?p???');
  b.enemy('sock', 16);
  b.enemy('sock', 18);
  b.stairs(20, 3, 1);
  b.fill(23, FLOOR - 3, 23, FLOOR - 1, 'H');
  b.enemy('hamper', 30);
  b.row(28, 7, 'B   B');
  b.fill(29, 5, 31, 5, 'B');
  b.row(29, 9, 'BmB');
  b.fill(36, FLOOR - 4, 37, FLOOR - 1, 'B');
  b.row(36, 7, 'oo');
  b.fill(40, 7, 41, FLOOR - 1, 'B');
  b.row(40, 5, 'oo');
  b.fill(44, FLOOR - 2, 47, FLOOR - 1, 'B');
  b.enemy('sock', 50);
  b.enemy('sock', 52);
  b.row(52, 9, 'BBsBB');
  b.row(52, 5, 'oooo');
  b.enemy('bunny', 60);
  b.fill(62, 2, 63, 8, 'B');
  b.row(64, 6, 'BBBB');
  b.row(62, 9, '  o o');
  b.enemy('hamper', 68);
  b.enemy('sock', 72);
  b.ground(82, 136);
  b.checkpoint = 86;
  b.row(88, 9, 'B?B');
  b.row(92, 6, 'BBpBB');
  b.enemy('sock', 95, 6);
  b.enemy('bunny', 98);
  b.enemy('sock', 102);
  b.enemy('sock', 104);
  b.chute(108, 3, { pin: true });
  b.chute(114, 4, { pin: true });
  b.row(119, 8, '-----');
  b.coinRow(119, 7, 5);
  b.enemy('hamper', 124);
  b.chute(128, 2);
  b.mover(138, 10, 3, 'y', -5, 34);
  b.mover(144, 6, 3, 'y', 5, 34);
  b.ground(150, 211);
  b.fill(150, FLOOR - 1, 151, FLOOR - 1, 'H');
  b.enemy('sock', 158);
  b.enemy('bunny', 162);
  b.row(156, 9, 'B1B');
  b.stairs(168, 6, 1);
  b.fill(174, FLOOR - 6, 175, FLOOR - 1, 'H');
  b.goal = 184;
  return b.build({ id: '1-2', name: 'LINT BASEMENT', world: 1, theme: 'cellar', music: 'cellar', time: 400 });
}

function level13(): LevelDef {
  const b = new LB(214);
  b.ground(0, 16);
  b.row(8, 9, '?p?');
  b.ground(20, 30, 11);
  b.enemy('sock', 26, 11);
  b.row(22, 7, 'ooo');
  b.ground(34, 42, 12);
  b.row(37, 8, '-  -');
  b.enemy('bunny', 40, 12);
  b.mover(45, 10, 3, 'x', 5, 36);
  b.ground(54, 70, 10);
  b.enemy('sock', 60, 10);
  b.enemy('sock', 62, 10);
  b.row(58, 6, 'BsB');
  b.enemy('sheet', 72);
  b.ground(74, 79, 12);
  b.mover(82, 9, 2, 'y', -4, 30);
  b.ground(87, 104, 11);
  b.checkpoint = 90;
  b.row(93, 7, 'B?B?B');
  b.enemy('hamper', 99, 11);
  b.enemy('sheet', 108);
  b.row(106, 9, '---');
  b.row(106, 8, 'ooo');
  b.row(111, 7, '---');
  b.row(111, 6, 'ooo');
  b.ground(116, 132, 10);
  b.enemy('bunny', 122, 10);
  b.enemy('bunny', 128, 10);
  b.row(120, 6, 'p');
  b.mover(135, 8, 3, 'x', 6, 44);
  b.enemy('sheet', 140);
  b.ground(146, 152, 9);
  b.mover(155, 8, 2, 'y', 4, 34);
  b.ground(160, 213, 12);
  b.enemy('sock', 166, 12);
  b.enemy('sock', 168, 12);
  b.enemy('pin', 172, 12);
  b.stairs(178, 7, 1, 11);
  b.fill(185, 5, 185, 11, 'H');
  b.goal = 194;
  return b.build({ id: '1-3', name: 'SUDSY ROOFTOPS', world: 1, theme: 'roof', music: 'sky', time: 300 });
}

function level14(): LevelDef {
  const b = new LB(134);
  b.ground(0, 133);
  b.fill(0, 0, 133, 2, 'G');
  b.fill(0, 3, 0, FLOOR - 1, 'G');
  b.fill(1, 3, 12, 4, 'G');
  b.row(8, 9, 'p');
  b.suds(14, 15);
  b.fill(16, 10, 18, FLOOR - 1, 'H');
  b.suds(19, 21);
  b.fill(22, 10, 24, FLOOR - 1, 'H');
  b.vent(29, 0);
  b.enemy('pin', 32);
  b.vent(35, 1.2);
  b.suds(38, 47);
  b.mover(39, 10, 3, 'x', 4, 40);
  b.fill(48, 3, 60, 5, 'G');
  b.checkpoint = 50;
  b.row(54, 9, '?p?');
  b.enemy('hamper', 58);
  b.vent(62, 0.5);
  b.suds(65, 66);
  b.fill(67, 11, 68, FLOOR - 1, 'H');
  b.suds(69, 70);
  b.fill(71, 10, 72, FLOOR - 1, 'H');
  b.suds(73, 78);
  b.mover(74, 9, 2, 'y', -3, 30);
  b.fill(79, 8, 80, FLOOR - 1, 'H');
  b.enemy('bunny', 85);
  b.vent(88, 0);
  b.vent(92, 1.5);
  b.enemy('sock', 95);
  b.enemy('sock', 97);
  b.row(99, 9, '?');
  b.fill(100, 3, 133, 4, 'G');
  b.boss = { kind: 'golem', arena: 104 };
  return b.build({ id: '1-4', name: 'DRYER FORTRESS', world: 1, theme: 'fort', music: 'fort', time: 300 });
}

// ---------------------------------------------------------------------------
// World 2: Spin Cycle Heights
// ---------------------------------------------------------------------------
function level21(): LevelDef {
  const b = new LB(240);
  b.area(0, 219, 'park');
  b.area(220, 239, 'cellar');
  b.ground(0, 44);
  b.row(12, 9, 'BpB?B');
  b.enemy('hamper', 18);
  b.enemy('sock', 24);
  b.enemy('sock', 26);
  b.chute(30, 3, { pin: true });
  b.row(36, 8, '-----');
  b.enemy('bunny', 40);
  b.ground(48, 92);
  b.enemy('pin', 54);
  b.row(52, 9, '?B?B?');
  b.row(54, 5, 'm');
  const enter = b.chute(62, 3);
  b.enemy('sock', 68);
  b.enemy('hamper', 72);
  b.enemy('sock', 76);
  b.stairs(80, 4, 1);
  b.fill(84, FLOOR - 4, 84, FLOOR - 1, 'H');
  b.ground(89, 150);
  b.stairs(89, 4, -1);
  b.checkpoint = 100;
  b.enemy('bunny', 104);
  b.enemy('bunny', 108);
  b.row(106, 9, 'BBsBB');
  b.row(106, 5, '-----');
  b.coinRow(106, 4, 5);
  b.chute(116, 2, { pin: true });
  b.chute(122, 4, { pin: true });
  b.enemy('pin', 128);
  b.enemy('hamper', 134);
  b.row(132, 9, 'p');
  b.enemy('sock', 140);
  b.enemy('sock', 142);
  b.enemy('sock', 144);
  b.mover(152, 10, 3, 'x', 5, 44);
  b.ground(163, 219);
  b.enemy('pin', 168);
  const exit = b.chute(172, 2);
  b.enemy('bunny', 178);
  b.stairs(186, 8, 1);
  b.fill(194, FLOOR - 8, 194, FLOOR - 1, 'H');
  b.goal = 203;
  const drop = b.bonusRoom(220, 20, exit);
  b.chutes[enter].to = drop;
  return b.build({ id: '2-1', name: 'CLOTHESLINE PARK', world: 2, theme: 'park', music: 'field', time: 400 });
}

function level22(): LevelDef {
  const b = new LB(206);
  b.ground(0, 206);
  b.fill(0, 0, 206, 2, 'G');
  b.fill(0, 3, 0, FLOOR - 1, 'G');
  b.row(8, 9, '?p?');
  b.fill(14, 3, 30, 6, 'G');
  b.enemy('sock', 18);
  b.enemy('sock', 20);
  b.enemy('bunny', 26);
  b.row(32, 9, 'BBmBB');
  b.suds(38, 42);
  b.mover(38, 10, 2, 'x', 3, 36);
  b.fill(43, 10, 46, FLOOR - 1, 'H');
  b.enemy('pin', 49);
  b.fill(52, 3, 70, 7, 'G');
  b.enemy('hamper', 56);
  b.enemy('sock', 62);
  b.enemy('sock', 64);
  b.row(66, 9, 'B?B');
  b.suds(74, 81);
  b.row(74, 10, '--');
  b.row(78, 9, '--');
  b.coinRow(74, 7, 8);
  b.checkpoint = 84;
  b.row(88, 9, 'BpB');
  b.enemy('bunny', 92);
  b.enemy('bunny', 96);
  b.fill(99, 3, 112, 6, 'G');
  b.enemy('pin', 104);
  b.enemy('pin', 108);
  b.suds(116, 126);
  b.mover(116, 10, 3, 'y', -4, 30);
  b.mover(122, 6, 3, 'y', 4, 30);
  b.chute(130, 3, { pin: true });
  b.enemy('hamper', 136);
  b.row(140, 8, 'BsB');
  b.suds(146, 148);
  b.fill(149, 10, 151, FLOOR - 1, 'H');
  b.suds(152, 154);
  b.enemy('sock', 162);
  b.enemy('bunny', 166);
  b.fill(160, 3, 180, 4, 'G');
  b.stairs(172, 6, 1);
  b.fill(178, FLOOR - 6, 179, FLOOR - 1, 'H');
  b.goal = 188;
  return b.build({ id: '2-2', name: 'DRYER DUCT', world: 2, theme: 'duct', music: 'cellar', time: 400 });
}

function level23(): LevelDef {
  const b = new LB(220);
  b.ground(0, 14);
  b.row(7, 9, '?p?');
  b.mover(17, 10, 3, 'x', 4, 40);
  b.ground(27, 38, 10);
  b.enemy('pin', 32, 10);
  b.enemy('sheet', 40);
  b.ground(42, 48, 12);
  b.mover(51, 7, 2, 'y', 4, 36);
  b.ground(56, 66, 8);
  b.enemy('bunny', 60, 8);
  b.row(58, 4, 'BmB');
  b.enemy('sheet', 70);
  b.mover(69, 9, 3, 'x', 6, 50);
  b.ground(82, 96, 11);
  b.checkpoint = 84;
  b.enemy('hamper', 90, 11);
  b.row(88, 7, 'BpB');
  b.enemy('sheet', 100);
  b.enemy('sheet', 106);
  b.row(99, 9, '--');
  b.row(103, 7, '--');
  b.row(107, 9, '--');
  b.coinRow(103, 6, 2);
  b.ground(111, 124, 10);
  b.enemy('sock', 116, 10);
  b.enemy('sock', 118, 10);
  b.enemy('pin', 122, 10);
  b.row(114, 6, 'BsB');
  b.mover(127, 10, 2, 'x', 5, 56);
  b.mover(137, 7, 2, 'x', -5, 56);
  b.ground(142, 150, 9);
  b.enemy('bunny', 146, 9);
  b.enemy('sheet', 154);
  b.mover(153, 8, 2, 'y', 4, 40);
  b.ground(158, 219, 12);
  b.enemy('hamper', 166, 12);
  b.enemy('pin', 170, 12);
  b.enemy('sock', 174, 12);
  b.stairs(180, 7, 1, 11);
  b.fill(187, 5, 187, 11, 'H');
  b.goal = 196;
  return b.build({ id: '2-3', name: 'MIDNIGHT ROOFTOPS', world: 2, theme: 'night', music: 'sky', time: 300 });
}

function level24(): LevelDef {
  const b = new LB(144);
  b.ground(0, 143);
  b.fill(0, 0, 143, 2, 'G');
  b.fill(0, 3, 0, FLOOR - 1, 'G');
  b.row(7, 9, 'p');
  b.vent(12, 0);
  b.vent(15, 1);
  b.suds(18, 22);
  b.mover(18, 10, 2, 'x', 3, 40);
  b.fill(23, 9, 25, FLOOR - 1, 'H');
  b.suds(26, 29);
  b.fill(30, 10, 32, FLOOR - 1, 'H');
  b.enemy('pin', 36);
  b.enemy('hamper', 40);
  b.vent(44, 0.6);
  b.fill(46, 3, 58, 6, 'G');
  b.row(48, 9, '?p?');
  b.enemy('bunny', 54);
  b.checkpoint = 60;
  b.suds(62, 74);
  b.mover(62, 10, 3, 'x', 3, 44);
  b.fill(69, 8, 70, FLOOR - 1, 'H');
  b.mover(71, 9, 2, 'y', -3, 34);
  b.vent(78, 0);
  b.enemy('pin', 80);
  b.vent(82, 1.4);
  b.enemy('sock', 85);
  b.enemy('sock', 87);
  b.suds(90, 97);
  b.row(90, 10, '--');
  b.row(94, 9, '--');
  b.vent(100, 0.3);
  b.row(103, 9, 'p');
  b.fill(110, 3, 143, 4, 'G');
  b.boss = { kind: 'iron', arena: 114 };
  return b.build({ id: '2-4', name: 'WRINKLE WORKS', world: 2, theme: 'fort', music: 'fort', time: 300 });
}

export const LEVELS: LevelDef[] = [level11(), level12(), level13(), level14(), level21(), level22(), level23(), level24()];
export const WORLD_NAMES = ['SUDS CITY', 'SPIN CYCLE HEIGHTS'];
