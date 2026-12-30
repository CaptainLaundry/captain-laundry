// Scripted autoplayer used by ?auto and the playthrough tests.

import { Controls, EMPTY, Sim } from './sim';

type Cat = 'percy' | 'schmoe';

interface Step {
  cat?: Cat;
  x?: number;
  action?: boolean;
  zoom?: boolean;
  waitUntil?: (sim: Sim) => boolean;
}

function blocked(sim: Sim, dir: number) {
  const c = sim.cat();
  const ahead = dir > 0 ? c.x + c.w + 28 : c.x - 28;
  const foot = c.y + c.h;
  for (const p of sim.level.platforms) {
    if (p.oneWay) continue;
    const y = sim.platformY(p);
    if (ahead >= p.x && ahead <= p.x + p.w && foot > y + 8 && c.y < y + p.h) return true;
  }
  for (const b of sim.pushables) {
    if (b.placed && c.id === 'percy') {
      // Placed carts and drums stay solid, so hop them.
    }
    if (ahead >= b.x && ahead <= b.x + b.w && foot > b.y + 4 && c.y < b.y + b.h) return true;
  }
  for (const g of sim.gates) {
    if (g.shut > 0.4 && ahead >= g.x && ahead <= g.x + g.w && c.h > g.gap) return true;
  }
  return false;
}

function climbPad(sim: Sim) {
  const c = sim.cat();
  const foot = c.y + c.h;
  const reach = c.id === 'percy' ? 124 : 280;
  let best: { x: number; y: number; w: number } | null = null;
  for (const p of sim.level.platforms) {
    const y = sim.platformY(p);
    const rise = foot - y;
    if (rise < 18 || rise > reach) continue;
    if (c.x + c.w < p.x - 40 || c.x > p.x + p.w + 40) continue;
    if (!best || y > best.y) best = { x: p.x, y, w: p.w };
  }
  return best;
}

function gapAhead(sim: Sim, dir: number) {
  const c = sim.cat();
  if (!c.onGround) return false;
  const probeX = dir > 0 ? c.x + c.w + 18 : c.x - 18;
  const foot = c.y + c.h;
  for (const p of sim.level.platforms) {
    const y = sim.platformY(p);
    if (probeX >= p.x && probeX <= p.x + p.w && Math.abs(y - foot) < 28) return false;
  }
  for (const b of sim.pushables) {
    if (probeX >= b.x && probeX <= b.x + b.w && Math.abs(b.y - foot) < 28) return false;
  }
  return true;
}

