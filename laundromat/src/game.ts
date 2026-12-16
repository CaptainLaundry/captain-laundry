// Captain Laundry's Laundromat: a time-management game. Take each customer's laundry, wash it, dry
// it, fold it and hand the bag back before their patience runs out.
import { canvas, drawText, INK } from '../../quest/src/gfx';
import { Dir } from '../../quest/src/hero';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { Art, background, LoadArt, TAGS } from './art';
import { sound, Track } from './audio';
import { Input } from './input';

export const W = 400;
export const H = 288;
const HUD = 20;
const DAYS = 10;
const DAY_LEN = 150;
const MAX_CARRY = 2;
const MAX_ACTIONS = 5;
const SAVE_KEY = 'cllm-save';

const WASH_X = (i: number) => 74 + i * 36;
const DRY_X = (i: number) => 256 + i * 36;
const MACH_Y = 24;
const TABLE_X = [112, 196, 280];
const TABLE_Y = 130;
const GAPS = [98, 184, 268, 352];
const BAND: [number, number] = [124, 172];
const QUEUE_Y = [118, 146, 174, 202, 230];
const QUEUE_X = 22;
const SEATS: [number, number][] = [
  ...[0, 1, 2, 3, 4, 5].map((i) => [74 + i * 24, 262] as [number, number]),
  [228, 270],
  [250, 270],
  [272, 270],
];
const COFFEE: [number, number] = [292, 234];
const VAN: [number, number] = [338, 252];

type LoadState = 'dirty' | 'washing' | 'wet' | 'drying' | 'dry' | 'folding' | 'folded';
type Kind = 'regular' | 'hurry' | 'granny' | 'delivery';
type CustState = 'arrive' | 'queue' | 'toSeat' | 'seated' | 'leave';
type StKind = 'washer' | 'dryer' | 'table';
type Mode = 'title' | 'how' | 'intro' | 'play' | 'pause' | 'results' | 'shop' | 'end';
type Pt = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

interface Load {
  cust: Cust;
  tag: number;
  state: LoadState;
  deadline: number;
}
interface Cust {
  id: number;
  kind: Kind;
  sprite: HTMLCanvasElement;
  tag: number;
  x: number;
  y: number;
  path: Pt[];
  state: CustState;
  patience: number;
  spot: number;
  seat: number;
  load: Load;
  mood: 'happy' | 'angry' | null;
  walkT: number;
}
interface Station {
  kind: StKind;
  i: number;
  x: number;
  y: number;
  ax: number;
  ay: number;
  load: Load | null;
  t: number;
  dur: number;
  folder: 'captain' | 'partner' | null;
}
type Target = { kind: 'station'; st: Station } | { kind: 'cust'; c: Cust } | { kind: 'van' };
interface Walker {
  x: number;
  y: number;
  path: Pt[];
  dir: Dir;
  walkT: number;
  busy: number;
}
interface Pop {
  text: string;
  x: number;
  y: number;
  col: string;
  t: number;
}
interface Button {
  key: string;
  r: Rect;
  act: () => void;
}
interface Upgrade {
  id: string;
  name: string;
  desc: string;
  cost: number[];
}
export interface Save {
  day: number;
  cash: number;
  up: Record<string, number>;
  stars: number[];
}

const UPGRADES: Upgrade[] = [
  { id: 'washer', name: 'EXTRA WASHER', desc: '+1 washer', cost: [60, 100] },
  { id: 'dryer', name: 'EXTRA DRYER', desc: '+1 dryer', cost: [70, 120] },
  { id: 'table', name: 'FOLD TABLE', desc: '+1 table', cost: [50, 90] },
  { id: 'turboW', name: 'TURBO WASH', desc: 'Washes faster', cost: [80, 140] },
  { id: 'turboD', name: 'HOT DRYERS', desc: 'Dries faster', cost: [80, 140] },
  { id: 'shoes', name: 'RUN SHOES', desc: 'Walk faster', cost: [60] },
  { id: 'coffee', name: 'COFFEE BAR', desc: '+30% patience', cost: [90] },
  { id: 'partner', name: 'IRONING GIRL', desc: 'Folds for you', cost: [150] },
  { id: 'van', name: 'DELIVERY VAN', desc: 'Delivery jobs', cost: [180] },
];

const GOALS = [50, 80, 105, 130, 150, 170, 190, 210, 230, 250];
const TIPS = [
  'Tap a customer to take their laundry, then tap a washer.',
  'You can carry two loads at once. Plan your trips!',
  'Doing the same job twice in a row earns a CHAIN bonus.',
  'Hurried customers in suits tip big but have little patience.',
  'Spend your tips between days on upgrades.',
  'Grannies are patient, but they still like it fast.',
  'Tap several things in a row: Captain Laundry does them in order.',
  'Keep the dryers busy. They are usually the bottleneck.',
  'Happy customers (lots of hearts) tip the most.',
  'Last day before the grand reopening. Make it count!',
];
const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

function freshSave(): Save {
  return { day: 1, cash: 0, up: {}, stars: [] };
}
function loadSave(): Save | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v.day === 'number') return { ...freshSave(), ...v };
  } catch {
    /* private mode */
  }
  return null;
}

export class Game {
  buf = canvas(W, H);
  g = this.buf.getContext('2d')!;
  mode: Mode = 'title';
  t = 0;
  modeT = 0;
  auto = false;
  speed = 1;

  save: Save = loadSave() ?? freshSave();
  day = 1;
  clock = 0;
  earned = 0;
  tips = 0;
  served = 0;
  lost = 0;
  chain = 0;
  bestChain = 0;
  private lastJob = '';
  private schedule: { at: number; kind: Kind }[] = [];
  private nextCust = 1;

  custs: Cust[] = [];
  stations: Station[] = [];
  hero: Walker & { carry: Load[]; queue: Target[] } = { x: 200, y: 200, path: [], dir: 'down', walkT: 0, busy: 0, carry: [], queue: [] };
  partner: Walker & { task: Station | null } = { x: 330, y: 206, path: [], dir: 'down', walkT: 0, busy: 0, task: null };
  deliveries: Load[] = [];
  private pops: Pop[] = [];
  private nope: { x: number; y: number; t: number } | null = null;
  private buttons: Button[] = [];
  private focus = '';
  private kb = false;
  private result = { passed: false, stars: 0 };

  private bg = background(W, H);
  private logoImg = logo('LAUNDROMAT', 16, 2, '#ffffff', '#cfe6ff');

  constructor(
    public art: Art,
    public input: Input,
    public debug = false,
  ) {
    if (debug) window.addEventListener('keydown', (e) => this.debugKey(e.code));
  }

  private lvl(id: string) {
    return this.save.up[id] ?? 0;
  }

