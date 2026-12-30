// Deterministic puzzle-platformer simulation. No DOM, so tests can play every level.

import { LEVELS, LevelDef, Platform, Rect } from './levels';

export type CatId = 'percy' | 'schmoe';

export interface Controls {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  jumpPressed: boolean;
  action: boolean;
  actionPressed: boolean;
  zoomPressed: boolean;
  swapPressed: boolean;
  waitPressed: boolean;
}

export const EMPTY: Controls = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  jumpPressed: false,
  action: false,
  actionPressed: false,
  zoomPressed: false,
  swapPressed: false,
  waitPressed: false,
};

export interface Cat {
  id: CatId;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  onGround: boolean;
  coyote: number;
  jumpBuf: number;
  zoomT: number;
  zoomCd: number;
  wall: number;
  anim: number;
  hidden: boolean;
  bolted: number;
}

export interface PushBody extends Rect {
  id: string;
  kind: 'cart' | 'basket' | 'drum';
  vx: number;
  vy: number;
  placed: boolean;
  falling: boolean;
  slot?: Rect;
}

export interface SimEvent {
  kind: string;
  text?: string;
}

const GRAV = 2600;
const PERCY_SPEED = 250;
const SCHMOE_SPEED = 400;
const PERCY_JUMP = 780;
const SCHMOE_JUMP = 1180;
const ZOOM_SPEED = 860;

