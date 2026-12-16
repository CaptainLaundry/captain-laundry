// Suds Squadron stages: the sea and island themes, the boss waiting at the end of each one and the
// wave script that sends the dirty-laundry air force in.
import { rng } from '../../quest/src/gfx';

export type SeaTheme = 'blue' | 'teal' | 'dusk' | 'deep' | 'lagoon' | 'storm';
export type IsleTheme = 'tropic' | 'town' | 'rock' | 'harbor' | 'reef';
export type BossKind = 'leviathan' | 'dryer' | 'zeppelin' | 'hamper' | 'bleach' | 'megastain';
/** Bullet patterns shared by boss turrets, boss cores and cruisers. */
export type Pattern = 'aim' | 'aim3' | 'aim5' | 'ring' | 'spiral' | 'rain' | 'fan';

export interface BossDef {
  kind: BossKind;
  name: string;
  turretHp: number;
  coreHp: number;
  /** One pattern per turret, in the order of the boss art's turret mounts. */
  turrets: Pattern[];
  /** The core cycles through these once its turrets are gone. */
  core: Pattern[];
  sway: number;
}

export interface StageDef {
  name: string;
  sea: SeaTheme;
  isle: IsleTheme;
  boss: BossDef;
  /** Seconds of waves before the boss shows up. */
  len: number;
  tip: string;
}

export const STAGES: StageDef[] = [
  {
    name: 'SOAPY SEA',
    sea: 'blue',
    isle: 'tropic',
    len: 62,
    tip: 'Clear a whole red squadron to drop a power-up.',
    boss: { kind: 'leviathan', name: 'LINT LEVIATHAN', turretHp: 26, coreHp: 80, turrets: ['aim3', 'aim3'], core: ['ring', 'aim3'], sway: 40 },
  },
  {
    name: 'LAUNDROMAT ISLES',
    sea: 'teal',
    isle: 'town',
    len: 70,
    tip: 'A Spin Cycle Roll makes you untouchable for a moment.',
    boss: { kind: 'dryer', name: 'DREADNOUGHT DRYER', turretHp: 28, coreHp: 110, turrets: ['aim', 'aim3', 'aim3', 'aim'], core: ['spiral', 'aim5'], sway: 46 },
  },
  {
    name: 'STATIC STRAITS',
    sea: 'dusk',
    isle: 'rock',
    len: 76,
    tip: 'Watch your tail: Static Clings sneak up from behind.',
    boss: { kind: 'zeppelin', name: 'STATIC STORM ZEPPELIN', turretHp: 32, coreHp: 130, turrets: ['fan', 'aim3', 'aim3'], core: ['ring', 'spiral'], sway: 52 },
  },
  {
    name: 'HAMPER HARBOR',
    sea: 'deep',
    isle: 'harbor',
    len: 82,
    tip: 'Ironing Girl takes a hit for you, then peels off.',
    boss: { kind: 'hamper', name: 'HAMPER HULK', turretHp: 34, coreHp: 150, turrets: ['rain', 'aim3', 'aim3', 'rain'], core: ['aim5', 'ring'], sway: 40 },
  },
  {
    name: 'BLEACH REEF',
    sea: 'lagoon',
    isle: 'reef',
    len: 88,
    tip: 'Bleach Burst wipes every bullet off the screen.',
    boss: { kind: 'bleach', name: 'BLEACH BOMBER', turretHp: 36, coreHp: 170, turrets: ['aim3', 'aim3', 'fan', 'fan', 'aim5'], core: ['spiral', 'ring'], sway: 30 },
  },
  {
    name: 'STAIN STORM',
    sea: 'storm',
    isle: 'rock',
    len: 94,
    tip: 'Knock out the turrets to crack the core open.',
    boss: {
      kind: 'megastain',
      name: 'MEGA-STAIN FORTRESS',
      turretHp: 38,
      coreHp: 220,
      turrets: ['aim3', 'aim3', 'rain', 'rain', 'fan', 'fan'],
      core: ['spiral', 'ring', 'aim5'],
      sway: 34,
    },
  },
];

export type WaveKind = 'dive' | 'snake' | 'hook' | 'cross' | 'red' | 'cruiser' | 'rear';
export type PathKind = 'snake' | 'hook' | 'cross';

export interface Wave {
  t: number;
  kind: WaveKind;
  n: number;
  side: -1 | 1;
  /** Entry x for dives, snakes and rear attacks; row height for crossing squads. */
  x: number;
  path: PathKind;
}

/** The wave script for a stage. Seeded, so a stage plays the same way every time. */
export function stageWaves(stage: number): Wave[] {
  const r = rng(1234 + stage * 977);
  const def = STAGES[stage - 1];
  const out: Wave[] = [];
  const side = () => (r() < 0.5 ? -1 : 1) as -1 | 1;
  const paths: PathKind[] = ['snake', 'hook', 'cross'];
  let t = 1.5;
  let nextRed = stage === 1 ? 6 : 4 + r() * 4;
  let nextCruiser = stage === 1 ? 28 : 12 + r() * 6;
  while (t < def.len) {
    const s = side();
    if (t >= nextRed) {
      out.push({ t, kind: 'red', n: 5, side: s, x: 60 + r() * 120, path: paths[Math.floor(r() * 3)] });
      nextRed = t + 11 + r() * 5;
      t += 3;
      continue;
    }
    if (t >= nextCruiser) {
      out.push({ t, kind: 'cruiser', n: stage >= 4 ? 2 : 1, side: s, x: 70 + r() * 100, path: 'snake' });
      nextCruiser = t + Math.max(11, 19 - stage) + r() * 6;
      t += 4;
      continue;
    }
    const pool: WaveKind[] = ['dive', 'dive', 'snake', 'hook', 'cross'];
    if (stage >= 3) pool.push('rear');
    const k = pool[Math.floor(r() * pool.length)];
    const n = k === 'dive' ? 3 + Math.min(3, Math.floor(stage / 2)) + (r() < 0.5 ? 1 : 0) : k === 'rear' ? 3 + Math.floor(stage / 3) : 4 + Math.min(3, Math.floor(stage / 2));
    out.push({ t, kind: k, n, side: s, x: k === 'cross' ? 50 + r() * 70 : 40 + r() * 160, path: k === 'snake' || k === 'hook' || k === 'cross' ? k : 'snake' });
    t += Math.max(1.7, 3.7 - stage * 0.3) + r() * 1.4;
  }
  return out;
}