function scriptFor(level: number): Step[] {
  if (level === 1) {
    return [
      { cat: 'schmoe', x: 1500, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 840 },
      { cat: 'percy', x: 1700 },
      { cat: 'percy', x: 2320, action: true, waitUntil: (s) => !!s.flags.cart1 },
      { cat: 'percy', x: 3060 },
      { cat: 'percy', x: 3240, zoom: true, waitUntil: (s) => s.cats.percy.x > 3180 },
      { cat: 'percy', x: 4380 },
      { cat: 'schmoe', x: 4380 },
    ];
  }
  if (level === 2) {
    return [
      { cat: 'schmoe', x: 2180, waitUntil: (s) => !!s.flags.keycard },
      { cat: 'percy', x: 2940 },
      { cat: 'percy', x: 3140, zoom: true, waitUntil: (s) => s.cats.percy.x > 3060 },
      { cat: 'percy', x: 4780 },
      { cat: 'schmoe', x: 4780 },
    ];
  }
  if (level === 3) {
    return [
      { cat: 'schmoe', x: 900, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 900 },
      { cat: 'schmoe', x: 1400 },
      { cat: 'percy', x: 1400 },
      { cat: 'schmoe', x: 2500 },
      { cat: 'percy', x: 2500 },
      { cat: 'schmoe', x: 3600 },
      { cat: 'schmoe', x: 4980 },
      { cat: 'percy', x: 4980 },
    ];
  }
  if (level === 4) {
    return [
      { cat: 'schmoe', x: 980, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 1680 },
      { cat: 'schmoe', x: 980, action: true, waitUntil: (s) => s.pushables[0].y > 1950 },
      { cat: 'schmoe', x: 1400, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 1460 },
      { cat: 'schmoe', x: 1380, action: true, waitUntil: (s) => s.pushables[1].y > 1950 },
      { cat: 'schmoe', x: 1800, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 1680 },
      { cat: 'schmoe', x: 1800, action: true, waitUntil: (s) => s.pushables[2].y > 1950 },
      { cat: 'percy', x: 800 },
      { cat: 'percy', x: 1180, action: true, waitUntil: (s) => !!s.flags.b1 },
      { cat: 'percy', x: 1260 },
      { cat: 'percy', x: 1600, action: true, waitUntil: (s) => !!s.flags.b2 },
      { cat: 'percy', x: 1680 },
      { cat: 'percy', x: 2060, action: true, waitUntil: (s) => !!s.flags.b3 },
      { cat: 'percy', x: 2940 },
      { cat: 'schmoe', x: 2940 },
    ];
  }
  if (level === 5) {
    return [
      { cat: 'schmoe', x: 3900, waitUntil: (s) => !!s.flags.latch },
      { cat: 'schmoe', x: 4560, waitUntil: (s) => s.cats.schmoe.y > 1100 },
      { cat: 'schmoe', x: 4560, waitUntil: (s) => s.won || s.cats.percy.x > 4400 },
    ];
  }
  if (level === 6) {
    return [
      { cat: 'percy', x: 1360 },
      { cat: 'percy', x: 2060, action: true, waitUntil: (s) => !!s.flags.d1 },
      { cat: 'percy', x: 2460 },
      { cat: 'percy', x: 3100, action: true, waitUntil: (s) => !!s.flags.d2 },
      { cat: 'percy', x: 4580 },
    ];
  }
  return [
    { cat: 'schmoe', x: 780, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 1100 },
    { cat: 'schmoe', x: 1120, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 920 },
    { cat: 'schmoe', x: 1480, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 760 },
    { cat: 'schmoe', x: 1880, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 640 },
    { cat: 'schmoe', x: 1860, waitUntil: (s) => s.doorOpen > 0 || s.jammed >= 1 },
    { cat: 'percy', x: 1500, waitUntil: (s) => s.cats.percy.x > 1400 },
    { cat: 'percy', x: 1760, zoom: true, waitUntil: (s) => s.jammed >= 1 },
    { cat: 'schmoe', x: 780, waitUntil: (s) => s.cats.schmoe.x < 900 },
    { cat: 'schmoe', x: 780, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 1100 },
    { cat: 'schmoe', x: 1120, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 920 },
    { cat: 'schmoe', x: 1480, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 760 },
    { cat: 'schmoe', x: 1880, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 640 },
    { cat: 'schmoe', x: 1900, waitUntil: (s) => s.doorOpen > 0 || s.jammed >= 2 },
    { cat: 'percy', x: 1500, waitUntil: (s) => s.cats.percy.x > 1400 || s.jammed >= 2 },
    { cat: 'percy', x: 1760, zoom: true, waitUntil: (s) => s.jammed >= 2 },
    { cat: 'schmoe', x: 780, waitUntil: (s) => s.cats.schmoe.x < 900 },
    { cat: 'schmoe', x: 780, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 1100 },
    { cat: 'schmoe', x: 1120, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 920 },
    { cat: 'schmoe', x: 1480, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 760 },
    { cat: 'schmoe', x: 1880, waitUntil: (s) => s.cats.schmoe.y + s.cats.schmoe.h < 640 },
    { cat: 'schmoe', x: 1960, waitUntil: (s) => s.doorOpen > 0 || s.jammed >= 3 },
    { cat: 'percy', x: 1760, zoom: true, waitUntil: (s) => s.jammed >= 3 },
    { cat: 'percy', x: 3280 },
    { cat: 'schmoe', x: 3280 },
  ];
}

export class AutoPlayer {
  private steps: Step[];
  private i = 0;
  private acted = 0;
  private jumpCool = 0;
  private stuckT = 0;
  private lastX = 0;

  constructor(level: number) {
    this.steps = scriptFor(level);
  }

