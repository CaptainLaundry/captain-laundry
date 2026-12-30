import { describe, expect, it } from 'vitest';
import { playLevel } from '../src/auto';
import { LEVELS } from '../src/levels';
import { Sim } from '../src/sim';

describe('Percy & Schmoe levels', () => {
  it('defines seven completable stages', () => {
    expect(LEVELS).toHaveLength(7);
    expect(LEVELS.map((l) => l.name)).toEqual([
      'The Getaway Car',
      'Lobby Lockdown',
      'Dryer Row',
      'The Folding Room',
      'Vent Maze',
      'The Back Room',
      "The Warden's Spin Cycle",
    ]);
  });

  it('Percy cannot jump as high as Schmoe', () => {
    const sim = new Sim(1);
    expect(sim.cats.percy.h).toBeGreaterThan(sim.cats.schmoe.h - 20);
    // A short hop clears a low step; the car roof stays out of reach.
    const step = LEVELS[0].platforms.find((p) => p.kind === 'step')!;
    expect(980 - step.y).toBeLessThan(90);
    const roof = LEVELS[0].platforms.find((p) => p.kind === 'car' && p.oneWay)!;
    expect(980 - roof.y).toBeGreaterThan(120);
  });

  for (const level of LEVELS) {
    it(`autoplayer clears level ${level.id}: ${level.name}`, () => {
      const result = playLevel(level.id, level.id === 7 ? 120 : 90);
      expect(result, JSON.stringify(result)).toMatchObject({ won: true });
    });
  }
});
