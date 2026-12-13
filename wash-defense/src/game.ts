import { canvas, ctx, drawText, INK, scaled } from '../../quest/src/gfx';
import { frame } from '../../quest/src/hud';
import { logo } from '../../quest/src/mock';
import { Art, buildBoard, enemyKey } from './art';
import { sound, Track } from './audio';
import { ABILITIES, COMBOS, ENEMIES, sellValue, TINFO, TOKEN_IDS, TOKENS, TokenId, TOWERS, TowerType, V, Variant, VKey } from './data';
import { MapDef, MAPS, ROWS, T } from './maps';
import { Enemy, Pad, Tower, World } from './sim';
import { MUTATORS } from './waves';

export const W = 480;
export const HUD = 20;
export const BOARD_H = ROWS * T;
export const TRAY = 46;
const TRAY_Y = HUD + BOARD_H;
const SAVE_KEY = 'clwd-save';

type Mode = 'title' | 'maps' | 'how' | 'codex' | 'games' | 'play' | 'pause' | 'win' | 'lose';
type Ability = 'splash' | 'pod';

interface Save {
  cleared: boolean[];
  tokens: Partial<Record<TokenId, boolean>>;
  best: number[];
  wine: boolean;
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
}

interface Info {
  title: string;
  col: string;
  lines: string[];
  foot?: string;
  footCol?: string;
}

interface RItem {
  x: number;
  y: number;
  icon: HTMLCanvasElement | null;
  label: string;
  labelCol: string;
  ok: boolean;
  act: () => boolean;
  info: Info;
}

interface Banner {
  text: string;
  sub: string;
  col: string;
  t: number;
  dur: number;
}

const TYPES: TowerType[] = ['soap', 'steam', 'bleach', 'soft', 'zap'];

function wrap(text: string, n: number) {
  const out: string[] = [];
  let line = '';
  for (const wd of text.split(' ')) {
    if (line && (line + ' ' + wd).length > n) {
      out.push(line);
      line = wd;
    } else line = line ? line + ' ' + wd : wd;
  }
  if (line) out.push(line);
  return out;
}

function loadSave(): Save {
  const base: Save = { cleared: [false, false, false, false], tokens: {}, best: [0, 0, 0, 0], wine: false };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        cleared: base.cleared.map((_, i) => !!raw.cleared?.[i]),
        tokens: raw.tokens && typeof raw.tokens === 'object' ? raw.tokens : {},
        best: base.best.map((_, i) => Number(raw.best?.[i]) || 0),
        wine: !!raw.wine,
      };
    }
  } catch {
    /* corrupt or blocked storage */
  }
  return base;
}

const fmt = (n: number) => String(Math.max(0, Math.floor(n)));

export class Game {
  mode: Mode = 'title';
  H = TRAY_Y + TRAY;
  buf = canvas(W, TRAY_Y + TRAY);
  g = ctx(this.buf);
  touch = false;
  /** CSS pixels per buffer pixel, so touch targets can be sized to at least 48 CSS px. */
  cssScale = 2;
  t = 0;
  save: Save;
  world: World | null = null;
  mapIdx = 0;
  endless = false;
  pickEndless = false;
  speed = 1;
  sel: Pad | null = null;
  buildType: TowerType | null = null;
  aiming: Ability | null = null;
  hx = -1;
  hy = -1;
  pending = -1;
  hoverItem = -1;
  banners: Banner[] = [];
  toast: { s: string; t: number } | null = null;
  shakeT = 0;
  shakeMag = 0;
  btns: Btn[] = [];
  menuIdx = 0;
  howPage = 0;
  auto = false;
  autoT = 0;
  endT = 0;
  winLines: string[] = [];
  bossWas = false;
  private boards = new Map<number, HTMLCanvasElement>();
  private titleBg: HTMLCanvasElement | null = null;
  private logoImg: HTMLCanvasElement | null = null;
  private thumbs = new Map<number, HTMLCanvasElement>();
  private items: RItem[] = [];
  onLeave: (url: string) => void = (url) => (location.href = url);
  onMuteChange: () => void = () => {};

  constructor(
    public art: Art,
    public debug = false,
  ) {
    this.save = loadSave();
    sound.startMusic('title');
  }

