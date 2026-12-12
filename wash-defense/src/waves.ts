import type { EnemyType } from './data';
import type { BossKind } from './maps';

export interface Spawn {
  t: number;
  type: EnemyType;
  elite?: boolean;
  mini?: boolean;
  /** Stain Queen tag-team member. */
  queen?: boolean;
  hp: number;
}

export type Mutator = 'hot' | 'heavy' | 'press';
export const MUTATORS: Record<Mutator, { name: string; desc: string }> = {
  hot: { name: 'HOT WASH', desc: 'Enemies move 25% faster' },
  heavy: { name: 'HEAVY SOIL', desc: 'Enemies gain +20% HP and 20% armor' },
  press: { name: 'PERMANENT PRESS', desc: 'No knockback, slows and stuns halved' },
};

export interface WaveDef {
  spawns: Spawn[];
  flash: boolean;
  spill: boolean;
  elite: boolean;
  mini: boolean;
  boss: boolean;
  mutators: Mutator[];
  /** Kill reward multiplier. */
  pay: number;
}

// Per-wave counts for the base script: swarms of socks, golems, demons, sheets.
// [swarms, socksPerSwarm, golems, demons, sheets]
const SCRIPT: [number, number, number, number, number][] = [
  [1, 6, 0, 0, 0],
  [1, 8, 0, 0, 0],
  [2, 8, 0, 0, 0],
  [1, 8, 1, 0, 0],
  [1, 10, 1, 0, 0],
  [1, 8, 0, 0, 4],
  [1, 10, 2, 0, 0],
  [1, 8, 0, 1, 4],
  [1, 12, 2, 0, 3],
  [1, 10, 1, 1, 2],
  [1, 10, 1, 2, 2],
  [1, 10, 2, 1, 6],
  [1, 10, 3, 2, 2],
  [2, 12, 1, 1, 5],
  [1, 10, 2, 1, 2],
  [1, 10, 3, 3, 4],
  [2, 12, 2, 2, 3],
  [1, 12, 4, 1, 8],
  [2, 12, 3, 4, 4],
  [1, 10, 2, 1, 2],
];

const MAP_HP = [1, 1.2, 1.35, 1.45];
const BOSS_OF: Record<BossKind, EnemyType[]> = { wine: ['wine'], grease: ['grease'], mud: ['mud'], queen: ['wine', 'grease', 'mud'] };

function hpCurve(w: number) {
  return 1 + 0.085 * (w - 1) + 0.0035 * (w - 1) ** 2;
}

export function hpScale(map: number, w: number, endless: boolean) {
  if (endless) return Math.pow(1.08, w - 1) * MAP_HP[map];
  // Later boards ease into their toughness so a fresh build has a few waves to set up.
  return hpCurve(w) * (1 + (MAP_HP[map] - 1) * Math.min(1, w / 8));
}

export function buildWave(map: number, boss: BossKind, w: number, endless: boolean): WaveDef {
  const spawns: Spawn[] = [];
  const idx = endless ? ((w - 1) % 19) + 1 : w;
  const row = SCRIPT[idx - 1];
  let [swarms, per, golems, demons, sheets] = row;
  // Each board leans on a different threat.
  if (map === 1 && idx >= 5) demons += 1;
  if (map === 2) sheets = Math.ceil(sheets * 1.5) + (idx >= 4 ? 1 : 0);
  if (map === 3 && idx >= 6) golems += idx % 2;
  const flash = map === 3 && w % 4 === 0 && w >= 8 && (endless || w < 20);
  let countMul = flash ? 1.5 : 1;
  if (endless) countMul *= 1 + Math.floor((w - 1) / 19) * 0.5 + Math.floor(w / 10) * 0.1;
  const scale = (n: number) => (n > 0 ? Math.max(1, Math.round(n * countMul)) : 0);
  const hpMul = hpScale(map, w, endless);
  const mutators: Mutator[] = [];
  if (endless && w >= 5) {
    const k = Math.floor(w / 5);
    const order: Mutator[] = ['hot', 'heavy', 'press'];
    mutators.push(order[(k - 1) % 3]);
    if (k >= 4) mutators.push(order[k % 3]);
  }

  let t = 0;
  const add = (type: EnemyType, n: number, gap: number, extra: Partial<Spawn> = {}, hp = hpMul) => {
    for (let i = 0; i < n; i++) spawns.push({ t: t + i * gap, type, hp, ...extra });
    if (n > 0) t += (n - 1) * gap + 1.6;
  };

  const elite = !endless ? w === 10 : w % 10 === 5 && w >= 15;
  const mini = !endless && w === 15;
  const bossWave = !endless ? w === 20 : w % 10 === 0;

  if (bossWave) {
    add('sock', scale(per), 0.22);
    const kinds = endless ? [(['wine', 'grease', 'mud'] as EnemyType[])[Math.floor(Math.random() * 3)]] : BOSS_OF[boss];
    const queen = kinds.length > 1;
    const bossHp = endless ? 0.45 * Math.pow(1.08, w - 10) * MAP_HP[map] : queen ? 0.55 : 1;
    for (const k of kinds) add(k, 1, 0, { queen }, bossHp);
    t += 2;
    add('golem', scale(golems), 2.4);
    add('demon', scale(demons), 2.2);
    add('sheet', scale(sheets), 1.1);
    return { spawns, flash, spill: false, elite: false, mini: false, boss: true, mutators, pay: flash ? 2 : 1 };
  }

  for (let s = 0; s < swarms; s++) add('sock', scale(per), 0.22);
  if (mini) {
    for (const k of BOSS_OF[boss]) add(k, 1, 1.5, { mini: true }, 0.22);
  }
  if (elite) {
    const eliteKinds: EnemyType[] = map === 0 || map === 2 ? ['golem'] : ['demon'];
    if (map === 3 || (endless && w >= 25)) eliteKinds.push('golem');
    for (const k of eliteKinds) add(k, 1, 0, { elite: true });
    if (eliteKinds.length > 1) {
      golems = Math.max(0, golems - 1);
      demons = Math.max(0, demons - 1);
    }
  }
  add('golem', scale(golems), 2.6);
  add('sheet', scale(sheets), 1.0);
  add('demon', scale(demons), 2.2);
  if (w === 1 && !endless) spawns.forEach((s, i) => (s.t = i * 0.7));
  return {
    spawns,
    flash,
    spill: map === 0 && !endless && (w === 5 || w === 10 || w === 15),
    elite,
    mini,
    boss: false,
    mutators,
    pay: flash ? 2 : 1,
  };
}

export function weatherFor(w: number): 'sun' | 'rain' {
  return Math.floor((Math.max(1, w) - 1) / 5) % 2 === 0 ? 'sun' : 'rain';
}
