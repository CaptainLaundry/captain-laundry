import { canvas, ctx, drawText, INK, scaled } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { Art, background, Garment, Power, SockPat, Tag, TAG_COL, TAG_LABEL, TAGS } from './art';
import { sound, Track } from './audio';
import type { Btn, Input } from './input';
import { HOLD } from './partner';

export const W = 400;
export const H = 288;
const HUD = 22;
const LANE_H = 66;
const BELT_L = 60;
const BELT_R = 352;
const GX_MIN = 70;
const GX_MAX = 330;
const RUN = 120;
const HI_KEY = 'clfr-hi';
const START_LIVES = 3;

type Dir = 'up' | 'down' | 'left' | 'right';
type Mode = 'title' | 'how' | 'ready' | 'play' | 'pause' | 'van' | 'over';

const COMBOS: Record<Garment, Dir[]> = {
  towel: ['down', 'down'],
  shirt: ['left', 'right', 'down'],
  pants: ['right', 'down', 'down'],
  sheet: ['left', 'right', 'up', 'down', 'left', 'right'],
};
const POINTS: Record<Garment, number> = { towel: 100, shirt: 150, pants: 150, sheet: 1000 };
const ITEM_W: Record<Garment, number> = { towel: 24, shirt: 24, pants: 26, sheet: 38 };
const SHEET_TIME = 7;

const TIPS = [
  'Run right along a table to catch laundry early.',
  'Socks pair up on their own in your pouch.',
  'Grab the red shirt before it hits the whites!',
  'Fitted sheets need six quick moves. Stay calm.',
  'Check the colour tag before you toss.',
  'You can toss from anywhere on a table.',
  'Spin Cycle slows every belt for a while.',
  'Pickup Van ships every stack at once.',
];

export const laneTop = (i: number) => HUD + i * LANE_H;
const beltY = (i: number) => laneTop(i) + 40;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const pad = (n: number, w = 6) => String(Math.max(0, Math.floor(n))).padStart(w, '0');

type ItemKind = { k: 'garment'; g: Garment; tag: Tag; pink?: boolean } | { k: 'sock'; pat: SockPat } | { k: 'red' } | { k: 'power'; p: Power };

interface Item {
  kind: ItemKind;
  lane: number;
  x: number;
  y: number;
  vy: number;
  rot: number;
  state: 'belt' | 'fall';
  t: number;
}

interface Held {
  kind: ItemKind;
  folded: boolean;
  combo: Dir[];
  idx: number;
  t: number;
  flash: number;
}

interface Fly {
  kind: ItemKind;
  folded: boolean;
  lane: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  toHamper: boolean;
}

interface Order {
  tag: Tag;
  need: number;
  stack: { g: Garment | 'pair'; pat?: SockPat; pink: boolean }[];
  look: number;
  mood: 'wait' | 'happy' | 'mad';
  moodT: number;
  leaveT: number;
  enterT: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  col: string;
  t: number;
}

interface MenuItem {
  label: string;
  act: () => void;
}

export class Game {
  buf = canvas(W, H);
  g = ctx(this.buf);
  mode: Mode = 'title';
  modeT = 0;
  t = 0;
  score = 0;
  hi = 0;
  newHi = false;
  lives = START_LIVES;
  wave = 1;
  complaints = 0;
  // the folder
  lane = 1;
  gx = 90;
  face: 1 | -1 = 1;
  targetX: number | null = null;
  moving = false;
  hopT = 0;
  tossT = 0;
  hitT = 0;
  held: Held | null = null;
  pouch: SockPat[] = [];
  items: Item[] = [];
  flying: Fly[] = [];
  orders: Order[] = [];
  popups: Popup[] = [];
  poofs: { x: number; y: number; t: number }[] = [];
  spitT = [0, 0, 0, 0];
  slowT = 0;
  scentT = 0;
  vanT = 0;
  shake = 0;
  // wave state
  toSpawn = 0;
  sheets = 0;
  reds = 0;
  powersLeft = 0;
  spawnT = 0;
  powerT = 0;
  sockQueue: { pat: SockPat; t: number }[] = [];
  correct = 0;
  wrong = 0;
  dropped = 0;
  waveTips = 0;
  tipLine = '';
  verdict = '';
  menuIdx = 0;
  menuRects: { x: number; y: number; w: number; h: number }[] = [];
  taps: { x: number; y: number }[] = [];
  swipes: Dir[] = [];
  auto = false;
  autoCD = 0;
  god = false;
  private bg: HTMLCanvasElement;
  private logoImg = logo('FOLD RUSH', 16, 2, '#ffffff', '#ffd0c4');
  private bigGirl: HTMLCanvasElement;
  private bigVan: HTMLCanvasElement[];

  constructor(
    public art: Art,
    public input: Input,
    public debug = false,
  ) {
    try {
      this.hi = Number(localStorage.getItem(HI_KEY)) || 0;
    } catch {
      this.hi = 0;
    }
    this.bg = background(W, H, laneTop, LANE_H);
    this.bigGirl = scaled(art.partner.victory, 3);
    this.bigVan = art.van.map((v) => scaled(v, 2));
    this.music('title');
    if (debug)
      window.addEventListener('keydown', (e) => {
        if (this.mode !== 'play') return;
        if (e.code === 'KeyN') this.endWave();
        if (e.code === 'KeyG') this.god = !this.god;
        if (e.code === 'KeyK') this.loseLife('DEBUG');
        if (e.code === 'KeyO') this.toggleAuto();
        if (e.code === 'Digit1') this.spawn(Math.floor(Math.random() * 4), { k: 'power', p: 'spin' });
        if (e.code === 'Digit2') this.spawn(Math.floor(Math.random() * 4), { k: 'power', p: 'scent' });
        if (e.code === 'Digit3') this.spawn(Math.floor(Math.random() * 4), { k: 'power', p: 'van' });
        if (e.code === 'KeyR') this.spawn(Math.floor(Math.random() * 4), { k: 'red' });
        if (e.code === 'KeyB') this.spawn(Math.floor(Math.random() * 4), { k: 'garment', g: 'sheet', tag: pick(TAGS) });
        if (e.code === 'KeyC') this.spawn(Math.floor(Math.random() * 4), { k: 'sock', pat: 0 });
      });
  }

  toggleAuto() {
    this.auto = !this.auto;
  }

  music(t: Track) {
    sound.startMusic(t);
  }

