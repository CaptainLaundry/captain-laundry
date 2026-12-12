// Tower evolutions, enemies and tokens. Ranges and areas are in tiles, rates in shots per second.

export type TowerType = 'soap' | 'steam' | 'bleach' | 'soft' | 'zap';
export type TokenId = 'foam' | 'lavender' | 'oxy' | 'iron' | 'spark';
export type EnemyType = 'sock' | 'golem' | 'blob' | 'demon' | 'sheet' | 'wine' | 'grease' | 'mud';
export type VKey =
  | 'soap1'
  | 'soap2'
  | 'soap3a'
  | 'soap3b'
  | 'steam1'
  | 'steam2'
  | 'steam3a'
  | 'steam3b'
  | 'bleach1'
  | 'bleach2'
  | 'bleach3a'
  | 'bleach3b'
  | 'soft1'
  | 'soft2'
  | 'soft3a'
  | 'soft3b'
  | 'zap1'
  | 'zap2'
  | 'zap3a'
  | 'zap3b';

export interface Variant {
  key: VKey;
  type: TowerType;
  name: string;
  tier: 1 | 2 | 3;
  branch?: 'A' | 'B';
  /** Suds for this step (the build price for tier 1, the upgrade price after that). */
  cost: number;
  range: number;
  dmg: number;
  rate: number;
  clean?: number;
  token?: TokenId;
  desc: string;
  /** Behaviour knobs; each tower reads the ones it uses. */
  wet?: number;
  pierce?: number;
  knock?: number;
  splash?: number;
  trail?: number;
  noHop?: boolean;
  cone?: number;
  maxTargets?: number;
  scorch?: number;
  scorchT?: number;
  stun?: number;
  bleachLvl?: number;
  bleachT?: number;
  area?: number;
  dur?: number;
  slow?: number;
  fluffy?: boolean;
  chain?: number;
  flying?: boolean;
  arcEvery?: number;
}

