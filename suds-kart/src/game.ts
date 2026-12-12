// Screens, HUD and race flow: title (with an attract-mode race behind it), racer and track
// select, the Suds Cup with standings and a trophy podium, single races, time trials,
// records, options and pause. Everything is drawn into the low-res buffer.
import { canvas, ctx, drawText, INK } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import type { Art } from './art';
import { sound } from './audio';
import { Controls } from './input';
import { DIFFS, ITEM_NAMES, ITEMS, ItemId, Kart, LAPS, POINTS, Race, RaceFx } from './race';
import { RACERS } from './racers';
import { H, Renderer, W } from './render';
import { buildTrack, TRACKS } from './tracks';

export { W, H };
const SAVE_KEY = 'clsk-save';

type Screen = 'title' | 'racer' | 'track' | 'race' | 'pause' | 'results' | 'standings' | 'podium' | 'records' | 'how' | 'options' | 'games';
type Kind = 'cup' | 'single' | 'trial';

interface Save {
  /** Best Suds Cup trophy per difficulty: 0 none, 1 gold, 2 silver, 3 bronze. */
  trophies: number[];
  bestLap: number[];
  bestTotal: number[];
  diff: number;
  autoGas: boolean;
  racer: number;
  cups: number;
}

interface Btn {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  act: () => void;
  col?: string;
  off?: boolean;
  /** Drawn by its screen rather than as a plain button. */
  card?: boolean;
}

interface Banner {
  text: string;
  col: string;
  t: number;
  max: number;
}

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: string;
  r: number;
}

const ORD = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];
const PLACE_COL = ['#ffe066', '#d3d9e4', '#ffb25c', '#8acdf2', '#8acdf2', '#8acdf2'];
const CONFETTI = ['#ff3fb4', '#ffe066', '#2ef2ff', '#7dff8a', '#ffffff', '#ff8a5c', '#3d8bff'];
const ITEM_DESC: Record<ItemId, string> = {
  slick: 'DROP BEHIND - SPINS OUT',
  pod: 'FIRES STRAIGHT AHEAD',
  bleach: 'CHASES THE RACER AHEAD',
  turbo: 'SPEED BURST (X3 IF BEHIND)',
  shock: 'ZAPS EVERY RACER NEARBY',
  shield: 'BLOCKS ONE HIT',
  star: 'INVINCIBLE + FAST',
};

export function fmt(t: number) {
  if (!isFinite(t) || t <= 0) return '-:--.--';
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

function loadSave(): Save {
  const d: Save = { trophies: [0, 0, 0], bestLap: [0, 0, 0, 0], bestTotal: [0, 0, 0, 0], diff: 1, autoGas: true, racer: 0, cups: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') {
      const nums = (a: unknown, n: number) => (Array.isArray(a) ? Array.from({ length: n }, (_, i) => (typeof a[i] === 'number' && isFinite(a[i]) ? a[i] : 0)) : null);
      d.trophies = nums(s.trophies, 3) ?? d.trophies;
      d.bestLap = nums(s.bestLap, 4) ?? d.bestLap;
      d.bestTotal = nums(s.bestTotal, 4) ?? d.bestTotal;
      if (typeof s.diff === 'number') d.diff = Math.max(0, Math.min(2, Math.round(s.diff)));
      if (typeof s.autoGas === 'boolean') d.autoGas = s.autoGas;
      if (typeof s.racer === 'number') d.racer = Math.max(0, Math.min(RACERS.length - 1, Math.round(s.racer)));
      if (typeof s.cups === 'number') d.cups = s.cups;
    }
  } catch {
    /* corrupt or blocked storage: start fresh */
  }
  return d;
}

export class Game {
  buf = canvas(W, H);
  g = ctx(this.buf);
  screen: Screen = 'title';
  controls = new Controls();
  renderer: Renderer;
  race: Race | null = null;
  attract: Race | null = null;
  kind: Kind = 'single';
  racer = 0;
  trackSel = 0;
  cupRace = 0;
  cupPts = RACERS.map(() => 0);
  lastPts = RACERS.map(() => 0);
  btns: Btn[] = [];
  menuIdx = 0;
  cssScale = 1;
  touch = false;
  t = 0;
  save: Save;
  autoDrive = false;
  onLeave = (url: string) => {
    location.href = url;
  };
  onMuteChange = () => {};
  /** Called whenever the screen changes, so the page can re-layout touch controls. */
  onScreen = () => {};

  private banners: Banner[] = [];
  private res: { k: Kart; time: number }[] = [];
  private resultsT = 0;
  private record = { lap: false, total: false };
  private howPage = 0;
  private podiumT = 0;
  private podium: number[] = [];
  private confetti: Confetti[] = [];
  private thumbs: HTMLCanvasElement[] = [];
  private portraits: HTMLCanvasElement[] = [];
  private minimaps = new Map<number, HTMLCanvasElement>();
  private logos = new Map<string, HTMLCanvasElement>();
  private icons = new Map<ItemId, string>();
  private lastCount = 9;
  private rollShown: ItemId | null = null;
  private gotT = 0;
  private gotItem: ItemId | null = null;
  private wasRolling = false;
  private finalOn = false;
  private attractIdx = Math.floor(Math.random() * TRACKS.length);
  private placeFlash = 0;
  private lastPlace = 0;
  private frames = 0;
  private fpsT = 0;
  private fps = 60;

  constructor(
    public art: Art,
    public debug = false,
  ) {
    this.renderer = new Renderer(art);
    this.save = loadSave();
    this.racer = this.save.racer;
    this.controls.autoGas = this.save.autoGas;
    this.newAttract();
    sound.startMusic('title');
  }