  // ======================================================================
  // flow
  // ======================================================================
  setMode(m: Mode) {
    this.mode = m;
    this.modeT = 0;
    this.menuIdx = 0;
  }

  newGame(wave = 1) {
    this.score = 0;
    this.lives = START_LIVES;
    this.newHi = false;
    this.wave = wave;
    this.complaints = 0;
    this.pouch = [];
    this.startWave();
  }

  startWave() {
    const w = this.wave;
    this.items = [];
    this.flying = [];
    this.held = null;
    this.lane = 1;
    this.gx = 90;
    this.face = 1;
    this.targetX = null;
    this.slowT = this.scentT = this.vanT = 0;
    this.toSpawn = 8 + w * 4;
    this.sheets = w % 3 === 0 ? 1 + Math.floor(w / 6) : 0;
    this.reds = w >= 2 ? 1 + Math.floor(w / 4) : 0;
    this.powersLeft = w === 1 ? 1 : 2 + Math.floor(w / 3);
    this.spawnT = 1.2;
    this.powerT = w === 1 ? 14 : rand(8, 14);
    this.sockQueue = [];
    this.correct = this.wrong = this.dropped = 0;
    const tags = [...TAGS].sort(() => Math.random() - 0.5);
    this.orders = tags.map((tag) => this.newOrder(tag));
    this.orders.forEach((o) => (o.enterT = 0));
    this.setMode('ready');
    this.music(w >= 4 ? 'rush' : 'shift');
  }

  newOrder(tag: Tag): Order {
    return { tag, need: Math.min(6, 2 + Math.ceil(this.wave / 2)), stack: [], look: Math.floor(Math.random() * 5), mood: 'wait', moodT: 0, leaveT: 0, enterT: 0.8 };
  }

  get speed() {
    return Math.min(68, 20 + 5 * (this.wave - 1)) * (this.slowT > 0 ? 0.45 : 1);
  }
  get spawnEvery() {
    return Math.max(0.85, 3 - 0.22 * (this.wave - 1));
  }
  get mix() {
    return Math.min(0.65, 0.12 + 0.09 * (this.wave - 1));
  }

  endWave() {
    const acc = this.correct + this.wrong ? this.correct / (this.correct + this.wrong) : 1;
    this.waveTips = Math.round(this.correct * 20 * acc * acc) + (this.dropped === 0 ? 500 : 0);
    this.verdict =
      acc >= 0.95 && this.dropped === 0 ? 'Crisp and spotless! Huge tips!' : acc >= 0.85 ? 'Great folding! Nice tips.' : acc >= 0.65 ? 'Not bad. Watch those tags.' : 'Customers grumbled. Check colours!';
    this.tipLine = TIPS[(this.wave - 1) % TIPS.length];
    this.items = [];
    this.flying = [];
    this.held = null;
    this.setMode('van');
    this.music('van');
    sound.play('horn');
  }

  gameOver() {
    if (this.score > this.hi) {
      this.hi = this.score;
      this.newHi = true;
      try {
        localStorage.setItem(HI_KEY, String(this.hi));
      } catch {
        /* storage blocked */
      }
    }
    sound.stopMusic();
    sound.play('gameover');
    this.setMode('over');
  }

  pause() {
    if (this.mode !== 'play' && this.mode !== 'ready') return;
    this.setMode('pause');
    sound.stopMusic();
    sound.play('pause');
  }

  resume() {
    this.setMode('play');
    this.music(this.wave >= 4 ? 'rush' : 'shift');
  }

  hidden() {
    this.input.release();
    this.pause();
  }

  addScore(n: number, x: number, y: number, col = '#ffffff') {
    const v = n * (this.scentT > 0 ? 2 : 1);
    this.score += v;
    this.pop(x, y, '+' + v, col);
  }

  pop(x: number, y: number, text: string, col = '#ffffff') {
    const near = this.popups.filter((p) => p.t < 0.5 && Math.abs(p.x - x) < 60 && Math.abs(p.y - p.t * 16 - y) < 10).length;
    this.popups.push({ x: Math.max(4 + text.length * 4, Math.min(W - 4 - text.length * 4, x)), y: y - near * 10, text, col, t: 0 });
  }

  loseLife(why: string) {
    if (this.god) return;
    this.lives--;
    this.hitT = 1;
    this.shake = 0.35;
    sound.play('life');
    this.pop(this.gx, laneTop(this.lane) + 14, why, '#ff8a7a');
    if (this.lives <= 0) this.gameOver();
  }

  complain(lane: number, why: string) {
    this.wrong++;
    this.complaints++;
    sound.play('wrong');
    const o = this.orders[lane];
    o.mood = 'mad';
    o.moodT = 1.4;
    this.pop(30, laneTop(lane) + 8, why, '#ff8a7a');
    if (this.complaints >= 3) {
      this.complaints = 0;
      this.loseLife('3 COMPLAINTS!');
    }
  }

  // ======================================================================
  // spawning
  // ======================================================================
  spawn(lane: number, kind: ItemKind) {
    this.items.push({ kind, lane, x: BELT_R + 6, y: beltY(lane), vy: 0, rot: 0, state: 'belt', t: 0 });
    this.spitT[lane] = 0.3;
    sound.play('spit');
  }

  laneFree(l: number) {
    return !this.items.some((it) => it.lane === l && it.state === 'belt' && it.x > BELT_R - 44);
  }