export const V: Record<VKey, Variant> = {
  soap1: { key: 'soap1', type: 'soap', name: 'SOAP JET', tier: 1, cost: 50, range: 3, dmg: 8, rate: 2, wet: 3, desc: 'Single target. Applies Wet 3s.' },
  soap2: {
    key: 'soap2',
    type: 'soap',
    name: 'PRESSURE WASHER',
    tier: 2,
    cost: 75,
    range: 4,
    dmg: 14,
    rate: 3,
    wet: 4,
    pierce: 2,
    knock: 0.5,
    desc: 'Pierces 2 in a line. Wet 4s. Knockback 0.5.',
  },
  soap3a: {
    key: 'soap3a',
    type: 'soap',
    name: 'HYDRO BLASTER',
    tier: 3,
    branch: 'A',
    cost: 150,
    range: 5,
    dmg: 30,
    rate: 3,
    wet: 6,
    pierce: 4,
    knock: 0.5,
    noHop: true,
    clean: 60,
    desc: 'Pierces 4. Wet 6s. Socks cannot hop its shots.',
  },
  soap3b: {
    key: 'soap3b',
    type: 'soap',
    name: 'FOAM CANNON',
    tier: 3,
    branch: 'B',
    cost: 150,
    range: 4,
    dmg: 18,
    rate: 2,
    wet: 3,
    splash: 1.5,
    trail: 5,
    slow: 0.2,
    token: 'foam',
    desc: '1.5 tile splash. Foam trail slows 20% for 5s.',
  },
  steam1: {
    key: 'steam1',
    type: 'steam',
    name: 'STEAM VENT',
    tier: 1,
    cost: 90,
    range: 2.5,
    dmg: 6,
    rate: 1 / 1.2,
    cone: 45,
    scorch: 4,
    scorchT: 3,
    flying: true,
    desc: '45 deg cone + Scorch 4/s. Wet targets Scald +50%.',
  },
  steam2: {
    key: 'steam2',
    type: 'steam',
    name: 'STEAM IRON CANNON',
    tier: 2,
    cost: 120,
    range: 3,
    dmg: 10,
    rate: 1 / 1.2,
    cone: 60,
    maxTargets: 6,
    scorch: 8,
    scorchT: 4,
    flying: true,
    desc: '60 deg cone, 6 targets. Burns off Wet: 2x Scorch ticks.',
  },
  steam3a: {
    key: 'steam3a',
    type: 'steam',
    name: 'BOILER BLASTER',
    tier: 3,
    branch: 'A',
    cost: 220,
    range: 3.5,
    dmg: 28,
    rate: 1 / 3,
    area: 2,
    scorch: 12,
    scorchT: 5,
    stun: 1,
    flying: true,
    clean: 100,
    desc: '360 deg 2 tile pulse + Scorch 12/s. Stuns stains 1s.',
  },
  steam3b: {
    key: 'steam3b',
    type: 'steam',
    name: 'PRESS MASTER',
    tier: 3,
    branch: 'B',
    cost: 220,
    range: 3,
    dmg: 120,
    rate: 1 / 4,
    area: 1,
    token: 'iron',
    desc: '120 dmg slam, ignores armor. Flattens socks, breaks shields.',
  },
  bleach1: {
    key: 'bleach1',
    type: 'bleach',
    name: 'BLEACH SPRITZER',
    tier: 1,
    cost: 100,
    range: 3,
    dmg: 5,
    rate: 4,
    bleachLvl: 1,
    bleachT: 6,
    flying: true,
    desc: 'Bleached 6s: stains take +25% from all towers.',
  },
  bleach2: {
    key: 'bleach2',
    type: 'bleach',
    name: 'OXY SPRAYER',
    tier: 2,
    cost: 110,
    range: 3.5,
    dmg: 9,
    rate: 4,
    bleachLvl: 2,
    bleachT: 6,
    flying: true,
    desc: 'Bleached: stains +50% and 20% armor stripped.',
  },
  bleach3a: {
    key: 'bleach3a',
    type: 'bleach',
    name: 'ULTRA-WHITE BEAM',
    tier: 3,
    branch: 'A',
    cost: 200,
    range: 5,
    dmg: 10,
    rate: 0,
    bleachLvl: 3,
    bleachT: 6,
    flying: true,
    clean: 120,
    desc: 'Beam ramps 10-40/s. Stains +100%. Ignores resists.',
  },
  bleach3b: {
    key: 'bleach3b',
    type: 'bleach',
    name: 'CHLORINE MIST',
    tier: 3,
    branch: 'B',
    cost: 200,
    range: 4,
    dmg: 15,
    rate: 1 / 4,
    area: 2,
    dur: 8,
    bleachLvl: 2,
    bleachT: 3,
    flying: true,
    token: 'oxy',
    desc: 'Lobbed 2 tile cloud, 15/s for 8s. Bleached +50%.',
  },
  soft1: {
    key: 'soft1',
    type: 'soft',
    name: 'SOFTENER PUDDLE',
    tier: 1,
    cost: 60,
    range: 3,
    dmg: 0,
    rate: 1 / 4,
    area: 1.5,
    dur: 8,
    slow: 0.3,
    desc: 'Lobbed 1.5 tile puddle for 8s. Slows ground 30%.',
  },
  soft2: {
    key: 'soft2',
    type: 'soft',
    name: 'LAVENDER LAGOON',
    tier: 2,
    cost: 80,
    range: 3.5,
    dmg: 3,
    rate: 1 / 5,
    area: 2.5,
    dur: 10,
    slow: 0.45,
    fluffy: true,
    desc: '2.5 tile puddle, 3/s, slows 45%. Fluffy: +15% dmg taken.',
  },
  soft3a: {
    key: 'soft3a',
    type: 'soft',
    name: 'FABRIC FOG MACHINE',
    tier: 3,
    branch: 'A',
    cost: 160,
    range: 4,
    dmg: 5,
    rate: 0,
    area: 3,
    slow: 0.6,
    fluffy: true,
    clean: 80,
    desc: 'Always-on 3 tile fog, slows 60%. Static Cling roots. Silences demons.',
  },
  soft3b: {
    key: 'soft3b',
    type: 'soft',
    name: 'COMFORT CLOUD',
    tier: 3,
    branch: 'B',
    cost: 160,
    range: 4,
    dmg: 4,
    rate: 0,
    area: 2,
    slow: 0.5,
    fluffy: true,
    flying: true,
    token: 'lavender',
    desc: 'Drifting 2 tile cloud patrols the path. Slows 50%, flyers too.',
  },
  zap1: {
    key: 'zap1',
    type: 'zap',
    name: 'STATIC SHEET',
    tier: 1,
    cost: 120,
    range: 3,
    dmg: 7,
    rate: 1,
    chain: 2,
    desc: 'Chains to 2 (25% falloff). Shock Surge: 2x vs Wet.',
  },
  zap2: {
    key: 'zap2',
    type: 'zap',
    name: 'CHAIN DRYER',
    tier: 2,
    cost: 130,
    range: 3.5,
    dmg: 10,
    rate: 1,
    chain: 4,
    stun: 0.3,
    flying: true,
    desc: 'Chains to 4, 0.3s stun. Hits flyers.',
  },
  zap3a: {
    key: 'zap3a',
    type: 'zap',
    name: 'THUNDER DRYER',
    tier: 3,
    branch: 'A',
    cost: 240,
    range: 4.5,
    dmg: 18,
    rate: 1.5,
    chain: 7,
    stun: 0.6,
    arcEvery: 5,
    flying: true,
    clean: 150,
    desc: 'Chains to 7, 0.6s stun. Every 5th bolt arcs the whole lane.',
  },
  zap3b: {
    key: 'zap3b',
    type: 'zap',
    name: 'STATIC STORM',
    tier: 3,
    branch: 'B',
    cost: 240,
    range: 4,
    dmg: 25,
    rate: 1 / 7,
    area: 1.5,
    dur: 6,
    flying: true,
    token: 'spark',
    desc: '3x3 storm for 6s, ~12 strikes of 25. Wet struck twice.',
  },
};