  // ====================================================================== saves & unlocks
  persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      /* storage blocked */
    }
  }

  mapOpen(i: number) {
    return this.debug || i === 0 || this.save.cleared[i - 1];
  }

  endlessOpen() {
    return this.debug || this.save.cleared[3];
  }

  towerOpen(type: TowerType) {
    if (this.debug || type === 'soap' || type === 'soft') return true;
    const m = this.world ? this.mapIdx : 0;
    if (type === 'steam') return this.save.cleared[0] || m >= 1;
    if (type === 'bleach') return this.save.wine || this.save.cleared[0] || m >= 1;
    return this.save.cleared[1] || m >= 2;
  }

  hasToken(id: TokenId) {
    return this.debug || !!this.save.tokens[id];
  }

  // ====================================================================== flow
  resize(touch: boolean) {
    this.touch = touch;
    const h = touch ? TRAY_Y : TRAY_Y + TRAY;
    if (h !== this.H) {
      this.H = h;
      this.buf = canvas(W, h);
      this.g = ctx(this.buf);
      this.titleBg = null;
    }
  }

  startMap(i: number, endless = false) {
    this.mapIdx = i;
    this.endless = endless;
    const m = MAPS[i];
    const w = new World(m, endless, {
      sfx: (n) => sound.play(n),
      token: (id, x, y) => this.gotToken(id, x, y),
      bossDown: (type, mini) => this.bossDown(type, mini),
      waveClear: (wave, bonus) => this.waveClear(wave, bonus),
      lose: () => {
        this.endT = 1.4;
        sound.play('lose');
      },
      shake: (n) => this.shake(n),
    });
    w.hasToken = (id) => this.hasToken(id);
    this.world = w;
    this.mode = 'play';
    this.speed = 1;
    this.sel = null;
    this.buildType = null;
    this.aiming = null;
    this.pending = -1;
    this.banners = [];
    this.endT = 0;
    this.bossWas = false;
    this.banner(m.name, endless ? 'OVERLOAD CYCLE - ENDLESS' : 'BUILD TOWERS, THEN START WAVE 1', '#ffe066', 3);
    if (m.theme === 'yard') this.banner('SUNNY SKIES', 'Wet wears off fast. Steam +25%', '#ffd85c', 2.4);
    sound.startMusic(this.musicFor());
  }

  private musicFor(): Track {
    if (!this.world) return 'title';
    if (this.world.bosses().some((e) => e.boss)) return 'boss';
    if (this.endless) return 'endless';
    return MAPS[this.mapIdx].theme;
  }

  private banner(text: string, sub: string, col: string, dur = 2.2) {
    this.banners.push({ text, sub, col, t: 0, dur });
  }

  private say(s: string) {
    this.toast = { s, t: 2.2 };
  }

  shake(n: number) {
    this.shakeT = 0.25;
    this.shakeMag = Math.max(this.shakeMag, n);
  }

  private gotToken(id: TokenId, x: number, y: number) {
    const w = this.world!;
    w.text(x, y - 0.8, TOKENS[id].name, TOKENS[id].color);
    if (this.save.tokens[id]) return;
    this.save.tokens[id] = true;
    this.persist();
    sound.play('token');
    const k = (Object.keys(V) as VKey[]).find((vk) => V[vk].token === id)!;
    this.banner(TOKENS[id].name + '!', `${V[k].name} evolution unlocked`, TOKENS[id].color, 3);
  }

  private bossDown(type: string, mini: boolean) {
    if (mini) {
      this.banner('MINI STAIN CLEANED!', 'The real one shows up on wave 20', '#ffe066');
      return;
    }
    if (type === 'wine' && !this.save.wine) {
      this.save.wine = true;
      this.persist();
      this.banner('BLEACH SPRAYER UNLOCKED', 'Stains take extra damage when Bleached', '#6fd27a', 3);
    }
  }

  private waveClear(wave: number, bonus: number) {
    sound.play('clear');
    if (this.endless && wave > this.save.best[this.mapIdx]) {
      this.save.best[this.mapIdx] = wave;
      this.persist();
    }
    const w = this.world!;
    if (w.wave >= w.maxWave) {
      this.endT = 1.6;
      return;
    }
    this.banner(`WAVE ${wave} CLEAN!`, `+${bonus} SUDS BONUS`, '#7dff8a', 1.8);
    if (MAPS[this.mapIdx].theme === 'yard' && wave % 5 === 0) {
      const rain = Math.floor(wave / 5) % 2 === 1;
      this.banner(rain ? 'RAIN ROLLS IN' : 'SUN COMES OUT', rain ? 'Everyone stays Wet. Steam -25%' : 'Wet wears off fast. Steam +25%', rain ? '#8acdf2' : '#ffd85c', 2.4);
    }
  }

  private finishMap() {
    const i = this.mapIdx;
    const lines: string[] = [];
    const was = [...this.save.cleared];
    this.save.cleared[i] = true;
    if (MAPS[i].boss === 'queen') for (const id of ['oxy', 'iron', 'spark'] as TokenId[]) this.save.tokens[id] = true;
    this.persist();
    if (!was[i]) {
      if (i === 0) lines.push('STEAM BLAST tower unlocked', 'BLEACH SPRAYER tower unlocked');
      if (i === 1) lines.push('DRYER ZAPPER tower unlocked');
      if (i < 3) lines.push(`${MAPS[i + 1].name} unlocked`);
      if (i === 3) lines.push('ENDLESS OVERLOAD CYCLE unlocked');
    }
    this.winLines = lines;
    this.mode = 'win';
    this.menuIdx = 0;
    sound.startMusic('victory');
    sound.play('win');
  }

  // ====================================================================== input
  key(code: string) {
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (this.mode === 'play') {
      const w = this.world!;
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
      if (n >= 0) {
        this.trayPick(n);
        return;
      }
      if (code === 'Space') this.nextOrSpeed();
      else if (code === 'KeyQ') this.ability('splash');
      else if (code === 'KeyW') this.ability('pod');
      else if (code === 'Escape') {
        if (this.aiming || this.sel || this.buildType) this.clearSel();
        else this.pause();
      } else if (code === 'KeyP') this.pause();
      else if (this.debug) this.debugKey(code, w);
      return;
    }
    if (this.mode === 'pause' && (code === 'Escape' || code === 'KeyP')) {
      this.resume();
      return;
    }
    if (this.mode === 'how' && (code === 'ArrowRight' || code === 'ArrowLeft')) {
      this.howPage = (this.howPage + 1) % 2;
      return;
    }
    if (this.mode === 'codex' && (code === 'ArrowRight' || code === 'ArrowLeft')) {
      this.howPage = (this.howPage + (code === 'ArrowRight' ? 1 : 4)) % 5;
      sound.play('cursor');
      return;
    }
    if (!this.btns.length) return;
    const n = this.btns.length;
    if (code === 'ArrowDown' || code === 'ArrowRight' || code === 'KeyS' || code === 'Tab') this.menuIdx = (this.menuIdx + 1) % n;
    else if (code === 'ArrowUp' || code === 'ArrowLeft' || code === 'KeyW') this.menuIdx = (this.menuIdx - 1 + n) % n;
    else if (code === 'Enter' || code === 'Space') {
      const b = this.btns[this.menuIdx];
      if (b && !b.off) {
        sound.play('select');
        b.act();
      }
      return;
    } else if (code === 'Escape') {
      if (this.mode !== 'title') this.goTitle();
      return;
    } else return;
    sound.play('cursor');
  }

  private debugKey(code: string, w: World) {
    if (code === 'KeyK') w.suds += 1000;
    else if (code === 'KeyG') {
      w.god = !w.god;
      this.say(w.god ? 'GOD MODE ON' : 'GOD MODE OFF');
    } else if (code === 'KeyN') {
      if (w.def) w.spawnIdx = w.def.spawns.length;
      w.spillT = -1;
      for (const e of w.enemies) e.dead = true;
      w.enemies = [];
    } else if (code === 'KeyB') {
      if (!w.inWave && w.maxWave === 20) w.wave = 19;
      this.say('NEXT WAVE IS THE BOSS');
    } else if (code === 'KeyT') {
      for (const id of TOKEN_IDS) this.save.tokens[id] = true;
      this.persist();
      this.say('ALL TOKENS');
    } else if (code === 'KeyC') {
      const tw = this.sel?.tower;
      if (tw) tw.clean += 200;
    } else if (code === 'KeyL') {
      w.lives = 1;
    } else if (code === 'KeyF') {
      this.speed = this.speed === 4 ? 1 : 4;
    }
  }

  toggleMute() {
    sound.unlock();
    sound.setMuted(!sound.muted);
    this.onMuteChange();
  }

  pause() {
    if (this.mode !== 'play' || this.endT > 0) return;
    this.mode = 'pause';
    this.menuIdx = 0;
    this.aiming = null;
    sound.play('pause');
  }

  autoPause() {
    if (this.mode === 'play' && !this.auto) this.pause();
  }

  resume() {
    if (this.mode === 'pause') {
      this.mode = 'play';
      sound.play('select');
    }
  }

  goTitle() {
    this.mode = 'title';
    this.world = null;
    this.menuIdx = 0;
    sound.startMusic('title');
  }

  clearSel() {
    this.sel = null;
    this.buildType = null;
    this.aiming = null;
    this.pending = -1;
  }

  trayPick(n: number) {
    const type = TYPES[n];
    if (!type || this.mode !== 'play') return;
    const w = this.world!;
    if (!this.towerOpen(type)) {
      sound.play('deny');
      this.say(`${TINFO[type].name}: ${TINFO[type].unlock.toUpperCase()}`);
      return;
    }
    if (this.sel && !this.sel.tower && this.sel.kind !== 'table') {
      this.tryBuild(this.sel, type);
      return;
    }
    this.aiming = null;
    this.sel = null;
    this.buildType = this.buildType === type ? null : type;
    if (this.buildType) {
      sound.play('cursor');
      if (w.suds < V[TINFO[type].t1].cost) this.say('NOT ENOUGH SUDS');
      else this.say(this.touch ? 'TAP A PAD TO BUILD' : 'CLICK A PAD TO BUILD');
    }
  }

  private tryBuild(pad: Pad, type: TowerType) {
    const w = this.world!;
    if (pad.splat > 0) {
      sound.play('deny');
      this.say('THIS PAD IS SPLATTED!');
      return false;
    }
    if (w.suds < V[TINFO[type].t1].cost) {
      sound.play('deny');
      this.say('NOT ENOUGH SUDS');
      return false;
    }
    w.build(pad, type);
    this.sel = null;
    this.pending = -1;
    return true;
  }

  nextOrSpeed() {
    const w = this.world;
    if (!w || this.mode !== 'play') return;
    if (!w.inWave) {
      if (w.wave >= w.maxWave) return;
      if (w.startWave()) this.announceWave();
    } else {
      this.speed = this.speed === 1 ? 2 : 1;
      sound.play('speed');
    }
  }

  private announceWave() {
    const w = this.world!;
    const d = w.def!;
    const n = this.endless ? `WAVE ${w.wave}` : `WAVE ${w.wave}/20`;
    if (d.boss) {
      const name = MAPS[this.mapIdx].boss === 'queen' && !this.endless ? 'THE STAIN QUEEN' : 'STAIN BOSS';
      this.banner(name + '!', n, '#ef4b4f', 3);
    } else if (d.elite) this.banner('ELITE INCOMING', `${n} - it drops a Token`, '#ffe066', 2.4);
    else if (d.mini) this.banner('MINI STAIN PREVIEW', n, '#ff9fc4', 2.4);
    else this.banner(n, d.flash ? 'FLASH SALE! 2x SUDS, +50% SHOPPERS' : '', d.flash ? '#ff9fc4' : '#ffffff', 1.6);
    if (d.spill) this.banner('WASHERS SPILLING!', 'Lint Blobs pour out mid-aisle', '#dfdcea', 2);
    if (d.mutators.length) this.banner(d.mutators.map((m) => MUTATORS[m].name).join(' + '), d.mutators.map((m) => MUTATORS[m].desc).join('. '), '#ffa431', 2.6);
  }

  ability(a: Ability) {
    const w = this.world;
    if (!w || this.mode !== 'play') return;
    if (w.cd[a] > 0) {
      sound.play('deny');
      this.say(`${ABILITIES[a].name} RECHARGING`);
      return;
    }
    this.sel = null;
    this.buildType = null;
    this.aiming = this.aiming === a ? null : a;
    if (this.aiming) {
      sound.play('cursor');
      this.say(this.touch ? 'TAP THE BOARD TO AIM' : 'CLICK THE BOARD TO AIM');
    }
  }

  hover(x: number, y: number) {
    this.hx = x;
    this.hy = y;
    if (this.mode === 'play') {
      this.hoverItem = this.items.findIndex((it) => Math.hypot(it.x - x, it.y - y) <= this.itemR());
      return;
    }
    const i = this.btns.findIndex((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h && !b.off);
    if (i >= 0) this.menuIdx = i;
  }

  tap(x: number, y: number) {
    sound.unlock();
    if (this.mode === 'play') {
      this.tapPlay(x, y);
      return;
    }
    if (this.mode === 'how' && y < this.H - 40) {
      this.howPage = (this.howPage + 1) % 2;
      sound.play('cursor');
      return;
    }
    const b = this.btns.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    if (b) {
      if (b.off) {
        sound.play('deny');
        return;
      }
      sound.play('select');
      b.act();
    }
  }

  private itemR() {
    return Math.max(11, 24 / this.cssScale);
  }

  private hitR() {
    return Math.max(13, 26 / this.cssScale);
  }

  private tapPlay(x: number, y: number) {
    const w = this.world!;
    if (this.endT > 0) return;
    // HUD and tray
    if (y < HUD) {
      if (!this.touch && x > W - 34) this.toggleMute();
      else if (!this.touch && x > W - 70) this.pause();
      return;
    }
    if (!this.touch && y >= TRAY_Y) {
      this.tapTray(x, y);
      return;
    }
    // radial menu
    if (this.items.length) {
      const i = this.items.findIndex((it) => Math.hypot(it.x - x, it.y - y) <= this.itemR());
      if (i >= 0) {
        const it = this.items[i];
        if (this.touch && this.pending !== i) {
          this.pending = i;
          sound.play('cursor');
          return;
        }
        if (!it.ok) {
          sound.play('deny');
          this.say(it.info.foot ?? 'NOT AVAILABLE');
          return;
        }
        if (it.act()) {
          this.pending = -1;
          this.sel = null;
        }
        return;
      }
    }
    const tx = x / T,
      ty = (y - HUD) / T;
    if (this.aiming) {
      const ok = this.aiming === 'splash' ? w.castSplash(tx, ty) : w.castPod(tx, ty);
      if (ok) this.aiming = null;
      return;
    }
    // board objects
    const r = this.hitR();
    let best: Pad | null = null,
      bd = r;
    for (const p of w.pads) {
      const d = Math.hypot((p.x + 0.5) * T - x, HUD + (p.y + 0.5) * T - y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    const m = MAPS[this.mapIdx];
    if (m.junction && !best) {
      const [jx, jy] = m.lever ?? [m.junction[0] - 1, m.junction[1]];
      if (Math.hypot((jx + 0.5) * T - x, HUD + (jy + 0.5) * T - y) < r || Math.hypot((m.junction[0] + 0.5) * T - x, HUD + (m.junction[1] + 0.5) * T - y) < r) {
        if (!w.toggleJunction()) {
          sound.play('deny');
          this.say('SWITCH LOCKED DURING A WAVE');
        } else this.say(`JUNCTION: ${w.junction === 'split' ? 'ALTERNATE LANES' : w.junction === 'up' ? 'FAST UPPER LANE' : 'SLOW LOWER LANE'}`);
        return;
      }
    }
    if (m.block && !best && !w.blocked) {
      if (Math.hypot((m.block[0] + 0.5) * T - x, HUD + (m.block[1] + 0.5) * T - y) < r) {
        this.sel = { i: -1, x: m.block[0], y: m.block[1], kind: 'table', tower: null, splat: 0 };
        this.pending = -1;
        sound.play('cursor');
        return;
      }
    }
    if (best) {
      if (this.buildType && !best.tower && best.kind !== 'table') {
        this.tryBuild(best, this.buildType);
        if (w.suds < V[TINFO[this.buildType].t1].cost) this.buildType = null;
        return;
      }
      this.buildType = null;
      this.sel = this.sel === best ? null : best;
      this.pending = -1;
      sound.play('cursor');
      return;
    }
    this.clearSel();
  }

  private tapTray(x: number, y: number) {
    for (let i = 0; i < 5; i++) {
      const sx = 6 + i * 46;
      if (x >= sx && x < sx + 42) {
        this.trayPick(i);
        return;
      }
    }
    const cy = TRAY_Y + 23;
    if (Math.hypot(x - 262, y - cy) < 20) this.ability('splash');
    else if (Math.hypot(x - 304, y - cy) < 20) this.ability('pod');
    else if (x >= 330 && x < 420) this.nextOrSpeed();
    else if (x >= 426) this.pause();
  }

  /** Snapshot for the touch tray. */
  ui() {
    const w = this.world;
    return {
      play: this.mode === 'play' && !!w,
      suds: w?.suds ?? 0,
      open: TYPES.map((t) => this.towerOpen(t)),
      cost: TYPES.map((t) => V[TINFO[t].t1].cost),
      build: this.buildType ? TYPES.indexOf(this.buildType) : -1,
      cd: { splash: w ? w.cd.splash / ABILITIES.splash.cd : 0, pod: w ? w.cd.pod / ABILITIES.pod.cd : 0 },
      aiming: this.aiming,
      inWave: !!w?.inWave,
      speed: this.speed,
      done: !!w && w.wave >= w.maxWave,
    };
  }

  // ====================================================================== update
  update(dt: number) {
    this.t += dt;
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.shakeT <= 0) this.shakeMag = 0;
    if (this.toast) {
      this.toast.t -= dt;
      if (this.toast.t <= 0) this.toast = null;
    }
    if (this.mode !== 'play' || !this.world) return;
    const w = this.world;
    if (this.banners.length) {
      const b = this.banners[0];
      b.t += dt;
      if (b.t >= b.dur) this.banners.shift();
    }
    if (this.auto) this.autoplay(dt);
    const steps = this.speed;
    for (let i = 0; i < steps; i++) w.update(dt);
    if (this.sel?.tower && !w.towers.includes(this.sel.tower)) this.sel = null;
    const boss = w.bosses().some((e) => e.boss);
    if (boss !== this.bossWas) {
      this.bossWas = boss;
      sound.startMusic(this.musicFor());
    }
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) {
        if (w.over) {
          this.mode = 'lose';
          this.menuIdx = 0;
          sound.stopMusic();
        } else if (w.won) this.finishMap();
      }
    }
  }

  private autoplay(dt: number) {
    const w = this.world!;
    this.autoT -= dt * this.speed;
    if (this.autoT > 0) return;
    this.autoT = 0.4;
    if (!w.inWave && w.wave < w.maxWave && this.endT <= 0) {
      if (w.startWave()) this.announceWave();
    }
    const order: TowerType[] = ['soap', 'soft', 'steam', 'soap', 'zap', 'bleach', 'steam', 'soap', 'zap', 'soft'];
    for (const p of w.pads) if (p.kind === 'table' && w.suds > 300) w.foldTable(p);
    if (MAPS[this.mapIdx].block && !w.blocked && w.towers.length >= 3 && w.suds >= 100) w.blockShortcut();
    const empty = w.pads.filter((p) => !p.tower && p.kind !== 'table' && p.splat <= 0);
    const nTow = w.towers.length;
    const t1 = w.towers.filter((x) => x.v.tier === 1).length;
    // Build wide first, then take T2s, then T3s once the board is full or every tower is T2+.
    if (empty.length && (nTow < 5 || t1 === 0)) {
      const open = order.filter((t) => this.towerOpen(t));
      const type = open[nTow % open.length];
      const pad = empty.sort((a, b) => this.padValue(b) - this.padValue(a))[0];
      if (w.suds >= V[TINFO[type].t1].cost) w.build(pad, type);
    } else {
      for (const tw of [...w.towers].sort((a, b) => a.v.tier - b.v.tier)) {
        if (tw.v.tier >= 2 && empty.length && t1 > 0) break;
        const opts = w.upgradeOptions(tw).filter((o) => o.ok);
        if (opts.length) {
          w.upgrade(tw, opts[tw.id % opts.length].k);
          break;
        }
      }
    }
    const lead = [...w.enemies].sort((a, b) => b.d / b.route.len - a.d / a.route.len)[0];
    if (lead && lead.d / lead.route.len > 0.55) {
      if (w.cd.pod <= 0) w.castPod(lead.x, lead.y);
      else if (w.cd.splash <= 0) w.castSplash(lead.x, lead.y);
    }
  }

  private padValue(p: Pad) {
    const w = this.world!;
    let v = 0;
    for (const k of MAPS[this.mapIdx].ground) {
      const r = w.routes[k];
      for (let d = 0; d < r.len; d += 0.5) {
        const q = r.at(d);
        if (Math.hypot(q.x - p.x - 0.5, q.y - p.y - 0.5) < 3) v++;
      }
    }
    return v + (p.kind === 'girder' ? 6 : 0);
  }

  // ====================================================================== drawing helpers
  text(s: string, x: number, y: number, col = '#ffffff', align: 'left' | 'center' | 'right' = 'left', size = 8) {
    drawText(this.g, s, x, y, col, size, align);
  }

  private board(i: number) {
    let b = this.boards.get(i);
    if (!b) {
      b = buildBoard(MAPS[i], this.art);
      this.boards.set(i, b);
    }
    return b;
  }

  private button(b: Btn, focus: boolean) {
    const g = this.g;
    frame(g, b.x, b.y, b.w, b.h, b.off ? '#1a2038' : focus ? '#2848ad' : '#132463', focus && !b.off ? '#ffe066' : '#3d66d1');
    this.text(b.label, b.x + b.w / 2, b.y + Math.round(b.h / 2) - 4, b.off ? '#5d6b9a' : b.col ?? '#ffffff', 'center');
  }

  private drawBtns() {
    this.btns.forEach((b, i) => this.button(b, i === this.menuIdx));
  }

  private btnH() {
    return Math.round(Math.max(20, Math.min(30, 40 / this.cssScale)));
  }

  // ====================================================================== draw
  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = '#070a1a';
    g.fillRect(0, 0, W, this.H);
    switch (this.mode) {
      case 'title':
        this.drawTitle();
        break;
      case 'maps':
        this.drawMaps();
        break;
      case 'how':
        this.drawHow();
        break;
      case 'codex':
        this.drawCodex();
        break;
      case 'games':
        this.drawGames();
        break;
      default:
        this.drawPlay();
        if (this.mode === 'pause') this.drawPause();
        if (this.mode === 'win') this.drawWin();
        if (this.mode === 'lose') this.drawLose();
    }
    if (this.toast) {
      const s = this.toast.s;
      const wpx = s.length * 8 + 16;
      const infoLow = !!this.sel && this.sel.y < ROWS / 2;
      const y = this.mode !== 'play' ? this.H - 24 : infoLow ? HUD + 4 : HUD + BOARD_H - 22;
      g.globalAlpha = Math.min(1, this.toast.t * 3);
      frame(g, W / 2 - wpx / 2, y, wpx, 18, '#0d1330', '#3d66d1');
      this.text(s, W / 2, y + 5, '#ffffff', 'center');
      g.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- title
  private drawTitleBg() {
    if (this.titleBg) return this.titleBg;
    const c = canvas(W, this.H);
    const g = ctx(c);
    g.drawImage(this.board(0), 0, Math.round((this.H - BOARD_H) / 2) - 10);
    g.fillStyle = 'rgba(7,10,26,0.55)';
    g.fillRect(0, 0, W, this.H);
    const A = this.art;
    const put = (im: HTMLCanvasElement, x: number, y: number) => g.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
    put(A.pads.pad, 60, 220);
    put(A.towers.soap3a[0], 60, 214);
    put(A.pads.pad, 420, 220);
    put(A.towersL.zap3a[0], 420, 214);
    put(A.pads.pad, 96, 262);
    put(A.towers.soft2[0], 96, 256);
    put(A.pads.pad, 384, 262);
    put(A.towersL.steam2[0], 384, 256);
    put(A.enemies.wine.l[0], 410, 130);
    put(A.enemies.demon.r[0], 54, 140);
    put(A.enemies.sockR.r[0], 30, 150);
    put(A.enemies.sockB.r[1], 76, 156);
    put(A.enemies.golem.l[0], 446, 176);
    put(A.enemies.sheet.r[0], 440, 70);
    this.titleBg = c;
    return c;
  }

  private titleButtons() {
    const bh = this.btnH();
    const gap = bh + 4;
    const x = W / 2 - 80,
      y0 = Math.min(this.H - gap * 5 - 18, 150);
    const items: [string, () => void, boolean?][] = [
      ['PLAY', () => this.openMaps(false)],
      [this.endlessOpen() ? 'ENDLESS' : 'ENDLESS (LOCKED)', () => this.openMaps(true), !this.endlessOpen()],
      ['TOWERS', () => this.open('codex')],
      ['HOW TO PLAY', () => this.open('how')],
      ['MORE GAMES', () => this.open('games')],
    ];
    this.btns = items.map(([label, act, off], i) => ({ x, y: y0 + i * gap, w: 160, h: bh, label, act, off }));
  }

  private open(m: Mode) {
    this.mode = m;
    this.menuIdx = 0;
    this.howPage = 0;
  }

  private openMaps(endless: boolean) {
    this.pickEndless = endless;
    this.open('maps');
  }

  private drawTitle() {
    const g = this.g;
    g.drawImage(this.drawTitleBg(), 0, 0);
    if (!this.logoImg) this.logoImg = logo('WASH DEFENSE', 16, 2, '#ffffff', '#d6f1ff');
    this.text('CAPTAIN LAUNDRY', W / 2, 14, '#ffe066', 'center', 16);
    g.drawImage(this.logoImg, Math.round(W / 2 - this.logoImg.width / 2), 34);
    const hero = scaled(this.art.hero.victory, 2);
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    this.titleButtons();
    const by = this.btns[0].y;
    g.drawImage(hero, W / 2 - 150 - hero.width / 2, by + 10 + bob);
    const tw = scaled(this.art.towers.soap2[Math.floor(this.t * 2) % 2], 2);
    g.drawImage(tw, W / 2 + 150 - tw.width / 2, by + 6);
    this.drawBtns();
    const tok = TOKEN_IDS.filter((id) => this.save.tokens[id]).length;
    const done = this.save.cleared.filter(Boolean).length;
    this.text(`BOARDS ${done}/4   TOKENS ${tok}/5`, W / 2, by - 14, '#9fc2ff', 'center');
    this.text('CURBSIDE LAUNDRIES PRESENTS', W / 2, this.H - 11, '#cfe0ff', 'center');
  }

  // ---------------------------------------------------------------- map select
  private thumb(i: number) {
    let t = this.thumbs.get(i);
    if (!t) {
      const b = this.board(i);
      t = canvas(120, 66);
      const g = ctx(t);
      g.imageSmoothingEnabled = true;
      g.drawImage(b, 0, 0, 120, 66);
      this.thumbs.set(i, t);
    }
    return t;
  }

  private drawMaps() {
    const g = this.g;
    g.fillStyle = '#0b1230';
    g.fillRect(0, 0, W, this.H);
    this.text(this.pickEndless ? 'ENDLESS: OVERLOAD CYCLE' : 'CHOOSE A BOARD', W / 2, 6, this.pickEndless ? '#ffa431' : '#ffe066', 'center');
    const bh = this.btnH();
    const cw = 230,
      ch = Math.min(108, Math.floor((this.H - 26 - bh - 12) / 2) - 4);
    this.btns = [];
    MAPS.forEach((m, i) => {
      const x = 8 + (i % 2) * (cw + 4),
        y = 20 + Math.floor(i / 2) * (ch + 4);
      const open = this.pickEndless ? this.endlessOpen() : this.mapOpen(i);
      this.btns.push({ x, y, w: cw, h: ch, label: '', act: () => this.startMap(i, this.pickEndless), off: !open });
    });
    const by = this.H - bh - 6;
    this.btns.push({ x: 8, y: by, w: 110, h: bh, label: 'BACK', act: () => this.goTitle() });
    this.btns.push({
      x: W - 168,
      y: by,
      w: 160,
      h: bh,
      label: this.pickEndless ? 'MODE: ENDLESS' : 'MODE: CAMPAIGN',
      act: () => {
        if (!this.pickEndless && !this.endlessOpen()) {
          this.say('CLEAR THE MALL TO UNLOCK ENDLESS');
          return;
        }
        this.pickEndless = !this.pickEndless;
      },
      col: this.pickEndless ? '#ffa431' : '#ffffff',
    });
    MAPS.forEach((m, i) => {
      const b = this.btns[i];
      const focus = this.menuIdx === i;
      frame(g, b.x, b.y, b.w, b.h, b.off ? '#121830' : focus ? '#1c3488' : '#132463', focus && !b.off ? '#ffe066' : '#3d66d1');
      const th = this.thumb(i);
      const ty = b.y + Math.round((b.h - th.height) / 2);
      g.drawImage(th, b.x + 6, ty);
      if (b.off) {
        g.fillStyle = 'rgba(7,10,26,0.7)';
        g.fillRect(b.x + 6, ty, th.width, th.height);
        g.drawImage(this.art.lock, b.x + 6 + th.width / 2 - 6, ty + th.height / 2 - 7);
      }
      const tx = b.x + 132;
      this.text(`${i + 1}`, tx, b.y + 8, '#ffe066');
      this.text(m.short, tx + 12, b.y + 8, b.off ? '#5d6b9a' : '#ffffff');
      let yy = b.y + 22;
      for (const l of m.card) {
        for (const ln of wrap(l, 12)) {
          drawText(g, ln, tx, yy, b.off ? '#4b5a88' : '#9fc2ff', 8);
          yy += 9;
        }
        yy += 4;
      }
      const status = this.pickEndless ? (this.save.best[i] ? `BEST W${this.save.best[i]}` : 'NO RUN YET') : this.save.cleared[i] ? 'CLEAN!' : b.off ? 'LOCKED' : 'NEW';
      this.text(status, b.x + 6 + th.width / 2, b.y + b.h - 14, this.save.cleared[i] && !this.pickEndless ? '#7dff8a' : '#ffe066', 'center');
    });
    this.btns.slice(4).forEach((b, k) => this.button(b, this.menuIdx === 4 + k));
    let tx = W / 2 - 50;
    for (const id of TOKEN_IDS) {
      const im = this.art.tokens[id];
      g.globalAlpha = this.save.tokens[id] ? 1 : 0.25;
      g.drawImage(im, tx, by + bh / 2 - 7);
      g.globalAlpha = 1;
      tx += 18;
    }
  }

  // ---------------------------------------------------------------- how to play / codex / games
  private backButton(label = 'BACK') {
    const bh = this.btnH();
    this.btns = [{ x: W / 2 - 60, y: this.H - bh - 6, w: 120, h: bh, label, act: () => this.goTitle() }];
  }

  private drawHow() {
    const g = this.g;
    g.fillStyle = '#0b1230';
    g.fillRect(0, 0, W, this.H);
    this.backButton();
    const A = this.art;
    if (this.howPage === 0) {
      this.text('HOW TO PLAY  1/2', W / 2, 6, '#ffe066', 'center');
      const rows: [HTMLCanvasElement, string, string][] = [
        [A.pads.pad, 'Build towers on pads.', this.touch ? 'Tap a pad, or pick from the tray.' : 'Click a pad, or press 1-5.'],
        [A.icons.soap2, this.touch ? 'Tap a tower to upgrade or sell.' : 'Click a tower to upgrade or sell.', 'Tier 3 needs Clean Count or a Token.'],
        [A.enemies.sockR.r[0], 'Stop the laundry before it', 'reaches the basket. 20 lives.'],
        [A.ability.splash, this.touch ? 'SPIN-CYCLE SPLASH, POD BOMB' : 'Q SPIN-CYCLE SPLASH  W POD BOMB', this.touch ? 'Tap a round button, then aim.' : 'Pick an ability, then aim it.'],
        [A.tokens.foam, 'Elites and Stain Bosses drop', 'Tokens for Tier 3B evolutions.'],
      ];
      rows.forEach(([im, a, b], i) => {
        const y = 22 + i * 30;
        const s = im.width > 24 ? 0.75 : 1;
        g.drawImage(im, Math.round(24 - (im.width * s) / 2), Math.round(y + 12 - (im.height * s) / 2), im.width * s, im.height * s);
        this.text(a, 48, y + 4, '#ffffff');
        this.text(b, 48, y + 15, '#9fc2ff');
      });
      const ky = 176;
      const boxH = Math.min(70, this.H - ky - this.btnH() - 22);
      const sp = Math.min(15, (boxH - 8) / 4);
      frame(g, 8, ky, W - 16, boxH, '#0d1330', '#3d66d1');
      const ctl = this.touch
        ? [
            ['TAP PAD / TOWER', 'Build, upgrade, sell'],
            ['TRAY + PAD', 'Quick build'],
            ['NEXT / 2x', 'Start wave, then speed'],
            ['ROUND BUTTONS', 'Captain abilities'],
          ]
        : [
            ['CLICK PAD / TOWER', 'Build, upgrade, sell'],
            ['1-5 then click', 'Quick build'],
            ['SPACE', 'Next wave / 2x speed'],
            ['Q / W   ESC/P   M', 'Abilities  Pause  Mute'],
          ];
      ctl.forEach(([a, b], i) => {
        this.text(a, 18, Math.round(ky + 6 + i * sp), '#ffe066');
        this.text(b, W - 18, Math.round(ky + 6 + i * sp), '#ffffff', 'right');
      });
    } else {
      this.text('COMBOS & ENEMIES  2/2', W / 2, 6, '#ffe066', 'center');
      COMBOS.forEach(([a, b], i) => {
        this.text(a, 10, 21 + i * 19, '#ffa431');
        this.text(b, 10, 30 + i * 19, '#c9d3ef');
      });
      const ey = 138;
      const ens: [HTMLCanvasElement, string, string][] = [
        [A.enemies.sockR.r[0], 'SOCK SWARM', 'Fast, hops shots'],
        [A.enemies.golem.r[0], 'LINT GOLEM', 'Splits in 3'],
        [A.enemies.demon.r[0], 'DETERGENT DEMON', 'Heals if Wet. Bleach!'],
        [A.enemies.sheet.r[0], 'COLD-SNAP SHEET', 'Flies over corners'],
      ];
      ens.forEach(([im, a, b], i) => {
        const x = 10 + (i % 2) * 236,
          y = ey + Math.floor(i / 2) * 32;
        g.drawImage(im, x + 12 - im.width / 2, y + 14 - im.height / 2);
        this.text(a, x + 30, y + 4, '#ffffff');
        this.text(b, x + 30, y + 15, '#9fc2ff');
      });
      this.text('STAINS = Lint, Detergent and Stain Bosses', W / 2, ey + 70, '#dfdcea', 'center');
    }
    this.text(this.touch ? 'TAP FOR NEXT PAGE' : 'CLICK OR ARROWS: NEXT PAGE', W / 2, this.H - this.btnH() - 16, '#5d86e8', 'center');
    this.drawBtns();
  }

  private drawCodex() {
    const g = this.g;
    g.fillStyle = '#0b1230';
    g.fillRect(0, 0, W, this.H);
    this.text('TOWER EVOLUTION', W / 2, 5, '#ffe066', 'center');
    const A = this.art;
    const bh = this.btnH();
    const tabH = Math.max(bh, 24);
    const pick = this.howPage % TOWERS.length;
    const short = ['SOAP', 'STEAM', 'BLEACH', 'SOFTENER', 'DRYER'];
    this.btns = TOWERS.map((info, i) => ({ x: 6 + i * 94, y: 16, w: 92, h: tabH, label: '', act: () => (this.howPage = i) }));
    this.btns.push({ x: W / 2 - 60, y: this.H - bh - 6, w: 120, h: bh, label: 'BACK', act: () => this.goTitle() });
    TOWERS.forEach((info, i) => {
      const b = this.btns[i];
      const open = this.towerOpen(info.type);
      const on = i === pick;
      frame(g, b.x, b.y, b.w, b.h, on ? info.dark : '#132463', on || this.menuIdx === i ? info.color : '#3d66d1');
      const im = A.icons[info.t1];
      const s = (tabH - 4) / im.height;
      g.globalAlpha = open ? 1 : 0.4;
      g.drawImage(im, b.x + 4, b.y + 2, Math.round(im.width * s), tabH - 4);
      g.globalAlpha = 1;
      this.text(short[i], b.x + 4 + Math.round(im.width * s) + (b.w - 8 - Math.round(im.width * s)) / 2, b.y + tabH / 2 - 4, open ? '#ffffff' : '#5d6b9a', 'center');
    });
    this.button(this.btns[5], this.menuIdx === 5);
    const info = TOWERS[pick];
    const open = this.towerOpen(info.type);
    const y0 = 16 + tabH + 4;
    const ch = Math.floor((this.H - bh - 10 - y0 - 4) / 2);
    const tags = ['T1', 'T2', 'T3A', 'T3B'];
    [info.t1, info.t2, info.a, info.b].forEach((k, i) => {
      const v = V[k];
      const x = 6 + (i % 2) * 236,
        y = y0 + Math.floor(i / 2) * (ch + 4);
      frame(g, x, y, 232, ch, '#0d1330', open ? info.color : '#3d66d1');
      const im = A.icons[k];
      g.globalAlpha = open ? 1 : 0.4;
      g.drawImage(im, x + 6, y + 5);
      g.globalAlpha = 1;
      this.text(`${tags[i]} ${v.name}`, x + 40, y + 6, open ? info.color : '#7f8bb5');
      this.text(v.tier === 1 ? `COST ${v.cost}` : `UPGRADE +${v.cost}`, x + 40, y + 17, '#ffe066');
      if (v.clean) this.text(`CLEAN COUNT ${v.clean}`, x + 40, y + 28, '#9fc2ff');
      else if (v.token) this.text(this.hasToken(v.token) ? `${TOKENS[v.token].name} OK` : `NEEDS ${TOKENS[v.token].name}`, x + 40, y + 28, this.hasToken(v.token) ? '#7dff8a' : '#ff9fc4');
      const lines = [this.towerInfo(k, null).lines[0], ...wrap(v.desc, 27)];
      if (v.clean) lines.push(...wrap(`(${info.cleanWhat})`, 27));
      if (v.token && !this.hasToken(v.token)) lines.push(...wrap(`From the ${TOKENS[v.token].from}`, 27));
      if (!open && i === 0) lines.splice(1, 0, ...wrap(`LOCKED: ${info.unlock.toUpperCase()}`, 27));
      const fit = Math.max(1, Math.floor((ch - 42) / 10));
      lines.slice(0, fit).forEach((l, j) => this.text(l, x + 6, y + 40 + j * 10, j === 0 ? '#ffffff' : !open && i === 0 && j <= wrap(`LOCKED: ${info.unlock.toUpperCase()}`, 27).length ? '#ff9fc4' : '#c9d3ef'));
    });
  }

  private drawGames() {
    const g = this.g;
    g.fillStyle = '#0b1230';
    g.fillRect(0, 0, W, this.H);
    this.text('MORE CAPTAIN LAUNDRY GAMES', W / 2, 10, '#ffe066', 'center');
    const bh = this.btnH();
    const items: [string, string][] = [
      ['SURVIVOR', '../'],
      ['QUEST', '../quest/'],
      ['TOWER OF SUDS', '../tower/'],
      ['SUDS RUN', '../suds-run/'],
      ['SPIN CYCLE', '../spin-cycle/'],
      ['SUDS KART', '../suds-kart/'],
    ];
    this.btns = items.map(([label, url], i) => ({ x: W / 2 - 90, y: 30 + i * (bh + 5), w: 180, h: bh, label, act: () => this.onLeave(url) }));
    this.btns.push({ x: W / 2 - 90, y: 30 + items.length * (bh + 5) + 6, w: 180, h: bh, label: 'BACK', act: () => this.goTitle() });
    this.drawBtns();
  }

  // ---------------------------------------------------------------- play
  /** Conveyor chevrons that run at each belt's speed: orange on fast belts, blue on slow ones. */
  private drawBelts(m: MapDef) {
    const g = this.g;
    const seen = new Set<string>();
    for (const k of m.ground) {
      const def = m.routes[k];
      for (let i = 0; i < def.pts.length - 1; i++) {
        const [x0, y0] = def.pts[i],
          [x1, y1] = def.pts[i + 1];
        const key = `${x0},${y0},${x1},${y1}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const sp = def.speed?.[i] ?? 1;
        const len = Math.hypot(x1 - x0, y1 - y0);
        const ux = Math.round((x1 - x0) / len),
          uy = Math.round((y1 - y0) / len);
        g.fillStyle = sp > 1 ? 'rgba(255,146,58,0.55)' : sp < 1 ? 'rgba(122,182,255,0.5)' : 'rgba(232,236,246,0.35)';
        // Corner and junction cells stay clear so each turn reads as a turntable plate.
        for (let s = (this.t * 1.1 * sp) % 1; s < len; s += 1) {
          if (s < 0.45 || s > len - 0.45) continue;
          const cx = Math.round((x0 + 0.5 + ux * s) * T),
            cy = Math.round((y0 + 0.5 + uy * s) * T);
          for (let j = -3; j <= 3; j++)
            for (let a = 2 - Math.abs(j); a >= 1 - Math.abs(j); a--) g.fillRect(cx + ux * a - uy * j, cy + uy * a + ux * j, 1, 1);
        }
      }
    }
  }

  /** Open sliding gate where the two lanes rejoin: a panel parked on each side of the belt over a floor rail. */
  private drawMergeGate(gx: number, gy: number, front: boolean) {
    const g = this.g;
    const x0 = gx * T + 2,
      x1 = (gx + 1) * T - 2,
      top = gy * T,
      bot = (gy + 1) * T;
    const panel = (base: number, lit: boolean) => {
      g.fillStyle = '#16131f';
      g.fillRect(x0 - 1, base - 9, x1 - x0 + 2, 10);
      for (let x = x0; x < x1; x++) {
        g.fillStyle = Math.floor((x + base) / 3) % 2 ? '#f2c21a' : '#2a2c36';
        g.fillRect(x, base - 8, 1, 6);
      }
      g.fillStyle = '#8a93a8';
      g.fillRect(x0, base - 2, x1 - x0, 2);
      g.fillStyle = '#5b606d';
      g.fillRect(x0, base - 11, 2, 3);
      g.fillRect(x1 - 2, base - 11, 2, 3);
      g.fillStyle = lit ? '#ffb347' : '#7a3a10';
      g.fillRect(x1 - 3, base - 13, 4, 3);
    };
    const blink = Math.floor(this.t * 3) % 2 === 0;
    if (front) {
      panel(bot + 4, !blink);
      return;
    }
    g.fillStyle = 'rgba(22,19,31,0.55)';
    for (let y = top + 2; y < bot - 2; y += 3) g.fillRect(x0 + 8, y, x1 - x0 - 16, 2);
    panel(top + 1, blink);
  }

  private drawPlay() {
    const g = this.g;
    const w = this.world!;
    const m = MAPS[this.mapIdx];
    const A = this.art;
    const sx = this.shakeT > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag) : 0,
      sy = this.shakeT > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag) : 0;
    g.save();
    g.beginPath();
    g.rect(0, HUD, W, BOARD_H);
    g.clip();
    g.translate(sx, HUD + sy);
    g.drawImage(this.board(this.mapIdx), 0, 0);
    const px = (x: number) => Math.round(x * T),
      py = (y: number) => Math.round(y * T);
    const t = this.t;
    // animated board details
    if (m.theme === 'warehouse') this.drawBelts(m);
    if (m.fountain) {
      const im = A.fountain[Math.floor(t * 4) % 3];
      g.drawImage(im, px(m.fountain[0] + 0.5) - im.width / 2, py(m.fountain[1] + 1.4) - im.height);
    }
    if (m.pole) {
      const line = A.line;
      g.drawImage(line, px(m.pole[0] + 0.5) - line.width - 2, py(m.pole[1] - 0.7));
      g.drawImage(line, px(m.pole[0] + 0.5) + 2, py(m.pole[1] - 0.2));
    }
    if (m.spills) {
      for (const s of m.spills) {
        const open = w.spillT >= 0 && w.spillT < 1.2;
        if (open) g.drawImage(A.washerOpen, px(s.x), py(s.y + 1) - 30);
        else if (w.def?.spill && w.inWave && w.spillT > 0 && Math.floor(t * 6) % 2) {
          g.fillStyle = '#ffe066';
          g.fillRect(px(s.x + 0.5) - 1, py(s.y) - 4, 3, 3);
        }
      }
    }
    // start and goal
    const [stx, sty] = m.start;
    g.drawImage(A.chute, px(stx) - 6, py(sty + 1) - 30);
    // areas under everything
    this.drawAreas();
    // pads
    for (const p of w.pads) {
      const kind = p.kind === 'table' ? 'table' : p.kind;
      g.drawImage(A.pads[kind], px(p.x), py(p.y));
      if (p.splat > 0) {
        g.globalAlpha = Math.min(1, p.splat);
        g.fillStyle = '#7a1028';
        g.beginPath();
        g.ellipse(px(p.x + 0.5), py(p.y + 0.6), 11, 7, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#c92e4f';
        g.fillRect(px(p.x + 0.5) - 6, py(p.y + 0.5), 4, 2);
        g.globalAlpha = 1;
      }
      const hl = (this.buildType && !p.tower && p.kind !== 'table') || this.sel === p;
      if (hl) {
        g.strokeStyle = this.sel === p ? '#ffe066' : Math.floor(t * 4) % 2 ? '#ffffff' : '#66c6b9';
        g.strokeRect(px(p.x) + 0.5, py(p.y) + 0.5, T - 1, T - 1);
      }
    }
    const [gx, gy] = m.goal;
    g.drawImage(A.basket, px(gx + 0.5) - 14, py(gy + 1) - 22);
    if (m.merge) this.drawMergeGate(m.merge[0], m.merge[1], false);
    if (m.junction) {
      const [jx, jy] = m.junction;
      const [lx, ly] = m.lever ?? [jx - 1, jy];
      g.drawImage(A.lever[w.junction], px(lx) + 2, py(ly));
      // lane arrows
      const show = (lane: 'up' | 'down', on: boolean) => {
        const ay = lane === 'up' ? py(jy - 1.6) : py(jy + 2.2);
        g.fillStyle = on ? '#ffe066' : 'rgba(255,255,255,0.2)';
        g.fillRect(px(jx + 0.5) - 1, ay, 3, 6);
        g.fillRect(px(jx + 0.5) - 3, lane === 'up' ? ay + 1 : ay + 4, 7, 1);
      };
      show('up', w.junction !== 'down');
      show('down', w.junction !== 'up');
      if (!w.inWave && Math.floor(t * 2) % 2) this.text(this.touch ? 'TAP' : 'CLICK', Math.max(22, px(lx)), py(ly) - 9, '#ffe066', 'center');
    }
    if (m.block) {
      const [bx, by] = m.block;
      if (w.blocked) g.drawImage(A.barrier, px(bx + 0.5) - 13, py(by + 1) - 20);
      else {
        g.strokeStyle = Math.floor(t * 2) % 2 ? 'rgba(255,224,102,0.9)' : 'rgba(255,224,102,0.3)';
        g.setLineDash([2, 2]);
        g.strokeRect(px(bx) + 2.5, py(by) + 2.5, T - 5, T - 5);
        g.setLineDash([]);
        if (this.sel && this.sel.i === -1) {
          g.strokeStyle = '#ffe066';
          g.strokeRect(px(bx) + 0.5, py(by) + 0.5, T - 1, T - 1);
        }
      }
    }
    // range preview
    const showRange = (x: number, y: number, r: number, col: string) => {
      g.fillStyle = col + '22';
      g.beginPath();
      g.arc(px(x), py(y), r * T, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = col + 'aa';
      g.setLineDash([3, 3]);
      g.stroke();
      g.setLineDash([]);
    };
    if (this.sel?.tower) {
      const tw = this.sel.tower;
      const it = this.items[this.touch ? this.pending : this.hoverItem];
      const k = it ? (it.info as Info & { vk?: VKey }).vk : undefined;
      const v = k ? V[k] : tw.v;
      showRange(tw.x, tw.y, v.range + tw.bonus, '#ffffff');
    } else if (this.sel && !this.sel.tower) {
      const it = this.items[this.touch ? this.pending : this.hoverItem];
      const k = it ? (it.info as Info & { vk?: VKey }).vk : undefined;
      if (k) showRange(this.sel.x + 0.5, this.sel.y + 0.5, V[k].range + (this.sel.kind === 'girder' ? 1 : 0), '#66c6b9');
    } else if (this.buildType && !this.touch && this.hy > HUD && this.hy < TRAY_Y) {
      const p = w.pads.find((p) => Math.hypot((p.x + 0.5) * T - this.hx, HUD + (p.y + 0.5) * T - this.hy) < this.hitR());
      if (p && !p.tower) showRange(p.x + 0.5, p.y + 0.5, V[TINFO[this.buildType].t1].range + (p.kind === 'girder' ? 1 : 0), '#66c6b9');
    }
    // sprites sorted by depth
    type D = { y: number; f: () => void };
    const ds: D[] = [];
    for (const tw of w.towers) ds.push({ y: tw.pad.y + 0.9, f: () => this.drawTower(tw) });
    for (const e of w.enemies) ds.push({ y: e.y + (e.flying ? 0.6 : 0), f: () => this.drawEnemy(e) });
    ds.push({ y: w.captain.y, f: () => this.drawCaptain() });
    const mg = m.merge;
    if (mg) ds.push({ y: mg[1] + 1.1, f: () => this.drawMergeGate(mg[0], mg[1], true) });
    ds.sort((a, b) => a.y - b.y);
    for (const d of ds) d.f();
    this.drawTowerAuras();
    this.drawShots();
    this.drawFx();
    // ability aim preview
    if (this.aiming && !this.touch && this.hy > HUD && this.hy < TRAY_Y) {
      const r = ABILITIES[this.aiming].r * T;
      g.strokeStyle = this.aiming === 'splash' ? '#8acdf2' : '#ffd85c';
      g.fillStyle = this.aiming === 'splash' ? 'rgba(138,205,242,0.15)' : 'rgba(255,216,92,0.15)';
      g.beginPath();
      g.arc(this.hx, this.hy - HUD, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();
    this.buildItems();
    this.drawItems();
    this.drawBossBar();
    this.drawHud();
    if (!this.touch) this.drawTray();
    this.drawInfo();
    this.drawBanner();
  }

  private drawAreas() {
    const g = this.g;
    const w = this.world!;
    const t = this.t;
    for (const a of w.areas) {
      const fade = Math.min(1, (a.dur - a.t) * 2, a.t * 6);
      const x = a.x * T,
        y = a.y * T;
      g.globalAlpha = fade;
      if (a.kind === 'puddle') {
        g.fillStyle = a.fluffy ? 'rgba(178,127,240,0.42)' : 'rgba(142,79,210,0.38)';
        g.beginPath();
        g.ellipse(x, y, a.r * T, a.r * T * 0.7, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(217,184,255,0.6)';
        const rr = ((t * 0.6 + a.x) % 1) * a.r * T;
        g.beginPath();
        g.ellipse(x, y, rr, rr * 0.7, 0, 0, Math.PI * 2);
        g.stroke();
        if (a.fluffy)
          for (let i = 0; i < 4; i++) {
            g.fillStyle = '#f58fb7';
            g.fillRect(Math.round(x + Math.cos(i * 1.7 + a.x) * a.r * T * 0.6), Math.round(y + Math.sin(i * 2.3) * a.r * T * 0.4), 2, 2);
          }
      } else if (a.kind === 'foam') {
        g.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 6; i++) {
          const ax = x + Math.cos(i * 1.1 + a.x * 3) * a.r * T * 0.7,
            ay = y + Math.sin(i * 1.9 + a.y) * a.r * T * 0.45;
          g.beginPath();
          g.arc(ax, ay, 3 + (i % 3), 0, Math.PI * 2);
          g.fill();
        }
      } else if (a.kind === 'mist') {
        for (let i = 0; i < 9; i++) {
          const an = i * 0.7 + t * 0.6;
          const d = (i / 9) * a.r * T;
          g.fillStyle = i % 2 ? 'rgba(111,210,122,0.22)' : 'rgba(180,242,184,0.22)';
          g.beginPath();
          g.arc(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.7, 9 + (i % 3) * 3, 0, Math.PI * 2);
          g.fill();
        }
      } else if (a.kind === 'storm') {
        g.fillStyle = 'rgba(255,242,122,0.08)';
        g.fillRect(x - a.r * T, y - a.r * T, a.r * 2 * T, a.r * 2 * T);
        g.strokeStyle = 'rgba(255,242,122,0.35)';
        g.strokeRect(x - a.r * T + 0.5, y - a.r * T + 0.5, a.r * 2 * T - 1, a.r * 2 * T - 1);
        for (let i = 0; i < 5; i++) {
          g.fillStyle = i % 2 ? '#3a4258' : '#252a3a';
          g.beginPath();
          g.arc(x - 24 + i * 12, y - a.r * T - 22 + Math.sin(t * 3 + i) * 2, 10, 0, Math.PI * 2);
          g.fill();
        }
      } else if (a.kind === 'slick') {
        g.fillStyle = 'rgba(157,139,37,0.5)';
        g.beginPath();
        g.ellipse(x, y, a.r * T, a.r * T * 0.6, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(240,224,140,0.6)';
        g.fillRect(Math.round(x - 6), Math.round(y - 3), 5, 2);
      }
      g.globalAlpha = 1;
    }
    // fog and fountain auras sit on the floor
    for (const tw of w.towers) {
      if (tw.v.key === 'soft3a' && tw.disabled <= 0) {
        const r = tw.v.area! * T;
        g.fillStyle = 'rgba(178,127,240,0.14)';
        g.beginPath();
        g.arc(tw.x * T, tw.y * T, r, 0, Math.PI * 2);
        g.fill();
      }
      if (tw.pad.kind === 'fountain') {
        g.strokeStyle = 'rgba(178,127,240,0.5)';
        g.setLineDash([2, 3]);
        g.beginPath();
        g.arc(tw.x * T, tw.y * T, 1.5 * T, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }

  private drawTowerAuras() {
    const g = this.g;
    const w = this.world!;
    const t = this.t;
    for (const tw of w.towers) {
      if (tw.disabled > 0) continue;
      if (tw.v.key === 'soft3a') {
        const r = tw.v.area! * T;
        for (let i = 0; i < 10; i++) {
          const a = i * 0.63 + t * 0.4;
          const d = ((i * 37) % 10) / 10;
          g.fillStyle = 'rgba(216,204,242,0.18)';
          g.beginPath();
          g.arc(tw.x * T + Math.cos(a) * r * d, tw.y * T + Math.sin(a) * r * d * 0.8, 8, 0, Math.PI * 2);
          g.fill();
        }
      } else if (tw.v.key === 'soft3b' && tw.cloudRoute) {
        const p = tw.cloudRoute.at(tw.cloudD);
        const x = p.x * T,
          y = p.y * T;
        g.fillStyle = 'rgba(179,160,220,0.16)';
        g.beginPath();
        g.arc(x, y, tw.v.area! * T, 0, Math.PI * 2);
        g.fill();
        for (const [dx, dy, r] of [
          [-10, -16, 9],
          [0, -20, 11],
          [11, -16, 9],
          [-4, -12, 8],
          [6, -12, 8],
        ]) {
          g.fillStyle = '#16131f';
          g.beginPath();
          g.arc(x + dx, y + dy + Math.sin(t * 2) * 2, r + 1, 0, Math.PI * 2);
          g.fill();
        }
        for (const [dx, dy, r] of [
          [-10, -16, 9],
          [0, -20, 11],
          [11, -16, 9],
          [-4, -12, 8],
          [6, -12, 8],
        ]) {
          g.fillStyle = dy < -15 ? '#f3eeff' : '#d8ccf2';
          g.beginPath();
          g.arc(x + dx, y + dy + Math.sin(t * 2) * 2, r, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#5f4a8a';
        g.fillRect(Math.round(x - 4), Math.round(y - 17 + Math.sin(t * 2) * 2), 2, 2);
        g.fillRect(Math.round(x + 3), Math.round(y - 17 + Math.sin(t * 2) * 2), 2, 2);
      } else if (tw.v.key === 'bleach3a' && tw.beam && !tw.beam.dead) {
        const e = tw.beam;
        const k = Math.min(1, tw.beamT / 3);
        const x0 = tw.x * T + tw.face * 10,
          y0 = tw.y * T - 10;
        const x1 = e.x * T,
          y1 = e.y * T - 6;
        g.strokeStyle = `rgba(245,143,183,${0.4 + k * 0.4})`;
        g.lineWidth = 2 + k * 3;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1 + k;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.lineWidth = 1;
        g.fillStyle = '#ffffff';
        g.fillRect(Math.round(x1 - 2), Math.round(y1 - 2), 4, 4);
      }
    }
  }

  private drawTower(tw: Tower) {
    const g = this.g;
    const A = this.art;
    const set = tw.face < 0 ? A.towersL : A.towers;
    const im = set[tw.v.key][tw.fire > 0 ? 1 : 0];
    const x = Math.round(tw.x * T - im.width / 2),
      y = Math.round((tw.pad.y + 1) * T - 3 - im.height);
    const pop = this.world!.t - tw.built < 0.2 ? 1 : 0;
    g.drawImage(im, x, y - pop);
    if (tw.disabled > 0) {
      g.globalAlpha = 0.55;
      g.fillStyle = '#16131f';
      g.fillRect(x + 2, y + 4, im.width - 4, im.height - 6);
      g.globalAlpha = 1;
      if (Math.floor(this.t * 3) % 2) this.text('!', tw.x * T, y - 6, '#ef4b4f', 'center');
    }
    // tier badge
    if (tw.v.tier >= 2) {
      const col = tw.v.tier === 3 ? '#ffe066' : '#c6cfdd';
      for (let i = 0; i < tw.v.tier - 1; i++) {
        g.fillStyle = INK;
        g.fillRect(Math.round(tw.x * T) - 7 + i * 6, (tw.pad.y + 1) * T - 4, 5, 4);
        g.fillStyle = col;
        g.fillRect(Math.round(tw.x * T) - 6 + i * 6, (tw.pad.y + 1) * T - 3, 3, 2);
      }
    }
    if (tw.v.tier === 2) {
      const info = TINFO[tw.type];
      const need = V[info.a].clean ?? 1;
      const k = Math.min(1, tw.clean / need);
      const bx = Math.round(tw.x * T) - 10,
        by = (tw.pad.y + 1) * T + 1;
      g.fillStyle = INK;
      g.fillRect(bx - 1, by - 1, 22, 4);
      g.fillStyle = '#2a3150';
      g.fillRect(bx, by, 20, 2);
      g.fillStyle = k >= 1 ? '#7dff8a' : '#66c6b9';
      g.fillRect(bx, by, Math.round(20 * k), 2);
    }
  }

  private drawEnemy(e: Enemy) {
    const g = this.g;
    const A = this.art;
    const set = A.enemies[enemyKey(e.type, e.elite, e.mini, e.id)];
    const f = Math.floor(e.anim * (e.boss ? 3 : 6)) % 2;
    const im = (e.face < 0 ? set.l : set.r)[f];
    const cx = e.x * T,
      cy = e.y * T;
    const lift = e.flying ? 12 + Math.sin(e.anim * 3) * 2 : 0;
    const hop = e.hop > 0 ? Math.sin((e.hop / 0.35) * Math.PI) * 8 : 0;
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.ellipse(cx, cy + 5, Math.max(4, im.width * 0.32), 3, 0, 0, Math.PI * 2);
    g.fill();
    const x = Math.round(cx - im.width / 2),
      y = Math.round(cy + 7 - im.height - lift - hop);
    if (e.slow > 0.01 && !e.flying) {
      g.fillStyle = 'rgba(178,127,240,0.5)';
      g.fillRect(Math.round(cx - 6), Math.round(cy + 4), 12, 2);
    }
    if (e.benched) g.globalAlpha = 0.6;
    g.drawImage(im, x, y);
    g.globalAlpha = 1;
    if (e.flash > 0) {
      g.globalAlpha = 0.6;
      g.globalCompositeOperation = 'lighter';
      g.drawImage(im, x, y);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
    const t = this.t;
    if (e.wet > 0) {
      g.fillStyle = '#8acdf2';
      for (let i = 0; i < 2; i++) g.fillRect(Math.round(x + 2 + ((i * 7 + e.id) % Math.max(1, im.width - 4))), Math.round(y + ((t * 20 + i * 9) % (im.height * 0.8))), 1, 2);
    }
    if (e.scorch > 0 && Math.floor(t * 10 + e.id) % 2) {
      g.fillStyle = '#ffa431';
      g.fillRect(Math.round(cx - 3 + ((e.id * 3) % 6)), y + 2, 2, 2);
    }
    if (e.bleach > 0) {
      g.fillStyle = '#ffffff';
      if (Math.floor(t * 6 + e.id) % 3 === 0) g.fillRect(Math.round(x + im.width - 3), y + 1, 2, 2);
    }
    if (e.stun > 0 || e.root > 0) {
      g.fillStyle = e.root > 0 ? '#f58fb7' : '#ffe066';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        g.fillRect(Math.round(cx + Math.cos(a) * 6), Math.round(y - 2 + Math.sin(a) * 2), 2, 2);
      }
    }
    if (e.shield > 0) {
      g.strokeStyle = 'rgba(217,184,255,0.85)';
      g.beginPath();
      g.arc(cx, y + im.height / 2, Math.max(im.width, im.height) / 2 + 2, 0, Math.PI * 2);
      g.stroke();
    }
    if (e.queen && !e.benched) g.drawImage(A.crown, Math.round(cx - 8), y - 9);
    if (!e.boss && e.hp < e.maxHp && e.type !== 'sock') {
      const bw = Math.max(10, Math.round(e.r * 30));
      g.fillStyle = INK;
      g.fillRect(Math.round(cx - bw / 2) - 1, y - 4, bw + 2, 4);
      g.fillStyle = '#6c1320';
      g.fillRect(Math.round(cx - bw / 2), y - 3, bw, 2);
      g.fillStyle = e.shield > 0 ? '#d9b8ff' : '#7dff8a';
      g.fillRect(Math.round(cx - bw / 2), y - 3, Math.max(0, Math.round((bw * e.hp) / e.maxHp)), 2);
    }
  }

  private drawCaptain() {
    const g = this.g;
    const c = this.world!.captain;
    const H = this.art.hero;
    let im: HTMLCanvasElement;
    const moving = Math.hypot(c.tx - c.x, c.ty - c.y) > 0.05;
    if (c.spin > 0) {
      const dirs = ['down', 'right', 'up', 'left'] as const;
      im = H.attack[dirs[Math.floor(c.spin * 20) % 4]];
    } else if (c.cast > 0) im = H.attack[c.face < 0 ? 'left' : 'right'];
    else if (moving) im = H.walk[c.face < 0 ? 'left' : 'right'][Math.floor(c.anim * 8) % 4];
    else im = H.idle.down[Math.floor(c.anim * 1.5) % 2];
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(c.x * T, c.y * T + 6, 8, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.drawImage(im, Math.round(c.x * T - 16), Math.round(c.y * T + 8 - 32));
  }

  private drawShots() {
    const g = this.g;
    const w = this.world!;
    for (const s of w.shots) {
      const x = s.x * T,
        y = s.y * T;
      if (s.kind === 'bolt') {
        g.fillStyle = '#16131f';
        g.fillRect(Math.round(x - 2), Math.round(y - 2), 5, 5);
        g.fillStyle = s.col;
        g.fillRect(Math.round(x - 1), Math.round(y - 1), 3, 3);
        g.fillStyle = '#ffffff';
        g.fillRect(Math.round(x - 1), Math.round(y - 1), 1, 1);
      } else if (s.kind === 'drop') {
        g.fillStyle = s.col;
        g.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 3);
      } else {
        const k = Math.min(1, s.t / s.dur);
        const h = Math.sin(k * Math.PI) * (s.kind === 'pod' ? 2 : 1.2) * T;
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath();
        g.ellipse(x, y + 4, 4, 2, 0, 0, Math.PI * 2);
        g.fill();
        if (s.kind === 'pod') g.drawImage(this.art.pod, Math.round(x - 6), Math.round(y - h - 6));
        else {
          g.fillStyle = '#16131f';
          g.beginPath();
          g.arc(x, y - h, 4, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = s.col;
          g.beginPath();
          g.arc(x, y - h, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }

  private drawFx() {
    const g = this.g;
    const w = this.world!;
    for (const f of w.fx) {
      const k = f.t / f.dur;
      const x = f.x * T,
        y = f.y * T;
      switch (f.k) {
        case 'p':
          g.fillStyle = f.col;
          g.globalAlpha = 1 - k * 0.6;
          g.fillRect(Math.round(x), Math.round(y), f.size ?? 1, f.size ?? 1);
          g.globalAlpha = 1;
          break;
        case 'jet': {
          g.globalAlpha = 1 - k;
          g.strokeStyle = f.col;
          g.lineWidth = f.w ?? 2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(f.x1! * T, f.y1! * T);
          g.stroke();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 1;
          g.stroke();
          g.globalAlpha = 1;
          for (let i = 0; i < 3; i++) {
            const q = Math.random();
            g.fillStyle = '#d6f1ff';
            g.fillRect(Math.round(x + (f.x1! * T - x) * q + (Math.random() - 0.5) * 4), Math.round(y + (f.y1! * T - y) * q + (Math.random() - 0.5) * 4), 1, 1);
          }
          break;
        }
        case 'bolt': {
          g.globalAlpha = 1 - k * 0.5;
          g.strokeStyle = f.col;
          g.lineWidth = 2;
          g.beginPath();
          f.pts!.forEach((p, i) => (i ? g.lineTo(p.x * T, p.y * T) : g.moveTo(p.x * T, p.y * T)));
          g.stroke();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 1;
          g.stroke();
          g.globalAlpha = 1;
          break;
        }
        case 'cone': {
          g.globalAlpha = (1 - k) * 0.55;
          g.fillStyle = f.col;
          g.beginPath();
          g.moveTo(x, y);
          g.arc(x, y, f.r! * T * (0.5 + k * 0.5), f.ang! - f.spread!, f.ang! + f.spread!);
          g.closePath();
          g.fill();
          g.globalAlpha = 1;
          for (let i = 0; i < 4; i++) {
            const a = f.ang! + (Math.random() - 0.5) * f.spread! * 2;
            const d = f.r! * T * k * Math.random();
            g.fillStyle = '#ffffff';
            g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 2, 2);
          }
          break;
        }
        case 'ring':
        case 'slam': {
          g.globalAlpha = 1 - k;
          g.strokeStyle = f.col;
          g.lineWidth = f.w ?? 2;
          g.beginPath();
          if (f.k === 'slam') g.ellipse(x, y, f.r! * T * (0.4 + k * 0.6), f.r! * T * 0.6 * (0.4 + k * 0.6), 0, 0, Math.PI * 2);
          else g.arc(x, y, f.r! * T * (0.3 + k * 0.7), 0, Math.PI * 2);
          g.stroke();
          g.lineWidth = 1;
          g.globalAlpha = 1;
          break;
        }
        case 'pop':
          g.globalAlpha = 1 - k;
          g.strokeStyle = f.col;
          g.beginPath();
          g.arc(x, y - 4, (f.size ?? 0.3) * T * (0.5 + k), 0, Math.PI * 2);
          g.stroke();
          g.globalAlpha = 1;
          break;
        case 'flash':
          g.globalAlpha = (1 - k) * 0.7;
          g.fillStyle = f.col;
          g.beginPath();
          g.arc(x, y, f.r! * T, 0, Math.PI * 2);
          g.fill();
          g.globalAlpha = 1;
          break;
        case 'text':
          g.globalAlpha = Math.min(1, (1 - k) * 3);
          this.text(f.s!, x, y - 4, f.col, 'center');
          g.globalAlpha = 1;
          break;
      }
    }
  }

  // ---------------------------------------------------------------- radial menu
  private towerInfo(k: VKey, tw: Tower | null, prefix = ''): Info & { vk: VKey } {
    const v = V[k];
    const rate = v.rate ? `${Math.round(v.rate * 10) / 10}/s` : 'CONST';
    const lines = [`RANGE ${v.range}${tw?.bonus ? '+1' : ''}  ${v.dmg ? `DMG ${v.dmg}` : 'NO DMG'}  ${v.rate ? 'RATE ' + rate : ''}`.trim(), v.desc];
    return { title: prefix + v.name, col: TINFO[v.type].color, lines, vk: k };
  }

  private reqText(v: Variant, tw: Tower) {
    if (v.clean) return `CLEAN COUNT ${Math.min(tw.clean, v.clean)}/${v.clean} ${TINFO[v.type].cleanWhat.toUpperCase()}`;
    if (v.token) return `${TOKENS[v.token].name} from ${TOKENS[v.token].from}`.toUpperCase();
    return '';
  }

  private buildItems() {
    this.items = [];
    const w = this.world!;
    const p = this.sel;
    if (!p || this.mode !== 'play') return;
    const ir = this.itemR();
    let cx = (p.x + 0.5) * T,
      cy = HUD + (p.y + 0.5) * T;
    const list: Omit<RItem, 'x' | 'y'>[] = [];
    if (p.i === -1) {
      list.push({
        icon: this.art.barrier,
        label: '100',
        labelCol: w.suds >= 100 ? '#ffe066' : '#ef4b4f',
        ok: w.suds >= 100,
        act: () => w.blockShortcut(),
        info: { title: 'BLOCK FOUNTAIN SHORTCUT', col: '#ffe066', lines: ['Forces every shopper down the long hall.', 'Permanent for this run.'], foot: w.suds >= 100 ? 'COST 100 SUDS' : 'NEED 100 SUDS' },
      });
    } else if (p.kind === 'table') {
      list.push({
        icon: this.art.pads.pad,
        label: '40',
        labelCol: w.suds >= 40 ? '#ffe066' : '#ef4b4f',
        ok: w.suds >= 40,
        act: () => w.foldTable(p),
        info: { title: 'FOLD THE TABLE', col: '#ddb071', lines: ['Fold it away and swap in a tower pad.'], foot: w.suds >= 40 ? 'COST 40 SUDS' : 'NEED 40 SUDS' },
      });
    } else if (!p.tower) {
      TYPES.forEach((type) => {
        const info = TINFO[type];
        const v = V[info.t1];
        const open = this.towerOpen(type);
        const afford = w.suds >= v.cost;
        const ti = this.towerInfo(info.t1, null);
        list.push({
          icon: open ? this.art.icons[info.t1] : this.art.lock,
          label: open ? String(v.cost) : 'LOCK',
          labelCol: !open ? '#5d6b9a' : afford ? '#ffe066' : '#ef4b4f',
          ok: open && afford && p.splat <= 0,
          act: () => this.tryBuild(p, type),
          info: { ...ti, foot: !open ? `LOCKED: ${info.unlock.toUpperCase()}` : p.splat > 0 ? 'PAD SPLATTED!' : afford ? `BUILD FOR ${v.cost} SUDS` : `NEED ${v.cost} SUDS`, footCol: open && afford ? '#7dff8a' : '#ff9fc4' },
        });
      });
    } else {
      const tw = p.tower;
      for (const o of w.upgradeOptions(tw)) {
        const v = V[o.k];
        const ti = this.towerInfo(o.k, tw, v.tier === 3 ? `T3${v.branch} ` : 'T2 ');
        const req = this.reqText(v, tw);
        if (req) ti.lines.push(req);
        list.push({
          icon: this.art.icons[o.k],
          label: '+' + v.cost,
          labelCol: o.ok ? '#ffe066' : '#ef4b4f',
          ok: o.ok,
          act: () => w.upgrade(tw, o.k),
          info: { ...ti, foot: o.ok ? `UPGRADE FOR ${v.cost} SUDS` : o.why, footCol: o.ok ? '#7dff8a' : '#ff9fc4' },
        });
      }
      const val = sellValue(tw.spent);
      list.push({
        icon: this.art.suds,
        label: '$' + val,
        labelCol: '#7dff8a',
        ok: true,
        act: () => {
          w.sell(tw);
          return true;
        },
        info: {
          title: `SELL ${tw.v.name}`,
          col: '#7dff8a',
          lines: [`Refund ${val} Suds (70%).`, `Clean Count ${tw.clean} (${TINFO[tw.type].cleanWhat}).`],
          foot: 'SELL',
          footCol: '#7dff8a',
        },
      });
    }
    const n = list.length;
    const R = Math.max(n >= 4 ? 32 : 26, n > 1 ? (ir * 2 + 3) / (2 * Math.sin(Math.PI / Math.max(n, 3))) : 0, ir * 1.6);
    cx = Math.max(R + ir + 2, Math.min(W - R - ir - 2, cx));
    cy = Math.max(HUD + R + ir + 2, Math.min(HUD + BOARD_H - R - ir - 2, cy));
    const start = n === 1 ? -Math.PI / 2 : n === 2 ? -Math.PI * 0.75 : -Math.PI / 2;
    const span = n === 2 ? Math.PI / 2 : (Math.PI * 2) / n;
    list.forEach((it, i) => {
      const a = n === 1 ? start : start + i * span;
      const x = n === 1 ? cx : cx + Math.cos(a) * R,
        y = n === 1 ? cy - R : cy + Math.sin(a) * R;
      this.items.push({ ...it, x, y });
    });
  }

  private drawItems() {
    const g = this.g;
    const ir = this.itemR();
    const focus = this.touch ? this.pending : this.hoverItem;
    this.items.forEach((it, i) => {
      const f = i === focus;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(it.x, it.y, ir + 1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = f ? '#ffe066' : it.ok ? '#3d66d1' : '#4b4f5b';
      g.beginPath();
      g.arc(it.x, it.y, ir, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = it.ok ? '#132463' : '#1d212b';
      g.beginPath();
      g.arc(it.x, it.y, ir - 2, 0, Math.PI * 2);
      g.fill();
      if (it.icon) {
        const s = Math.min(1.5, ((ir - 2) * 1.6) / Math.max(it.icon.width, it.icon.height));
        const iw = Math.round(it.icon.width * s),
          ih = Math.round(it.icon.height * s);
        g.globalAlpha = it.ok ? 1 : 0.55;
        g.drawImage(it.icon, Math.round(it.x - iw / 2), Math.round(it.y - ih / 2 - 2), iw, ih);
        g.globalAlpha = 1;
      }
      const lw = it.label.length * 8 + 4;
      g.fillStyle = 'rgba(11,16,32,0.9)';
      g.fillRect(Math.round(it.x - lw / 2), Math.round(it.y + ir - 7), lw, 10);
      this.text(it.label, it.x, it.y + ir - 6, it.labelCol, 'center');
      if (f && this.touch) this.text(it.ok ? 'TAP AGAIN' : 'LOCKED', it.x, it.y - ir - 10, it.ok ? '#ffffff' : '#ff9fc4', 'center');
    });
  }

  private drawInfo() {
    const g = this.g;
    if (!this.sel || this.mode !== 'play') return;
    const focus = this.touch ? this.pending : this.hoverItem;
    let info: Info | null = focus >= 0 ? this.items[focus]?.info ?? null : null;
    if (!info && this.sel.tower) {
      const tw = this.sel.tower;
      info = this.towerInfo(tw.v.key, tw, tw.v.tier === 3 ? `T3${tw.v.branch} ` : `T${tw.v.tier} `);
      info.lines.push(`CLEAN COUNT ${tw.clean}  SPENT ${tw.spent}${tw.disabled > 0 ? '  DISABLED!' : ''}`);
    }
    if (!info) return;
    const lines = info.lines.slice(0, 3);
    const h = 18 + lines.length * 10 + (info.foot ? 10 : 0);
    const top = this.sel.y >= ROWS / 2;
    const y = top ? HUD + 2 : HUD + BOARD_H - h - 2;
    const wpx = Math.min(W - 8, Math.max(...[info.title, ...lines, info.foot ?? ''].map((s) => s.length * 8)) + 16);
    const x = Math.round(W / 2 - wpx / 2);
    frame(g, x, y, wpx, h, 'rgba(11,16,40,0.94)', info.col);
    this.text(info.title, x + 8, y + 5, info.col);
    lines.forEach((l, i) => this.text(l, x + 8, y + 16 + i * 10, '#dfe8ff'));
    if (info.foot) this.text(info.foot, x + 8, y + 16 + lines.length * 10, info.footCol ?? '#ffe066');
  }

  // ---------------------------------------------------------------- hud, tray, banners
  private drawHud() {
    const g = this.g;
    const w = this.world!;
    const A = this.art;
    const grad = g.createLinearGradient(0, 0, 0, HUD);
    grad.addColorStop(0, '#132463');
    grad.addColorStop(1, '#0b1438');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, HUD);
    g.fillStyle = INK;
    g.fillRect(0, HUD - 1, W, 1);
    g.fillStyle = '#3d66d1';
    g.fillRect(0, HUD - 2, W, 1);
    const wave = this.endless ? `WAVE ${w.wave}` : `WAVE ${w.wave}/20`;
    this.text(wave, 6, 6, '#ffffff');
    const x1 = 108;
    g.drawImage(A.suds, x1, 4);
    this.text(fmt(w.suds), x1 + 15, 6, '#ffe066');
    const x2 = 178;
    g.drawImage(A.heart, x2, 6);
    this.text(fmt(w.lives), x2 + 12, 6, w.lives <= 5 && Math.floor(this.t * 3) % 2 ? '#ef4b4f' : '#ffffff');
    let x3 = 222;
    const tag = (s: string, col: string) => {
      this.text(s, x3, 6, col);
      x3 += s.length * 8 + 8;
    };
    if (w.weather) tag(w.weather === 'rain' ? 'RAIN' : 'SUN', w.weather === 'rain' ? '#8acdf2' : '#ffd85c');
    if (w.def?.flash && w.inWave) tag('SALE', '#ff9fc4');
    for (const m of w.mutators) tag(m === 'hot' ? 'HOT' : m === 'heavy' ? 'SOIL' : 'PRESS', '#ffa431');
    if (MAPS[this.mapIdx].junction) tag(w.junction === 'split' ? 'ALT' : w.junction === 'up' ? 'UP' : 'DOWN', '#ffe066');
    if (this.speed > 1) this.text(`${this.speed}X`, W - (this.touch ? 8 : 76), 6, '#7dff8a', 'right');
    if (!this.touch) {
      this.text('II', W - 54, 6, '#c9d3ef', 'center');
      this.text(sound.muted ? 'OFF' : 'SND', W - 18, 6, sound.muted ? '#5d6b9a' : '#c9d3ef', 'center');
    }
  }

  private drawTray() {
    const g = this.g;
    const w = this.world!;
    const A = this.art;
    const y = TRAY_Y;
    g.fillStyle = '#0b1230';
    g.fillRect(0, y, W, TRAY);
    g.fillStyle = '#3d66d1';
    g.fillRect(0, y, W, 1);
    g.fillStyle = INK;
    g.fillRect(0, y + 1, W, 1);
    TYPES.forEach((type, i) => {
      const sx = 6 + i * 46;
      const open = this.towerOpen(type);
      const v = V[TINFO[type].t1];
      const sel = this.buildType === type;
      const hov = !this.touch && this.hx >= sx && this.hx < sx + 42 && this.hy >= y;
      frame(g, sx, y + 4, 42, 38, sel ? '#2848ad' : '#132463', sel ? '#ffe066' : hov ? '#9fc2ff' : '#3d66d1');
      const im = A.icons[v.key];
      g.globalAlpha = open ? 1 : 0.3;
      g.drawImage(im, sx + 21 - 12, y + 6, 24, 27);
      g.globalAlpha = 1;
      if (!open) g.drawImage(A.lock, sx + 15, y + 12);
      this.text(String(i + 1), sx + 5, y + 7, '#9fc2ff');
      g.fillStyle = 'rgba(7,10,26,0.85)';
      g.fillRect(sx + 4, y + 31, 34, 9);
      this.text(String(v.cost), sx + 21, y + 32, open ? (w.suds >= v.cost ? '#ffe066' : '#ef4b4f') : '#5d6b9a', 'center');
    });
    const cy = y + 23;
    (['splash', 'pod'] as Ability[]).forEach((a, i) => {
      const cx = 262 + i * 42;
      const k = w.cd[a] / ABILITIES[a].cd;
      g.fillStyle = INK;
      g.beginPath();
      g.arc(cx, cy, 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = this.aiming === a ? '#ffe066' : k > 0 ? '#2a3150' : '#3ea39b';
      g.beginPath();
      g.arc(cx, cy, 17, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#132463';
      g.beginPath();
      g.arc(cx, cy, 15, 0, Math.PI * 2);
      g.fill();
      const im = A.ability[a];
      g.drawImage(im, cx - im.width / 2, cy - im.height / 2);
      if (k > 0) {
        g.fillStyle = 'rgba(7,10,26,0.7)';
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
        g.closePath();
        g.fill();
        this.text(String(Math.ceil(w.cd[a])), cx, cy - 4, '#ffffff', 'center');
      }
      this.text(i ? 'W' : 'Q', cx + 13, y + 34, '#ffe066');
    });
    const done = w.wave >= w.maxWave;
    const label = !w.inWave ? (done ? 'DONE' : 'NEXT WAVE') : this.speed > 1 ? 'SPEED 2X' : 'SPEED 1X';
    const pulse = !w.inWave && !done && Math.floor(this.t * 2) % 2;
    frame(g, 330, y + 6, 90, 34, !w.inWave ? (pulse ? '#1b5f60' : '#124245') : '#132463', !w.inWave ? '#66c6b9' : '#3d66d1');
    this.text(label, 375, y + 13, '#ffffff', 'center');
    this.text('SPACE', 375, y + 25, '#9fc2ff', 'center');
    frame(g, 426, y + 6, 48, 34, '#132463', '#3d66d1');
    this.text('II', 450, y + 13, '#ffffff', 'center');
    this.text('ESC', 450, y + 25, '#9fc2ff', 'center');
  }

  private drawBossBar() {
    const g = this.g;
    const w = this.world!;
    const bosses = w.bosses();
    if (!bosses.length) return;
    const queen = bosses.filter((e) => e.queen);
    let name: string, hp: number, max: number;
    if (queen.length) {
      name = 'STAIN QUEEN';
      hp = queen.reduce((s, e) => s + Math.max(0, e.hp), 0);
      max = queen.reduce((s, e) => s + e.maxHp, 0);
      const done = 3 - queen.length;
      max += done * 0;
    } else {
      const b = bosses.sort((a, c) => c.maxHp - a.maxHp)[0];
      name = (b.mini ? 'MINI ' : '') + ENEMIES[b.type].name;
      hp = Math.max(0, b.hp);
      max = b.maxHp;
    }
    const bw = 200,
      x = W / 2 - bw / 2,
      y = HUD + 3;
    frame(g, x - 4, y, bw + 8, 18, 'rgba(11,16,40,0.9)', '#ef4b4f');
    this.text(name, W / 2, y + 3, '#ffffff', 'center');
    g.fillStyle = '#3d0a10';
    g.fillRect(x, y + 12, bw, 3);
    g.fillStyle = '#ef4b4f';
    g.fillRect(x, y + 12, Math.round((bw * hp) / max), 3);
  }

  private drawBanner() {
    const b = this.banners[0];
    if (!b || this.mode !== 'play') return;
    const g = this.g;
    const k = b.t / b.dur;
    const a = Math.min(1, b.t * 5, (1 - k) * 5);
    g.globalAlpha = a;
    const wpx = Math.max(b.text.length * 16, b.sub.length * 8) + 24;
    const y = HUD + 70;
    frame(g, W / 2 - wpx / 2, y, wpx, b.sub ? 40 : 28, 'rgba(11,16,40,0.92)', b.col);
    this.text(b.text, W / 2, y + 6, b.col, 'center', 16);
    if (b.sub) this.text(b.sub, W / 2, y + 26, '#dfe8ff', 'center');
    g.globalAlpha = 1;
    if (!this.world!.inWave && this.world!.wave === 0 && this.banners.length === 1 && Math.floor(this.t * 2) % 2) {
      /* first banner blink handled by text */
    }
  }

  // ---------------------------------------------------------------- overlays
  private overlayBtns(items: [string, () => void][], y0: number) {
    const bh = this.btnH();
    this.btns = items.map(([label, act], i) => ({ x: W / 2 - 90, y: y0 + i * (bh + 4), w: 180, h: bh, label, act }));
    this.drawBtns();
  }

  private dim() {
    const g = this.g;
    g.fillStyle = 'rgba(5,8,25,0.72)';
    g.fillRect(0, 0, W, this.H);
  }

  private drawPause() {
    this.dim();
    this.text('PAUSED', W / 2, 30, '#ffe066', 'center', 16);
    const w = this.world!;
    this.text(`${MAPS[this.mapIdx].name}  WAVE ${w.wave}`, W / 2, 54, '#9fc2ff', 'center');
    this.overlayBtns(
      [
        ['RESUME', () => this.resume()],
        ['RESTART BOARD', () => this.startMap(this.mapIdx, this.endless)],
        [sound.muted ? 'SOUND: OFF' : 'SOUND: ON', () => this.toggleMute()],
        ['BOARD SELECT', () => this.openMaps(this.endless)],
        ['TITLE SCREEN', () => this.goTitle()],
      ],
      72,
    );
  }

  private drawWin() {
    this.dim();
    const g = this.g;
    this.text('BOARD CLEAN!', W / 2, 18, '#ffe066', 'center', 16);
    const w = this.world!;
    this.text(`${MAPS[this.mapIdx].name}  ALL 20 WAVES`, W / 2, 40, '#dfe8ff', 'center');
    this.text(`LIVES ${w.lives}/20   CLEANED ${w.kills}`, W / 2, 52, '#9fc2ff', 'center');
    const hero = scaled(this.art.hero.victory, 2);
    g.drawImage(hero, W / 2 - hero.width / 2, 62 + Math.round(Math.sin(this.t * 3) * 2));
    this.winLines.forEach((l, i) => this.text(l, W / 2, 132 + i * 11, '#7dff8a', 'center'));
    const y0 = Math.max(132 + this.winLines.length * 11 + 6, 150);
    const items: [string, () => void][] = [];
    if (this.mapIdx < 3) items.push([`NEXT: ${MAPS[this.mapIdx + 1].short}`, () => this.startMap(this.mapIdx + 1)]);
    else items.push(['ENDLESS MODE', () => this.openMaps(true)]);
    items.push(['BOARD SELECT', () => this.openMaps(false)], ['TITLE SCREEN', () => this.goTitle()]);
    this.overlayBtns(items, Math.min(y0, this.H - items.length * (this.btnH() + 4) - 4));
  }

  private drawLose() {
    this.dim();
    const g = this.g;
    const w = this.world!;
    this.text(this.endless ? 'OVERLOAD!' : 'LAUNDRY PILED UP', W / 2, 24, '#ef4b4f', 'center', 16);
    this.text(this.endless ? `Survived ${Math.max(0, w.wave - 1)} waves on ${MAPS[this.mapIdx].short}` : `Reached wave ${w.wave} of 20`, W / 2, 48, '#dfe8ff', 'center');
    if (this.endless) this.text(`BEST: WAVE ${this.save.best[this.mapIdx]}`, W / 2, 60, '#ffe066', 'center');
    const hero = scaled(this.art.hero.hit, 2);
    g.drawImage(hero, W / 2 - hero.width / 2, 70);
    this.overlayBtns(
      [
        ['TRY AGAIN', () => this.startMap(this.mapIdx, this.endless)],
        ['BOARD SELECT', () => this.openMaps(this.endless)],
        ['TITLE SCREEN', () => this.goTitle()],
      ],
      Math.min(146, this.H - 3 * (this.btnH() + 4) - 4),
    );
  }
}