  // ====================================================================== state
  private persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* storage blocked */
    }
  }

  private makeFx(live: boolean): RaceFx {
    return {
      sfx: (name, k) => {
        if (live && (!k || k.human)) sound.play(name);
      },
      banner: (text, col, t = 1.5) => {
        if (live) this.banner(text, col, t);
      },
      shake: (n) => {
        if (live) this.renderer.shake = Math.max(this.renderer.shake, n);
      },
    };
  }

  banner(text: string, col: string, t = 1.5) {
    this.banners = this.banners.filter((b) => b.text !== text);
    this.banners.push({ text, col, t, max: t });
  }

  private newAttract() {
    this.attractIdx = (this.attractIdx + 1) % TRACKS.length;
    const r = new Race({ track: buildTrack(this.attractIdx), mode: 'attract', player: 0, diff: 2 }, this.makeFx(false));
    r.countT = 0.01;
    this.attract = r;
  }

  private go(s: Screen) {
    this.screen = s;
    this.menuIdx = 0;
    this.btns = [];
    if (s === 'title') sound.startMusic('title');
    if (s === 'racer' || s === 'track') sound.startMusic('select');
    if (s === 'racer') this.menuIdx = this.racer;
    if (s === 'track') this.menuIdx = this.trackSel;
    this.onScreen();
    // Lay the new screen's buttons out now, so a key pressed before the next frame lands.
    this.draw();
  }

  private toTitle() {
    this.race = null;
    sound.tempo = 1;
    this.go('title');
  }

  private pick(kind: Kind) {
    this.kind = kind;
    sound.play('select');
    this.go('racer');
  }

  private confirmRacer() {
    sound.play('select');
    this.save.racer = this.racer;
    this.persist();
    if (this.kind === 'cup') this.startCup();
    else this.go('track');
  }

  startCup() {
    this.kind = 'cup';
    this.cupRace = 0;
    this.cupPts = RACERS.map(() => 0);
    this.lastPts = RACERS.map(() => 0);
    this.startRace(0);
  }

  startRace(track: number) {
    this.trackSel = track;
    let order: number[] | undefined;
    if (this.kind === 'cup' && this.cupRace > 0) order = RACERS.map((_, i) => i).sort((a, b) => this.cupPts[b] - this.cupPts[a]);
    this.race = new Race({ track: buildTrack(track), mode: this.kind, player: this.racer, diff: this.save.diff, order }, this.makeFx(true));
    if (this.autoDrive && this.race.player) this.race.player.auto = true;
    this.renderer.shake = 0;
    this.renderer.roll = 0;
    this.banners = [];
    this.lastCount = 9;
    this.finalOn = false;
    this.wasRolling = false;
    this.gotT = 0;
    this.lastPlace = 0;
    sound.tempo = 1;
    sound.startMusic(TRACKS[track].song);
    this.go('race');
  }

  /** Jump straight into a race from URL flags. */
  quickStart(kind: Kind, track: number, racer: number) {
    this.racer = racer;
    this.kind = kind;
    if (kind === 'cup') {
      this.startCup();
      if (track > 0) {
        this.cupRace = track;
        this.startRace(track);
      }
    } else this.startRace(track);
  }

  private finishRace() {
    const r = this.race!;
    this.res = r.results();
    const p = r.player!;
    this.record = { lap: false, total: false };
    if (this.kind === 'cup')
      this.res.forEach((e, i) => {
        const ri = RACERS.indexOf(e.k.def);
        this.lastPts[ri] = POINTS[i];
        this.cupPts[ri] += POINTS[i];
      });
    if (this.kind === 'trial' && p.done) {
      const i = this.trackSel;
      if (isFinite(r.bestLap) && (!this.save.bestLap[i] || r.bestLap < this.save.bestLap[i])) {
        this.save.bestLap[i] = r.bestLap;
        this.record.lap = true;
      }
      if (!this.save.bestTotal[i] || p.finishT < this.save.bestTotal[i]) {
        this.save.bestTotal[i] = p.finishT;
        this.record.total = true;
      }
      this.persist();
    }
    this.resultsT = 0;
    const place = this.kind === 'trial' ? 1 : p.place;
    sound.play(place <= 3 ? 'win' : 'lose');
    sound.tempo = 1;
    sound.startMusic('results');
    this.go('results');
  }

  private toStandings() {
    sound.play('points');
    this.resultsT = 0;
    this.go('standings');
  }

  private nextCupRace() {
    if (this.cupRace < TRACKS.length - 1) {
      this.cupRace++;
      this.startRace(this.cupRace);
    } else this.startPodium();
  }

  private startPodium() {
    this.podium = RACERS.map((_, i) => i).sort((a, b) => this.cupPts[b] - this.cupPts[a] || this.lastPts[b] - this.lastPts[a]);
    const place = this.podium.indexOf(this.racer) + 1;
    if (place <= 3) {
      const cur = this.save.trophies[this.save.diff];
      if (!cur || place < cur) this.save.trophies[this.save.diff] = place;
    }
    this.save.cups++;
    this.persist();
    this.podiumT = 0;
    this.confetti = [];
    this.race = null;
    sound.startMusic('podium');
    sound.play(place <= 3 ? 'trophy' : 'cheer');
    this.go('podium');
  }

  pause() {
    if (this.screen === 'race') {
      this.screen = 'pause';
      this.menuIdx = 0;
      sound.play('pause');
      sound.engine(false, 0, false, 0, false);
      this.onScreen();
    } else if (this.screen === 'pause') this.resume();
  }

  private resume() {
    this.screen = 'race';
    sound.play('pause');
    this.onScreen();
  }

  autoPause() {
    if (this.screen === 'race') this.pause();
  }

  toggleMute() {
    sound.setMuted(!sound.muted);
    if (!sound.muted) sound.play('select');
    this.onMuteChange();
  }

  /** The player's item for the touch ITEM button. */
  touchItem() {
    const p = this.race?.player;
    return { id: p?.item ?? null, count: p?.count ?? 0, rolling: !!p && p.rollT > 0 };
  }

  itemIcon(id: ItemId): string {
    let s = this.icons.get(id);
    if (!s) {
      const src = this.art.items[id];
      const c = canvas(src.width * 2, src.height * 2);
      const g = ctx(c);
      g.drawImage(src, 0, 0, c.width, c.height);
      s = c.toDataURL();
      this.icons.set(id, s);
    }
    return s;
  }

  /** True while the race (or its pause menu) is on screen and the touch controls should show. */
  get racing() {
    return this.screen === 'race' || this.screen === 'pause';
  }

  // ====================================================================== input
  key(code: string) {
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    const s = this.screen;
    if (s === 'race') {
      if (code === 'Escape' || code === 'KeyP') this.pause();
      else if (this.debug) this.debugKey(code);
      return;
    }
    if (s === 'pause' && (code === 'Escape' || code === 'KeyP')) {
      this.resume();
      return;
    }
    if (s === 'how' && (code === 'ArrowRight' || code === 'ArrowLeft') && this.btns.length) {
      this.howPage = 1 - this.howPage;
      sound.play('cursor');
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyW') this.nav(0, -1);
    else if (code === 'ArrowDown' || code === 'KeyS') this.nav(0, 1);
    else if (code === 'ArrowLeft' || code === 'KeyA') this.nav(-1, 0);
    else if (code === 'ArrowRight' || code === 'KeyD') this.nav(1, 0);
    else if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') {
      if ((s === 'results' || s === 'standings') && this.resultsT < 0.6) return;
      const b = this.btns[this.menuIdx];
      if (b && !b.off) b.act();
    } else if (code === 'Escape' || code === 'Backspace') this.back();
  }

  private back() {
    const s = this.screen;
    if (s === 'racer' || s === 'records' || s === 'how' || s === 'options' || s === 'games') {
      sound.play('back');
      this.go('title');
    } else if (s === 'track') {
      sound.play('back');
      this.go('racer');
    } else if (s === 'pause') this.resume();
  }

  private nav(dx: number, dy: number) {
    const cur = this.btns[this.menuIdx];
    if (!cur) {
      this.menuIdx = 0;
      return;
    }
    const cx = cur.x + cur.w / 2,
      cy = cur.y + cur.h / 2;
    let best = -1,
      bd = Infinity;
    this.btns.forEach((b, i) => {
      if (i === this.menuIdx || b.off) return;
      const bx = b.x + b.w / 2 - cx,
        by = b.y + b.h / 2 - cy;
      const along = dx ? bx * dx : by * dy;
      if (along <= 2) return;
      const d = along + (dx ? Math.abs(by) : Math.abs(bx)) * 2.5;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best < 0) return;
    this.menuIdx = best;
    sound.play('cursor');
    if (this.screen === 'racer' && best < RACERS.length) this.racer = best;
    if (this.screen === 'track' && best < TRACKS.length) this.trackSel = best;
  }

  private hit(x: number, y: number) {
    for (let i = this.btns.length - 1; i >= 0; i--) {
      const b = this.btns[i];
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return i;
    }
    return -1;
  }

  hover(x: number, y: number) {
    const i = this.hit(x, y);
    if (i >= 0 && !this.btns[i].card && !this.btns[i].off) this.menuIdx = i;
  }

  tap(x: number, y: number) {
    if ((this.screen === 'results' || this.screen === 'standings') && this.resultsT < 0.6) return;
    const i = this.hit(x, y);
    if (i < 0 || this.btns[i].off) return;
    this.btns[i].act();
  }

  private debugKey(code: string) {
    const r = this.race;
    const p = r?.player;
    if (!r || !p) return;
    if (code === 'KeyI') {
      const id = ITEMS[(ITEMS.indexOf(p.item ?? 'star') + 1) % ITEMS.length];
      r.giveItem(p, id);
      this.banner(ITEM_NAMES[id], '#5cf4ff', 1);
    } else if (code === 'KeyL' && r.phase === 'race') p.prog = (p.lapMax + 1) * r.L - 40;
    else if (code === 'KeyF' && r.phase === 'race') {
      p.lapMax = LAPS - 1;
      p.prog = LAPS * r.L - 40;
    } else if (code === 'KeyO') {
      this.autoDrive = !this.autoDrive;
      p.auto = this.autoDrive;
      this.banner(this.autoDrive ? 'AUTO-DRIVE ON' : 'AUTO-DRIVE OFF', '#5cf4ff', 1);
    } else if (code === 'KeyB') {
      p.boostT = 1.2;
      p.boostKind = 3;
    } else if (code === 'KeyK') r.hit(p, 'spin', null);
  }

  // ====================================================================== update
  update(dt: number) {
    this.t += dt;
    for (const c of this.controls.padKeys()) this.key(c);
    for (const b of this.banners) b.t -= dt;
    this.banners = this.banners.filter((b) => b.t > 0);
    this.gotT = Math.max(0, this.gotT - dt);
    this.placeFlash = Math.max(0, this.placeFlash - dt);
    const s = this.screen;
    if (s === 'title' || s === 'options' || s === 'how' || s === 'records' || s === 'games') {
      const a = this.attract!;
      a.update(dt, { steer: 0, gas: false, brake: false, drift: false, item: false });
      this.renderer.step(a, dt);
      if (a.t > 28 || a.focus.done) this.newAttract();
    }
    if (s === 'race') this.updateRace(dt);
    else sound.engine(false, 0, false, 0, false);
    if (s === 'results' || s === 'standings') {
      this.resultsT += dt;
      const r = this.race!;
      r.update(dt, { steer: 0, gas: false, brake: false, drift: false, item: false });
      this.renderer.step(r, dt);
    }
    if (s === 'podium') this.updatePodium(dt);
  }

  private updateRace(dt: number) {
    const r = this.race!;
    const p = r.player!;
    const inp = this.controls.read();
    r.update(dt, inp);
    this.renderer.step(r, dt);
    if (r.phase === 'count') {
      const n = Math.ceil(r.countT);
      if (n !== this.lastCount && n <= 3 && n >= 1) sound.play('count');
      this.lastCount = n;
    } else if (this.lastCount > 0) {
      this.lastCount = 0;
      sound.play('go');
    }
    if (!this.finalOn && p.lapMax === LAPS - 1 && !p.done) {
      this.finalOn = true;
      sound.tempo = 1.14;
    }
    const rolling = p.rollT > 0;
    if (rolling) {
      const shown = ITEMS[Math.floor(this.t * 14) % ITEMS.length];
      if (shown !== this.rollShown) sound.play('roll');
      this.rollShown = shown;
    } else if (this.wasRolling && p.item) {
      this.gotT = 1.4;
      this.gotItem = p.item;
    }
    this.wasRolling = rolling;
    if (r.phase === 'race' && p.place !== this.lastPlace) {
      if (this.lastPlace) this.placeFlash = 0.4;
      this.lastPlace = p.place;
    }
    const drift = p.drift ? (p.charge >= 2.1 ? 3 : p.charge >= 0.95 ? 2 : 1) : 0;
    sound.engine(!p.done || r.overT < 2, Math.abs(p.speed) / 12000, p.boostT > 0, drift, !p.grounded);
    if (r.phase === 'over' && r.overT > 3.4) this.finishRace();
    this.frames++;
    this.fpsT += dt;
    if (this.fpsT >= 1) {
      this.fps = this.frames / this.fpsT;
      this.frames = 0;
      this.fpsT = 0;
    }
  }

  private updatePodium(dt: number) {
    this.podiumT += dt;
    if (this.podiumT > 1.2 && this.confetti.length < 120)
      for (let i = 0; i < 3; i++)
        this.confetti.push({ x: Math.random() * W, y: -6, vx: (Math.random() - 0.5) * 30, vy: 30 + Math.random() * 50, c: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], r: Math.random() * 6 });
    for (const c of this.confetti) {
      c.y += c.vy * dt;
      c.x += (c.vx + Math.sin(this.t * 3 + c.r) * 20) * dt;
      if (c.y > H + 4) {
        c.y = -6;
        c.x = Math.random() * W;
      }
    }
  }

  // ====================================================================== drawing helpers
  text(s: string, x: number, y: number, col = '#ffffff', align: 'left' | 'center' | 'right' = 'left', size = 8) {
    drawText(this.g, s, x, y, col, size, align);
  }

  private btnH() {
    return Math.round(Math.max(20, Math.min(30, 40 / this.cssScale)));
  }

  private button(b: Btn, focus: boolean) {
    frame(this.g, b.x, b.y, b.w, b.h, b.off ? '#1a2038' : focus ? '#2848ad' : '#132463', focus && !b.off ? '#ffe066' : '#3d66d1');
    this.text(b.label, b.x + b.w / 2, b.y + Math.round(b.h / 2) - 4, b.off ? '#5d6b9a' : (b.col ?? '#ffffff'), 'center');
  }

  private drawBtns() {
    this.btns.forEach((b, i) => !b.card && this.button(b, i === this.menuIdx));
  }

  private logoImg(text: string, size: number, scale: number, top: string, bottom: string) {
    const key = `${text}|${size}|${scale}|${top}|${bottom}`;
    let c = this.logos.get(key);
    if (!c) {
      c = logo(text, size, scale, top, bottom);
      this.logos.set(key, c);
    }
    return c;
  }

  private center(img: HTMLCanvasElement, x: number, y: number, s = 1) {
    this.g.drawImage(img, Math.round(x - (img.width * s) / 2), Math.round(y), img.width * s, img.height * s);
  }

  private shade(a = 0.6) {
    this.g.fillStyle = `rgba(7,10,26,${a})`;
    this.g.fillRect(0, 0, W, H);
  }

  private menuBg(title: string, sub?: string) {
    const g = this.g;
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#0b1230');
    grd.addColorStop(1, '#132463');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(61,102,209,0.13)';
    const off = Math.floor(this.t * 12) % 24;
    for (let x = -H; x < W + 24; x += 24) {
      g.beginPath();
      g.moveTo(x + off, H);
      g.lineTo(x + off + H, 0);
      g.lineTo(x + off + H + 10, 0);
      g.lineTo(x + off + 10, H);
      g.fill();
    }
    g.fillStyle = '#070a1a';
    g.fillRect(0, 0, W, 17);
    g.fillStyle = '#3d66d1';
    g.fillRect(0, 17, W, 1);
    this.text(title, W / 2, 5, '#ffe066', 'center');
    if (sub) this.text(sub, W - 6, 5, '#8acdf2', 'right');
  }

  private racerFrame(ri: number, view: 'spin' | 'front' | 'cheer', t = 0) {
    const a = this.art.racers[ri];
    if (!a) return null;
    if (view === 'cheer') return a.cheer[Math.floor(t * 3) % 2];
    if (view === 'front') return a.spin[10];
    return a.spin[Math.floor(t * 7) % a.spin.length];
  }

  /** Head-and-shoulders crop of the racer facing the camera, 32x22. */
  private portrait(ri: number, x: number, y: number) {
    let c = this.portraits[ri];
    if (!c) {
      const f = this.art.racers[ri]?.spin[12];
      if (!f) return;
      const d = f.getContext('2d')!.getImageData(0, 0, f.width, f.height).data;
      let top = 0;
      while (top < f.height - 22 && ![...Array(f.width).keys()].some((x) => d[(top * f.width + x) * 4 + 3] > 0)) top++;
      c = canvas(32, 22);
      ctx(c).drawImage(f, 16, Math.max(0, top - 1), 32, 22, 0, 0, 32, 22);
      this.portraits[ri] = c;
    }
    this.g.drawImage(c, x, y);
  }

  // ====================================================================== draw
  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    switch (this.screen) {
      case 'title':
        this.drawTitle();
        break;
      case 'racer':
        this.drawRacer();
        break;
      case 'track':
        this.drawTrack();
        break;
      case 'records':
        this.drawRecords();
        break;
      case 'how':
        this.drawHow();
        break;
      case 'options':
        this.drawOptions();
        break;
      case 'games':
        this.drawGames();
        break;
      case 'podium':
        this.drawPodium();
        break;
      default: {
        const r = this.race!;
        this.renderer.draw(g, r, this.t);
        if (this.screen === 'race' || this.screen === 'pause') this.drawHud(r);
        if (this.screen === 'pause') this.drawPause();
        if (this.screen === 'results') this.drawResults();
        if (this.screen === 'standings') this.drawStandings();
      }
    }
  }

  // ---------------------------------------------------------------- title
  private drawTitle() {
    const g = this.g;
    this.renderer.draw(g, this.attract!, this.t);
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, 'rgba(7,10,26,0.82)');
    grd.addColorStop(0.45, 'rgba(7,10,26,0.45)');
    grd.addColorStop(1, 'rgba(7,10,26,0.85)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    this.text('CAPTAIN LAUNDRY', W / 2, 8, '#ffe066', 'center');
    const lg = this.logoImg('SUDS KART', 16, 2, '#ffffff', '#d6f1ff');
    const bob = Math.round(Math.sin(this.t * 2.2) * 2);
    this.center(lg, W / 2, 20 + bob);
    const capt = this.art.racers[0]?.spin[8],
      iron = this.art.racers[1]?.spin[16];
    const hop = (o: number) => Math.round(Math.abs(Math.sin(this.t * 3 + o)) * -4);
    if (capt) g.drawImage(capt, 6, 6 + hop(0), capt.width * 2, capt.height * 2);
    if (iron) g.drawImage(iron, W - 6 - iron.width * 2, 6 + hop(1.4), iron.width * 2, iron.height * 2);

    const bh = this.btnH();
    const gap = bh + 4;
    const bw = 150;
    const y0 = H - gap * 4 - 14;
    const items: [string, () => void, string?][] = [
      ['SUDS CUP', () => this.pick('cup'), '#ffe066'],
      ['SINGLE RACE', () => this.pick('single')],
      ['TIME TRIAL', () => this.pick('trial')],
      ['RECORDS', () => this.openMenu('records')],
      ['HOW TO PLAY', () => this.openMenu('how')],
      ['OPTIONS', () => this.openMenu('options')],
      ['MORE GAMES', () => this.openMenu('games')],
      [sound.muted ? 'SOUND: OFF' : 'SOUND: ON', () => this.toggleMute()],
    ];
    this.btns = items.map(([label, act, col], i) => ({ x: i < 4 ? W / 2 - bw - 4 : W / 2 + 4, y: y0 + (i % 4) * gap, w: bw, h: bh, label, act, col }));
    this.drawBtns();
    const tr = this.save.trophies.filter(Boolean).length;
    this.text(`TROPHIES ${tr}/3   ${DIFFS[this.save.diff]}`, W / 2, y0 - 12, '#9fc2ff', 'center');
    this.text('CURBSIDE LAUNDRIES PRESENTS', W / 2, H - 10, '#cfe0ff', 'center');
  }

  private openMenu(s: Screen) {
    sound.play('select');
    this.howPage = 0;
    this.go(s);
  }

  // ---------------------------------------------------------------- racer select
  private drawRacer() {
    const g = this.g;
    const modeName = this.kind === 'cup' ? 'SUDS CUP' : this.kind === 'trial' ? 'TIME TRIAL' : 'SINGLE RACE';
    this.menuBg('CHOOSE YOUR RACER', modeName);
    const bh = this.btnH();
    const cw = 92,
      chh = Math.min(92, Math.floor((H - 22 - bh - 40) / 2));
    this.btns = RACERS.map((_, i) => ({
      x: 6 + (i % 3) * (cw + 4),
      y: 22 + Math.floor(i / 3) * (chh + 4),
      w: cw,
      h: chh,
      label: '',
      card: true,
      act: () => {
        if (this.racer === i) this.confirmRacer();
        else {
          this.racer = i;
          this.menuIdx = i;
          sound.play('cursor');
        }
      },
    }));
    RACERS.forEach((def, i) => {
      const b = this.btns[i];
      const sel = i === this.racer;
      const star = i < 2;
      const pulse = sel && Math.floor(this.t * 4) % 2 === 0;
      frame(g, b.x, b.y, b.w, b.h, sel ? '#2848ad' : star ? '#1c2f6e' : '#132463', sel ? (pulse ? '#ffffff' : '#ffe066') : star ? '#e2ae1e' : '#3d66d1');
      g.fillStyle = def.dark;
      g.globalAlpha = 0.55;
      g.beginPath();
      g.ellipse(b.x + b.w / 2, b.y + chh - 30, 30, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      const f = this.racerFrame(i, sel ? 'spin' : 'front', this.t);
      if (f) g.drawImage(f, Math.round(b.x + b.w / 2 - 32), b.y + chh - 30 - 53);
      const [a, ...rest] = def.name.split(' ');
      this.text(a, b.x + b.w / 2, b.y + chh - 22, sel ? '#ffe066' : '#ffffff', 'center');
      this.text(rest.join(' '), b.x + b.w / 2, b.y + chh - 12, sel ? '#ffe066' : '#ffffff', 'center');
      if (star) {
        frame(g, b.x + 3, b.y + 3, 38, 14, '#a87508', '#ffe066');
        this.text('STAR', b.x + 22, b.y + 6, '#fff6c2', 'center');
      }
    });
    // detail panel
    const def = RACERS[this.racer];
    const px = 296,
      pw = W - px - 6,
      py = 22,
      ph = chh * 2 + 4;
    frame(g, px, py, pw, ph, '#0d1640', this.racer < 2 ? '#e2ae1e' : '#3d66d1');
    g.fillStyle = def.color;
    g.globalAlpha = 0.25;
    g.beginPath();
    g.ellipse(px + pw / 2, py + ph - 62, 56, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    const big = this.racerFrame(this.racer, 'spin', this.t * 0.8);
    if (big) g.drawImage(big, Math.round(px + pw / 2 - 64), py + ph - 62 - 106, 128, 120);
    this.text(def.name, px + pw / 2, py + 6, def.color, 'center');
    this.text(def.kart, px + pw / 2, py + 16, '#cfe0ff', 'center');
    const stats: [string, number][] = [
      ['SPEED', def.speed],
      ['ACCEL', def.accel],
      ['DRIFT', def.handling],
      ['WEIGHT', def.weight],
      ['BOOST', def.boost],
    ];
    stats.forEach(([label, v], j) => {
      const y = py + ph - 54 + j * 10;
      this.text(label, px + 8, y, '#9fc2ff');
      for (let k = 0; k < 5; k++) {
        g.fillStyle = INK;
        g.fillRect(px + 66 + k * 20, y - 1, 18, 9);
        g.fillStyle = k < v ? (k >= 4 ? '#ffe066' : def.color) : '#24305e';
        g.fillRect(px + 67 + k * 20, y, 16, 7);
        if (k < v) {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(px + 67 + k * 20, y, 16, 2);
        }
      }
    });
    // footer
    const fy = H - bh - 6;
    this.btns.push({ x: 6, y: fy, w: 90, h: bh, label: 'BACK', act: () => this.back() });
    this.btns.push({ x: W - 96, y: fy, w: 90, h: bh, label: 'GO!', col: '#7dff8a', act: () => this.confirmRacer() });
    this.drawBtns();
    const ty = py + ph + 4;
    this.text(def.role, W / 2, ty, '#ffe066', 'center');
    const blurb = wrap(def.blurb, 34);
    blurb.slice(0, 2).forEach((l, j) => this.text(l, W / 2, ty + 10 + j * 10, '#cfe0ff', 'center'));
  }

  // ---------------------------------------------------------------- track select
  private thumb(i: number) {
    if (!this.thumbs[i]) {
      const full = canvas(W, H);
      const fg = ctx(full);
      const r = new Race({ track: buildTrack(i), mode: 'single', player: this.racer, diff: 1 }, this.makeFx(false));
      const rr = new Renderer(this.art);
      for (const k of r.karts) k.prog += 1500;
      rr.draw(fg, r, 0.3);
      const c = canvas(128, 72);
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(full, 0, 0, W, H, 0, 0, 128, 72);
      this.thumbs[i] = c;
    }
    return this.thumbs[i];
  }

  private minimap(i: number, size: number) {
    const key = i * 1000 + size;
    let c = this.minimaps.get(key);
    if (!c) {
      const tr = buildTrack(i);
      c = canvas(size, size);
      const g = ctx(c);
      const pad = 4;
      const s = size - pad * 2;
      let mx = 0,
        my = 0;
      for (const [x, y] of tr.path) {
        mx = Math.max(mx, x);
        my = Math.max(my, y);
      }
      const ox = pad + (s - mx * s) / 2,
        oy = pad + (s - my * s) / 2;
      const line = (w: number, col: string) => {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.beginPath();
        tr.path.forEach(([x, y], j) => (j ? g.lineTo(ox + x * s, oy + y * s) : g.moveTo(ox + x * s, oy + y * s)));
        g.closePath();
        g.stroke();
      };
      line(5, INK);
      line(3, tr.theme.night ? '#2ef2ff' : '#e7ecf4');
      const [sx, sy] = tr.path[0];
      g.fillStyle = '#ffe066';
      g.fillRect(Math.round(ox + sx * s) - 2, Math.round(oy + sy * s) - 2, 4, 4);
      this.minimaps.set(key, c);
    }
    return c;
  }

  private mapPoint(i: number, size: number, prog: number) {
    const tr = buildTrack(i);
    const pad = 4,
      s = size - pad * 2;
    let mx = 0,
      my = 0;
    for (const [x, y] of tr.path) {
      mx = Math.max(mx, x);
      my = Math.max(my, y);
    }
    const n = tr.path.length;
    const z = ((((prog % tr.length) + tr.length) % tr.length) / tr.length) * n;
    const a = tr.path[Math.floor(z) % n],
      b = tr.path[(Math.floor(z) + 1) % n];
    const f = z - Math.floor(z);
    return { x: pad + (s - mx * s) / 2 + (a[0] + (b[0] - a[0]) * f) * s, y: pad + (s - my * s) / 2 + (a[1] + (b[1] - a[1]) * f) * s };
  }

  private drawTrack() {
    const g = this.g;
    this.menuBg('CHOOSE A TRACK', this.kind === 'trial' ? 'TIME TRIAL' : 'SINGLE RACE');
    const bh = this.btnH();
    const cw = 231,
      chh = Math.min(98, Math.floor((H - 24 - bh - 30) / 2));
    this.btns = TRACKS.map((_, i) => ({
      x: 6 + (i % 2) * (cw + 6),
      y: 22 + Math.floor(i / 2) * (chh + 4),
      w: cw,
      h: chh,
      label: '',
      card: true,
      act: () => {
        if (this.trackSel === i) this.startSelected();
        else {
          this.trackSel = i;
          this.menuIdx = i;
          sound.play('cursor');
        }
      },
    }));
    TRACKS.forEach((def, i) => {
      const b = this.btns[i];
      const sel = i === this.trackSel;
      const pulse = sel && Math.floor(this.t * 4) % 2 === 0;
      frame(g, b.x, b.y, b.w, b.h, sel ? '#2848ad' : '#132463', sel ? (pulse ? '#ffffff' : '#ffe066') : '#3d66d1');
      const th = this.thumb(i);
      const tw = Math.min(128, Math.round(((chh - 10) * 16) / 9));
      const tht = Math.round((tw * 9) / 16);
      g.fillStyle = INK;
      g.fillRect(b.x + 4, b.y + 4, tw + 2, tht + 2);
      g.drawImage(th, b.x + 5, b.y + 5, tw, tht);
      const rx = b.x + tw + 12;
      const words = def.name.split(' ');
      const l1 = words.length > 2 ? words.slice(0, 1).join(' ') : words[0];
      const l2 = words.slice(1).join(' ');
      this.text(`${i + 1}`, rx, b.y + 7, '#ffe066');
      this.text(l1, rx + 12, b.y + 7, sel ? '#ffe066' : '#ffffff');
      this.text(l2, rx, b.y + 18, sel ? '#ffe066' : '#ffffff');
      const ms = Math.min(48, chh - 34);
      g.drawImage(this.minimap(i, ms), rx + Math.round((b.x + b.w - rx - ms) / 2) - 2, b.y + 28);
      const ty = b.y + chh - 13;
      if (this.kind === 'trial') this.text(`BEST ${fmt(this.save.bestTotal[i])}`, b.x + 6, ty, '#8acdf2');
    });
    const fy = H - bh - 6;
    this.btns.push({ x: 6, y: fy, w: 90, h: bh, label: 'BACK', act: () => this.back() });
    this.btns.push({ x: W - 96, y: fy, w: 90, h: bh, label: 'RACE!', col: '#7dff8a', act: () => this.startSelected() });
    this.drawBtns();
    const def = TRACKS[this.trackSel];
    const card = def.card.join(' ');
    wrap(card, 34)
      .slice(0, 2)
      .forEach((l, j) => this.text(l, W / 2, fy + 3 + j * 10, '#cfe0ff', 'center'));
    if (this.kind === 'trial') this.text(`BEST LAP ${fmt(this.save.bestLap[this.trackSel])}`, W / 2, fy - 12, '#ffe066', 'center');
    else this.text(`DIFFICULTY: ${DIFFS[this.save.diff]}`, W / 2, fy - 12, '#9fc2ff', 'center');
  }

  private startSelected() {
    sound.play('go');
    this.startRace(this.trackSel);
  }

  // ---------------------------------------------------------------- HUD
  private drawHud(r: Race) {
    const g = this.g;
    const p = r.player!;
    const trial = this.kind === 'trial';
    // position badge
    if (!trial) {
      const pl = p.place;
      const cols: [string, string][] = [
        ['#fff6c2', '#ffe066'],
        ['#ffffff', '#d3d9e4'],
        ['#ffd99a', '#ffb25c'],
        ['#d6f1ff', '#8acdf2'],
        ['#d6f1ff', '#8acdf2'],
        ['#d6f1ff', '#8acdf2'],
      ];
      const big = this.logoImg(`${pl}`, 16, 2, ...cols[pl - 1]);
      const s = this.placeFlash > 0 ? 1 + this.placeFlash * 0.5 : 1;
      const bw = big.width * s,
        bhh = big.height * s;
      g.drawImage(big, Math.round(24 - bw / 2), Math.round(25 - bhh / 2), bw, bhh);
      this.text(ORD[pl - 1].slice(1), 40, 30, PLACE_COL[pl - 1]);
    }
    // lap + time
    const lx = trial ? 6 : 62;
    const lap = Math.min(LAPS, p.lap);
    this.text(`LAP ${lap}/${LAPS}`, lx, 6, lap === LAPS ? '#ff8ad8' : '#ffffff');
    const now = r.phase === 'count' ? 0 : p.done ? p.finishT : r.t;
    this.text(fmt(now), lx, 17, '#ffe066');
    if (trial) {
      const bl = this.save.bestLap[this.trackSel];
      this.text(`BEST ${fmt(bl)}`, lx, 28, '#8acdf2');
    } else if (p.lapTimes.length) this.text(`LAST ${fmt(p.lapTimes[p.lapTimes.length - 1])}`, lx, 28, '#8acdf2');

    // item slot
    const ix = W / 2 - 18,
      iy = 3;
    frame(g, ix, iy, 36, 36, '#0d1640', p.rollT > 0 ? (Math.floor(this.t * 12) % 2 ? '#ffffff' : '#ffe066') : '#3d66d1');
    const id = p.rollT > 0 ? ITEMS[Math.floor(this.t * 14) % ITEMS.length] : p.item;
    if (id) {
      const ic = this.art.items[id];
      g.drawImage(ic, ix + 18 - ic.width / 2, iy + 18 - ic.height / 2);
      if (p.count > 1 && p.rollT <= 0) this.text(`x${p.count}`, ix + 35, iy + 27, '#ffe066');
    }
    if (this.gotT > 0 && this.gotItem && p.item === this.gotItem) {
      g.globalAlpha = Math.min(1, this.gotT * 3);
      this.text(ITEM_NAMES[this.gotItem], W / 2, iy + 40, '#d6f1ff', 'center');
      g.globalAlpha = 1;
    }

    // minimap
    const ms = 64,
      mx = W - ms - 4,
      my = 4;
    g.fillStyle = 'rgba(7,10,26,0.5)';
    g.fillRect(mx, my, ms, ms);
    g.drawImage(this.minimap(this.trackSel, ms), mx, my);
    const order = [...r.karts].sort((a, b) => (a === p ? 1 : b === p ? -1 : 0));
    for (const k of order) {
      const q = this.mapPoint(this.trackSel, ms, k.prog);
      const x = Math.round(mx + q.x),
        y = Math.round(my + q.y);
      const sz = k === p ? 3 : 2;
      g.fillStyle = INK;
      g.fillRect(x - sz - 1, y - sz - 1, sz * 2 + 2, sz * 2 + 2);
      g.fillStyle = k === p && Math.floor(this.t * 5) % 2 ? '#ffffff' : k.def.color;
      g.fillRect(x - sz, y - sz, sz * 2, sz * 2);
    }

    // countdown
    if (r.phase === 'count') this.drawCountdown(r);
    else if (r.t < 1) {
      g.globalAlpha = Math.max(0, 1 - Math.max(0, r.t - 0.6) / 0.4);
      const w = this.logoImg('WASH!', 16, 3, '#ffffff', '#7dff8a');
      const s = 1 + Math.max(0, 0.25 - r.t);
      g.drawImage(w, Math.round(W / 2 - (w.width * s) / 2), Math.round(84 - (w.height * s) / 2), w.width * s, w.height * s);
      g.globalAlpha = 1;
    }

    // banners
    this.banners.forEach((b, i) => {
      const a = Math.min(1, b.t * 4, (b.max - b.t) * 8 + 0.2);
      g.globalAlpha = Math.max(0, a);
      const y = 62 + i * 20;
      const w = b.text.length * 16 + 20;
      g.fillStyle = 'rgba(7,10,26,0.55)';
      g.fillRect(W / 2 - w / 2, y - 3, w, 22);
      this.text(b.text, W / 2, y, b.col, 'center', 16);
      g.globalAlpha = 1;
    });

    if (r.wrongWay && Math.floor(this.t * 4) % 2 === 0) {
      frame(g, W / 2 - 80, 112, 160, 26, '#7a1020', '#ff8a74');
      this.text('WRONG WAY!', W / 2, 119, '#ffffff', 'center');
    }
    if (p.done && r.phase === 'over') {
      const fin = this.logoImg(trial ? 'FINISH!' : ORD[p.place - 1], 16, 3, '#ffffff', PLACE_COL[p.place - 1]);
      this.center(fin, W / 2, 70);
      if (!trial) this.text('FINISH!', W / 2, 70 + fin.height + 4, '#ffffff', 'center', 16);
    }
    if (this.debug) {
      this.text(`${Math.round(this.fps)}FPS  I:ITEM L:LAP F:FINISH O:AUTO B:BOOST K:SPIN`, 4, H - 10, '#7dff8a');
    }
  }

  private drawCountdown(r: Race) {
    const g = this.g;
    const c = r.countT;
    if (c > 3) {
      const a = Math.min(1, (4 - c) * 6);
      g.globalAlpha = a;
      const sub = this.kind === 'cup' ? `SUDS CUP  RACE ${this.cupRace + 1}/${TRACKS.length}` : this.kind === 'trial' ? 'TIME TRIAL' : `SINGLE RACE  ${DIFFS[this.save.diff]}`;
      frame(g, W / 2 - 150, 70, 300, 46, '#0d1640', '#e2ae1e');
      this.text(TRACKS[this.trackSel].name, W / 2, 80, '#ffe066', 'center');
      this.text(sub, W / 2, 96, '#8acdf2', 'center');
      g.globalAlpha = 1;
      return;
    }
    // lights
    const n = Math.ceil(c);
    const lx = W / 2 - 40,
      ly = 44;
    frame(g, lx, ly, 80, 28, '#16131f', '#41485b');
    for (let i = 0; i < 3; i++) {
      const on = 3 - i >= n;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(lx + 18 + i * 22, ly + 14, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = on ? '#ff4a3c' : '#3a1418';
      g.beginPath();
      g.arc(lx + 18 + i * 22, ly + 14, 6, 0, Math.PI * 2);
      g.fill();
      if (on) {
        g.fillStyle = '#ffb2a0';
        g.fillRect(lx + 15 + i * 22, ly + 10, 3, 2);
      }
    }
    const f = c - Math.floor(c);
    const s = 1 + Math.max(0, f - 0.7) * 1.2;
    const im = this.logoImg(`${n}`, 16, 2, '#ffffff', '#ffe066');
    g.drawImage(im, Math.round(W / 2 - (im.width * s) / 2), Math.round(104 - (im.height * s) / 2), im.width * s, im.height * s);
    if (n <= 2) this.text(this.touch && this.controls.autoGas ? 'GET READY...' : 'GAS ON 1 = ROCKET START', W / 2, 134, '#cfe0ff', 'center');
  }

  // ---------------------------------------------------------------- pause
  private drawPause() {
    this.shade(0.6);
    const g = this.g;
    const bh = this.btnH();
    const gap = bh + 4;
    frame(g, W / 2 - 100, 20, 200, 52 + 5 * gap, '#0d1640', '#e2ae1e');
    this.text('PAUSED', W / 2, 30, '#ffe066', 'center', 16);
    const items: [string, () => void][] = [
      ['RESUME', () => this.resume()],
      ['RESTART', () => this.restart()],
      [sound.muted ? 'SOUND: OFF' : 'SOUND: ON', () => this.toggleMute()],
      [this.controls.autoGas ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', () => this.toggleAutoGas()],
      ['QUIT', () => this.toTitle()],
    ];
    this.btns = items.map(([label, act], i) => ({ x: W / 2 - 80, y: 50 + i * gap, w: 160, h: bh, label, act }));
    this.drawBtns();
    this.text(this.touch ? 'AUTO-GAS: TOUCH ONLY' : 'ESC/P RESUME  M MUTE', W / 2, 52 + 5 * gap, '#8acdf2', 'center');
  }

  private restart() {
    sound.play('select');
    this.startRace(this.trackSel);
  }

  private toggleAutoGas() {
    this.controls.autoGas = !this.controls.autoGas;
    this.save.autoGas = this.controls.autoGas;
    this.persist();
    sound.play('select');
  }

  // ---------------------------------------------------------------- results
  private drawResults() {
    const g = this.g;
    this.shade(Math.min(0.55, this.resultsT * 1.5));
    const bh = this.btnH();
    const fy = H - bh - 6;
    if (this.kind === 'trial') {
      const p = this.race!.player!;
      frame(g, W / 2 - 130, 24, 260, 150, '#0d1640', '#e2ae1e');
      this.text('TIME TRIAL', W / 2, 34, '#ffe066', 'center');
      this.text(TRACKS[this.trackSel].name, W / 2, 46, '#8acdf2', 'center');
      p.lapTimes.slice(0, LAPS).forEach((lt, i) => {
        const best = lt === Math.min(...p.lapTimes);
        this.text(`LAP ${i + 1}`, W / 2 - 100, 66 + i * 14, '#cfe0ff');
        this.text(fmt(lt), W / 2 + 100, 66 + i * 14, best ? '#7dff8a' : '#ffffff', 'right');
      });
      this.text('TOTAL', W / 2 - 100, 112, '#ffe066');
      this.text(fmt(p.finishT), W / 2 + 100, 112, '#ffe066', 'right');
      const blink = Math.floor(this.t * 3) % 2 === 0;
      if (this.record.total) this.text('NEW RECORD TIME!', W / 2, 132, blink ? '#ff8ad8' : '#ffe066', 'center');
      if (this.record.lap) this.text('NEW BEST LAP!', W / 2, 146, blink ? '#7dff8a' : '#ffffff', 'center');
      if (!this.record.total && !this.record.lap) this.text(`RECORD ${fmt(this.save.bestTotal[this.trackSel])}`, W / 2, 140, '#8acdf2', 'center');
    } else {
      const pw = 330,
        px = W / 2 - pw / 2,
        py = 20;
      const rows = this.res.length;
      const rh = Math.min(24, Math.floor((fy - py - 34) / rows));
      frame(g, px, py, pw, 28 + rows * rh, '#0d1640', '#e2ae1e');
      this.text(this.kind === 'cup' ? `RACE ${this.cupRace + 1}/${TRACKS.length} RESULTS` : 'RACE RESULTS', W / 2, py + 8, '#ffe066', 'center');
      this.res.forEach((e, i) => {
        const shown = this.resultsT > 0.15 * i;
        if (!shown) return;
        const y = py + 22 + i * rh;
        const ri = RACERS.indexOf(e.k.def);
        const me = e.k === this.race!.player;
        if (me) {
          g.fillStyle = Math.floor(this.t * 3) % 2 ? '#2848ad' : '#1c3488';
          g.fillRect(px + 4, y, pw - 8, rh - 2);
        }
        const ty = y + Math.round(rh / 2) - 5;
        this.text(ORD[i], px + 10, ty, PLACE_COL[i]);
        this.portrait(ri, px + 44, y + Math.round(rh / 2) - 12);
        this.text(e.k.def.name, px + 82, ty, me ? '#ffe066' : '#ffffff');
        this.text(e.k.done ? fmt(e.k.finishT) : '-:--.--', px + pw - 44, ty, '#cfe0ff', 'right');
        if (this.kind === 'cup') this.text(`+${POINTS[i]}`, px + pw - 8, ty, '#7dff8a', 'right');
      });
    }
    const items: [string, () => void, string?][] =
      this.kind === 'cup'
        ? [['STANDINGS', () => this.toStandings(), '#7dff8a']]
        : [
            ['RETRY', () => this.restart(), '#7dff8a'],
            ['TRACKS', () => this.go('track')],
            ['MENU', () => this.toTitle()],
          ];
    const bw = 120;
    const x0 = W / 2 - (items.length * (bw + 6) - 6) / 2;
    this.btns = items.map(([label, act, col], i) => ({ x: x0 + i * (bw + 6), y: fy, w: bw, h: bh, label, act, col }));
    if (this.resultsT > 0.4) this.drawBtns();
  }

  private drawStandings() {
    const g = this.g;
    this.shade(0.6);
    const bh = this.btnH();
    const fy = H - bh - 6;
    const pw = 300,
      px = W / 2 - pw / 2,
      py = 20;
    const order = RACERS.map((_, i) => i).sort((a, b) => this.cupPts[b] - this.cupPts[a] || this.lastPts[b] - this.lastPts[a]);
    const rh = Math.min(24, Math.floor((fy - py - 34) / order.length));
    frame(g, px, py, pw, 28 + order.length * rh, '#0d1640', '#e2ae1e');
    this.text(`SUDS CUP STANDINGS  ${this.cupRace + 1}/${TRACKS.length}`, W / 2, py + 8, '#ffe066', 'center');
    const k = Math.min(1, this.resultsT / 1.2);
    order.forEach((ri, i) => {
      const y = py + 22 + i * rh;
      const me = ri === this.racer;
      if (me) {
        g.fillStyle = '#1c3488';
        g.fillRect(px + 4, y, pw - 8, rh - 2);
      }
      const ty = y + Math.round(rh / 2) - 5;
      this.text(ORD[i], px + 10, ty, PLACE_COL[i]);
      this.portrait(ri, px + 44, y + Math.round(rh / 2) - 12);
      this.text(RACERS[ri].name, px + 82, ty, me ? '#ffe066' : '#ffffff');
      const pts = Math.round(this.cupPts[ri] - this.lastPts[ri] * (1 - k));
      this.text(`${pts}`, px + pw - 40, ty, '#ffffff', 'right');
      if (k < 1) this.text(`+${this.lastPts[ri]}`, px + pw - 8, ty, '#7dff8a', 'right');
      else this.text('PTS', px + pw - 8, ty, '#8acdf2', 'right');
    });
    const last = this.cupRace >= TRACKS.length - 1;
    this.btns = [
      { x: W / 2 - 90, y: fy, w: 180, h: bh, label: last ? 'TROPHY PODIUM' : 'NEXT RACE', col: '#7dff8a', act: () => this.nextCupRace() },
      { x: 6, y: fy, w: 70, h: bh, label: 'QUIT', act: () => this.toTitle() },
    ];
    if (this.resultsT > 0.4) this.drawBtns();
  }

  // ---------------------------------------------------------------- podium
  private drawPodium() {
    const g = this.g;
    const t = this.podiumT;
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#070a1a');
    grd.addColorStop(0.6, '#132463');
    grd.addColorStop(1, '#1c3488');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // sweeping spotlights
    for (let i = 0; i < 4; i++) {
      const a = Math.sin(this.t * 0.7 + i * 1.7) * 0.5;
      const x0 = 60 + i * 120;
      g.fillStyle = i % 2 ? 'rgba(46,242,255,0.08)' : 'rgba(255,224,102,0.08)';
      g.beginPath();
      g.moveTo(x0, -10);
      g.lineTo(x0 + Math.sin(a) * 260 - 50, H);
      g.lineTo(x0 + Math.sin(a) * 260 + 50, H);
      g.fill();
    }
    // crowd
    const crowd = this.art.nightCrowd[Math.floor(this.t * 3) % 2];
    for (let x = 0; x < W; x += crowd.width) g.drawImage(crowd, x, 92 - crowd.height + 20);
    g.fillStyle = '#0b1230';
    g.fillRect(0, 112, W, H - 112);
    const bh = this.btnH();
    const floor = H - bh - 30;
    for (let x = 0; x < W; x += 16) {
      g.fillStyle = (x / 16) % 2 ? '#e7ecf4' : '#16131f';
      g.fillRect(x, floor, 16, 4);
      g.fillStyle = (x / 16) % 2 ? '#16131f' : '#e7ecf4';
      g.fillRect(x, floor + 4, 16, 4);
    }
    this.text('SUDS CUP', 6, 6, '#ffe066');
    this.text('CEREMONY', 6, 16, '#ffe066');
    this.text(DIFFS[this.save.diff], W - 6, 6, '#8acdf2', 'right');
    const spots = [
      { place: 2, x: W / 2 - 128, h: 44 },
      { place: 1, x: W / 2, h: 54 },
      { place: 3, x: W / 2 + 128, h: 36 },
    ];
    const rise = Math.min(1, t / 0.8);
    const ease = 1 - (1 - rise) * (1 - rise);
    for (const s of spots) {
      const h = Math.round(s.h * ease);
      const top = floor - h;
      const ri = this.podium[s.place - 1];
      frame(g, s.x - 50, top, 100, h + 8, s.place === 1 ? '#a87508' : s.place === 2 ? '#626b80' : '#8a3e10', PLACE_COL[s.place - 1]);
      if (h > 22) this.text(`${s.place}`, s.x, top + 6, '#ffffff', 'center', 16);
      if (h > 32 && t > 1.8) this.text(`${this.cupPts[ri]} PTS`, s.x, top + 25, '#fff6c2', 'center');
      const drop = Math.max(0, 1 - Math.max(0, t - 0.8 - s.place * 0.25) / 0.3);
      const f = this.racerFrame(ri, 'cheer', this.t + s.place);
      if (f && drop < 1) {
        const y = top - 53 * 2 - drop * 120 + Math.round(Math.abs(Math.sin(this.t * 4 + s.place)) * -3);
        g.drawImage(f, s.x - 64, Math.round(y), 128, 120);
      }
      if (t > 1.8) this.text(RACERS[ri].name, s.x, floor + 12, ri === this.racer ? '#ffe066' : '#ffffff', 'center');
    }
    const place = this.podium.indexOf(this.racer) + 1;
    if (place <= 3 && t > 2.2) {
      const s = spots.find((q) => q.place === place)!;
      const tr = this.art.trophies[place - 1];
      const ty = Math.max(2, floor - s.h - 154) - Math.round(Math.abs(Math.sin(this.t * 2.5)) * 3);
      g.drawImage(tr, s.x - tr.width, ty, tr.width * 2, tr.height * 2);
      if (Math.floor(this.t * 6) % 3 === 0) {
        g.fillStyle = '#ffffff';
        g.fillRect(s.x - 10, ty + 12, 2, 2);
      }
    }
    for (const c of this.confetti) {
      g.fillStyle = c.c;
      const w = Math.abs(Math.sin(this.t * 6 + c.r)) * 3 + 1;
      g.fillRect(Math.round(c.x), Math.round(c.y), Math.round(w), 3);
    }
    const msg = place === 1 ? 'YOU WON THE SUDS CUP!' : place <= 3 ? `YOU TOOK ${ORD[place - 1]} PLACE!` : `YOU FINISHED ${ORD[place - 1]}. TRY AGAIN!`;
    const fy = H - bh - 6;
    if (t > 2.4) {
      this.text(msg, 8, fy + Math.round(bh / 2) - 4, place <= 3 ? '#ffe066' : '#cfe0ff');
      this.btns = [{ x: W - 120, y: fy, w: 114, h: bh, label: 'CONTINUE', col: '#7dff8a', act: () => this.toTitle() }];
      this.drawBtns();
    } else this.btns = [];
  }

  // ---------------------------------------------------------------- records
  private drawRecords() {
    const g = this.g;
    this.menuBg('RECORDS');
    frame(g, 20, 26, W - 40, 128, '#0d1640', '#3d66d1');
    this.text('TRACK', 32, 36, '#8acdf2');
    this.text('BEST LAP', 330, 36, '#8acdf2', 'right');
    this.text('BEST TIME', W - 32, 36, '#8acdf2', 'right');
    TRACKS.forEach((def, i) => {
      const y = 56 + i * 24;
      g.drawImage(this.minimap(i, 22), 30, y - 7);
      this.text(def.short, 58, y, '#ffffff');
      this.text(fmt(this.save.bestLap[i]), 330, y, this.save.bestLap[i] ? '#ffe066' : '#5d6b9a', 'right');
      this.text(fmt(this.save.bestTotal[i]), W - 32, y, this.save.bestTotal[i] ? '#ffe066' : '#5d6b9a', 'right');
    });
    frame(g, 20, 160, W - 40, 66, '#0d1640', '#e2ae1e');
    this.text('SUDS CUP TROPHIES', W / 2, 168, '#ffe066', 'center');
    DIFFS.forEach((d, i) => {
      const x = 20 + ((W - 40) / 3) * (i + 0.5);
      const tier = this.save.trophies[i];
      const tr = this.art.trophies[(tier || 3) - 1];
      g.globalAlpha = tier ? 1 : 0.18;
      g.drawImage(tr, Math.round(x - tr.width / 2), 180);
      g.globalAlpha = 1;
      this.text(d, x, 214, tier ? '#ffffff' : '#5d6b9a', 'center');
    });
    const bh = this.btnH();
    this.btns = [{ x: W / 2 - 60, y: H - bh - 6, w: 120, h: bh, label: 'BACK', act: () => this.back() }];
    this.drawBtns();
  }

  // ---------------------------------------------------------------- how to play
  private drawHow() {
    const g = this.g;
    this.menuBg('HOW TO PLAY', `${this.howPage + 1}/2`);
    const bh = this.btnH();
    if (this.howPage === 0) {
      frame(g, 14, 24, W - 28, 140, '#0d1640', '#3d66d1');
      const rows: [string, string][] = this.touch
        ? [
            ['STEER', 'LEFT / RIGHT PADS'],
            ['GAS', this.controls.autoGas ? 'AUTOMATIC (OPTIONS)' : 'GAS BUTTON'],
            ['BRAKE', 'BRAKE BUTTON'],
            ['DRIFT', 'HOLD DRIFT IN A TURN'],
            ['ITEM', 'ITEM BUTTON'],
            ['PAUSE', 'PAUSE BUTTON'],
          ]
        : [
            ['STEER', 'ARROWS  /  A D'],
            ['GAS', 'UP  /  W'],
            ['BRAKE', 'DOWN  /  S'],
            ['DRIFT', 'SPACE  /  SHIFT'],
            ['ITEM', 'E  /  X  /  ENTER'],
            ['PAUSE', 'ESC / P    MUTE  M'],
          ];
      rows.forEach(([a, b], i) => {
        this.text(a, 30, 34 + i * 14, '#ffe066');
        this.text(b, 110, 34 + i * 14, '#ffffff');
      });
      this.text('DRIFT: HOP INTO A TURN AND HOLD.', 30, 124, '#cfe0ff');
      this.text('SPARKS GO ', 30, 136, '#cfe0ff');
      this.text('BLUE', 110, 136, '#5cf4ff');
      this.text('THEN', 150, 136, '#cfe0ff');
      this.text('ORANGE', 190, 136, '#ffa431');
      this.text('- LET GO TO BOOST!', 246, 136, '#cfe0ff');
      this.text('PRESS GAS ON "1" FOR A ROCKET START.', 30, 150, '#cfe0ff');
      const p = this.art.racers[1]?.drift[1][Math.floor(this.t * 6) % 2];
      if (p) g.drawImage(p, W - 92, 172);
      this.text('BOOST PADS, JUMPS AND RAINBOW', 22, 174, '#9fc2ff');
      this.text('STRIPS SPEED YOU UP. GRASS, DIRT', 22, 186, '#9fc2ff');
      this.text('AND PUDDLES SLOW YOU DOWN.', 22, 198, '#9fc2ff');
      this.text('3 LAPS - CUP POINTS 10/8/6/4/2/1', 22, 214, '#7dff8a');
    } else {
      frame(g, 14, 24, W - 28, 196, '#0d1640', '#3d66d1');
      this.text('DRIVE THROUGH ITEM BOXES!', W / 2, 32, '#ffe066', 'center');
      ITEMS.forEach((id, i) => {
        const y = 46 + i * 24;
        g.drawImage(this.art.items[id], 26, y);
        this.text(ITEM_NAMES[id], 52, y + 1, '#ffffff');
        this.text(ITEM_DESC[id], 52, y + 11, '#9fc2ff');
      });
    }
    this.btns = [
      { x: 6, y: H - bh - 6, w: 100, h: bh, label: 'BACK', act: () => this.back() },
      {
        x: W - 106,
        y: H - bh - 6,
        w: 100,
        h: bh,
        label: this.howPage === 0 ? 'ITEMS' : 'CONTROLS',
        act: () => {
          this.howPage = 1 - this.howPage;
          sound.play('cursor');
        },
      },
    ];
    this.drawBtns();
  }

  // ---------------------------------------------------------------- options
  private drawOptions() {
    this.menuBg('OPTIONS');
    const bh = this.btnH();
    const gap = bh + 8;
    const items: [string, () => void][] = [
      [
        `DIFFICULTY: ${DIFFS[this.save.diff]}`,
        () => {
          this.save.diff = (this.save.diff + 1) % DIFFS.length;
          this.persist();
          sound.play('select');
        },
      ],
      [this.controls.autoGas ? 'TOUCH AUTO-GAS: ON' : 'TOUCH AUTO-GAS: OFF', () => this.toggleAutoGas()],
      [sound.muted ? 'SOUND: OFF' : 'SOUND: ON', () => this.toggleMute()],
      ['BACK', () => this.back()],
    ];
    const y0 = 40;
    this.btns = items.map(([label, act], i) => ({ x: W / 2 - 120, y: y0 + i * gap, w: 240, h: bh, label, act }));
    this.drawBtns();
    const notes = ['GENTLE: RELAXED RIVALS', 'NORMAL: A FAIR FIGHT', 'HEAVY DUTY: NO MERCY'];
    this.text(notes[this.save.diff], W / 2, y0 + 4 * gap + 4, '#9fc2ff', 'center');
    this.text('AUTO-GAS KEEPS YOUR KART ACCELERATING', W / 2, y0 + 4 * gap + 20, '#5d86e8', 'center');
    this.text('ON TOUCH SCREENS. HOLD BRAKE TO SLOW.', W / 2, y0 + 4 * gap + 30, '#5d86e8', 'center');
  }

  // ---------------------------------------------------------------- more games
  private drawGames() {
    this.menuBg('MORE CAPTAIN LAUNDRY GAMES');
    const bh = this.btnH();
    const items: [string, string][] = [
      ['SURVIVOR', '../'],
      ['QUEST', '../quest/'],
      ['TOWER OF SUDS', '../tower/'],
      ['SUDS RUN', '../suds-run/'],
      ['SPIN CYCLE', '../spin-cycle/'],
      ['WASH DEFENSE', '../wash-defense/'],
    ];
    const bw = 180;
    this.btns = items.map(([label, url], i) => ({ x: i % 2 ? W / 2 + 4 : W / 2 - bw - 4, y: 34 + Math.floor(i / 2) * (bh + 8), w: bw, h: bh, label, act: () => this.onLeave(url) }));
    this.btns.push({ x: W / 2 - 60, y: 34 + 3 * (bh + 8) + 10, w: 120, h: bh, label: 'BACK', act: () => this.back() });
    this.drawBtns();
  }
}

function wrap(s: string, n: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of s.toUpperCase().split(' ')) {
    if (line && line.length + 1 + w.length > n) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}