export interface TowerInfo {
  type: TowerType;
  name: string;
  color: string;
  dark: string;
  t1: VKey;
  t2: VKey;
  a: VKey;
  b: VKey;
  cleanWhat: string;
  unlock: string;
}

export const TOWERS: TowerInfo[] = [
  { type: 'soap', name: 'SOAP JET', color: '#5d86e8', dark: '#1c3488', t1: 'soap1', t2: 'soap2', a: 'soap3a', b: 'soap3b', cleanWhat: 'enemies cleaned', unlock: 'Ready from the start' },
  { type: 'steam', name: 'STEAM BLAST', color: '#ec8a2c', dark: '#8a3e10', t1: 'steam1', t2: 'steam2', a: 'steam3a', b: 'steam3b', cleanWhat: 'enemies cleaned', unlock: 'Clear Laundromat Floor' },
  { type: 'bleach', name: 'BLEACH SPRAYER', color: '#6fd27a', dark: '#17602a', t1: 'bleach1', t2: 'bleach2', a: 'bleach3a', b: 'bleach3b', cleanWhat: 'stains cleaned while Bleached', unlock: 'Beat the Red Wine Stain' },
  { type: 'soft', name: 'SOFTENER SLOW', color: '#b27ff0', dark: '#4e1e84', t1: 'soft1', t2: 'soft2', a: 'soft3a', b: 'soft3b', cleanWhat: 'slowed enemies cleaned', unlock: 'Ready from the start' },
  { type: 'zap', name: 'DRYER ZAPPER', color: '#f9d23a', dark: '#a87508', t1: 'zap1', t2: 'zap2', a: 'zap3a', b: 'zap3b', cleanWhat: 'enemies cleaned', unlock: 'Clear Commercial Warehouse' },
];

