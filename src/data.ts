export type EnemyKind = 'sock' | 'undie' | 'tee' | 'pants' | 'lint' | 'hoodie' | 'boss';

export interface EnemyDef {
  name: string;
  hp: number;
  speed: number;
  dmg: number;
  xp: number;
  r: number;
  flying?: boolean;
  kbResist: number; // 0 = full knockback, 1 = immune
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  sock: { name: 'Sock Swarm', hp: 6, speed: 62, dmg: 3, xp: 1, r: 5, kbResist: 0 },
  undie: { name: 'Undie Bat', hp: 9, speed: 58, dmg: 4, xp: 1, r: 6, flying: true, kbResist: 0.1 },
  tee: { name: 'T-Shirt Ghost', hp: 18, speed: 38, dmg: 7, xp: 2, r: 7, flying: true, kbResist: 0.2 },
  pants: { name: 'Pants Walker', hp: 55, speed: 30, dmg: 11, xp: 5, r: 8, kbResist: 0.6 },
  lint: { name: 'Lint Blob', hp: 26, speed: 34, dmg: 6, xp: 1, r: 8, kbResist: 0.3 },
  hoodie: { name: 'Hoodie Brute', hp: 900, speed: 40, dmg: 14, xp: 60, r: 13, kbResist: 0.9 },
  boss: { name: 'The Laundry Mountain', hp: 16000, speed: 24, dmg: 30, xp: 0, r: 28, kbResist: 1 },
};

export type StatKind = 'add' | 'pct' | 'less';

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  kind: 'weapon' | 'passive';
  desc: string;
  stats: Record<string, number[]>;
  labels: Record<string, [string, StatKind]>;
}

export const WEAPONS: ItemDef[] = [
  {
    id: 'pod',
    name: 'Pod Launcher',
    icon: 'pod',
    kind: 'weapon',
    desc: 'Fires detergent pods at the nearest foe. They burst on impact!',
    stats: {
      amount: [1, 2, 2, 2, 3, 3, 4],
      dmg: [10, 10, 15, 15, 15, 20, 24],
      area: [20, 20, 20, 26, 26, 26, 32],
      cd: [1.1, 1.1, 1.0, 1.0, 1.0, 0.85, 0.8],
    },
    labels: { amount: ['Pods', 'add'], dmg: ['Damage', 'add'], area: ['Burst Size', 'pct'], cd: ['Cooldown', 'less'] },
  },
  {
    id: 'sheet',
    name: 'Dryer Sheet Orbit',
    icon: 'sheet',
    kind: 'weapon',
    desc: 'Fresh dryer sheets circle you, swatting anything they touch.',
    stats: {
      amount: [2, 2, 3, 3, 4, 4, 5],
      dmg: [9, 12, 12, 15, 15, 18, 22],
      radius: [38, 42, 42, 46, 46, 50, 54],
      dur: [3, 3, 3.5, 3.5, 4, 4, 99],
    },
    labels: { amount: ['Sheets', 'add'], dmg: ['Damage', 'add'], radius: ['Orbit Size', 'pct'], dur: ['Duration', 'pct'] },
  },
  {
    id: 'softener',
    name: 'Softener Splash',
    icon: 'softener',
    kind: 'weapon',
    desc: 'Lobs fabric softener that leaves damaging purple puddles.',
    stats: {
      amount: [1, 1, 2, 2, 3, 3, 4],
      dmg: [6, 8, 8, 10, 10, 12, 15],
      area: [22, 22, 26, 26, 30, 30, 36],
      dur: [2.5, 3, 3, 3.5, 3.5, 4, 4.5],
    },
    labels: { amount: ['Bottles', 'add'], dmg: ['Damage', 'add'], area: ['Puddle Size', 'pct'], dur: ['Duration', 'pct'] },
  },
  {
    id: 'bleach',
    name: 'Bleach Beam',
    icon: 'bleach',
    kind: 'weapon',
    desc: 'A piercing beam of pure brightness. Whitens everything in a line.',
    stats: {
      dmg: [22, 28, 28, 34, 40, 40, 52],
      width: [7, 7, 10, 10, 12, 14, 16],
      amount: [1, 1, 1, 2, 2, 3, 4],
      cd: [2.2, 2.0, 2.0, 1.8, 1.8, 1.6, 1.4],
    },
    labels: { dmg: ['Damage', 'add'], width: ['Beam Width', 'pct'], amount: ['Beams', 'add'], cd: ['Cooldown', 'less'] },
  },
  {
    id: 'iron',
    name: 'Iron Smash',
    icon: 'iron',
    kind: 'weapon',
    desc: 'Slams a hot iron down around you in a burst of steam.',
    stats: {
      dmg: [26, 32, 38, 44, 50, 58, 70],
      area: [42, 46, 50, 54, 58, 62, 70],
      cd: [3.0, 2.8, 2.6, 2.4, 2.2, 2.0, 1.7],
    },
    labels: { dmg: ['Damage', 'add'], area: ['Area', 'pct'], cd: ['Cooldown', 'less'] },
  },
  {
    id: 'pin',
    name: 'Clothespin Boomerang',
    icon: 'pin',
    kind: 'weapon',
    desc: 'Spinning clothespins fly out and come right back to you.',
    stats: {
      amount: [1, 1, 2, 2, 3, 3, 4],
      dmg: [13, 16, 16, 19, 19, 23, 27],
      speed: [220, 230, 230, 250, 250, 270, 290],
    },
    labels: { amount: ['Pins', 'add'], dmg: ['Damage', 'add'], speed: ['Speed', 'pct'] },
  },
  {
    id: 'static',
    name: 'Static Shock',
    icon: 'static',
    kind: 'weapon',
    desc: 'Built-up static zaps a foe and chains to its neighbors.',
    stats: {
      dmg: [15, 17, 19, 22, 26, 30, 36],
      chains: [3, 4, 5, 6, 7, 8, 10],
      cd: [1.8, 1.7, 1.6, 1.5, 1.4, 1.3, 1.1],
    },
    labels: { dmg: ['Damage', 'add'], chains: ['Chain Jumps', 'add'], cd: ['Cooldown', 'less'] },
  },
  {
    id: 'bubble',
    name: 'Bubble Burst',
    icon: 'bubble',
    kind: 'weapon',
    desc: 'A ring of soap bubbles bursts outward, shoving enemies back.',
    stats: {
      amount: [8, 10, 10, 12, 12, 14, 18],
      dmg: [7, 8, 10, 10, 12, 14, 16],
      push: [140, 150, 160, 170, 180, 200, 220],
      cd: [3.0, 3.0, 2.7, 2.7, 2.4, 2.4, 2.0],
    },
    labels: { amount: ['Bubbles', 'add'], dmg: ['Damage', 'add'], push: ['Knockback', 'pct'], cd: ['Cooldown', 'less'] },
  },
];