  spawnTick(dt: number) {
    this.spawnT -= dt;
    this.powerT -= dt;
    for (const s of this.sockQueue) s.t -= dt;
    const due = this.sockQueue.findIndex((s) => s.t <= 0);
    if (due >= 0) {
      const lanes = [0, 1, 2, 3].filter((l) => this.laneFree(l));
      if (lanes.length) {
        this.spawn(pick(lanes), { k: 'sock', pat: this.sockQueue[due].pat });
        this.sockQueue.splice(due, 1);
      }
    }
    if (this.powerT <= 0 && this.powersLeft > 0) {
      const lanes = [0, 1, 2, 3].filter((l) => this.laneFree(l));
      if (lanes.length) {
        const opts: Power[] = this.wave === 1 ? ['spin'] : ['spin', 'scent', 'van'];
        this.spawn(pick(lanes), { k: 'power', p: pick(opts) });
        this.powersLeft--;
        this.powerT = rand(12, 20);
      }
    }
    if (this.spawnT > 0 || this.toSpawn <= 0) return;
    const lanes = [0, 1, 2, 3].filter((l) => this.laneFree(l));
    if (!lanes.length) return;
    const lane = pick(lanes);
    this.spawnT = this.spawnEvery * rand(0.75, 1.25);
    this.toSpawn--;
    const left = this.toSpawn;
    if (this.sheets > 0 && (left < 6 || Math.random() < 0.12)) {
      this.sheets--;
      this.spawn(lane, { k: 'garment', g: 'sheet', tag: this.tagFor(lane) });
      this.spawnT += 2.5;
      return;
    }
    if (this.reds > 0 && (left < 3 || Math.random() < 0.1)) {
      this.reds--;
      this.spawn(lane, { k: 'red' });
      return;
    }
    if (this.wave >= 3 && Math.random() < 0.14 && this.sockQueue.length === 0) {
      const pat = Math.floor(Math.random() * 3) as SockPat;
      this.spawn(lane, { k: 'sock', pat });
      this.sockQueue.push({ pat, t: rand(2, 5) });
      return;
    }
    const pool: Garment[] = this.wave === 1 ? ['towel', 'towel', 'shirt'] : ['towel', 'shirt', 'pants'];
    this.spawn(lane, { k: 'garment', g: pick(pool), tag: this.tagFor(lane) });
  }

  tagFor(lane: number): Tag {
    if (Math.random() < this.mix) return pick(TAGS.filter((t) => t !== this.orders[lane].tag));
    return this.orders[lane].tag;
  }