  think(sim: Sim, dt: number): Controls {
    this.acted -= dt;
    this.jumpCool -= dt;
    let step = this.steps[Math.min(this.i, this.steps.length - 1)];
    if (step.cat && sim.active !== step.cat && !sim.level.solo) return { ...EMPTY, swapPressed: true };

    const cat = sim.cat();
    const arrived = step.x === undefined || Math.abs(cat.x + cat.w / 2 - step.x) < 36;
    const ready = !step.waitUntil || step.waitUntil(sim);
    if (this.i < this.steps.length - 1 && ready && (arrived || !!step.waitUntil)) {
      this.i++;
      step = this.steps[this.i];
      if (step.cat && sim.active !== step.cat && !sim.level.solo) return { ...EMPTY, swapPressed: true };
    }

    const c: Controls = { ...EMPTY };
    const waiting = !!step.waitUntil && !step.waitUntil(sim);
    let target = step.x ?? cat.x + cat.w / 2;
    const goalUp = waiting && this.goalIsAbove(sim, step);
    const pad = goalUp && cat.onGround ? climbPad(sim) : null;
    if (pad && cat.y + cat.h > pad.y + 24) target = pad.x + pad.w / 2;

    // Shove an unplaced cart, drum or basket instead of hopping over it.
    const blocker = cat.id === 'percy' ? this.loosePush(sim) : null;
    const wrongSide = cat.id === 'percy' ? this.wrongSidePush(sim, target) : null;
    if (wrongSide) target = wrongSide.x - 90;
    const blockerClose = !!blocker && blocker.x - (cat.x + cat.w) < 72;
    if (blocker && blockerClose && !wrongSide) {
      target = blocker.x + blocker.w + 40;
      c.right = true;
      c.left = false;
      c.actionPressed = true;
      this.acted = 0.18;
    }
    const dx = target - (cat.x + cat.w / 2);
    const dir = dx >= 0 ? 1 : -1;
    if (dx > 18) c.right = true;
    else if (dx < -18) c.left = true;

    if (Math.abs(cat.x - this.lastX) < 1.2 && (c.left || c.right || waiting)) this.stuckT += dt;
    else this.stuckT = 0;
    this.lastX = cat.x;

    const wantJump =
      !blockerClose &&
      !wrongSide &&
      (blocked(sim, dir) ||
        gapAhead(sim, dir) ||
        (!!pad && cat.y + cat.h > pad.y + 24) ||
        this.stuckT > 0.35);
    if (cat.onGround && this.jumpCool <= 0 && wantJump) {
      c.jumpPressed = true;
      this.jumpCool = waiting ? 0.22 : 0.32;
      this.stuckT = 0;
    }
    // Keep holding jump so variable jump height clears taller shelves.
    if (!cat.onGround && cat.vy < -80) c.jump = true;
    if (step.action && this.acted <= 0 && !wrongSide) {
      c.actionPressed = true;
      this.acted = 0.22;
    }
    if (wrongSide) c.actionPressed = false;
    if (step.zoom && cat.id === 'percy' && cat.zoomCd <= 0) c.zoomPressed = true;

    // Hide if Schmoe is about to bolt.
    if (cat.id === 'schmoe' && sim.fear > 72) {
      const hide = sim.level.hides[0];
      if (hide) {
        c.left = cat.x > hide.x;
        c.right = cat.x < hide.x;
      }
    }
    return c;
  }

  private goalIsAbove(sim: Sim, step: Step) {
    const cat = sim.cat();
    const feet = cat.y + cat.h;
    if (step.waitUntil) {
      const pickup = sim.level.pickups.find((p) => !sim.flags[p.id] && (p.who === cat.id || p.who === 'any'));
      if (pickup && pickup.y < feet - 50) return true;
    }
    if (step.x !== undefined) {
      for (const p of sim.level.platforms) {
        const y = sim.platformY(p);
        if (step.x >= p.x && step.x <= p.x + p.w && y < feet - 50) return true;
      }
    }
    return cat.id === 'schmoe' && sim.level.id === 1 && feet > 860;
  }

  private loosePush(sim: Sim) {
    const cat = sim.cat();
    let best = null as (typeof sim.pushables)[0] | null;
    let bestD = 220;
    for (const b of sim.pushables) {
      if (b.placed) continue;
      const d = b.x - (cat.x + cat.w);
      if (d > -30 && d < bestD && Math.abs(b.y + b.h - (cat.y + cat.h)) < 140) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  private wrongSidePush(sim: Sim, target: number) {
    const cat = sim.cat();
    for (const b of sim.pushables) {
      if (b.placed) continue;
      if (Math.abs(b.y + b.h - (cat.y + cat.h)) > 140) continue;
      const overlappingOrPast = cat.x + cat.w > b.x + 12;
      const goalBeyond = target > b.x + b.w;
      if (overlappingOrPast && goalBeyond && cat.x < b.x + b.w + 280) return b;
    }
    return null;
  }
}

export function playLevel(level: number, seconds = 80) {
  const sim = new Sim(level);
  const bot = new AutoPlayer(level);
  const dt = 1 / 60;
  const frames = Math.floor(seconds / dt);
  for (let i = 0; i < frames; i++) {
    sim.update(dt, bot.think(sim, dt));
    if (sim.won) return { won: true, time: sim.time, stars: sim.stars(), fear: sim.fear };
  }
  return {
    won: false,
    time: sim.time,
    stars: 0,
    fear: sim.fear,
    active: sim.active,
    percy: { x: Math.round(sim.cats.percy.x), y: Math.round(sim.cats.percy.y) },
    schmoe: { x: Math.round(sim.cats.schmoe.x), y: Math.round(sim.cats.schmoe.y) },
    flags: { ...sim.flags },
    jammed: sim.jammed,
    stepHint: sim.message,
  };
}