export const PASSIVES: ItemDef[] = [
  {
    id: 'stain',
    name: 'Stain Remover',
    icon: 'stain',
    kind: 'passive',
    desc: 'Tough on stains. +12% damage for every weapon.',
    stats: { might: [12, 24, 36, 48, 60] },
    labels: { might: ['% Damage', 'add'] },
  },
  {
    id: 'spin',
    name: 'Spin Cycle',
    icon: 'spin',
    kind: 'passive',
    desc: 'Spin faster! +10% move speed.',
    stats: { speed: [10, 20, 30, 40, 50] },
    labels: { speed: ['% Speed', 'add'] },
  },
  {
    id: 'luck',
    name: 'Lucky Quarter',
    icon: 'luck',
    kind: 'passive',
    desc: 'Feeling lucky! More crits, better drops and a wider pickup range.',
    stats: { luck: [10, 20, 30, 40, 50] },
    labels: { luck: ['% Luck', 'add'] },
  },
  {
    id: 'guard',
    name: 'Fabric Guard',
    icon: 'guard',
    kind: 'passive',
    desc: 'Extra-large load! +10% area for all weapons.',
    stats: { area: [10, 20, 30, 40, 50] },
    labels: { area: ['% Area', 'add'] },
  },
  {
    id: 'starch',
    name: 'Starch',
    icon: 'starch',
    kind: 'passive',
    desc: 'Stiff as a board. Blocks 1 damage from every hit.',
    stats: { armor: [1, 2, 3, 4, 5] },
    labels: { armor: ['Armor', 'add'] },
  },
  {
    id: 'clothesline',
    name: 'Clothesline',
    icon: 'clothesline',
    kind: 'passive',
    desc: 'More room on the line. +10% duration; extra projectiles at Lv 3 and 5.',
    stats: { dur: [10, 20, 30, 40, 50], amount: [0, 0, 1, 1, 2] },
    labels: { dur: ['% Duration', 'add'], amount: ['Projectile', 'add'] },
  },
  {
    id: 'wool',
    name: 'Wool Socks',
    icon: 'wool',
    kind: 'passive',
    desc: 'Shuffle-charged static! Weapons recharge 6% faster.',
    stats: { cd: [6, 12, 18, 24, 30] },
    labels: { cd: ['% Cooldown', 'add'] },
  },
  {
    id: 'scent',
    name: 'Fresh Scent',
    icon: 'scent',
    kind: 'passive',
    desc: 'That just-washed feeling. Slowly regenerate health.',
    stats: { regen: [0.3, 0.6, 0.9, 1.2, 1.5] },
    labels: { regen: ['HP/sec', 'add'] },
  },
];