  private setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.focus = '';
  }

  private music(tr: Track | null) {
    if (tr) sound.startMusic(tr);
    else sound.stopMusic();
  }

  private persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* private mode */
    }
  }

  // ------------------------------------------------------------------ day setup
  startDay(day = this.save.day) {
    this.day = Math.max(1, Math.min(DAYS, day));
    this.clock = 0;
    this.earned = this.tips = this.served = this.lost = 0;
    this.chain = this.bestChain = 0;
    this.lastJob = '';
    this.custs = [];
    this.deliveries = [];
    this.pops = [];
    this.hero = { x: 200, y: 200, path: [], dir: 'down', walkT: 0, busy: 0, carry: [], queue: [] };
    this.partner = { x: 330, y: 206, path: [], dir: 'down', walkT: 0, busy: 0, task: null };
    const st: Station[] = [];
    const wDur = 8 * Math.pow(0.75, this.lvl('turboW')),
      dDur = 8 * Math.pow(0.75, this.lvl('turboD'));
    for (let i = 0; i < 3 + this.lvl('washer'); i++) st.push({ kind: 'washer', i, x: WASH_X(i), y: MACH_Y, ax: WASH_X(i) + 16, ay: 80, load: null, t: 0, dur: wDur, folder: null });
    for (let i = 0; i < 2 + this.lvl('dryer'); i++) st.push({ kind: 'dryer', i, x: DRY_X(i), y: MACH_Y, ax: DRY_X(i) + 16, ay: 80, load: null, t: 0, dur: dDur, folder: null });
    for (let i = 0; i < 1 + this.lvl('table'); i++) st.push({ kind: 'table', i, x: TABLE_X[i], y: TABLE_Y, ax: TABLE_X[i] + 22, ay: 182, load: null, t: 0, dur: 2.4, folder: null });
    this.stations = st;
    const d = this.day;
    const n = 6 + Math.round(d * 1.5);
    const sched: { at: number; kind: Kind }[] = [];
    for (let i = 0; i < n; i++) {
      const at = 2 + (i / n) * DAY_LEN * 0.82 + (Math.random() - 0.5) * 6;
      const r = Math.random();
      let kind: Kind = 'regular';
      if (this.lvl('van') && d >= 2 && r < 0.25) kind = 'delivery';
      else if (d >= 2 && r < 0.4 + d * 0.02) kind = 'hurry';
      else if (r > 0.82) kind = 'granny';
      sched.push({ at: Math.max(1, at), kind });
    }
    this.schedule = sched.sort((a, b) => a.at - b.at);
    this.setMode('intro');
    this.music('shop');
  }

  private spawnCust(kind: Kind) {
    const spot = QUEUE_Y.findIndex((_, i) => !this.custs.some((c) => c.spot === i && (c.state === 'queue' || c.state === 'arrive')));
    if (spot < 0) {
      this.lost++;
      this.popAt('LINE FULL!', 40, H - 30, '#ff8a7a');
      return;
    }
    const used = new Set(this.custs.filter((c) => c.state !== 'leave').map((c) => c.tag));
    let tag = Math.floor(Math.random() * TAGS.length);
    for (let k = 0; k < TAGS.length && used.has(tag); k++) tag = (tag + 1) % TAGS.length;
    const A = this.art;
    const sprite = kind === 'hurry' ? A.hurry : kind === 'granny' ? A.granny : A.regulars[Math.floor(Math.random() * A.regulars.length)];
    const c: Cust = {
      id: this.nextCust++,
      kind,
      sprite,
      tag,
      x: 16,
      y: H + 16,
      path: [{ x: QUEUE_X, y: QUEUE_Y[spot] }],
      state: 'arrive',
      patience: 5,
      spot,
      seat: -1,
      load: null as unknown as Load,
      mood: null,
      walkT: 0,
    };
    c.load = { cust: c, tag, state: 'dirty', deadline: 0 };
    this.custs.push(c);
    sound.play('bell');
  }

  // ------------------------------------------------------------------ helpers
  private route(from: Pt, to: Pt): Pt[] {
    const cross = (from.y < BAND[0] && to.y > BAND[1]) || (from.y > BAND[1] && to.y < BAND[0]);
    const blocked = (x: number) => this.stations.some((s) => s.kind === 'table' && x > s.x - 6 && x < s.x + 64);
    if (!cross || (!blocked(from.x) && !blocked(to.x) && Math.abs(from.x - to.x) < 4)) return [to];
    const mid = (from.x + to.x) / 2;
    const gx = GAPS.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
    return [
      { x: gx, y: from.y },
      { x: gx, y: to.y },
      to,
    ];
  }

  private access(tg: Target): Pt {
    if (tg.kind === 'station') return { x: tg.st.ax, y: tg.st.ay };
    if (tg.kind === 'van') return { x: VAN[0] + 8, y: VAN[1] - 14 };
    const c = tg.c;
    if (c.state === 'seated' || c.state === 'toSeat') return { x: SEATS[c.seat][0], y: SEATS[c.seat][1] - 34 };
    return { x: QUEUE_X + 26, y: QUEUE_Y[c.spot] };
  }

  private walk(w: Walker, dt: number, speed: number): boolean {
    const p = w.path[0];
    if (!p) return false;
    const dx = p.x - w.x,
      dy = p.y - w.y;
    const d = Math.hypot(dx, dy);
    const step = speed * dt;
    if (Math.abs(dx) > Math.abs(dy)) w.dir = dx > 0 ? 'right' : 'left';
    else if (d > 0.5) w.dir = dy > 0 ? 'down' : 'up';
    w.walkT += dt;
    if (d <= step) {
      w.x = p.x;
      w.y = p.y;
      w.path.shift();
      return w.path.length === 0;
    }
    w.x += (dx / d) * step;
    w.y += (dy / d) * step;
    return false;
  }

  private popAt(text: string, x: number, y: number, col: string) {
    this.pops.push({ text, x, y, col, t: 1.4 });
  }

  private job(kind: string) {
    if (kind === this.lastJob) {
      this.chain++;
      if (this.chain >= 2) {
        const bonus = this.chain - 1;
        this.earned += bonus;
        this.popAt(`CHAIN x${this.chain} +$${bonus}`, this.hero.x, this.hero.y - 46, '#a8f4f8');
        sound.play('chain');
      }
    } else this.chain = 1;
    this.bestChain = Math.max(this.bestChain, this.chain);
    this.lastJob = kind;
  }

  private loseCust(c: Cust) {
    c.mood = 'angry';
    c.state = 'leave';
    c.path = this.route(c, { x: 16, y: H + 20 });
    this.lost++;
    sound.play('angry');
    this.popAt('TOO SLOW!', c.x, c.y - 40, '#ff8a7a');
    const l = c.load;
    for (const s of this.stations)
      if (s.load === l) {
        s.load = null;
        s.folder = null;
      }
    this.hero.carry = this.hero.carry.filter((x) => x !== l);
    this.deliveries = this.deliveries.filter((x) => x !== l);
    if (this.partner.task?.load === null) this.partner.task = null;
  }

  private pay(c: Cust, x: number, y: number) {
    const base = { regular: 12, hurry: 15, granny: 10, delivery: 16 }[c.kind];
    const mult = { regular: 2, hurry: 3, granny: 1.5, delivery: 2 }[c.kind];
    const tip = Math.round(Math.max(0, c.patience) * mult);
    this.earned += base + tip;
    this.tips += tip;
    this.served++;
    sound.play('cash');
    this.popAt(`+$${base + tip}`, x, y - 44, '#7dff8a');
    if (tip >= 8) this.popAt('GREAT!', x, y - 56, '#ffe066');
  }

  // ------------------------------------------------------------------ actions
  private enqueue(tg: Target) {
    if (this.hero.queue.length >= MAX_ACTIONS) {
      sound.play('nope');
      return;
    }
    this.hero.queue.push(tg);
    sound.play('queue');
    if (this.hero.queue.length === 1 && !this.hero.busy && !this.hero.path.length) this.startNext();
  }

  private startNext() {
    const h = this.hero;
    const tg = h.queue[0];
    if (!tg) return;
    if (tg.kind === 'cust' && tg.c.state === 'leave') {
      h.queue.shift();
      this.startNext();
      return;
    }
    h.path = this.route(h, this.access(tg));
    if (!h.path.length || (Math.abs(h.x - this.access(tg).x) < 1 && Math.abs(h.y - this.access(tg).y) < 1)) h.path = [];
  }

  private arrive(tg: Target) {
    const h = this.hero;
    const fail = (x: number, y: number) => {
      this.nope = { x, y, t: 0.8 };
      sound.play('nope');
    };
    if (tg.kind === 'cust') {
      const c = tg.c;
      if (c.state === 'leave') return;
      h.dir = c.state === 'queue' ? 'left' : 'down';
      if (c.state === 'queue' || c.state === 'arrive') {
        if (h.carry.length >= MAX_CARRY) return fail(c.x, c.y - 30);
        h.carry.push(c.load);
        c.patience = Math.min(5, c.patience + 1);
        sound.play('pick');
        this.job('take');
        h.busy = 0.25;
        if (c.kind === 'delivery') {
          c.load.deadline = 75;
          this.deliveries.push(c.load);
          c.state = 'leave';
          c.mood = 'happy';
          c.path = [{ x: 16, y: H + 20 }];
          this.popAt('DELIVER IT!', c.x + 10, c.y - 40, '#ffe066');
          return;
        }
        const free = SEATS.findIndex((_, i) => !this.custs.some((o) => o.seat === i && o.state !== 'leave'));
        c.seat = free < 0 ? SEATS.length - 1 : free;
        c.state = 'toSeat';
        c.spot = -1;
        c.path = this.route(c, { x: SEATS[c.seat][0], y: SEATS[c.seat][1] });
        return;
      }
      const bag = h.carry.find((l) => l.cust === c && l.state === 'folded');
      if (!bag || c.state !== 'seated') return fail(c.x, c.y - 30);
      h.carry = h.carry.filter((l) => l !== bag);
      this.job('serve');
      this.pay(c, c.x, c.y);
      c.mood = 'happy';
      c.state = 'leave';
      c.path = this.route(c, { x: 16, y: H + 20 });
      h.busy = 0.3;
      return;
    }
    if (tg.kind === 'van') {
      h.dir = 'down';
      const bags = h.carry.filter((l) => l.cust.kind === 'delivery' && l.state === 'folded');
      if (!bags.length) return fail(VAN[0] + 28, VAN[1] - 10);
      for (const b of bags) {
        h.carry = h.carry.filter((l) => l !== b);
        this.deliveries = this.deliveries.filter((l) => l !== b);
        this.job('serve');
        b.cust.patience = Math.max(1, Math.min(5, b.deadline / 15));
        this.pay(b.cust, VAN[0] + 28, VAN[1]);
      }
      sound.play('honk');
      h.busy = 0.3;
      return;
    }
    const s = tg.st;
    h.dir = 'up';
    const take = (st: LoadState) => {
      if (s.load?.state !== st || h.carry.length >= MAX_CARRY) return false;
      if (st === 'folded') s.load.state = 'folded';
      h.carry.push(s.load);
      s.load = null;
      sound.play('pick');
      h.busy = 0.25;
      return true;
    };
    const put = (from: LoadState, to: LoadState, job: string) => {
      if (s.load) return false;
      const l = h.carry.find((x) => x.state === from);
      if (!l) return false;
      h.carry = h.carry.filter((x) => x !== l);
      l.state = to;
      s.load = l;
      s.t = 0;
      s.folder = null;
      this.job(job);
      sound.play(to === 'folding' ? 'drop' : 'start');
      h.busy = 0.3;
      return true;
    };
    if (s.kind === 'washer') {
      if (put('dirty', 'washing', 'wash') || take('wet')) return;
    } else if (s.kind === 'dryer') {
      if (put('wet', 'drying', 'dry') || take('dry')) return;
    } else {
      if (put('dry', 'folding', 'fold')) {
        if (!this.lvl('partner')) this.captainFold(s);
        return;
      }
      if (s.load?.state === 'folding' && s.folder === null) {
        this.captainFold(s);
        return;
      }
      if (take('folded')) return;
    }
    fail(s.ax, s.y - 2);
  }

  private captainFold(s: Station) {
    s.folder = 'captain';
    this.hero.busy = Math.max(0.1, s.dur - s.t + 0.05);
  }

  // ------------------------------------------------------------------ input
  hidden() {
    if (this.mode === 'play') this.setMode('pause');
  }

  pointer(kind: 'down' | 'move' | 'up', x: number, y: number) {
    if (kind !== 'down') return;
    this.kb = false;
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      if (inRect(b.r, x, y)) {
        this.focus = b.key;
        b.act();
        return;
      }
    }
    if (this.mode === 'how' || (this.mode === 'intro' && this.modeT > 0.4)) this.advance();
  }

  private advance() {
    if (this.mode === 'how') {
      this.setMode('title');
      sound.play('back');
    } else if (this.mode === 'intro') {
      this.setMode('play');
      this.music('day');
      sound.play('select');
    }
  }

  private nav(dir: 'up' | 'down' | 'left' | 'right') {
    this.kb = true;
    const cur = this.buttons.find((b) => b.key === this.focus);
    if (!cur) {
      this.focus = this.buttons[0]?.key ?? '';
      return;
    }
    const cx = cur.r.x + cur.r.w / 2,
      cy = cur.r.y + cur.r.h / 2;
    let best: Button | null = null,
      bestD = Infinity;
    for (const b of this.buttons) {
      if (b === cur) continue;
      const dx = b.r.x + b.r.w / 2 - cx,
        dy = b.r.y + b.r.h / 2 - cy;
      const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 2) continue;
      const d = along + across * 2.5;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best) {
      this.focus = best.key;
      sound.play('cursor');
    }
  }

  private debugKey(code: string) {
    if (code === 'KeyC') this.save.cash += 500;
    if (this.mode !== 'play') return;
    if (code === 'KeyN') {
      this.clock = DAY_LEN;
      this.schedule = [];
      for (const c of this.custs) if (c.state !== 'leave') this.pay(c, c.x, c.y);
      this.custs = [];
      this.deliveries = [];
      this.earned = Math.max(this.earned, GOALS[this.day - 1] * 1.7);
    } else if (code === 'KeyF') this.speed = this.speed === 1 ? 4 : 1;
    else if (code === 'KeyU') {
      for (const u of UPGRADES) this.save.up[u.id] = u.cost.length;
    }
  }

  // ------------------------------------------------------------------ update
  update(dt: number) {
    this.input.poll();
    this.t += dt;
    this.modeT += dt;
    this.pops = this.pops.filter((p) => (p.t -= dt) > 0);
    if (this.nope) this.nope.t -= dt;
    if (this.mode === 'how' && this.input.events.length && this.modeT > 0.2) {
      this.advance();
      return;
    }
    for (const e of this.input.events) {
      if (e === 'pause') {
        if (this.mode === 'play') {
          this.setMode('pause');
          sound.play('pause');
        } else if (this.mode === 'pause') {
          this.mode = 'play';
          sound.play('pause');
        }
      } else if (e === 'act') {
        if (this.mode === 'how' || this.mode === 'intro') this.advance();
        else {
          const b = this.buttons.find((x) => x.key === this.focus);
          if (b) {
            this.kb = true;
            b.act();
          } else this.nav('down');
        }
      } else this.nav(e);
    }
    if (this.mode === 'title' && this.modeT < dt * 2) this.music('title');
    if (this.auto) {
      if (this.mode === 'title' && this.modeT > 1) this.newGame();
      if (this.mode === 'intro' && this.modeT > 1) this.advance();
      if (this.mode === 'results' && this.modeT > 2) this.afterResults();
      if (this.mode === 'shop' && this.modeT > 1) this.autoShop();
    }
    if (this.mode !== 'play') return;
    for (let k = 0; k < this.speed && this.mode === 'play'; k++) this.tick(dt);
  }

  private tick(dt: number) {
    this.clock += dt;
    while (this.schedule.length && this.schedule[0].at <= this.clock) this.spawnCust(this.schedule.shift()!.kind);
    const rate = (1 + (this.day - 1) * 0.05) * (this.lvl('coffee') ? 0.7 : 1);
    for (const c of [...this.custs]) {
      const km = { regular: 1, hurry: 1.5, granny: 0.7, delivery: 1 }[c.kind];
      if (c.state === 'queue' || c.state === 'arrive') c.patience -= (dt / 10) * rate * km;
      else if (c.state === 'seated' || c.state === 'toSeat') c.patience -= (dt / 21) * rate * km;
      if (c.patience <= 0 && c.state !== 'leave') this.loseCust(c);
      if (c.path.length) {
        const done = this.walk(c as unknown as Walker, dt, c.state === 'leave' ? 70 : 55);
        if (done) {
          if (c.state === 'arrive') c.state = 'queue';
          else if (c.state === 'toSeat') c.state = 'seated';
        }
      }
      if (c.state === 'leave' && !c.path.length) this.custs = this.custs.filter((o) => o !== c);
    }
    for (const l of [...this.deliveries]) {
      l.deadline -= dt * rate;
      if (l.deadline <= 0) {
        this.deliveries = this.deliveries.filter((x) => x !== l);
        this.lost++;
        sound.play('angry');
        this.popAt('LATE DELIVERY!', VAN[0] + 20, VAN[1] - 20, '#ff8a7a');
        for (const s of this.stations) if (s.load === l) s.load = null;
        this.hero.carry = this.hero.carry.filter((x) => x !== l);
      }
    }
    for (const s of this.stations) {
      const l = s.load;
      if (!l) continue;
      if (l.state === 'washing' || l.state === 'drying') {
        s.t += dt;
        if (s.t >= s.dur) {
          l.state = l.state === 'washing' ? 'wet' : 'dry';
          sound.play('ding');
        }
      } else if (l.state === 'folding' && s.folder) {
        const atTable = s.folder === 'captain' ? this.hero.busy > 0 && Math.hypot(this.hero.x - s.ax, this.hero.y - s.ay) < 2 : true;
        if (!atTable) s.folder = null;
        else {
          s.t += dt * (s.folder === 'partner' ? 0.85 : 1);
          if (s.t >= s.dur) {
            l.state = 'folded';
            s.folder = null;
            sound.play('fold');
            this.popAt('FOLDED!', s.x + 29, s.y - 4, '#ffffff');
          }
        }
      }
    }
    this.updateHero(dt);
    if (this.lvl('partner')) this.updatePartner(dt);
    if (this.auto) this.autoPlay();
    if (this.clock >= DAY_LEN && !this.schedule.length && !this.custs.length && !this.deliveries.length) this.endDay();
  }

  private updateHero(dt: number) {
    const h = this.hero;
    if (h.busy > 0) {
      h.busy -= dt;
      if (h.busy <= 0) {
        h.busy = 0;
        this.startNext();
      }
      return;
    }
    if (h.path.length) {
      if (this.walk(h, dt, this.lvl('shoes') ? 108 : 84)) {
        const tg = h.queue.shift();
        if (tg) this.arrive(tg);
        if (!h.busy) this.startNext();
      }
      return;
    }
    if (h.queue.length) {
      const tg = h.queue.shift()!;
      this.arrive(tg);
      if (!h.busy) this.startNext();
    }
  }

  private updatePartner(dt: number) {
    const p = this.partner;
    if (p.task) {
      const s = p.task;
      if (s.load?.state !== 'folding') {
        p.task = null;
        return;
      }
      if (p.path.length) {
        if (this.walk(p, dt, 66)) {
          p.dir = 'up';
          if (s.folder === null) s.folder = 'partner';
          else if (s.folder === 'captain') p.task = null;
        }
      }
      return;
    }
    const s = this.stations.find((st) => st.kind === 'table' && st.load?.state === 'folding' && st.folder === null && !(this.hero.queue[0]?.kind === 'station' && this.hero.queue[0].st === st));
    if (s) {
      p.task = s;
      p.path = this.route(p, { x: s.ax + 14, y: s.ay });
      return;
    }
    const home = { x: 340, y: 206 };
    if (Math.hypot(p.x - home.x, p.y - home.y) > 2 && !p.path.length) p.path = this.route(p, home);
    if (p.path.length) this.walk(p, dt, 66);
    else p.dir = 'down';
  }

  private endDay() {
    const goal = GOALS[this.day - 1];
    const stars = this.earned >= goal * 1.6 ? 3 : this.earned >= goal * 1.3 ? 2 : this.earned >= goal ? 1 : 0;
    this.result = { passed: stars > 0, stars };
    if (stars) {
      this.save.cash += Math.round(this.earned);
      this.save.stars[this.day - 1] = Math.max(this.save.stars[this.day - 1] ?? 0, stars);
      this.save.day = Math.min(DAYS + 1, this.day + 1);
      this.persist();
      sound.play('fanfare');
    } else sound.play('gameover');
    this.music(null);
    this.setMode('results');
  }

  private afterResults() {
    if (!this.result.passed) this.startDay(this.day);
    else if (this.day >= DAYS) {
      this.setMode('end');
      this.music('title');
    } else {
      this.setMode('shop');
      this.music('shop');
    }
  }

  newGame() {
    this.save = freshSave();
    this.persist();
    this.startDay(1);
  }

  private buy(u: Upgrade) {
    const lv = this.lvl(u.id);
    const cost = u.cost[lv];
    if (cost === undefined || this.save.cash < cost) {
      sound.play('nope');
      return;
    }
    this.save.cash -= cost;
    this.save.up[u.id] = lv + 1;
    this.persist();
    sound.play('buy');
  }

  private autoShop() {
    const order = ['dryer', 'washer', 'partner', 'turboD', 'table', 'coffee', 'turboW', 'shoes', 'van', 'dryer', 'washer', 'turboD', 'turboW', 'table'];
    for (const id of order) {
      const u = UPGRADES.find((x) => x.id === id)!;
      const c = u.cost[this.lvl(id)];
      if (c !== undefined && this.save.cash >= c) {
        this.buy(u);
        return;
      }
    }
    this.startDay(this.save.day);
  }

  private autoPlay() {
    const h = this.hero;
    if (h.queue.length || h.busy || h.path.length) return;
    const st = (k: StKind) => this.stations.filter((s) => s.kind === k);
    const carry = (s: LoadState) => h.carry.filter((l) => l.state === s);
    const go = (tg: Target) => this.enqueue(tg);
    const waiting = this.custs.filter((c) => c.state === 'queue').sort((a, b) => a.patience - b.patience)[0];
    const freeWashers = st('washer').filter((s) => !s.load).length - carry('dirty').length;
    if (h.carry.length === 1) {
      const one = h.carry[0];
      const wet2 = st('washer').find((s) => s.load?.state === 'wet');
      const folded2 = st('table').find((s) => s.load?.state === 'folded');
      if (one.state === 'dirty' && waiting && freeWashers > 0) return go({ kind: 'cust', c: waiting });
      if (one.state === 'wet' && wet2 && st('dryer').filter((s) => !s.load).length >= 2) return go({ kind: 'station', st: wet2 });
      if (one.state === 'folded' && folded2) return go({ kind: 'station', st: folded2 });
    }
    const bag = h.carry.find((l) => l.state === 'folded');
    if (bag) return go(bag.cust.kind === 'delivery' ? { kind: 'van' } : { kind: 'cust', c: bag.cust });
    const freeT = st('table').find((s) => !s.load);
    if (carry('dry').length && freeT) return go({ kind: 'station', st: freeT });
    const freeD = st('dryer').find((s) => !s.load);
    if (carry('wet').length && freeD) return go({ kind: 'station', st: freeD });
    const freeW = st('washer').find((s) => !s.load);
    if (carry('dirty').length && freeW) return go({ kind: 'station', st: freeW });
    if (h.carry.length >= MAX_CARRY) return;
    const folded = st('table').find((s) => s.load?.state === 'folded');
    if (folded) return go({ kind: 'station', st: folded });
    const unfolded = st('table').find((s) => s.load?.state === 'folding' && !s.folder && !this.lvl('partner'));
    if (unfolded) return go({ kind: 'station', st: unfolded });
    const dry = st('dryer').find((s) => s.load?.state === 'dry');
    if (dry && (freeT || carry('dry').length === 0)) return go({ kind: 'station', st: dry });
    const wet = st('washer').find((s) => s.load?.state === 'wet');
    if (wet && freeD) return go({ kind: 'station', st: wet });
    if (waiting && freeWashers > 0) return go({ kind: 'cust', c: waiting });
    if (dry) return go({ kind: 'station', st: dry });
  }

  // ------------------------------------------------------------------ drawing
  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    this.buttons = [];
    if (this.mode === 'title' || this.mode === 'how') return this.drawTitle();
    this.drawFloor();
    if (this.mode === 'play') this.drawFocus();
    this.drawHud();
    if (this.mode === 'intro') this.drawIntro();
    else if (this.mode === 'pause') {
      this.buttons = [];
      g.fillStyle = 'rgba(7,10,26,0.7)';
      g.fillRect(0, 0, W, H);
      this.menu('PAUSED', [
        ['RESUME', () => (this.mode = 'play')],
        ['RESTART DAY', () => this.startDay(this.day)],
        ['QUIT TO TITLE', () => this.toTitle()],
      ]);
    } else if (this.mode === 'results') this.drawResults();
    else if (this.mode === 'shop') this.drawShop();
    else if (this.mode === 'end') this.drawEnd();
  }

  toTitle() {
    this.setMode('title');
    this.music('title');
  }

  private button(key: string, r: Rect, act: () => void) {
    this.buttons.push({ key, r, act });
  }

  private menu(title: string, items: [string, () => void][], y0 = 92, w = 190) {
    const g = this.g;
    const h = (title ? 34 : 16) + items.length * 20;
    const x = W / 2 - w / 2;
    frame(g, x, y0, w, h);
    if (title) drawText(g, title, W / 2, y0 + 10, '#ffe066', 8, 'center');
    const top = y0 + (title ? 26 : 8);
    if (!items.some(([s]) => s === this.focus)) this.focus = items[0][0];
    items.forEach(([s, act], i) => {
      const r = { x: x + 14, y: top + i * 20, w: w - 28, h: 16 };
      const on = s === this.focus;
      g.fillStyle = on ? '#2848ad' : '#1a2246';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = on ? '#ffe066' : '#3a4a85';
      g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      drawText(g, s, W / 2, r.y + 4, on ? '#ffffff' : '#c9d3ef', 8, 'center');
      this.button(s, r, () => {
        sound.play('select');
        act();
      });
    });
  }

  private loadImg(l: Load): HTMLCanvasElement {
    const k: LoadArt = l.state === 'dirty' ? 'dirty' : l.state === 'wet' || l.state === 'washing' ? 'wet' : l.state === 'folded' ? 'bag' : 'dry';
    return this.art.loads[k][l.tag];
  }

  private drawFloor() {
    const g = this.g,
      A = this.art;
    g.drawImage(this.bg, 0, 0);
    // empty machine slots
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.setLineDash([2, 2]);
    for (let i = 3 + this.lvl('washer'); i < 5; i++) g.strokeRect(WASH_X(i) + 1.5, MACH_Y + 2.5, 29, 37);
    for (let i = 2 + this.lvl('dryer'); i < 4; i++) g.strokeRect(DRY_X(i) + 1.5, MACH_Y + 2.5, 29, 37);
    g.setLineDash([]);
    for (const s of this.stations) if (s.kind !== 'table') this.drawMachine(s);

    type D = { y: number; f: () => void };
    const list: D[] = [];
    for (const s of this.stations) if (s.kind === 'table') list.push({ y: s.y + 30, f: () => this.drawTable(s) });
    SEATS.slice(0, 6).forEach(([x, y]) => list.push({ y: y - 2, f: () => g.drawImage(A.chair, x - 10, y - 20) }));
    if (this.lvl('coffee')) list.push({ y: COFFEE[1] + 34, f: () => g.drawImage(A.coffee, COFFEE[0], COFFEE[1]) });
    if (this.lvl('van')) list.push({ y: VAN[1] + 28, f: () => this.drawVan() });
    for (const c of this.custs) list.push({ y: c.y, f: () => this.drawCust(c) });
    list.push({ y: this.hero.y, f: () => this.drawHero() });
    if (this.lvl('partner')) list.push({ y: this.partner.y, f: () => this.drawPartner() });
    list.sort((a, b) => a.y - b.y).forEach((d) => d.f());

    if (this.mode === 'play') this.drawTargets();
    for (const p of this.pops) {
      if (p.t < 0.3 && Math.floor(p.t * 20) % 2) continue;
      drawText(g, p.text, Math.round(Math.max(40, Math.min(W - 40, p.x))), Math.round(p.y - (1.4 - p.t) * 12), p.col, 8, 'center');
    }
    if (this.nope && this.nope.t > 0) drawText(g, 'X', this.nope.x, this.nope.y - (0.8 - this.nope.t) * 8, '#ff5a5a', 8, 'center');
    if (this.auto) drawText(g, 'AUTO', W - 4, H - 10, '#ffe066', 8, 'right');
  }

  private drawMachine(s: Station) {
    const g = this.g,
      A = this.art;
    const img = s.kind === 'washer' ? A.washer : A.dryer;
    const l = s.load;
    const running = l && (l.state === 'washing' || l.state === 'drying');
    const shakeX = running ? Math.round(Math.sin(this.t * 40) * 0.6) : 0;
    g.drawImage(img, s.x + shakeX, s.y);
    const cx = s.x + 16 + shakeX,
      cy = s.y + 24;
    if (l) {
      g.save();
      g.beginPath();
      g.arc(cx, cy, 7.5, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = s.kind === 'washer' ? (running ? '#2a7fc6' : '#1a5aa0') : running ? '#c9621a' : '#7a3a10';
      g.fillRect(cx - 8, cy - 8, 16, 16);
      const spin = running ? this.t * (s.kind === 'washer' ? 7 : 9) : 0.6;
      const cols = [TAGS[l.tag][0], s.kind === 'washer' ? '#d8e2f2' : '#ffffff', TAGS[l.tag][1]];
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI * 2) / 3;
        g.fillStyle = cols[i];
        g.fillRect(Math.round(cx + Math.cos(a) * 3.5 - 2), Math.round(cy + Math.sin(a) * 3.5 + (running ? 0 : 3) - 2), 4, 4);
      }
      if (running && s.kind === 'washer') {
        g.fillStyle = 'rgba(255,255,255,0.7)';
        g.fillRect(Math.round(cx - 4 + Math.sin(this.t * 5) * 2), Math.round(cy - 5), 1, 1);
        g.fillRect(Math.round(cx + 3), Math.round(cy - 3 + Math.cos(this.t * 4) * 2), 1, 1);
      }
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(cx - 4, cy - 5, 2, 2);
      if (running) {
        const k = Math.min(1, s.t / s.dur);
        g.fillStyle = INK;
        g.fillRect(s.x + 3, s.y - 3, 26, 4);
        g.fillStyle = s.kind === 'washer' ? '#4ea4e0' : '#ffa431';
        g.fillRect(s.x + 4, s.y - 2, Math.round(24 * k), 2);
      } else this.doneBubble(s.x + 16, s.y - 4, l);
    }
  }

  private doneBubble(x: number, y: number, l: Load) {
    const g = this.g;
    const bob = Math.round(Math.sin(this.t * 6) * 1.5);
    const img = this.loadImg(l);
    g.fillStyle = INK;
    g.fillRect(x - 12, y - 18 + bob, 24, 20);
    g.fillStyle = '#ffffff';
    g.fillRect(x - 11, y - 17 + bob, 22, 18);
    g.fillStyle = INK;
    g.fillRect(x - 1, y + 2 + bob, 3, 2);
    g.drawImage(img, x - img.width / 2, y - 16 + bob + (img.height < 18 ? 1 : -1));
  }

  private drawTable(s: Station) {
    const g = this.g,
      A = this.art;
    g.drawImage(A.table, s.x, s.y);
    const l = s.load;
    if (!l) return;
    if (l.state === 'folding') {
      const k = s.t / s.dur;
      const img = this.art.loads.dry[l.tag];
      g.drawImage(img, s.x + 19, s.y - 6);
      g.fillStyle = INK;
      g.fillRect(s.x + 15, s.y - 12, 28, 4);
      g.fillStyle = s.folder ? '#7dff8a' : '#8f8e9e';
      g.fillRect(s.x + 16, s.y - 11, Math.round(26 * k), 2);
      if (!s.folder && Math.floor(this.t * 2) % 2) drawText(g, 'FOLD', s.x + 29, s.y - 22, '#ffe066', 8, 'center');
    } else if (l.state === 'folded') this.doneBubble(s.x + 29, s.y + 2, l);
  }

  private drawVan() {
    const g = this.g,
      A = this.art;
    g.drawImage(A.van[0], VAN[0], VAN[1]);
    this.deliveries.forEach((l, i) => {
      const x = VAN[0] + 2 + i * 10,
        y = VAN[1] - 8;
      g.fillStyle = INK;
      g.fillRect(x - 1, y - 1, 9, 7);
      g.fillStyle = TAGS[l.tag][0];
      g.fillRect(x, y, 7, 5);
      g.fillStyle = l.deadline < 20 && Math.floor(this.t * 4) % 2 ? '#ff5a5a' : '#ffffff';
      g.fillRect(x, y + 6, Math.max(1, Math.round((7 * l.deadline) / 75)), 1);
    });
  }

  private drawCust(c: Cust) {
    const g = this.g;
    const moving = c.path.length > 0;
    const bob = moving ? Math.floor(c.walkT * 8) % 2 : 0;
    if (c.state === 'seated' && c.seat < 6) g.drawImage(c.sprite, 0, 0, 24, 23, Math.round(c.x - 12), Math.round(c.y - 33), 24, 23);
    else g.drawImage(c.sprite, Math.round(c.x - 12), Math.round(c.y - 30 - bob));
    if (c.state === 'queue' || c.state === 'arrive') g.drawImage(this.loadImg(c.load), Math.round(c.x - 2), Math.round(c.y - 14 - bob));
    if (c.state === 'leave') {
      if (c.mood === 'angry') drawText(g, '!!', c.x, c.y - 42, '#ff5a5a', 8, 'center');
      else drawText(g, '$', c.x, c.y - 42 - Math.floor(this.t * 6) % 3, '#7dff8a', 8, 'center');
      return;
    }
    if (c.state === 'seated' || c.state === 'toSeat') {
      const bx = Math.round(c.x - 11),
        by = Math.round(c.y - 41 - bob - (c.seat % 2 ? 7 : 0));
      const k = Math.max(0, c.patience / 5);
      g.fillStyle = INK;
      g.fillRect(bx - 1, by - 1, 24, 7);
      g.fillStyle = TAGS[c.tag][0];
      g.fillRect(bx, by, 5, 5);
      g.fillStyle = '#3c1d34';
      g.fillRect(bx + 7, by + 1, 15, 3);
      g.fillStyle = k > 0.5 ? '#7dff8a' : k > 0.25 ? '#ffd23a' : Math.floor(this.t * 4) % 2 ? '#ff5a5a' : '#a01e28';
      g.fillRect(bx + 7, by + 1, Math.max(1, Math.round(15 * k)), 3);
      return;
    }
    const hx = Math.round(c.x - 15),
      hy = Math.round(c.y - 40 - bob);
    g.fillStyle = INK;
    g.fillRect(hx - 1, hy - 1, 33, 7);
    g.fillStyle = TAGS[c.tag][0];
    g.fillRect(hx, hy, 5, 5);
    for (let i = 0; i < 5; i++) {
      const v = c.patience - i;
      g.drawImage(this.art.hearts[v >= 0.75 ? 2 : v >= 0.25 ? 1 : 0], hx + 7 + i * 5, hy);
    }
    if (c.kind === 'delivery') {
      g.fillStyle = INK;
      g.fillRect(hx + 32, hy - 1, 9, 7);
      g.fillStyle = '#ffe066';
      g.fillRect(hx + 33, hy, 7, 5);
      g.fillStyle = INK;
      g.fillRect(hx + 34, hy + 1, 3, 2);
    }
  }

  private drawHero() {
    const g = this.g,
      h = this.hero,
      A = this.art.hero;
    const moving = h.path.length > 0;
    const folding = h.busy > 0 && this.stations.some((s) => s.folder === 'captain');
    let img = moving ? A.walk[h.dir][Math.floor(h.walkT * 8) % 4] : A.idle[h.dir][Math.floor(this.t * 2) % 2];
    if (folding) img = Math.floor(this.t * 6) % 2 ? A.attack.up : A.idle.up[0];
    const x = Math.round(h.x - 16),
      y = Math.round(h.y - 30);
    const front = h.dir !== 'up';
    if (!front) this.drawCarry(x, y);
    g.drawImage(img, x, y);
    if (front) this.drawCarry(x, y);
  }

  private drawCarry(x: number, y: number) {
    this.hero.carry.forEach((l, i) => {
      const img = this.loadImg(l);
      this.g.drawImage(img, x + 16 - img.width / 2, y - 4 - i * 12 - (img.height - 17));
    });
  }

  private drawPartner() {
    const g = this.g,
      p = this.partner,
      A = this.art.partner;
    const folding = p.task && p.task.folder === 'partner' && !p.path.length;
    let img = p.path.length ? A.walk[p.dir][Math.floor(p.walkT * 8) % 4] : A.idle[p.dir][Math.floor(this.t * 2) % 2];
    if (folding) img = A.fold.down[Math.floor(this.t * 5) % 2];
    g.drawImage(img, Math.round(p.x - 16), Math.round(p.y - 30));
  }

  /** Clickable things in the shop floor, with queued-action numbers. */
  private drawTargets() {
    const g = this.g;
    const add = (key: string, r: Rect, tg: Target) => this.button(key, r, () => this.enqueue(tg));
    for (const s of this.stations) {
      const r = s.kind === 'table' ? { x: s.x, y: s.y - 14, w: 58, h: 52 } : { x: s.x, y: s.y - 6, w: 32, h: 52 };
      add(`${s.kind}${s.i}`, r, { kind: 'station', st: s });
    }
    if (this.lvl('van')) add('van', { x: VAN[0], y: VAN[1] - 12, w: 58, h: 44 }, { kind: 'van' });
    for (const c of this.custs) {
      if (c.state === 'leave') continue;
      add(`c${c.id}`, { x: c.x - 14, y: c.y - 44, w: 28, h: 48 }, { kind: 'cust', c });
    }
    this.hero.queue.forEach((tg, i) => {
      const p = tg.kind === 'station' ? { x: tg.st.x + (tg.st.kind === 'table' ? 50 : 26), y: tg.st.y + 4 } : tg.kind === 'van' ? { x: VAN[0] + 50, y: VAN[1] } : { x: tg.c.x + 10, y: tg.c.y - 24 };
      g.fillStyle = INK;
      g.fillRect(p.x - 5, p.y - 5, 11, 11);
      g.fillStyle = '#ffe066';
      g.fillRect(p.x - 4, p.y - 4, 9, 9);
      drawText(g, String(i + 1), p.x + 1, p.y - 3, INK, 8, 'center', null);
    });
  }

  private drawFocus() {
    if (!this.kb) return;
    const b = this.buttons.find((x) => x.key === this.focus);
    if (!b) {
      this.focus = this.buttons.find((x) => x.key.startsWith('c'))?.key ?? this.buttons[0]?.key ?? '';
      return;
    }
    this.corners(b.r);
  }

  private corners(r: Rect) {
    const g = this.g;
    if (Math.floor(this.t * 4) % 2) return;
    g.fillStyle = '#ffe066';
    const L = 5;
    for (const [x, y, sx, sy] of [
      [r.x, r.y, 1, 1],
      [r.x + r.w - 1, r.y, -1, 1],
      [r.x, r.y + r.h - 1, 1, -1],
      [r.x + r.w - 1, r.y + r.h - 1, -1, -1],
    ]) {
      g.fillRect(sx > 0 ? x : x - L + 1, y, L, 2);
      g.fillRect(x, sy > 0 ? y : y - L + 1, 2, L);
    }
  }

  private drawHud() {
    const g = this.g;
    g.fillStyle = '#121a3a';
    g.fillRect(0, 0, W, HUD);
    g.fillStyle = '#e2ae1e';
    g.fillRect(0, HUD - 2, W, 1);
    g.fillStyle = INK;
    g.fillRect(0, HUD - 1, W, 1);
    drawText(g, `DAY ${this.day}`, 6, 6, '#ffe066', 8);
    const mins = 9 * 60 + Math.min(1, this.clock / DAY_LEN) * 9 * 60;
    const hh = Math.floor(mins / 60),
      mm = Math.floor(mins % 60);
    const closed = this.clock >= DAY_LEN;
    drawText(g, closed ? 'CLOSED' : `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')}${hh < 12 ? 'AM' : 'PM'}`, 66, 6, closed ? '#ff8a7a' : '#ffffff', 8);
    const goal = GOALS[this.day - 1];
    drawText(g, `$${Math.floor(this.earned)}`, 160, 6, '#7dff8a', 8);
    const bx = 214,
      bw = 150;
    g.fillStyle = INK;
    g.fillRect(bx, 6, bw, 8);
    g.fillStyle = '#26315e';
    g.fillRect(bx + 1, 7, bw - 2, 6);
    const max = goal * 1.6;
    g.fillStyle = this.earned >= goal ? '#7dff8a' : '#e2ae1e';
    g.fillRect(bx + 1, 7, Math.round((bw - 2) * Math.min(1, this.earned / max)), 6);
    for (const [k, col] of [
      [1, '#ffffff'],
      [1.3, '#ffe066'],
      [1.6, '#ffe066'],
    ] as const) {
      const mx = bx + Math.round((bw - 2) * ((goal * k) / max));
      g.fillStyle = col;
      g.fillRect(Math.min(bx + bw - 2, mx), 4, 1, 12);
    }
    g.fillStyle = '#26315e';
    g.fillRect(W - 20, 2, 18, 16);
    g.fillStyle = '#c9d3ef';
    g.fillRect(W - 15, 5, 3, 10);
    g.fillRect(W - 10, 5, 3, 10);
    if (this.mode === 'play')
      this.button('pause', { x: W - 22, y: 0, w: 22, h: 20 }, () => {
        this.setMode('pause');
        sound.play('pause');
      });
  }

  private drawIntro() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.72)';
    g.fillRect(0, 0, W, H);
    frame(g, 50, 56, W - 100, 150);
    drawText(g, `DAY ${this.day}`, W / 2, 70, '#ffe066', 16, 'center');
    drawText(g, `GOAL  $${GOALS[this.day - 1]}`, W / 2, 96, '#7dff8a', 8, 'center');
    drawText(g, `EXPERT $${Math.round(GOALS[this.day - 1] * 1.6)}`, W / 2, 108, '#ffe066', 8, 'center');
    drawText(g, `${this.schedule.length} CUSTOMERS TODAY`, W / 2, 122, '#c9d3ef', 8, 'center');
    this.wrap('TIP: ' + TIPS[this.day - 1], W / 2, 142, 280, '#a8f4f8');
    g.drawImage(this.art.hero.victory, 62, 166);
    if (this.lvl('partner')) g.drawImage(this.art.partner.victory, W - 94, 166);
    if (Math.floor(this.t * 2) % 2) drawText(g, 'TAP OR PRESS SPACE TO OPEN', W / 2, 188, '#ffffff', 8, 'center');
  }

  private wrap(s: string, cx: number, y: number, maxW: number, col: string) {
    const words = s.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (t.length * 8 > maxW && line) {
        lines.push(line);
        line = w;
      } else line = t;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => drawText(this.g, l, cx, y + i * 11, col, 8, 'center'));
  }

  private stars(n: number, cx: number, y: number) {
    const g = this.g;
    for (let i = 0; i < 3; i++) drawText(g, '*', cx - 16 + i * 16, y, i < n ? '#ffe066' : '#3a4a85', 16, 'center');
  }

  private drawResults() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.75)';
    g.fillRect(0, 0, W, H);
    frame(g, 70, 30, W - 140, 220);
    const r = this.result;
    drawText(g, r.passed ? `DAY ${this.day} DONE!` : 'GOAL MISSED', W / 2, 42, r.passed ? '#ffe066' : '#ff8a7a', 8, 'center');
    this.stars(r.stars, W / 2, 58);
    const rows: [string, string, string][] = [
      ['SERVED', String(this.served), '#ffffff'],
      ['WALKED OUT', String(this.lost), this.lost ? '#ff8a7a' : '#7dff8a'],
      ['TIPS', `$${this.tips}`, '#7dff8a'],
      ['BEST CHAIN', `x${this.bestChain}`, '#a8f4f8'],
      ['EARNED', `$${Math.floor(this.earned)}`, '#7dff8a'],
      ['GOAL', `$${GOALS[this.day - 1]}`, '#c9d3ef'],
    ];
    rows.forEach(([a, b, col], i) => {
      drawText(g, a, 96, 86 + i * 14, '#c9d3ef', 8);
      drawText(g, b, W - 96, 86 + i * 14, col, 8, 'right');
    });
    g.drawImage(r.passed ? this.art.hero.victory : this.art.hero.hit, W / 2 - 16, 170);
    if (this.modeT > 0.8)
      this.menu('', [[r.passed ? (this.day >= DAYS ? 'FINISH' : 'UPGRADE SHOP') : 'TRY AGAIN', () => this.afterResults()]], 206, 180);
  }

  private drawShop() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.86)';
    g.fillRect(0, 0, W, H);
    drawText(g, 'UPGRADE SHOP', W / 2, 26, '#ffe066', 8, 'center');
    drawText(g, `CASH $${this.save.cash}`, W / 2, 38, '#7dff8a', 8, 'center');
    const cw = 124,
      ch = 54;
    UPGRADES.forEach((u, i) => {
      const col = i % 3,
        row = Math.floor(i / 3);
      const r = { x: 10 + col * (cw + 4), y: 50 + row * (ch + 4), w: cw, h: ch };
      const lv = this.lvl(u.id);
      const cost = u.cost[lv];
      const can = cost !== undefined && this.save.cash >= cost;
      const on = this.focus === u.id;
      frame(g, r.x, r.y, r.w, r.h, on ? '#1f2f6e' : '#121a3a', on ? '#ffe066' : cost === undefined ? '#3a8a4a' : '#5a6aa5');
      drawText(g, u.name, r.x + 6, r.y + 6, '#ffffff', 8);
      for (let k = 0; k < u.cost.length; k++) {
        g.fillStyle = k < lv ? '#7dff8a' : '#3a4a85';
        g.fillRect(r.x + r.w - 12 - k * 7, r.y + ch - 12, 5, 5);
      }
      drawText(g, u.desc, r.x + 6, r.y + 21, '#a8b4d8', 8);
      drawText(g, cost === undefined ? 'MAXED' : `$${cost}`, r.x + 6, r.y + ch - 12, cost === undefined ? '#7dff8a' : can ? '#ffe066' : '#ff8a7a', 8);
      this.button(u.id, r, () => this.buy(u));
    });
    const nb = { x: W / 2 - 80, y: 228, w: 160, h: 20 };
    const on = this.focus === 'next';
    frame(g, nb.x, nb.y, nb.w, nb.h, on ? '#2848ad' : '#1a2246');
    drawText(g, `START DAY ${this.save.day}`, W / 2, nb.y + 6, '#ffffff', 8, 'center');
    this.button('next', nb, () => {
      sound.play('select');
      this.startDay(this.save.day);
    });
    if (!this.focus) this.focus = 'next';
  }

  private drawEnd() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.82)';
    g.fillRect(0, 0, W, H);
    frame(g, 40, 30, W - 80, 220);
    drawText(g, 'GRAND REOPENING!', W / 2, 44, '#ffe066', 8, 'center');
    this.wrap('Ten days, a spotless laundromat and a line around the block. Suds City has its laundry back!', W / 2, 64, 280, '#ffffff');
    const total = this.save.stars.reduce((a, b) => a + (b || 0), 0);
    drawText(g, `TOTAL STARS ${total} / ${DAYS * 3}`, W / 2, 120, '#ffe066', 8, 'center');
    g.drawImage(this.art.hero.victory, W / 2 - 40, 140);
    g.drawImage(this.art.partner.victory, W / 2 + 8, 140);
    this.menu(
      '',
      [
        [
          'PLAY AGAIN',
          () => {
            this.newGame();
          },
        ],
        ['TITLE', () => this.toTitle()],
      ],
      186,
      180,
    );
  }

  private drawTitle() {
    const g = this.g,
      A = this.art;
    g.drawImage(this.bg, 0, 0);
    for (let i = 0; i < 5; i++) {
      const x = WASH_X(i);
      g.drawImage(i < 3 ? A.washer : A.dryer, x, MACH_Y);
    }
    g.fillStyle = 'rgba(7,10,26,0.6)';
    g.fillRect(0, 0, W, H);
    if (this.mode === 'how') return this.drawHow();
    drawText(g, "CAPTAIN LAUNDRY'S", W / 2, 14, '#c9d3ef', 8, 'center');
    g.drawImage(this.logoImg, Math.round(W / 2 - this.logoImg.width / 2), 26);
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    g.drawImage(A.hero.idle.down[Math.floor(this.t * 2) % 2], 40, 150 + bob);
    g.drawImage(A.partner.idle.down[Math.floor(this.t * 2 + 1) % 2], W - 72, 150 - bob);
    g.drawImage(A.loads.bag[0], 48, 132 + bob);
    g.drawImage(A.loads.dry[1], W - 66, 132 - bob);
    const s = this.save;
    const items: [string, () => void][] = [];
    if (s.day > 1 && s.day <= DAYS) items.push([`CONTINUE DAY ${s.day}`, () => this.startDay(s.day)]);
    items.push(['NEW GAME', () => this.newGame()]);
    items.push(['HOW TO PLAY', () => this.setMode('how')]);
    items.push(['MAIN MENU', () => (location.href = '../')]);
    this.menu(s.day > DAYS ? 'ALL 10 DAYS DONE!' : '', items, 88, 200);
    drawText(g, 'Brought to you by Curbside Laundries', W / 2, H - 12, '#8fa0d8', 8, 'center');
  }

  private drawHow() {
    const g = this.g,
      A = this.art;
    frame(g, 8, 6, W - 16, H - 12);
    drawText(g, 'HOW TO PLAY', W / 2, 16, '#ffe066', 8, 'center');
    const steps: [HTMLCanvasElement, string][] = [
      [A.regulars[0], 'Tap a customer: take their laundry.'],
      [A.washer, 'Tap a washer: load it. Tap it again'],
      [A.dryer, 'when done, then tap a dryer.'],
      [A.table, 'Tap a table: fold the dry load.'],
      [A.loads.bag[2], 'Tap the bag, then hand it to its owner.'],
    ];
    steps.forEach(([img, s], i) => {
      const y = 30 + i * 30;
      const sc = Math.min(1, 26 / img.height, 40 / img.width);
      g.drawImage(img, 22, y, Math.round(img.width * sc), Math.round(img.height * sc));
      drawText(g, s, 70, y + 10, '#ffffff', 8);
    });
    const notes = [
      'Hearts show patience. Fast = big tips.',
      'Carry 2 loads. Queue up to 5 taps.',
      'Match the colour tag on each load.',
      'Keys: arrows pick, SPACE acts, ESC pause.',
    ];
    notes.forEach((s, i) => drawText(g, s, W / 2, 186 + i * 13, i === 3 ? '#a8f4f8' : '#c9d3ef', 8, 'center'));
    if (Math.floor(this.t * 2) % 2) drawText(g, 'TAP OR PRESS ANY KEY', W / 2, H - 24, '#ffe066', 8, 'center');
  }
}
