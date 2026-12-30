// Level layouts for Percy & Schmoe. Coordinates are world pixels, y grows downward.
// The camera view is 1920x1080; taller rooms scroll vertically.

export type BgId = 'parking' | 'laundromat' | 'backroom' | 'vents';
export type CollectKind = 'sock' | 'treat' | 'lint';
export type PushKind = 'cart' | 'basket' | 'drum';
export type HazardKind = 'light' | 'vent' | 'steam' | 'hanger' | 'flash' | 'clank';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  oneWay?: boolean;
  kind?: 'ground' | 'step' | 'car' | 'washer' | 'dryer' | 'shelf' | 'table' | 'duct' | 'drum' | 'basket' | 'cart' | 'button';
  /** Vertical bob for dryer platforms. */
  bob?: { amp: number; speed: number; phase: number };
}

export interface Pushable extends Rect {
  id: string;
  kind: PushKind;
  /** If set, the pushable counts as placed once its center is inside this rect. */
  slot?: Rect;
}

export interface Collectible {
  id: string;
  kind: CollectKind;
  x: number;
  y: number;
}

export interface Hazard extends Rect {
  kind: HazardKind;
  /** Sweeping flashlight / hanger period. */
  period?: number;
  phase?: number;
  /** Steam and clanks pulse. */
  duty?: number;
}

export interface Gate extends Rect {
  id: string;
  /** Seconds after the level starts, or after `arm` flag, before it shuts. */
  closeAfter: number;
  /** Gap left at the floor once shut. Zoomies crouch fits; a standing cat does not. */
  gap: number;
  armFlag?: string;
}

export interface Hide extends Rect {
  id: string;
}

export interface LevelDef {
  id: number;
  name: string;
  blurb: string;
  bg: BgId;
  w: number;
  h: number;
  solo?: 'percy' | 'schmoe';
  spawn: { percy: { x: number; y: number }; schmoe: { x: number; y: number } };
  platforms: Platform[];
  pushables: Pushable[];
  collectibles: Collectible[];
  hazards: Hazard[];
  gates: Gate[];
  hides: Hide[];
  /** Keycard, buttons, vent latches. */
  pickups: { id: string; x: number; y: number; r: number; who: 'schmoe' | 'percy' | 'any' }[];
  exit: Rect;
  /** Boss washer door. */
  boss?: boolean;
  par: number;
}

const G = 980;

function ground(w: number, y = G): Platform {
  return { x: 0, y, w, h: 200, kind: 'ground' };
}