export interface EvoDef {
  weapon: string;
  passive: string;
  name: string;
  desc: string;
}

export const EVOLUTIONS: EvoDef[] = [
  { weapon: 'pod', passive: 'spin', name: 'Mega Pod Barrage', desc: 'Rapid-fire volleys of giant rainbow pods with huge bursts.' },
  { weapon: 'sheet', passive: 'luck', name: 'Fresh Breeze Cyclone', desc: 'Two wide, fast, counter-spinning rings of dryer sheets.' },
  { weapon: 'softener', passive: 'guard', name: 'Lavender Flood', desc: 'Huge lingering lavender pools that slow everything inside.' },
  { weapon: 'bleach', passive: 'stain', name: 'Ultra Whitening Ray', desc: 'Massive sweeping rays that whiten everything they touch.' },
  { weapon: 'iron', passive: 'starch', name: 'Steam Press Quake', desc: 'A screen-wide steam stomp that flattens the whole room.' },
  { weapon: 'pin', passive: 'clothesline', name: 'Clothesline Cyclone', desc: 'A whirlwind of returning clothespins in every direction.' },
  { weapon: 'static', passive: 'wool', name: 'Thunder Dryer', desc: 'Triple lightning strikes with long, long chains.' },
  { weapon: 'bubble', passive: 'scent', name: 'Foam Fortress', desc: 'A permanent foam shield that shoves foes away and heals you.' },
];

export const evoForWeapon = (id: string) => EVOLUTIONS.find((e) => e.weapon === id);
export const evoForPassive = (id: string) => EVOLUTIONS.find((e) => e.passive === id);

export const ALL_ITEMS: Record<string, ItemDef> = Object.fromEntries([...WEAPONS, ...PASSIVES].map((d) => [d.id, d]));

export function maxLevel(d: ItemDef): number {
  return Object.values(d.stats)[0].length;
}

export function stat(d: ItemDef, key: string, level: number): number {
  const arr = d.stats[key];
  return arr[Math.min(arr.length, Math.max(1, level)) - 1];
}

/** Human readable "what you get" text for going from `level` to `level+1`. */
export function upgradeText(d: ItemDef, level: number): string {
  if (level === 0) return d.desc;
  const parts: string[] = [];
  for (const [k, [label, kind]] of Object.entries(d.labels)) {
    const a = stat(d, k, level),
      b = stat(d, k, level + 1);
    if (a === b) continue;
    if (k === 'dur' && b >= 99) {
      parts.push('Never stops spinning!');
      continue;
    }
    if (kind === 'add') parts.push(`+${+(b - a).toFixed(1)}${label.startsWith('%') ? '' : ' '}${label}`);
    else if (kind === 'pct') parts.push(`+${Math.round((b / a - 1) * 100)}% ${label}`);
    else parts.push(`-${Math.round((1 - b / a) * 100)}% ${label}`);
  }
  return parts.join(', ') || 'Better!';
}

export interface StageDef {
  id: string;
  name: string;
  tile: string;
  bg: string;
  blurb: string;
  weights: Partial<Record<EnemyKind, number>>;
  hpMult: number;
}

export const STAGES: StageDef[] = [
  {
    id: 'suds',
    name: 'Suds City Laundromat',
    tile: 'suds',
    bg: '#2b2e38',
    blurb: 'Where it all began. The washers are rumbling...',
    weights: {},
    hpMult: 1,
  },
  {
    id: 'sock',
    name: 'The Lost Sock Dimension',
    tile: 'sock',
    bg: '#1d0f33',
    blurb: 'Every missing sock ends up here. Every. Single. One.',
    weights: { sock: 1.8, undie: 1.2 },
    hpMult: 1.1,
  },
  {
    id: 'country',
    name: 'Clothesline Countryside',
    tile: 'country',
    bg: '#3f7f31',
    blurb: 'Fresh air, sunshine... and haunted T-shirts.',
    weights: { tee: 1.8, pants: 1.3 },
    hpMult: 1.2,
  },
  {
    id: 'cave',
    name: 'The Lint Trap Caverns',
    tile: 'cave',
    bg: '#1f1e25',
    blurb: 'Deep beneath the dryers. Lint as far as the eye can see.',
    weights: { lint: 2.2, pants: 1.2 },
    hpMult: 1.3,
  },
];

export const RUN_LENGTH = 600; // seconds until the Laundry Mountain arrives