export const TINFO: Record<TowerType, TowerInfo> = Object.fromEntries(TOWERS.map((t) => [t.type, t])) as Record<TowerType, TowerInfo>;

export const TOKENS: Record<TokenId, { name: string; from: string; color: string }> = {
  foam: { name: 'FOAM TOKEN', from: 'first Lint Golem Elite', color: '#d6f1ff' },
  lavender: { name: 'LAVENDER TOKEN', from: 'first Detergent Demon Elite', color: '#d9b8ff' },
  oxy: { name: 'OXY TOKEN', from: 'Red Wine Stain Boss', color: '#f06b55' },
  iron: { name: 'IRON TOKEN', from: 'Grease Stain Boss', color: '#c6cfdd' },
  spark: { name: 'SPARK TOKEN', from: 'Mud Stain Boss', color: '#fff27a' },
};
export const TOKEN_IDS: TokenId[] = ['foam', 'lavender', 'oxy', 'iron', 'spark'];

export interface EnemyDef {
  name: string;
  hp: number;
  speed: number;
  reward: number;
  lives: number;
  /** Hit radius in tiles. */
  r: number;
  flying?: boolean;
  stain?: boolean;
  boss?: boolean;
  soapRes?: number;
  armor?: number;
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  sock: { name: 'SOCK SWARM', hp: 22, speed: 1.65, reward: 3, lives: 1, r: 0.22 },
  golem: { name: 'LINT GOLEM', hp: 400, speed: 0.55, reward: 20, lives: 2, r: 0.42, stain: true, soapRes: 0.3 },
  blob: { name: 'LINT BLOB', hp: 55, speed: 0.95, reward: 3, lives: 1, r: 0.24, stain: true },
  demon: { name: 'DETERGENT DEMON', hp: 220, speed: 0.75, reward: 18, lives: 2, r: 0.38, stain: true },
  sheet: { name: 'COLD-SNAP SHEET', hp: 90, speed: 1.15, reward: 9, lives: 1, r: 0.34, flying: true },
  wine: { name: 'RED WINE STAIN', hp: 3000, speed: 0.33, reward: 180, lives: 20, r: 0.7, stain: true, boss: true, soapRes: 0.5 },
  grease: { name: 'GREASE STAIN', hp: 4500, speed: 0.31, reward: 220, lives: 20, r: 0.7, stain: true, boss: true },
  mud: { name: 'MUD STAIN', hp: 6500, speed: 0.29, reward: 260, lives: 20, r: 0.7, stain: true, boss: true, armor: 0.4 },
};

export const BOSS_TOKEN: Partial<Record<EnemyType, TokenId>> = { wine: 'oxy', grease: 'iron', mud: 'spark' };

export const ABILITIES = {
  splash: { name: 'SPIN-CYCLE SPLASH', key: 'Q', cd: 20, r: 2.5, dmg: 10, wet: 4, knock: 3, desc: '10 dmg, Wet and knockback 3 tiles' },
  pod: { name: 'DETERGENT POD BOMB', key: 'W', cd: 25, r: 1.5, dmg: 80, desc: '80 dmg blast, pops Suds Shields' },
};

export const COMBOS: [string, string][] = [
  ['SHOCK SURGE', 'Wet + Dryer Zapper = 2x chain damage'],
  ['SCALD', 'Wet + Steam = +50% puff damage, uses up Wet'],
  ['SLIP-N-SLIDE', 'Slowed + Soap Jet = 2x knockback'],
  ['STAIN OUT', 'Bleached + any tower vs stains = +25-100%'],
  ['FLUFF FIRE', 'Fluffy + Steam = 2x Scorch tick rate'],
  ['STATIC CLING ZAP', 'Rooted + Dryer Zapper = +0.6s stun'],
];

export function sellValue(spent: number) {
  return Math.floor(spent * 0.7);
}