  // ======================================================================
  // update
  // ======================================================================
  update(dt: number) {
    this.t += dt;
    this.modeT += dt;
    this.input.poll();
    if (this.shake > 0) this.shake -= dt;
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 1.1);
    for (const p of this.poofs) p.t += dt;
    this.poofs = this.poofs.filter((p) => p.t < 0.4);
    const taps = this.taps.splice(0);
    const swipes = this.swipes.splice(0);
    switch (this.mode) {
      case 'title':
        this.menu(['PLAY', 'HOW TO PLAY', 'MAIN MENU'], taps, [() => this.newGame(), () => this.setMode('how'), () => (location.href = '../')]);
        break;
      case 'how':
        if (this.input.confirm() || this.input.pressed('pause') || taps.length) {
          sound.play('select');
          this.setMode('title');
        }
        break;
      case 'ready':
        if (this.input.pressed('pause')) this.pause();
        else if (this.modeT > 1.6 || (this.modeT > 0.4 && (this.input.confirm() || taps.length))) this.setMode('play');
        break;
      case 'play':
        this.play(dt, taps, swipes);
        break;
      case 'pause':
        this.menu(['RESUME', 'RESTART', 'QUIT'], taps, [() => this.resume(), () => this.newGame(), () => this.toTitle()], true);
        break;
      case 'van':
        this.vanTick(taps);
        break;
      case 'over':
        if (this.modeT > 1) this.menu(['PLAY AGAIN', 'TITLE'], taps, [() => this.newGame(), () => this.toTitle()]);
        break;
    }
  }

  toTitle() {
    this.setMode('title');
    this.music('title');
  }

  menu(labels: string[], taps: { x: number; y: number }[], acts: (() => void)[], esc = false) {
    const n = labels.length;
    if (this.input.pressed('down')) {
      this.menuIdx = (this.menuIdx + 1) % n;
      sound.play('cursor');
    }
    if (this.input.pressed('up')) {
      this.menuIdx = (this.menuIdx + n - 1) % n;
      sound.play('cursor');
    }
    if (esc && this.input.pressed('pause')) {
      acts[0]();
      return;
    }
    for (const tp of taps) {
      const i = this.menuRects.findIndex((r) => tp.x >= r.x && tp.x <= r.x + r.w && tp.y >= r.y && tp.y <= r.y + r.h);
      if (i >= 0 && i < n) {
        this.menuIdx = i;
        sound.play('select');
        sound.unlock();
        acts[i]();
        return;
      }
    }
    if (this.input.confirm()) {
      sound.play('select');
      acts[this.menuIdx]();
    }
  }

  vanTick(taps: { x: number; y: number }[]) {
    const prevShown = Math.min(this.waveTips, Math.floor(((this.modeT - 0.3 - 1 / 60) / 1.6) * this.waveTips));
    const shown = Math.min(this.waveTips, Math.floor(((this.modeT - 0.3) / 1.6) * this.waveTips));
    if (shown > prevShown && shown > 0) sound.play('tip');
    if (this.modeT > 2.2 && (this.input.confirm() || taps.length || this.modeT > 7 || (this.auto && this.modeT > 3))) {
      this.score += this.waveTips;
      this.wave++;
      sound.play('select');
      this.startWave();
    }
  }

  play(dt: number, taps: { x: number; y: number }[], swipes: Dir[]) {
    if (this.input.pressed('pause')) {
      this.pause();
      return;
    }
    if (this.auto) this.autoplay();
    this.slowT = Math.max(0, this.slowT - dt);
    this.scentT = Math.max(0, this.scentT - dt);
    this.vanT = Math.max(0, this.vanT - dt);
    this.hopT = Math.max(0, this.hopT - dt);
    this.tossT = Math.max(0, this.tossT - dt);
    this.hitT = Math.max(0, this.hitT - dt);
    for (let i = 0; i < 4; i++) this.spitT[i] = Math.max(0, this.spitT[i] - dt);
    this.spawnTick(dt);

    const dirs = this.input.events.filter((b): b is Dir => b === 'up' || b === 'down' || b === 'left' || b === 'right');
    dirs.push(...swipes);
    const folding = this.held && !this.held.folded && this.held.kind.k === 'garment';

    if (folding) {
      const h = this.held!;
      h.t += dt;
      h.flash = Math.max(0, h.flash - dt);
      for (const dd of dirs) {
        if (dd === h.combo[h.idx]) {
          h.idx++;
          sound.play('key');
          if (h.idx >= h.combo.length) {
            h.folded = true;
            sound.play('folded');
            this.pop(this.gx, laneTop(this.lane) + 6, 'FOLDED!', '#a8f4f8');
            break;
          }
        } else {
          h.idx = 0;
          h.flash = 0.3;
          sound.play('miss');
        }
      }
      if (!h.folded && h.kind.k === 'garment' && h.kind.g === 'sheet' && h.t > SHEET_TIME) {
        this.held = null;
        this.poofs.push({ x: this.gx + 8, y: beltY(this.lane) - 6, t: 0 });
        this.dropped++;
        this.loseLife('SHEET TANGLED!');
      }
      if (this.input.pressed('act')) this.pop(this.gx, laneTop(this.lane) + 6, 'FOLD IT FIRST', '#ffe066');
    } else {
      for (const dd of dirs) {
        if (dd === 'up' && this.lane > 0) this.hop(this.lane - 1);
        if (dd === 'down' && this.lane < 3) this.hop(this.lane + 1);
        if ((dd === 'left' || dd === 'right') && swipes.includes(dd)) this.targetX = Math.max(GX_MIN, Math.min(GX_MAX, this.gx + (dd === 'left' ? -60 : 60)));
      }
      const dx = (this.input.held('right') ? 1 : 0) - (this.input.held('left') ? 1 : 0);
      this.moving = false;
      if (dx) {
        this.targetX = null;
        this.gx += dx * RUN * dt;
        this.face = dx > 0 ? 1 : -1;
        this.moving = true;
      } else if (this.targetX !== null) {
        const step = RUN * 1.15 * dt;
        const diff = this.targetX - this.gx;
        if (Math.abs(diff) <= step) {
          this.gx = this.targetX;
          this.targetX = null;
        } else {
          this.gx += Math.sign(diff) * step;
          this.face = diff > 0 ? 1 : -1;
          this.moving = true;
        }
      }
      this.gx = Math.max(GX_MIN, Math.min(GX_MAX, this.gx));
      if (this.input.pressed('act')) this.toss(this.lane);
    }

    for (const tp of taps) this.tapAt(tp.x, tp.y, !!folding);

    // belts
    const v = this.speed;
    for (const it of this.items) {
      it.t += dt;
      if (it.state === 'belt') {
        it.x -= v * dt;
        if (it.x < BELT_L) {
          it.state = 'fall';
          it.vy = -30;
          this.onFall(it);
        }
      } else {
        it.vy += 420 * dt;
        it.y += it.vy * dt;
        it.x -= 18 * dt;
        it.rot += dt * 5;
      }
    }
    this.items = this.items.filter((it) => it.state === 'belt' || it.y < laneTop(it.lane) + LANE_H + 30);
    if (this.mode !== 'play') return;

    // grabbing
    const reachL = this.gx - 8,
      reachR = this.gx + 18;
    for (const it of this.items) {
      if (it.state !== 'belt' || it.lane !== this.lane || this.hopT > 0.05) continue;
      if (it.x < reachL || it.x > reachR) continue;
      const k = it.kind;
      if (k.k === 'power') {
        this.collectPower(k.p);
        it.state = 'fall';
        it.y = 9999;
      } else if (k.k === 'sock') {
        this.collectSock(k.pat);
        it.state = 'fall';
        it.y = 9999;
      } else if (!this.held && this.tossT <= 0) {
        this.held = { kind: k, folded: k.k === 'red', combo: k.k === 'garment' ? COMBOS[k.g] : [], idx: 0, t: 0, flash: 0 };
        it.state = 'fall';
        it.y = 9999;
        sound.play('grab');
        if (k.k === 'red') this.pop(this.gx, laneTop(this.lane) + 6, 'REJECT IT!', '#ff8a7a');
      }
    }
    this.items = this.items.filter((it) => it.y < 9000);

    // tosses in flight
    for (const f of this.flying) {
      f.t += dt;
      if (f.t >= f.dur) this.land(f);
    }
    this.flying = this.flying.filter((f) => f.t < f.dur);

    // customers
    for (let i = 0; i < 4; i++) {
      const o = this.orders[i];
      o.enterT = Math.max(0, o.enterT - dt);
      if (o.moodT > 0) {
        o.moodT -= dt;
        if (o.moodT <= 0 && o.mood !== 'happy') o.mood = 'wait';
      }
      if (o.leaveT > 0) {
        o.leaveT -= dt;
        if (o.leaveT <= 0) this.orders[i] = this.newOrder(o.tag);
      }
    }

    if (this.toSpawn <= 0 && this.sheets <= 0 && this.reds <= 0 && this.sockQueue.length === 0 && !this.items.length && !this.flying.length && !this.held) this.endWave();
  }

  hop(l: number) {
    this.lane = l;
    this.hopT = 0.12;
    this.targetX = null;
    sound.play('hop');
  }

  tapAt(x: number, y: number, folding: boolean) {
    if (y < HUD) return;
    const l = Math.max(0, Math.min(3, Math.floor((y - HUD) / LANE_H)));
    if (folding) return;
    if (x < BELT_L + 4) {
      if (l !== this.lane) this.hop(l);
      this.toss(l);
      return;
    }
    if (l !== this.lane) this.hop(l);
    this.targetX = Math.max(GX_MIN, Math.min(GX_MAX, x - 6));
  }

  toss(lane: number) {
    const h = this.held;
    if (!h) return;
    if (!h.folded) return;
    const [hx, hy] = HOLD[this.face > 0 ? 'right' : 'left'];
    const x0 = this.gx - 16 + hx,
      y0 = laneTop(this.lane) + 30 + hy - 8;
    const toHamper = h.kind.k === 'red';
    const x1 = toHamper ? 12 : 40,
      y1 = toHamper ? 4 : laneTop(lane) + 36 - this.orders[lane].stack.length * 5;
    this.flying.push({ kind: h.kind, folded: h.folded, lane, x0, y0, x1, y1, t: 0, dur: 0.16 + Math.hypot(x1 - x0, y1 - y0) / 520, toHamper });
    this.held = null;
    this.tossT = 0.22;
    sound.play('toss');
  }

  land(f: Fly) {
    const k = f.kind;
    if (f.toHamper) {
      sound.play('reject');
      this.addScore(250, 24, HUD + 4, '#ffe066');
      return;
    }
    const o = this.orders[f.lane];
    if (o.leaveT > 0 || o.enterT > 0) {
      this.complain(f.lane, 'NOBODY THERE!');
      return;
    }
    if (k.k !== 'garment') return;
    if (k.tag !== o.tag) {
      this.complain(f.lane, 'WRONG STACK!');
      return;
    }
    this.correct++;
    o.stack.push({ g: k.g, pink: !!k.pink });
    sound.play('stack');
    this.addScore(k.pink ? POINTS[k.g] / 2 : POINTS[k.g], 40, f.y1 - 6, TAG_COL[o.tag]);
    if (o.stack.length >= o.need) this.completeOrder(f.lane, 1);
  }

  completeOrder(lane: number, mul: number) {
    const o = this.orders[lane];
    sound.play('order');
    o.mood = 'happy';
    o.moodT = 99;
    o.leaveT = 1.3;
    this.addScore(Math.round((300 + 60 * o.stack.length) * mul), 30, laneTop(lane) + 2, '#ffe066');
  }

  onFall(it: Item) {
    const k = it.kind;
    if (k.k === 'power') return;
    if (k.k === 'red') {
      const wl = this.orders.findIndex((o) => o.tag === 'white');
      const o = this.orders[wl];
      if (o.stack.length) o.stack.forEach((s) => (s.pink = true));
      sound.play('pink');
      this.shake = 0.25;
      this.pop(40, laneTop(it.lane) + 20, 'PINK LOAD!', '#f58fb7');
      this.complain(wl, 'MY WHITES!');
      return;
    }
    this.dropped++;
    sound.play('drop');
    this.loseLife('DROPPED!');
  }

  collectPower(p: Power) {
    sound.play('power');
    const y = laneTop(this.lane) + 8;
    if (p === 'spin') {
      this.slowT = 8;
      this.pop(this.gx, y, 'SPIN CYCLE!', '#a8f4f8');
    } else if (p === 'scent') {
      this.scentT = 10;
      this.pop(this.gx, y, 'FRESH SCENT x2!', '#f58fb7');
    } else {
      this.vanT = 2.5;
      this.pop(this.gx, y, 'PICKUP VAN!', '#ffe066');
      sound.play('horn');
      this.orders.forEach((o, i) => {
        if (o.stack.length && o.leaveT <= 0) this.completeOrder(i, 1.5);
      });
    }
  }

  collectSock(pat: SockPat) {
    sound.play('grab');
    const i = this.pouch.indexOf(pat);
    const y = laneTop(this.lane) + 8;
    if (i >= 0) {
      this.pouch.splice(i, 1);
      sound.play('pair');
      this.correct++;
      this.addScore(400, this.gx, y, '#a8f4f8');
      this.pop(this.gx, y - 10, 'PAIRED!', '#ffffff');
      return;
    }
    this.pouch.push(pat);
    if (this.pouch.length > 3) {
      this.pouch = [];
      this.complain(this.lane, 'SOCK PILE-UP!');
    }
  }

  // ----------------------------------------------------------------------
  /** Simple autoplayer for testing and demos (?auto, or O with ?debug). */
  autoplay() {
    if (this.t < this.autoCD) return;
    this.autoCD = this.t + 0.14;
    const h = this.held;
    const press = (b: Btn) => this.input.tap(b);
    if (h && !h.folded) {
      this.swipes.push(h.combo[h.idx]);
      return;
    }
    if (h && h.folded) {
      if (h.kind.k === 'red') return press('act');
      const tag = h.kind.k === 'garment' ? h.kind.tag : null;
      const want = this.orders.findIndex((o) => o.tag === tag);
      if (want === this.lane) {
        if (this.orders[want].leaveT <= 0 && this.orders[want].enterT <= 0) press('act');
      } else this.swipes.push(want < this.lane ? 'up' : 'down');
      return;
    }
    let best: Item | null = null;
    for (const it of this.items) if (it.state === 'belt' && (!best || it.x < best.x)) best = it;
    if (!best) return;
    if (best.lane !== this.lane) this.swipes.push(best.lane < this.lane ? 'up' : 'down');
    else this.targetX = Math.max(GX_MIN, Math.min(GX_MAX, best.x - 10));
  }

  // ======================================================================
  // drawing
  // ======================================================================
  draw() {
    const g = this.g;
    g.save();
    if (this.shake > 0) g.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    if (this.mode === 'title' || this.mode === 'how') this.drawTitle();
    else {
      this.drawWorld();
      this.drawHud();
      if (this.mode === 'ready') this.banner(`WAVE ${this.wave}`, this.wave === 1 ? 'Catch, fold, toss!' : 'Belts are speeding up!');
      if (this.mode === 'pause') this.drawMenuBox('PAUSED', ['RESUME', 'RESTART', 'QUIT']);
      if (this.mode === 'van') this.drawVan();
      if (this.mode === 'over') this.drawOver();
    }
    g.restore();
  }

  drawWorld() {
    const g = this.g;
    g.drawImage(this.bg, 0, 0);
    const A = this.art;
    const beltOff = Math.floor((this.t * this.speed) % 8);
    for (let i = 0; i < 4; i++) {
      const top = laneTop(i);
      const by = beltY(i);
      const o = this.orders[i];
      // customer and counter
      if (o) {
        const cv = A.cust[o.tag][o.look];
        const img = o.mood === 'happy' ? cv.happy : o.mood === 'mad' ? cv.mad : cv.wait[Math.floor(this.t * 2 + i) % 2];
        const slide = o.leaveT > 0 ? (1.3 - o.leaveT) * -30 : o.enterT * -30;
        if (o.leaveT <= 0 || o.leaveT > 0.2) g.drawImage(img, 6 + Math.round(slide), top + 8);
      }
      g.drawImage(A.counter, 0, top + 36);
      // order flag
      if (o) {
        g.fillStyle = INK;
        g.fillRect(54, top + 10, 2, 28);
        g.fillStyle = TAG_COL[o.tag];
        g.fillRect(56, top + 10, 12, 9);
        g.fillStyle = INK;
        g.fillRect(56, top + 19, 12, 1);
        drawText(g, TAG_LABEL[o.tag], 58, top + 11, INK, 8, 'left', null);
        o.stack.forEach((s, k) => {
          const im = s.g === 'pair' ? A.pair[s.pat ?? 0] : A.fold[s.pink ? 'pink' : o.tag][s.g];
          g.drawImage(im, 40 - Math.floor(im.width / 2), top + 36 - (k + 1) * 5 - (im.height - 6));
        });
        drawText(g, `${o.stack.length}/${o.need}`, 28, top + 46, '#ffffff', 8);
      }
      // belt
      g.fillStyle = '#5c6274';
      g.fillRect(BELT_L, by - 1, BELT_R - BELT_L + 4, 1);
      g.fillStyle = '#20232f';
      g.fillRect(BELT_L, by, BELT_R - BELT_L + 4, 6);
      g.fillStyle = '#3a3e4f';
      for (let x = BELT_L - beltOff + 8; x < BELT_R + 4; x += 8) g.fillRect(x, by + 1, 3, 4);
      g.fillStyle = '#adb5c5';
      g.fillRect(BELT_L, by + 6, BELT_R - BELT_L + 4, 2);
      g.fillStyle = '#626b80';
      g.fillRect(BELT_L, by + 8, BELT_R - BELT_L + 4, 1);
      g.fillStyle = INK;
      g.fillRect(BELT_L, by + 9, BELT_R - BELT_L + 4, 1);
      for (let x = BELT_L + 14; x < BELT_R; x += 70) {
        g.fillStyle = '#41485b';
        g.fillRect(x, by + 10, 3, top + LANE_H - 12 - by - 10);
        g.fillStyle = '#8891a5';
        g.fillRect(x, by + 10, 1, top + LANE_H - 12 - by - 10);
      }
      g.fillStyle = '#d3d9e4';
      g.fillRect(BELT_L - 2, by, 3, 6);
      // drop warning
      if (this.items.some((it) => it.lane === i && it.state === 'belt' && it.x < BELT_L + 50 && it.kind.k !== 'power') && Math.floor(this.t * 6) % 2) {
        g.fillStyle = '#ef4b4f';
        g.fillRect(BELT_L - 2, by - 3, 4, 2);
      }
      // dryer
      g.drawImage(this.spitT[i] > 0 ? A.dryerGlow : A.dryer[Math.floor(this.t * 6 + i) % 4], BELT_R - 4, top + 3);
      // items
      for (const it of this.items) if (it.lane === i) this.drawItem(it);
      if (i === this.lane && this.mode !== 'over') this.drawGirl();
    }
    for (const f of this.flying) {
      const k = Math.min(1, f.t / f.dur);
      const x = f.x0 + (f.x1 - f.x0) * k,
        y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 18;
      const im = this.heldImg(f.kind, true);
      g.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height / 2));
    }
    for (const p of this.poofs) g.drawImage(this.art.poof[Math.min(3, Math.floor(p.t * 10))], p.x - 8, p.y - 8);
    for (const p of this.popups) drawText(g, p.text, p.x, p.y - p.t * 16, p.col, 8, 'center');
    if (this.vanT > 0) {
      const k = 1 - this.vanT / 2.5;
      g.drawImage(A.van[Math.floor(this.t * 8) % 2], -80 + k * (W + 160), HUD + 2);
    }
    if (this.slowT > 0) {
      g.fillStyle = 'rgba(79,218,230,0.08)';
      g.fillRect(BELT_L, HUD, BELT_R - BELT_L, H - HUD);
    }
  }

  itemImg(it: Item): HTMLCanvasElement {
    const A = this.art;
    const k = it.kind;
    if (k.k === 'garment') {
      const fr = A.flat[k.pink ? 'pink' : k.tag][k.g];
      return fr[Math.floor(this.t * 6) % fr.length];
    }
    if (k.k === 'sock') return A.sock[k.pat];
    if (k.k === 'red') return A.redShirt;
    return A.power[k.p][Math.floor(this.t * 8) % 4];
  }

  heldImg(k: ItemKind, folded: boolean): HTMLCanvasElement {
    const A = this.art;
    if (k.k === 'garment') return folded ? A.fold[k.pink ? 'pink' : k.tag][k.g] : A.flat[k.pink ? 'pink' : k.tag][k.g][0];
    if (k.k === 'red') return A.redShirt;
    if (k.k === 'sock') return A.pair[k.pat];
    return A.power[k.p][0];
  }

  drawItem(it: Item) {
    const g = this.g;
    const im = this.itemImg(it);
    const bob = it.state === 'belt' && it.kind.k === 'power' ? Math.round(Math.sin(this.t * 6) * 2) : 0;
    const x = Math.round(it.x - im.width / 2),
      y = Math.round(it.y - im.height + 1 + bob);
    if (it.state === 'fall') {
      g.save();
      g.translate(it.x, it.y - im.height / 2);
      g.rotate(-it.rot * 0.4);
      g.drawImage(im, -im.width / 2, -im.height / 2);
      g.restore();
      return;
    }
    g.drawImage(im, x, y);
    const k = it.kind;
    if (k.k === 'garment') {
      g.fillStyle = INK;
      g.fillRect(x + im.width - 6, y - 3, 6, 6);
      g.fillStyle = TAG_COL[k.tag];
      g.fillRect(x + im.width - 5, y - 2, 4, 4);
      if (k.g === 'sheet' && Math.floor(this.t * 4) % 2) drawText(g, 'BOSS', it.x, y - 10, '#ff8a7a', 8, 'center');
    }
    if (k.k === 'red' && Math.floor(this.t * 5) % 2) drawText(g, '!', it.x, y - 10, '#ff5a3a', 8, 'center');
  }

  drawGirl() {
    const g = this.g;
    const P = this.art.partner;
    const top = laneTop(this.lane);
    const dirKey = this.face > 0 ? 'right' : 'left';
    let img: HTMLCanvasElement;
    const h = this.held;
    const folding = h && !h.folded;
    if (this.hitT > 0.6) img = P.hit;
    else if (this.tossT > 0) img = P.toss[dirKey];
    else if (folding) img = P.fold[dirKey][h!.idx % 2];
    else if (h) img = P.carry[dirKey][this.moving ? Math.floor(this.t * 10) % 4 : 1];
    else img = this.moving ? P.walk[dirKey][Math.floor(this.t * 10) % 4] : P.idle[dirKey][Math.floor(this.t * 2) % 2];
    const hop = this.hopT > 0 ? -Math.round(Math.sin((this.hopT / 0.12) * Math.PI) * 6) : 0;
    const sx = Math.round(this.gx - 16),
      sy = top + 30 + hop;
    if (this.hitT > 0 && Math.floor(this.t * 20) % 2) return;
    g.drawImage(img, sx, sy);
    if (h) {
      const [hx, hy] = HOLD[dirKey];
      const im = this.heldImg(h.kind, h.folded);
      const s = h.folded ? 1 : 0.75;
      const w = Math.round(im.width * s),
        hh = Math.round(im.height * s);
      g.drawImage(im, Math.round(sx + hx - w / 2), Math.round(sy + hy - hh / 2 - 2), w, hh);
      if (folding) this.drawCombo(h, sx + 16, top + 2);
      else if (h.kind.k === 'red') drawText(g, 'TOSS: REJECT', sx + 16, top + 14, '#ff8a7a', 8, 'center');
      else if (h.kind.k === 'garment') {
        const tag = h.kind.tag;
        const ok = this.orders[this.lane].tag === tag;
        if (Math.floor(this.t * 3) % 2 || ok) drawText(g, ok ? 'TOSS!' : `TO ${TAG_LABEL[tag]}`, sx + 16, top + 18, ok ? '#7dff8a' : TAG_COL[tag], 8, 'center');
      }
    }
  }

  drawCombo(h: Held, cx: number, y: number) {
    const g = this.g;
    const n = h.combo.length;
    const w = n * 12 + 6;
    const x = Math.round(Math.max(2, Math.min(W - w - 2, cx - w / 2)));
    g.fillStyle = INK;
    g.fillRect(x, y, w, 16);
    g.fillStyle = h.flash > 0 ? '#86202a' : '#121a3a';
    g.fillRect(x + 1, y + 1, w - 2, 14);
    h.combo.forEach((d, i) => this.arrow(x + 4 + i * 12, y + 3, d, i < h.idx ? '#7dff8a' : i === h.idx ? '#ffe066' : '#6b78a8'));
    if (h.kind.k === 'garment' && h.kind.g === 'sheet') {
      const k = Math.max(0, 1 - h.t / SHEET_TIME);
      g.fillStyle = INK;
      g.fillRect(x, y + 16, w, 3);
      g.fillStyle = k > 0.35 ? '#5ee07a' : '#ef4b4f';
      g.fillRect(x + 1, y + 17, Math.round((w - 2) * k), 1);
    }
  }

  arrow(x: number, y: number, d: Dir, col: string) {
    const g = this.g;
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const len = i * 2 + 1;
      if (d === 'up') g.fillRect(x + 4 - i, y + i, len, 1);
      if (d === 'down') g.fillRect(x + 4 - i, y + 9 - i, len, 1);
      if (d === 'left') g.fillRect(x + i, y + 5 - i, 1, len);
      if (d === 'right') g.fillRect(x + 9 - i, y + 5 - i, 1, len);
    }
    if (d === 'up' || d === 'down') g.fillRect(x + 3, d === 'up' ? y + 5 : y + 1, 3, 4);
    else g.fillRect(d === 'left' ? x + 5 : x + 1, y + 4, 4, 3);
  }

  drawHud() {
    const g = this.g;
    const grad = g.createLinearGradient(0, 0, 0, HUD);
    grad.addColorStop(0, '#0d1330');
    grad.addColorStop(1, '#070a1a');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, HUD);
    g.fillStyle = '#e2ae1e';
    g.fillRect(0, HUD - 2, W, 1);
    g.fillStyle = INK;
    g.fillRect(0, HUD - 1, W, 1);
    g.drawImage(this.art.hamper, 1, 2);
    drawText(g, 'SCORE', 26, 2, '#8fa0d8', 8);
    drawText(g, pad(this.score), 26, 11, '#ffffff', 8);
    drawText(g, 'HI', 82, 2, '#8fa0d8', 8);
    drawText(g, pad(Math.max(this.hi, this.score)), 82, 11, '#ffe066', 8);
    drawText(g, 'WAVE', 136, 2, '#8fa0d8', 8);
    drawText(g, String(this.wave), 136, 11, '#ffffff', 8);
    drawText(g, 'SOCKS', 172, 2, '#8fa0d8', 8);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#1c2550';
      g.fillRect(172 + i * 14, 11, 12, 9);
      const p = this.pouch[i];
      if (p !== undefined) g.drawImage(this.art.sock[p], 172 + i * 14, 11, 12, 9);
    }
    drawText(g, 'MAD', 218, 2, '#8fa0d8', 8);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = i < this.complaints ? '#ef4b4f' : '#2a3150';
      g.fillRect(218 + i * 8, 12, 6, 7);
    }
    let px = 250;
    if (this.slowT > 0) {
      g.drawImage(this.art.power.spin[0], px, 2, 16, 16);
      drawText(g, String(Math.ceil(this.slowT)), px + 17, 7, '#a8f4f8', 8);
      px += 30;
    }
    if (this.scentT > 0) {
      g.drawImage(this.art.power.scent[0], px, 2, 16, 16);
      drawText(g, String(Math.ceil(this.scentT)), px + 17, 7, '#f58fb7', 8);
      px += 30;
    }
    for (let i = 0; i < Math.max(0, this.lives); i++) g.drawImage(this.art.life, W - 14 - i * 13, 5);
    if (this.auto) drawText(g, 'AUTO', W - 4, H - 10, '#ffe066', 8, 'right');
  }

  banner(a: string, b: string) {
    const g = this.g;
    frame(g, W / 2 - 110, H / 2 - 28, 220, 50);
    drawText(g, a, W / 2, H / 2 - 18, '#ffe066', 16, 'center');
    drawText(g, b, W / 2, H / 2 + 4, '#c9d3ef', 8, 'center');
  }

  drawMenuBox(title: string, items: string[], y0 = H / 2 - 50) {
    const g = this.g;
    const w = 180,
      h = 34 + items.length * 20;
    const x = W / 2 - w / 2;
    frame(g, x, y0, w, h);
    drawText(g, title, W / 2, y0 + 10, '#ffe066', 8, 'center');
    this.menuRects = items.map((s, i) => {
      const r = { x: x + 14, y: y0 + 26 + i * 20, w: w - 28, h: 16 };
      const on = i === this.menuIdx;
      g.fillStyle = on ? '#2848ad' : '#1a2246';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = on ? '#ffe066' : '#3a4a85';
      g.fillRect(r.x, r.y + r.h - 1, r.w, 1);
      drawText(g, s, W / 2, r.y + 4, on ? '#ffffff' : '#c9d3ef', 8, 'center');
      return r;
    });
  }

  drawVan() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.72)';
    g.fillRect(0, 0, W, H);
    const roadY = 236;
    g.fillStyle = '#20253a';
    g.fillRect(0, roadY, W, 34);
    g.fillStyle = '#ffe066';
    for (let x = -((this.t * 80) % 40); x < W; x += 40) g.fillRect(x, roadY + 16, 20, 2);
    const k = Math.min(1, this.modeT / 1.8);
    const vx = -160 + (W / 2 + 60) * (1 - Math.pow(1 - k, 3));
    g.drawImage(this.bigVan[Math.floor(this.t * 8) % 2], Math.round(vx), roadY - 62);
    if (k >= 1) g.drawImage(this.art.partner.victory, Math.round(vx) + 152, roadY - 30);
    frame(g, 40, 26, W - 80, 140);
    drawText(g, `WAVE ${this.wave} DELIVERED!`, W / 2, 42, '#ffe066', 8, 'center');
    const acc = this.correct + this.wrong ? Math.round((this.correct / (this.correct + this.wrong)) * 100) : 100;
    drawText(g, `ACCURACY  ${acc}%`, 70, 64, '#ffffff', 8);
    drawText(g, `DROPPED   ${this.dropped}`, 70, 78, this.dropped ? '#ff8a7a' : '#7dff8a', 8);
    const shown = Math.min(this.waveTips, Math.floor(((this.modeT - 0.3) / 1.6) * this.waveTips));
    drawText(g, `TIPS     +${Math.max(0, shown)}`, 70, 92, '#ffe066', 8);
    drawText(g, this.verdict, W / 2, 112, '#c9d3ef', 8, 'center');
    this.wrapText('TIP: ' + this.tipLine, W / 2, 130, 300, '#a8f4f8');
    if (this.modeT > 2.2 && Math.floor(this.t * 2) % 2) drawText(g, 'PRESS SPACE OR TAP', W / 2, 156, '#ffffff', 8, 'center');
  }

  wrapText(s: string, cx: number, y: number, maxW: number, col: string) {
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

  drawOver() {
    const g = this.g;
    g.fillStyle = 'rgba(7,10,26,0.75)';
    g.fillRect(0, 0, W, H);
    drawText(g, 'SHIFT OVER', W / 2, 46, '#ff8a7a', 16, 'center');
    g.drawImage(this.art.partner.hit, W / 2 - 16, 70);
    drawText(g, `SCORE ${pad(this.score)}`, W / 2, 112, '#ffffff', 8, 'center');
    drawText(g, `WAVE  ${this.wave}`, W / 2, 124, '#c9d3ef', 8, 'center');
    if (this.newHi && Math.floor(this.t * 3) % 2) drawText(g, 'NEW HIGH SCORE!', W / 2, 138, '#ffe066', 8, 'center');
    else drawText(g, `HI ${pad(this.hi)}`, W / 2, 138, '#ffe066', 8, 'center');
    if (this.modeT > 1) this.drawMenuBox('', ['PLAY AGAIN', 'TITLE'], 156);
  }

  drawTitle() {
    const g = this.g;
    g.drawImage(this.bg, 0, 0);
    g.fillStyle = 'rgba(7,10,26,0.55)';
    g.fillRect(0, 0, W, H);
    const A = this.art;
    for (let i = 0; i < 3; i++) g.drawImage(A.dryer[Math.floor(this.t * 6 + i) % 4], 290 + (i % 2) * 50, 120 + i * 50 - (i === 2 ? 50 : 0));
    if (this.mode === 'how') {
      this.drawHow();
      return;
    }
    g.drawImage(this.logoImg, W / 2 - this.logoImg.width / 2, 16);
    drawText(g, 'CAPTAIN LAUNDRY PRESENTS', W / 2, 6, '#c9d3ef', 8, 'center');
    g.drawImage(this.bigGirl, 14, 92 + Math.round(Math.sin(this.t * 2) * 2));
    const items: Garment[] = ['towel', 'shirt', 'pants'];
    items.forEach((it, i) => {
      const im = A.fold[TAGS[i]][it];
      for (let k = 0; k <= i + 1; k++) g.drawImage(im, 20 + i * 22, H - 30 - k * 6);
    });
    drawText(g, 'Catch the laundry. Fold it.', W / 2 + 30, 62, '#ffffff', 8, 'center');
    drawText(g, 'Toss it on the right stack!', W / 2 + 30, 74, '#ffffff', 8, 'center');
    this.drawMenuBox(`HI ${pad(this.hi)}`, ['PLAY', 'HOW TO PLAY', 'MAIN MENU'], 104);
    drawText(g, 'Brought to you by Curbside Laundries', W / 2, H - 12, '#8fa0d8', 8, 'center');
  }

  drawHow() {
    const g = this.g;
    frame(g, 10, 8, W - 20, H - 16);
    drawText(g, 'HOW TO PLAY', W / 2, 18, '#ffe066', 8, 'center');
    const lines: [string, string][] = [
      ['UP/DOWN', 'jump between the 4 tables'],
      ['LEFT/RIGHT', 'run along a table'],
      ['', 'Touch laundry to grab it.'],
      ['ARROWS', 'enter the fold combo shown'],
      ['SPACE', 'toss onto the stack'],
      ['', 'Match the colour tag: B G Y W.'],
      ['', 'Dropped laundry costs a life.'],
      ['', '3 complaints cost a life too.'],
      ['', 'Socks pair up in your pouch.'],
      ['', 'Red shirt? Toss it to the'],
      ['', 'reject hamper (top left).'],
      ['MOUSE', 'click a table to run there,'],
      ['TOUCH', 'swipe to fold, tap a stack'],
      ['', 'or TOSS to throw.'],
    ];
    lines.forEach(([a, b], i) => {
      drawText(g, a, 22, 34 + i * 16, '#a8f4f8', 8);
      drawText(g, b, a ? 112 : 22, 34 + i * 16, '#ffffff', 8);
    });
    const A = this.art;
    g.drawImage(A.power.spin[0], 330, 40);
    drawText(g, 'SLOW', 348, 60, '#a8f4f8', 8, 'center');
    g.drawImage(A.power.scent[0], 330, 74);
    drawText(g, 'x2', 348, 94, '#f58fb7', 8, 'center');
    g.drawImage(A.power.van[0], 330, 108);
    drawText(g, 'SHIP', 348, 128, '#ffe066', 8, 'center');
    g.drawImage(A.redShirt, 334, 146);
    g.drawImage(A.sock[0], 338, 172);
    if (Math.floor(this.t * 2) % 2) drawText(g, 'PRESS ANY KEY OR TAP', W / 2, H - 20, '#ffe066', 8, 'center');
  }
}