function overlap(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function feet(c: Cat) {
  return c.y + c.h;
}

export class Sim {
  level: LevelDef;
  cats: Record<CatId, Cat>;
  active: CatId;
  waiting = false;
  time = 0;
  fear = 0;
  won = false;
  flags: Record<string, boolean> = {};
  taken = new Set<string>();
  pushables: PushBody[] = [];
  platforms: Platform[] = [];
  gates: { id: string; x: number; y: number; w: number; h: number; shut: number; gap: number; armed: boolean; open: boolean; closeAfter: number; armFlag?: string }[] = [];
  bossPhase = 0;
  doorOpen = 0;
  jammed = 0;
  events: SimEvent[] = [];
  checkpoint: { percy: { x: number; y: number }; schmoe: { x: number; y: number } };
  message = '';
  messageT = 0;
  bolts = 0;

  constructor(levelId: number) {
    this.level = LEVELS[levelId - 1];
    this.platforms = this.level.platforms.map((p) => ({ ...p, bob: p.bob ? { ...p.bob } : undefined }));
    this.pushables = this.level.pushables.map((p) => ({
      ...p,
      vx: 0,
      vy: 0,
      placed: false,
      falling: false,
      slot: p.slot ? { ...p.slot } : undefined,
    }));
    this.gates = this.level.gates.map((g) => ({
      id: g.id,
      x: g.x,
      y: g.y,
      w: g.w,
      h: g.h,
      shut: g.id === 'vent-door' ? 1 : 0,
      gap: g.gap,
      armed: false,
      open: g.id !== 'vent-door',
      closeAfter: g.closeAfter,
      armFlag: g.armFlag,
    }));
    const mk = (id: CatId, x: number, feetY: number): Cat => {
      const h = id === 'percy' ? 112 : 104;
      const w = id === 'percy' ? 128 : 112;
      return { id, x, y: feetY - h, w, h, vx: 0, vy: 0, face: 1, onGround: false, coyote: 0, jumpBuf: 0, zoomT: 0, zoomCd: 0, wall: 0, anim: 0, hidden: false, bolted: 0 };
    };
    this.cats = {
      percy: mk('percy', this.level.spawn.percy.x, this.level.spawn.percy.y),
      schmoe: mk('schmoe', this.level.spawn.schmoe.x, this.level.spawn.schmoe.y),
    };
    this.active = this.level.solo ?? 'schmoe';
    if (this.level.solo === 'percy') this.active = 'percy';
    if (!this.level.solo) this.active = 'percy';
    this.checkpoint = {
      percy: { x: this.cats.percy.x, y: this.cats.percy.y },
      schmoe: { x: this.cats.schmoe.x, y: this.cats.schmoe.y },
    };
    this.say(this.level.blurb);
  }

  say(text: string) {
    this.message = text;
    this.messageT = 4;
    this.events.push({ kind: 'say', text });
  }

  cat(id: CatId = this.active) {
    return this.cats[id];
  }

  private solids(): Rect[] {
    const out: Rect[] = [];
    for (const p of this.platforms) {
      const y = this.platformY(p);
      if (!p.oneWay) out.push({ x: p.x, y, w: p.w, h: p.h });
    }
    for (const b of this.pushables) out.push(b);
    for (const g of this.gates) {
      if (g.shut > 0.05) {
        const closed = (g.h - g.gap) * g.shut;
        out.push({ x: g.x, y: g.y, w: g.w, h: Math.max(8, closed) });
      }
    }
    if (this.level.boss && this.jammed < 3 && this.doorOpen <= 0) {
      out.push({ x: 1680, y: 1080, w: 36, h: 200 });
    }
    return out;
  }

  platformY(p: Platform) {
    if (!p.bob) return p.y;
    return p.y + Math.sin(this.time * p.bob.speed + p.bob.phase) * p.bob.amp;
  }

  private landers(): Rect[] {
    const out: Rect[] = [];
    for (const p of this.platforms) out.push({ x: p.x, y: this.platformY(p), w: p.w, h: p.oneWay ? 16 : p.h });
    for (const b of this.pushables) out.push({ x: b.x, y: b.y, w: b.w, h: 16 });
    return out;
  }

  update(dt: number, input: Controls) {
    if (this.won) return;
    this.events = [];
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    this.movePlatformRiders(dt);
    this.updateGates(dt);
    this.updateBoss(dt, input);

    if (input.swapPressed && !this.level.solo) {
      this.active = this.active === 'percy' ? 'schmoe' : 'percy';
      this.events.push({ kind: 'swap' });
    }
    if (input.waitPressed) this.waiting = !this.waiting;

    const order: CatId[] = this.level.solo ? [this.level.solo] : ['percy', 'schmoe'];
    for (const id of order) {
      const controlled = id === this.active;
      const ctl = controlled ? input : this.followInput(id);
      this.stepCat(this.cats[id], ctl, dt, controlled);
    }
    if (this.level.solo === 'schmoe') {
      // Percy waits on the floor until the latch opens his door, then walks to the exit.
      if (this.flags.latch) this.stepCat(this.cats.percy, this.percyExitWalk(), dt, false);
    }
    if (this.level.solo === 'percy') {
      this.cats.schmoe.x = this.cats.percy.x;
      this.cats.schmoe.y = this.cats.percy.y;
    }

    this.stepPushables(dt);
    this.collect();
    this.hazards(dt);
    this.fearTick(dt);
    this.checkWin();
    if (this.messageT <= 0) this.message = '';
  }

  private percyExitWalk(): Controls {
    const p = this.cats.percy;
    const tx = this.level.exit.x + 20;
    return { ...EMPTY, right: p.x < tx - 8, left: p.x > tx + 40, zoomPressed: false };
  }

  private followInput(id: CatId): Controls {
    if (this.waiting || this.level.solo) return EMPTY;
    const me = this.cats[id];
    const lead = this.cats[this.active];
    const dx = lead.x - me.x;
    const ctl = { ...EMPTY };
    if (Math.abs(dx) > 72) {
      ctl.right = dx > 0;
      ctl.left = dx < 0;
    }
    const dir = dx >= 0 ? 1 : -1;
    if (me.onGround && (this.wallAhead(me, dir) || this.gapAhead(me, dir))) ctl.jumpPressed = true;
    if (lead.y + lead.h < me.y - 30 && me.onGround) ctl.jumpPressed = true;
    if (me.onGround && this.wallAhead(me, dir) && id === 'schmoe') ctl.jumpPressed = true;
    return ctl;
  }

  private wallAhead(c: Cat, dir: number) {
    const probe = { x: dir > 0 ? c.x + c.w + 2 : c.x - 8, y: c.y + 10, w: 8, h: c.h - 20 };
    return this.solids().some((s) => overlap(probe, s));
  }

  private gapAhead(c: Cat, dir: number) {
    if (!c.onGround) return false;
    const probeX = dir > 0 ? c.x + c.w + 16 : c.x - 16;
    const foot = c.y + c.h;
    for (const p of this.platforms) {
      const y = this.platformY(p);
      if (probeX >= p.x && probeX <= p.x + p.w && Math.abs(y - foot) < 36) return false;
    }
    for (const b of this.pushables) {
      if (probeX >= b.x && probeX <= b.x + b.w && Math.abs(b.y - foot) < 36) return false;
    }
    return true;
  }

  private movePlatformRiders(dt: number) {
    for (const p of this.platforms) {
      if (!p.bob) continue;
      const prev = p.y + Math.sin((this.time - dt) * p.bob.speed + p.bob.phase) * p.bob.amp;
      const now = this.platformY(p);
      const dy = now - prev;
      for (const c of Object.values(this.cats)) {
        if (!c.onGround) continue;
        if (c.x + c.w > p.x && c.x < p.x + p.w && Math.abs(feet(c) - prev) < 8) {
          c.y += dy;
        }
      }
    }
  }

  private updateGates(dt: number) {
    for (const g of this.gates) {
      if (g.id === 'vent-door') {
        g.shut = this.flags.latch ? 0 : 1;
        g.open = !!this.flags.latch;
        continue;
      }
      const near = Object.values(this.cats).some((c) => Math.abs(c.x - g.x) < 520);
      if (g.armFlag === 'near-gate' && near) this.flags['near-gate'] = true;
      if (!g.armFlag && this.time > 0.4) g.armed = true;
      if (g.armFlag && this.flags[g.armFlag]) g.armed = true;
      if (g.armed && !g.open) {
        g.shut = Math.min(1, g.shut + dt / 1.1);
      }
      // A zoomies dash through the gap pops the gate back open for the other cat.
      const percy = this.cats.percy;
      if (g.shut > 0.8 && percy.zoomT > 0 && Math.abs(percy.x + percy.w / 2 - g.x) < 50) {
        g.open = true;
        g.shut = 0;
        this.flags[g.id] = true;
        this.events.push({ kind: 'gate' });
        this.say('The gate pops open!');
      }
      if (g.open) g.shut = Math.max(0, g.shut - dt * 2);
    }
  }

  private updateBoss(dt: number, input: Controls) {
    if (!this.level.boss) return;
    if (this.doorOpen > 0) this.doorOpen -= dt;
    const sch = this.cats.schmoe;
    for (const p of this.level.pickups) {
      if (this.flags[p.id]) continue;
      if (Math.hypot(sch.x + sch.w / 2 - p.x, sch.y + sch.h / 2 - p.y) < p.r + 30) {
        const need = p.id === 'btn1' ? 0 : p.id === 'btn2' ? 1 : 2;
        if (this.jammed !== need) continue;
        this.flags[p.id] = true;
        this.doorOpen = 5.5;
        this.say('The washer door swings open!');
        this.events.push({ kind: 'door' });
      }
    }
    const percy = this.cats.percy;
    const atDoor = percy.x + percy.w > 1640 && percy.x < 1760 && feet(percy) > 1140 && feet(percy) < 1320;
    if (this.doorOpen > 0 && atDoor && (percy.zoomT > 0 || input.actionPressed || percy.x > 1720)) {
      this.jammed++;
      this.doorOpen = 0;
      this.bossPhase = this.jammed;
      this.flags['btn' + this.jammed] = true;
      this.events.push({ kind: 'jam' });
      this.say(this.jammed >= 3 ? 'The cell unlocks! Captain Laundry is free!' : `Door jammed! Phase ${this.jammed} of 3.`);
      if (this.jammed >= 3) this.flags.rescued = true;
    }
  }

  private stepCat(c: Cat, input: Controls, dt: number, controlled: boolean) {
    if (c.bolted > 0) {
      c.bolted -= dt;
      const hide = this.nearestHide(c);
      if (hide) {
        c.vx = hide.x + hide.w / 2 > c.x ? 420 : -420;
        c.face = c.vx > 0 ? 1 : -1;
      }
    } else {
      const speed = c.id === 'percy' ? PERCY_SPEED : SCHMOE_SPEED;
      let ax = 0;
      if (input.left) ax -= 1;
      if (input.right) ax += 1;
      if (ax) c.face = ax > 0 ? 1 : -1;
      const zooming = c.zoomT > 0;
      const target = ax * (zooming ? ZOOM_SPEED : speed);
      c.vx += (target - c.vx) * Math.min(1, dt * (c.onGround ? 14 : 8));
      if (!ax && c.onGround && !zooming) c.vx *= Math.max(0, 1 - dt * 12);
    }

    if (c.zoomCd > 0) c.zoomCd -= dt;
    if (c.zoomT > 0) {
      c.zoomT -= dt;
      c.h = 64;
    } else if (c.id === 'percy') {
      const stand = 112;
      if (c.h !== stand) {
        c.y -= stand - c.h;
        c.h = stand;
      }
    }

    if (controlled && input.zoomPressed && c.id === 'percy' && c.zoomCd <= 0 && c.bolted <= 0) {
      c.zoomT = 0.42;
      c.zoomCd = 1.15;
      c.vx = c.face * ZOOM_SPEED;
      c.y += c.h - 64;
      c.h = 64;
      this.events.push({ kind: 'zoom' });
      this.knockNear(c);
    }

    if (input.jumpPressed) c.jumpBuf = 0.12;
    else c.jumpBuf -= dt;
    if (c.onGround) c.coyote = 0.1;
    else c.coyote -= dt;

    const canJump = c.coyote > 0 || (c.id === 'schmoe' && c.wall !== 0);
    if (c.jumpBuf > 0 && canJump && c.bolted <= 0) {
      const jv = c.id === 'percy' ? PERCY_JUMP : SCHMOE_JUMP;
      c.vy = -jv;
      if (c.id === 'schmoe' && c.wall !== 0 && !c.onGround) {
        c.vx = -c.wall * 460;
        c.face = c.vx > 0 ? 1 : -1;
      }
      c.onGround = false;
      c.coyote = 0;
      c.jumpBuf = 0;
      this.events.push({ kind: 'jump' });
    }
    if (!input.jump && c.vy < -200) c.vy += GRAV * dt * 0.55;

    c.vy += GRAV * dt;
    if (c.vy > 1400) c.vy = 1400;

    this.moveX(c, c.vx * dt);
    this.moveY(c, c.vy * dt);
    c.anim += dt * (Math.abs(c.vx) > 20 ? 10 : 3);

    if (controlled && input.actionPressed) this.doAction(c);

    // Schmoe ledge climb
    if (c.id === 'schmoe' && !c.onGround && c.vy > -40) {
      const ledge = this.ledge(c);
      if (ledge && (input.up || input.jump)) {
        c.y = ledge - c.h;
        c.vy = 0;
        c.onGround = true;
      }
    }

    c.x = Math.max(0, Math.min(this.level.w - c.w, c.x));
    if (c.y > this.level.h + 80) this.respawn();
  }

  private ledge(c: Cat): number | null {
    const dir = c.face;
    const hx = dir > 0 ? c.x + c.w + 4 : c.x - 4;
    for (const p of this.platforms) {
      const y = this.platformY(p);
      if (hx >= p.x && hx <= p.x + p.w && c.y < y + 8 && c.y + 28 > y && feet(c) > y + 10) return y;
    }
    return null;
  }

  private moveX(c: Cat, dx: number) {
    c.x += dx;
    c.wall = 0;
    for (const s of this.solids()) {
      if (!overlap(c, s)) continue;
      // Feet already clearing the top can pass over carts, drums and low steps.
      if (feet(c) <= s.y + 12) continue;
      if (dx > 0) c.x = s.x - c.w;
      else if (dx < 0) c.x = s.x + s.w;
      c.vx = 0;
      c.wall = dx > 0 ? 1 : -1;
    }
  }

  private moveY(c: Cat, dy: number) {
    const prevFeet = feet(c);
    c.y += dy;
    c.onGround = false;
    if (dy >= 0) {
      for (const s of this.landers()) {
        if (c.x + c.w <= s.x + 4 || c.x >= s.x + s.w - 4) continue;
        if (prevFeet <= s.y + 6 && feet(c) >= s.y) {
          c.y = s.y - c.h;
          c.vy = 0;
          c.onGround = true;
        }
      }
    }
    for (const s of this.solids()) {
      if (!overlap(c, s)) continue;
      // Land only when the feet crossed the top. A jump beside a cart must not
      // snap the cat down to the cart's bottom, which sits on the floor.
      if (dy >= 0 && prevFeet <= s.y + 8) {
        c.y = s.y - c.h;
        c.vy = 0;
        c.onGround = true;
      } else if (dy < 0 && prevFeet - c.h >= s.y + s.h - 8) {
        c.y = s.y + s.h;
        c.vy = 0;
      }
    }
  }

  private doAction(c: Cat) {
    if (c.id === 'percy') {
      let best: PushBody | null = null;
      let bestD = 80;
      for (const b of this.pushables) {
        const d = Math.abs(b.x + b.w / 2 - (c.x + c.w / 2));
        const closeY = Math.abs(b.y + b.h - feet(c)) < 40;
        if (closeY && d < bestD + b.w / 2) {
          best = b;
          bestD = d;
        }
      }
      if (best) {
        best.vx = c.face * 280;
        best.falling = false;
        this.events.push({ kind: 'shove' });
      }
    } else {
      for (const b of this.pushables) {
        if (b.placed) continue;
        if (Math.abs(b.x - c.x) < 140 && Math.abs(b.y - c.y) < 120) {
          b.falling = true;
          b.vy = 160;
          b.y += 14;
          this.events.push({ kind: 'knock' });
          this.say('The basket tumbles down!');
        }
      }
      for (const p of this.level.pickups) {
        if (p.who !== 'schmoe' && p.who !== 'any') continue;
        if (this.level.boss) continue;
        if (Math.hypot(c.x + c.w / 2 - p.x, c.y - p.y) < p.r + 50 || Math.hypot(c.x + c.w / 2 - p.x, feet(c) - p.y) < p.r + 40) {
          this.flags[p.id] = true;
          this.events.push({ kind: 'pickup' });
          this.say(p.id === 'keycard' ? 'Schmoe got the keycard!' : 'Schmoe opened the vent!');
        }
      }
    }
    // Keycard can also be grabbed by touching it.
  }

  private knockNear(c: Cat) {
    for (const b of this.pushables) {
      if (Math.abs(b.x - c.x) < 160 && Math.abs(b.y + b.h - feet(c)) < 50) b.vx = c.face * 360;
    }
  }

  private stepPushables(dt: number) {
    for (const b of this.pushables) {
      if (b.placed) continue;
      const prevBottom = b.y + b.h;
      b.vy += GRAV * dt;
      b.y += b.vy * dt;
      b.x += b.vx * dt;
      b.vx *= Math.max(0, 1 - dt * 3);
      let landed = false;
      for (const p of this.platforms) {
        const y = this.platformY(p);
        if (b.x + b.w < p.x || b.x > p.x + p.w) continue;
        if (b.vy >= 0 && prevBottom <= y + 6 && b.y + b.h >= y) {
          b.y = y - b.h;
          b.vy = 0;
          b.falling = false;
          landed = true;
        }
      }
      if (!landed && b.y > this.level.h) b.y = this.level.h - b.h;
      if (b.slot && overlap({ x: b.x + b.w / 2, y: b.y + b.h / 2, w: 1, h: 1 }, b.slot)) {
        b.placed = true;
        b.vx = 0;
        b.vy = 0;
        this.flags[b.id] = true;
        this.events.push({ kind: 'place' });
        this.say(b.kind === 'cart' ? 'The cart blocks the security light!' : b.kind === 'drum' ? 'The drum blocks the flashlight!' : 'Basket step ready!');
      }
      b.x = Math.max(0, Math.min(this.level.w - b.w, b.x));
    }
  }

  private collect() {
    for (const c of Object.values(this.cats)) {
      if (this.level.solo && c.id !== this.level.solo && !(this.level.solo === 'schmoe' && c.id === 'percy')) continue;
      for (const item of this.level.collectibles) {
        if (this.taken.has(item.id)) continue;
        if (Math.hypot(c.x + c.w / 2 - item.x, c.y + c.h / 2 - item.y) < 54) {
          this.taken.add(item.id);
          this.events.push({ kind: item.kind });
        }
      }
      for (const p of this.level.pickups) {
        if (this.level.boss || this.flags[p.id]) continue;
        if (p.who !== 'any' && p.who !== c.id) continue;
        if (Math.hypot(c.x + c.w / 2 - p.x, c.y + 20 - p.y) < p.r + 28) {
          this.flags[p.id] = true;
          this.events.push({ kind: 'pickup' });
          this.say(p.id === 'keycard' ? 'Schmoe got the keycard!' : 'The vent is open!');
        }
      }
    }
  }

  lightBlocked() {
    return this.pushables.some((b) => b.placed && (b.kind === 'cart' || b.kind === 'drum'));
  }

  hazardActive(h: { kind: string; period?: number; phase?: number; duty?: number; x: number }) {
    if (!h.period) return true;
    const t = (this.time + (h.phase ?? 0)) % h.period;
    if (h.kind === 'flash') {
      // Drum in the matching slot blocks that beam.
      const drum = this.pushables.find((b) => b.kind === 'drum' && b.placed && Math.abs(b.x - h.x) < 280);
      if (drum) return false;
      return t < h.period * 0.45;
    }
    if (h.kind === 'hanger') return true;
    return t < h.period * (h.duty ?? 0.3);
  }

  hangerX(h: { x: number; period?: number; phase?: number }) {
    const period = h.period ?? 2;
    return h.x + Math.sin(((this.time + (h.phase ?? 0)) / period) * Math.PI * 2) * 70;
  }

  private hazards(dt: number) {
    void dt;
    for (const h of this.level.hazards) {
      if (h.kind === 'light') {
        if (this.lightBlocked()) continue;
        for (const c of Object.values(this.cats)) {
          if (this.level.solo && c.id !== this.level.solo) continue;
          if (overlap(c, h)) this.spot('Caught in the security light!');
        }
      }
      if (h.kind === 'flash' && this.hazardActive(h)) {
        const p = this.cats.percy;
        if (overlap(p, { x: h.x, y: h.y, w: h.w, h: h.h }) && p.zoomT <= 0) this.spot('The night guard spotted Percy!');
      }
      if (h.kind === 'hanger') {
        const box = { x: this.hangerX(h), y: h.y, w: h.w, h: h.h };
        for (const c of Object.values(this.cats)) {
          if (overlap(c, box)) {
            c.vx = c.x < box.x ? -280 : 280;
            c.vy = -200;
          }
        }
      }
    }
  }

  private spot(msg: string) {
    this.say(msg);
    this.events.push({ kind: 'spot' });
    this.respawn();
  }

  private respawn() {
    this.cats.percy.x = this.checkpoint.percy.x;
    this.cats.percy.y = this.checkpoint.percy.y;
    this.cats.schmoe.x = this.checkpoint.schmoe.x;
    this.cats.schmoe.y = this.checkpoint.schmoe.y;
    this.cats.percy.vx = this.cats.percy.vy = 0;
    this.cats.schmoe.vx = this.cats.schmoe.vy = 0;
    this.fear = Math.min(this.fear, 40);
  }

  private nearestHide(c: Cat) {
    let best = this.level.hides[0];
    let bestD = Infinity;
    for (const h of this.level.hides) {
      const d = Math.abs(h.x - c.x);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  private fearTick(dt: number) {
    if (this.level.solo === 'percy') {
      this.fear = 0;
      return;
    }
    const s = this.cats.schmoe;
    const p = this.cats.percy;
    let rise = 0;
    s.hidden = this.level.hides.some((h) => overlap(s, h));
    for (const h of this.level.hazards) {
      if ((h.kind === 'vent' || h.kind === 'steam' || h.kind === 'clank' || h.kind === 'light' || h.kind === 'flash') && this.hazardActive(h) && overlap(s, h)) {
        rise += h.kind === 'vent' ? 38 : 32;
      }
    }
    const near = Math.hypot(s.x - p.x, s.y - p.y) < 220;
    if (s.hidden) this.fear -= 46 * dt;
    else if (near) this.fear -= 28 * dt;
    else this.fear -= 6 * dt;
    this.fear += rise * dt;
    this.fear = Math.max(0, Math.min(100, this.fear));
    if (this.fear >= 100 && s.bolted <= 0) {
      s.bolted = 1.4;
      this.bolts++;
      this.fear = 55;
      this.events.push({ kind: 'bolt' });
      this.say('Schmoe bolts for a hiding spot!');
    }
  }

  private inExit(c: Cat) {
    const e = this.level.exit;
    return c.x + c.w > e.x - 80 && c.x < e.x + e.w + 80 && feet(c) > e.y - 10 && c.y < e.y + e.h + 10;
  }

  private checkWin() {
    if (this.level.id === 2 && !this.flags.keycard) return;
    if (this.level.boss && this.jammed < 3) return;
    if (this.level.id === 5 && !this.flags.latch) return;
    const need: CatId[] = this.level.solo === 'percy' ? ['percy'] : this.level.solo === 'schmoe' ? ['schmoe', 'percy'] : ['percy', 'schmoe'];
    if (need.every((id) => this.inExit(this.cats[id]))) {
      this.won = true;
      this.events.push({ kind: 'win' });
    }
  }

  stars() {
    const total = this.level.collectibles.length;
    const got = this.level.collectibles.filter((c) => this.taken.has(c.id)).length;
    let s = 1;
    if (got >= Math.ceil(total / 2)) s = 2;
    if (got >= total && this.bolts === 0) s = 3;
    return s;
  }
}