function socks(level: number, pts: [number, number][]): Collectible[] {
  return pts.map((p, i) => ({ id: `L${level}-c${i}`, kind: i === pts.length - 1 ? 'lint' : i % 2 ? 'treat' : 'sock', x: p[0], y: p[1] }));
}

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'The Getaway Car',
    blurb: 'Parking lot at night. Swap cats, hop, shove, and zoom.',
    bg: 'parking',
    w: 4600,
    h: 1080,
    spawn: { percy: { x: 120, y: G }, schmoe: { x: 380, y: G } },
    platforms: [
      ground(4600),
      { x: 760, y: 910, w: 220, h: 70, oneWay: true, kind: 'step' },
      { x: 1280, y: 820, w: 460, h: 28, oneWay: true, kind: 'car' },
      { x: 2500, y: 900, w: 180, h: 80, oneWay: true, kind: 'step' },
    ],
    pushables: [{ id: 'cart1', kind: 'cart', x: 1760, y: G - 110, w: 150, h: 110, slot: { x: 2140, y: 820, w: 280, h: 180 } }],
    collectibles: socks(1, [
      [820, 860],
      [1480, 760],
      [2560, 840],
      [3300, 900],
    ]),
    hazards: [{ kind: 'light', x: 2200, y: 180, w: 160, h: 800, period: 0 }],
    gates: [{ id: 'gate1', x: 3120, y: 520, w: 36, h: 460, closeAfter: 0.2, gap: 72, armFlag: 'near-gate' }],
    hides: [],
    pickups: [],
    exit: { x: 4300, y: 760, w: 180, h: 220 },
    par: 90,
  },
  {
    id: 2,
    name: 'Lobby Lockdown',
    blurb: 'Schmoe grabs the keycard. Percy zooms under the gate.',
    bg: 'laundromat',
    w: 5000,
    h: 1080,
    spawn: { percy: { x: 120, y: G }, schmoe: { x: 380, y: G } },
    platforms: [
      ground(5000),
      { x: 700, y: 820, w: 200, h: 160, oneWay: true, kind: 'washer' },
      { x: 1040, y: 760, w: 200, h: 220, oneWay: true, kind: 'washer' },
      { x: 1380, y: 700, w: 200, h: 280, oneWay: true, kind: 'washer' },
      { x: 1720, y: 640, w: 220, h: 340, oneWay: true, kind: 'washer' },
      { x: 2100, y: 560, w: 180, h: 40, oneWay: true, kind: 'shelf' },
      { x: 3600, y: 900, w: 200, h: 80, oneWay: true, kind: 'step' },
    ],
    pushables: [],
    collectibles: socks(2, [
      [760, 760],
      [1460, 640],
      [2140, 500],
      [4000, 900],
    ]),
    hazards: [],
    gates: [{ id: 'gate2', x: 3000, y: 500, w: 40, h: 480, closeAfter: 0.2, gap: 72, armFlag: 'near-gate' }],
    hides: [],
    pickups: [{ id: 'keycard', x: 2180, y: 500, r: 36, who: 'schmoe' }],
    exit: { x: 4700, y: 760, w: 180, h: 220 },
    par: 110,
  },
  {
    id: 3,
    name: 'Dryer Row',
    blurb: 'Schmoe rides the dryers. Percy stays close so the vents do not spook him.',
    bg: 'laundromat',
    w: 5200,
    h: 1080,
    spawn: { percy: { x: 120, y: G }, schmoe: { x: 380, y: G } },
    platforms: [
      ground(5200),
      { x: 780, y: 820, w: 240, h: 36, oneWay: true, kind: 'dryer', bob: { amp: 28, speed: 1.3, phase: 0 } },
      { x: 1280, y: 790, w: 240, h: 36, oneWay: true, kind: 'dryer', bob: { amp: 34, speed: 1.6, phase: 1.2 } },
      { x: 1800, y: 770, w: 240, h: 36, oneWay: true, kind: 'dryer', bob: { amp: 40, speed: 1.9, phase: 0.4 } },
      { x: 2340, y: 760, w: 240, h: 36, oneWay: true, kind: 'dryer', bob: { amp: 44, speed: 2.1, phase: 2 } },
      { x: 2900, y: 790, w: 240, h: 36, oneWay: true, kind: 'dryer', bob: { amp: 32, speed: 1.7, phase: 0.8 } },
      { x: 3460, y: 820, w: 260, h: 36, oneWay: true, kind: 'dryer', bob: { amp: 24, speed: 1.2, phase: 1.5 } },
      { x: 4000, y: 860, w: 220, h: 28, oneWay: true, kind: 'shelf' },
    ],
    pushables: [],
    collectibles: socks(3, [
      [860, 680],
      [1880, 560],
      [3000, 620],
      [4080, 800],
    ]),
    hazards: [
      { kind: 'vent', x: 1100, y: 900, w: 90, h: 80 },
      { kind: 'vent', x: 2100, y: 900, w: 90, h: 80 },
      { kind: 'vent', x: 3200, y: 900, w: 90, h: 80 },
    ],
    gates: [],
    hides: [{ id: 'lint3', x: 1680, y: 900, w: 120, h: 80 }],
    pickups: [],
    exit: { x: 4900, y: 760, w: 180, h: 220 },
    par: 120,
  },
  {
    id: 4,
    name: 'The Folding Room',
    blurb: 'Schmoe knocks baskets down. Percy shoves them into steps.',
    bg: 'laundromat',
    w: 3200,
    h: 2200,
    spawn: { percy: { x: 140, y: 2100 }, schmoe: { x: 400, y: 2100 } },
    platforms: [
      ground(3200, 2100),
      { x: 480, y: 1880, w: 260, h: 28, oneWay: true, kind: 'table' },
      { x: 860, y: 1660, w: 280, h: 28, oneWay: true, kind: 'shelf' },
      { x: 1280, y: 1440, w: 280, h: 28, oneWay: true, kind: 'shelf' },
      { x: 1680, y: 1660, w: 240, h: 28, oneWay: true, kind: 'table' },
      { x: 2060, y: 1880, w: 280, h: 28, oneWay: true, kind: 'shelf' },
      { x: 2480, y: 2000, w: 420, h: 28, oneWay: true, kind: 'table' },
    ],
    pushables: [
      { id: 'b1', kind: 'basket', x: 920, y: 1660 - 70, w: 100, h: 70, slot: { x: 1080, y: 1980, w: 180, h: 140 } },
      { id: 'b2', kind: 'basket', x: 1340, y: 1440 - 70, w: 100, h: 70, slot: { x: 1500, y: 1980, w: 180, h: 140 } },
      { id: 'b3', kind: 'basket', x: 1760, y: 1660 - 70, w: 100, h: 70, slot: { x: 1960, y: 1980, w: 180, h: 140 } },
    ],
    collectibles: socks(4, [
      [560, 1800],
      [980, 1580],
      [1400, 1360],
      [2600, 1920],
    ]),
    hazards: [
      { kind: 'hanger', x: 740, y: 1180, w: 36, h: 150, period: 2.4, phase: 0 },
      { kind: 'hanger', x: 1560, y: 1040, w: 36, h: 150, period: 2.1, phase: 1 },
    ],
    gates: [],
    hides: [],
    pickups: [],
    exit: { x: 2860, y: 1780, w: 200, h: 220 },
    par: 150,
  },
  {
    id: 5,
    name: 'Vent Maze',
    blurb: 'Schmoe sneaks the ducts. Percy waits, then zooms to the exit he opens.',
    bg: 'vents',
    w: 4800,
    h: 1400,
    solo: 'schmoe',
    spawn: { percy: { x: 200, y: 1280 }, schmoe: { x: 360, y: 620 } },
    platforms: [
      ground(4800, 1280),
      { x: 200, y: 620, w: 900, h: 28, oneWay: true, kind: 'duct' },
      { x: 1200, y: 560, w: 420, h: 28, oneWay: true, kind: 'duct' },
      { x: 1740, y: 500, w: 380, h: 28, oneWay: true, kind: 'duct' },
      { x: 2260, y: 560, w: 460, h: 28, oneWay: true, kind: 'duct' },
      { x: 2860, y: 500, w: 400, h: 28, oneWay: true, kind: 'duct' },
      { x: 3400, y: 620, w: 700, h: 28, oneWay: true, kind: 'duct' },
      { x: 4040, y: 1180, w: 160, h: 100, oneWay: true, kind: 'step' },
    ],
    pushables: [],
    collectibles: socks(5, [
      [700, 560],
      [1900, 440],
      [3000, 440],
      [3700, 560],
    ]),
    hazards: [
      { kind: 'clank', x: 1000, y: 480, w: 80, h: 80, period: 2.2, duty: 0.25 },
      { kind: 'steam', x: 2100, y: 400, w: 70, h: 120, period: 2.6, duty: 0.35 },
      { kind: 'steam', x: 3200, y: 400, w: 70, h: 120, period: 2.2, duty: 0.3 },
      { kind: 'clank', x: 3600, y: 500, w: 80, h: 80, period: 1.8, duty: 0.2 },
    ],
    gates: [{ id: 'vent-door', x: 4300, y: 980, w: 36, h: 300, closeAfter: 0, gap: 0, armFlag: 'latch' }],
    hides: [
      { id: 'lint5a', x: 1400, y: 470, w: 110, h: 90 },
      { id: 'lint5b', x: 2500, y: 470, w: 110, h: 90 },
      { id: 'lint5c', x: 3500, y: 530, w: 110, h: 90 },
    ],
    pickups: [{ id: 'latch', x: 3900, y: 560, r: 40, who: 'schmoe' }],
    exit: { x: 4480, y: 1060, w: 200, h: 220 },
    par: 130,
  },
  {
    id: 6,
    name: 'The Back Room',
    blurb: 'Percy alone, low and slow. Shove drums and zoom past the flashlight.',
    bg: 'backroom',
    w: 4800,
    h: 1080,
    solo: 'percy',
    spawn: { percy: { x: 180, y: G }, schmoe: { x: 180, y: G } },
    platforms: [ground(4800), { x: 900, y: 910, w: 160, h: 70, oneWay: true, kind: 'step' }, { x: 3400, y: 900, w: 180, h: 80, oneWay: true, kind: 'step' }],
    pushables: [
      { id: 'd1', kind: 'drum', x: 1400, y: G - 86, w: 100, h: 86, slot: { x: 1880, y: 780, w: 260, h: 220 } },
      { id: 'd2', kind: 'drum', x: 2500, y: G - 86, w: 100, h: 86, slot: { x: 2920, y: 780, w: 260, h: 220 } },
    ],
    collectibles: socks(6, [
      [960, 850],
      [2100, 900],
      [3480, 840],
      [4200, 900],
    ]),
    hazards: [
      { kind: 'flash', x: 2000, y: 200, w: 220, h: 780, period: 3.2, phase: 0 },
      { kind: 'flash', x: 3100, y: 200, w: 220, h: 780, period: 2.8, phase: 1.2 },
    ],
    gates: [],
    hides: [],
    pickups: [],
    exit: { x: 4500, y: 760, w: 180, h: 220 },
    par: 120,
  },
  {
    id: 7,
    name: "The Warden's Spin Cycle",
    blurb: 'Schmoe hits the buttons. Percy jams the washer door. Three phases.',
    bg: 'laundromat',
    w: 3600,
    h: 1400,
    spawn: { percy: { x: 140, y: 1280 }, schmoe: { x: 400, y: 1280 } },
    platforms: [
      ground(3600, 1280),
      { x: 700, y: 1080, w: 220, h: 28, oneWay: true, kind: 'shelf' },
      { x: 1040, y: 900, w: 220, h: 28, oneWay: true, kind: 'shelf' },
      { x: 1400, y: 740, w: 240, h: 28, oneWay: true, kind: 'shelf' },
      { x: 1760, y: 600, w: 280, h: 28, oneWay: true, kind: 'button' },
      { x: 2140, y: 740, w: 220, h: 28, oneWay: true, kind: 'shelf' },
      { x: 2480, y: 920, w: 220, h: 28, oneWay: true, kind: 'shelf' },
      { x: 1500, y: 1180, w: 700, h: 100, oneWay: true, kind: 'washer' },
    ],
    pushables: [],
    collectibles: socks(7, [
      [760, 1020],
      [1480, 680],
      [1860, 540],
      [2560, 860],
    ]),
    hazards: [{ kind: 'steam', x: 1680, y: 1080, w: 80, h: 100, period: 2.4, duty: 0.3 }],
    gates: [],
    hides: [{ id: 'lint7', x: 400, y: 1180, w: 120, h: 100 }],
    pickups: [
      { id: 'btn1', x: 1840, y: 540, r: 34, who: 'schmoe' },
      { id: 'btn2', x: 1900, y: 540, r: 34, who: 'schmoe' },
      { id: 'btn3', x: 1960, y: 540, r: 34, who: 'schmoe' },
    ],
    exit: { x: 3200, y: 1060, w: 220, h: 220 },
    boss: true,
    par: 160,
  },
];
