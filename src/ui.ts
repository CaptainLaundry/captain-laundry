import { ALL_ITEMS, EVOLUTIONS, EvoDef, RUN_LENGTH, STAGES, StageDef, maxLevel, upgradeText } from './data';
import type { Choice, Game, RunResult } from './game';
import { sound } from './audio';
import { SpriteLib, canvas } from './sprites';

const urlCache = new Map<HTMLCanvasElement, string>();
function url(c: HTMLCanvasElement): string {
  let u = urlCache.get(c);
  if (!u) {
    u = c.toDataURL();
    urlCache.set(c, u);
  }
  return u;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

function img(c: HTMLCanvasElement, cls = 'px'): HTMLImageElement {
  const i = h('img', cls);
  i.src = url(c);
  i.alt = '';
  i.draggable = false;
  return i;
}

export const fmtTime = (t: number) => {
  const s = Math.floor(t);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

interface Best {
  time: number;
  kills: number;
  won: boolean;
}
function getBest(id: string): Best | null {
  try {
    return JSON.parse(localStorage.getItem('cl-best-' + id) || 'null');
  } catch {
    return null;
  }
}
function saveBest(r: RunResult): boolean {
  const b = getBest(r.stage.id);
  const better = !b || (r.won && !b.won) || (r.won === b.won && (r.time > b.time || (r.time === b.time && r.kills > b.kills)));
  if (better) localStorage.setItem('cl-best-' + r.stage.id, JSON.stringify({ time: r.time, kills: r.kills, won: r.won }));
  return better;
}

export interface UIHandlers {
  start(stage: StageDef): void;
  resume(): void;
  restart(): void;
  quit(): void;
  pause(): void;
}

export class UI {
  root: HTMLElement;
  hud: HTMLElement;
  screen: HTMLElement | null = null;
  keyHandler: ((code: string) => boolean) | null = null;
  lastStage: StageDef = STAGES[0];
  muteBtns: HTMLButtonElement[] = [];

  constructor(
    private lib: SpriteLib,
    private game: Game,
    private on: UIHandlers,
  ) {
    this.root = document.getElementById('ui')!;
    this.hud = h('div', 'hud-buttons');
    const pause = h('button', 'icon-btn', '<span class="pause-ico"></span>');
    pause.setAttribute('aria-label', 'Pause');
    pause.addEventListener('click', () => this.on.pause());
    this.hud.append(pause, this.muteButton('icon-btn'));
    this.root.append(this.hud);
    this.setHud(false);
  }

  muteButton(cls = 'btn small'): HTMLButtonElement {
    const b = h('button', cls);
    b.setAttribute('aria-label', 'Toggle sound');
    const sync = () => {
      b.innerHTML = cls.includes('icon-btn') ? (sound.muted ? '<span class="snd off"></span>' : '<span class="snd"></span>') : sound.muted ? 'SOUND: OFF' : 'SOUND: ON';
    };
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.unlock();
      sound.setMuted(!sound.muted);
      this.muteBtns.forEach((m) => m.dispatchEvent(new Event('sync')));
    });
    b.addEventListener('sync', sync);
    sync();
    this.muteBtns.push(b);
    return b;
  }

  setHud(v: boolean) {
    this.hud.style.display = v ? 'flex' : 'none';
  }

  private open(el: HTMLElement) {
    this.close();
    this.screen = el;
    this.root.append(el);
    requestAnimationFrame(() => el.classList.add('show'));
  }

  close() {
    if (this.screen) {
      this.muteBtns = this.muteBtns.filter((b) => !this.screen!.contains(b));
      this.screen.remove();
    }
    this.screen = null;
    this.keyHandler = null;
  }

  /** Arrow/Enter navigation across the buttons of the current screen. */
  private navKeys(el: HTMLElement, extra?: (code: string) => boolean) {
    this.keyHandler = (code) => {
      if (extra && extra(code)) return true;
      const btns = Array.from(el.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
      if (!btns.length) return false;
      const i = btns.indexOf(document.activeElement as HTMLButtonElement);
      if (['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD', 'Tab'].includes(code)) {
        btns[(i + 1 + btns.length) % btns.length].focus();
        return true;
      }
      if (['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'].includes(code)) {
        btns[(i - 1 + btns.length * 2) % btns.length].focus();
        return true;
      }
      if (code === 'Enter' || code === 'Space') {
        (i >= 0 ? btns[i] : btns[0]).click();
        return true;
      }
      return false;
    };
  }

  // ---------------------------------------------------------------- title
  showTitle() {
    this.setHud(false);
    const el = h('div', 'overlay title-screen');
    const box = h('div', 'title-box');
    const logo = h('h1', 'logo', '<span>CAPTAIN</span><span>LAUNDRY</span>');
    const hero = img(this.lib.hero[0].img, 'px hero-big');
    const tag = h('p', 'tagline', 'Survive the laundry apocalypse!');
    const play = h('button', 'btn big primary', 'PLAY');
    play.addEventListener('click', () => {
      sound.play('select');
      this.showSelect();
    });
    const evo = h('button', 'btn', 'EVOLUTIONS');
    evo.addEventListener('click', () => this.showEvolutions(() => this.showTitle()));
    const quest = h('button', 'btn', 'QUEST MODE');
    quest.title = 'Captain Laundry: Lint Storm, a top-down adventure';
    quest.addEventListener('click', () => {
      sound.play('select');
      location.href = './quest/';
    });
    const tower = h('button', 'btn', 'TOWER MODE');
    tower.title = 'Captain Laundry: Tower of Suds, a climbing platformer';
    tower.addEventListener('click', () => {
      sound.play('select');
      location.href = './tower/';
    });
    const run = h('button', 'btn', 'SUDS RUN');
    run.title = 'Captain Laundry: Suds Run, a side-scrolling platformer';
    run.addEventListener('click', () => {
      sound.play('select');
      location.href = './suds-run/';
    });
    const spin = h('button', 'btn', 'SPIN CYCLE');
    spin.title = 'Captain Laundry: Spin Cycle, a retro first-person blaster';
    spin.addEventListener('click', () => {
      sound.play('select');
      location.href = './spin-cycle/';
    });
    const wash = h('button', 'btn', 'WASH DEFENSE');
    wash.title = 'Captain Laundry: Wash Defense, a tower defense game';
    wash.addEventListener('click', () => {
      sound.play('select');
      location.href = './wash-defense/';
    });
    const kart = h('button', 'btn', 'SUDS KART');
    kart.title = 'Captain Laundry: Suds Kart, an arcade kart racer';
    kart.addEventListener('click', () => {
      sound.play('select');
      location.href = './suds-kart/';
    });
    const fold = h('button', 'btn', 'FOLD RUSH');
    fold.title = 'Captain Laundry: Fold Rush, a Tapper-style folding arcade game';
    fold.addEventListener('click', () => {
      sound.play('select');
      location.href = './fold-rush/';
    });
    const stack = h('button', 'btn', 'FOLD STACK');
    stack.title = 'Captain Laundry: Fold Stack, a falling-laundry block puzzle';
    stack.addEventListener('click', () => {
      sound.play('select');
      location.href = './fold-stack/';
    });
    const mat = h('button', 'btn', 'LAUNDROMAT');
    mat.title = "Captain Laundry's Laundromat, a laundry time-management game";
    mat.addEventListener('click', () => {
      sound.play('select');
      location.href = './laundromat/';
    });
    const sock = h('button', 'btn', 'SOCK MATCH');
    sock.title = 'Captain Laundry: Sock Match, a sock-pairing puzzle';
    sock.addEventListener('click', () => {
      sound.play('select');
      location.href = './sock-match/';
    });
    const squad = h('button', 'btn', 'SUDS SQUADRON');
    squad.title = 'Captain Laundry: Suds Squadron, a vertical-scrolling arcade shooter';
    squad.addEventListener('click', () => {
      sound.play('select');
      location.href = './suds-squadron/';
    });
    const empire = h('button', 'btn', 'SUDS EMPIRE');
    empire.title = 'Captain Laundry: Suds Empire, a property board game for 2-4 players';
    empire.addEventListener('click', () => {
      sound.play('select');
      location.href = './suds-empire/';
    });
    const flip = h('button', 'btn', 'SUDS FLIP');
    flip.title = 'Captain Laundry: Suds Flip, Captain Laundry vs. Ironing Girl Othello';
    flip.addEventListener('click', () => {
      sound.play('select');
      location.href = './suds-flip/';
    });
    const cats = h('button', 'btn', 'PERCY & SCHMOE');
    cats.title = 'Percy & Schmoe: The Great Laundromat Escape, a puzzle platformer starring Percy and Schmoe';
    cats.addEventListener('click', () => {
      sound.play('select');
      location.href = './percy-schmoe/';
    });
    const row = h('div', 'row');
    row.append(evo, quest, tower, run, spin, wash, kart, fold, stack, mat, sock, squad, empire, flip, cats, this.muteButton());
    const how = h(
      'p',
      'how',
      `Move with <b>WASD / arrows</b> or <b>drag anywhere</b>. Weapons fire on their own.<br>Grab soap bubbles to level up. Survive ${fmtTime(RUN_LENGTH)} and defeat the Laundry Mountain!`,
    );
    const credit = h('p', 'credit', 'Brought to you by Curbside Laundries');
    box.append(logo, hero, tag, play, row, how, credit);
    el.append(box);
    this.open(el);
    this.navKeys(el);
    play.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- stage select
  stagePreview(s: StageDef): HTMLCanvasElement {
    const c = canvas(160, 90);
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const t = this.lib.tiles[s.tile];
    for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) g.drawImage(t[(x + y) % 4], x * 64, y * 64);
    const P = this.lib.props;
    const put = (k: HTMLCanvasElement, x: number, y: number) => g.drawImage(k, x, y);
    if (s.id === 'suds') {
      put(P.washers4, 4, 4);
      put(P.table, 100, 46);
      put(P.vending, 128, 4);
      put(P.plant, 8, 62);
    } else if (s.id === 'sock') {
      put(P.portal0, 10, 8);
      put(P.portal1, 118, 50);
      this.lib.socks.forEach((sk, i) => put(sk.img, 50 + i * 14, 30 + (i % 2) * 22));
    } else if (s.id === 'country') {
      put(P.line0, 6, 4);
      put(P.line1, 64, 44);
      put(P.bush0, 130, 8);
    } else {
      put(P.crystalP, 10, 10);
      put(P.crystalO, 120, 50);
      put(P.pipe, 60, 20);
      put(P.crystalB, 40, 60);
    }
    return c;
  }

  showSelect() {
    this.setHud(false);
    const el = h('div', 'overlay');
    const box = h('div', 'panel wide');
    box.append(h('h2', '', 'CHOOSE A STAGE'));
    const grid = h('div', 'stage-grid');
    STAGES.forEach((s, i) => {
      const b = h('button', 'stage-card');
      const best = getBest(s.id);
      b.append(img(this.stagePreview(s), 'px stage-img'));
      const info = h('div', 'stage-info');
      info.append(h('div', 'stage-name', `${i + 1}. ${s.name}`), h('div', 'stage-blurb', s.blurb));
      info.append(h('div', 'stage-best', best ? `${best.won ? 'CLEARED! ' : 'BEST '}${fmtTime(best.time)} · ${best.kills.toLocaleString('en-US')} KOs` : 'NOT PLAYED YET'));
      b.append(info);
      b.addEventListener('click', () => {
        this.lastStage = s;
        sound.play('select');
        this.on.start(s);
      });
      b.addEventListener('focus', () => this.game.attract(s));
      b.addEventListener('pointerenter', () => this.game.attract(s));
      grid.append(b);
    });
    box.append(grid);
    const back = h('button', 'btn', 'BACK');
    back.addEventListener('click', () => this.showTitle());
    box.append(back);
    el.append(box);
    this.open(el);
    this.navKeys(el, (code) => {
      if (code === 'Escape') {
        this.showTitle();
        return true;
      }
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
      if (n >= 0) {
        (grid.children[n] as HTMLButtonElement).click();
        return true;
      }
      return false;
    });
    (grid.children[STAGES.indexOf(this.lastStage)] as HTMLButtonElement).focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- evolutions list
  evoList(): HTMLElement {
    const list = h('div', 'evo-list');
    for (const e of EVOLUTIONS) {
      const w = ALL_ITEMS[e.weapon],
        p = ALL_ITEMS[e.passive];
      const owned = this.game.item(e.weapon);
      const row = h('div', 'evo-row' + (owned?.evo ? ' done' : ''));
      const combo = h('div', 'evo-combo');
      combo.append(img(this.lib.icons[w.icon], 'px ico'), h('span', 'plus', '+'), img(this.lib.icons[p.icon], 'px ico'), h('span', 'plus', '='), img(this.lib.icons[w.icon + '_evo'], 'px ico'));
      const txt = h('div', 'evo-text');
      txt.append(h('div', 'evo-name', e.name), h('div', 'evo-req', `Max ${w.name} + ${p.name}`), h('div', 'evo-desc', e.desc));
      row.append(combo, txt);
      list.append(row);
    }
    return list;
  }

  showEvolutions(back: () => void) {
    const el = h('div', 'overlay');
    const box = h('div', 'panel wide');
    box.append(h('h2', '', 'EVOLUTIONS'));
    box.append(h('p', 'sub', 'Max out a weapon and own its partner item, then open a Laundry Basket (dropped by Hoodie Brutes) to evolve it!'));
    box.append(this.evoList());
    const b = h('button', 'btn', 'BACK');
    b.addEventListener('click', back);
    box.append(b);
    el.append(box);
    this.open(el);
    this.navKeys(el, (code) => {
      if (code === 'Escape') {
        back();
        return true;
      }
      return false;
    });
    b.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- level up
  showLevelUp(choices: Choice[], title: string, pick: (id: string) => void) {
    const el = h('div', 'overlay levelup');
    const box = h('div', 'panel');
    box.append(h('h2', 'glow', title));
    box.append(h('p', 'sub', 'Choose an upgrade'));
    const list = h('div', 'choices');
    const btns: HTMLButtonElement[] = [];
    choices.forEach((c, i) => {
      const b = h('button', 'choice');
      b.disabled = true;
      const icon = h('div', 'choice-icon');
      icon.append(img(this.lib.icons[c.icon], 'px'));
      const body = h('div', 'choice-body');
      const def = ALL_ITEMS[c.id];
      const lvl = c.level === 0 ? '' : c.isNew ? '<span class="tag new">NEW!</span>' : `<span class="tag">LV ${c.level}${def && c.level >= maxLevel(def) ? ' MAX' : ''}</span>`;
      body.append(h('div', 'choice-name', `<span class="kbd">${i + 1}</span>${c.name} ${lvl}`));
      const text = c.level === 0 || !def ? c.text : c.isNew ? def.desc : upgradeText(def, c.level - 1);
      body.append(h('div', 'choice-text', text));
      if (c.pair) {
        const pr = h('div', 'choice-pair' + (this.game.item(c.pair.id) ? ' have' : ''));
        pr.append(img(this.lib.icons[c.pair.icon], 'px mini'), h('span', '', c.pair.label));
        body.append(pr);
      }
      b.append(icon, body);
      b.addEventListener('click', () => {
        if (b.disabled) return;
        this.close();
        pick(c.id);
      });
      btns.push(b);
      list.append(b);
    });
    box.append(list);
    el.append(box);
    this.open(el);
    // short delay so a held finger / key doesn't instantly pick a card
    setTimeout(() => {
      btns.forEach((b) => (b.disabled = false));
      if (!matchMedia('(pointer: coarse)').matches) btns[0]?.focus({ preventScroll: true });
    }, 450);
    this.navKeys(el, (code) => {
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
      if (n >= 0 && btns[n] && !btns[n].disabled) {
        btns[n].click();
        return true;
      }
      return false;
    });
  }

  // ---------------------------------------------------------------- evolved!
  showEvolved(evo: EvoDef, icon: string, done: () => void) {
    const el = h('div', 'overlay evolved');
    const box = h('div', 'panel evo-panel');
    const rays = h('div', 'rays');
    box.append(rays);
    box.append(h('h2', 'glow big-glow', 'EVOLVED!'));
    const icons = h('div', 'evo-combo large');
    icons.append(
      img(this.lib.icons[ALL_ITEMS[evo.weapon].icon], 'px ico'),
      h('span', 'plus', '+'),
      img(this.lib.icons[ALL_ITEMS[evo.passive].icon], 'px ico'),
    );
    box.append(icons);
    const big = img(this.lib.icons[icon], 'px evo-big');
    box.append(big);
    box.append(h('div', 'evo-title', evo.name));
    box.append(h('p', 'sub', evo.desc));
    const b = h('button', 'btn big primary', 'AWESOME!');
    b.disabled = true;
    b.addEventListener('click', () => {
      if (b.disabled) return;
      this.close();
      done();
    });
    box.append(b);
    for (let i = 0; i < 24; i++) {
      const c = h('i', 'confetti');
      c.style.left = Math.random() * 100 + '%';
      c.style.animationDelay = Math.random() * 1.2 + 's';
      c.style.background = ['#ffe14d', '#3fb6ff', '#ff7eb6', '#5ee07a', '#c38bff'][i % 5];
      box.append(c);
    }
    el.append(box);
    this.open(el);
    setTimeout(() => {
      b.disabled = false;
      b.focus({ preventScroll: true });
    }, 700);
    this.navKeys(el);
  }

  // ---------------------------------------------------------------- pause
  showPause() {
    const el = h('div', 'overlay');
    const box = h('div', 'panel');
    box.append(h('h2', '', 'PAUSED'));
    const inv = h('div', 'inventory');
    for (const o of this.game.owned) {
      const it = h('div', 'inv-item' + (o.evo ? ' evo' : ''));
      it.append(img(this.lib.icons[o.evo ? o.def.icon + '_evo' : o.def.icon], 'px'));
      const name = o.evo ? EVOLUTIONS.find((e) => e.weapon === o.def.id)!.name : o.def.name;
      it.append(h('span', '', `${name} <b>${o.evo ? 'EVO' : 'LV ' + o.level}</b>`));
      inv.append(it);
    }
    box.append(inv);
    const resume = h('button', 'btn big primary', 'RESUME');
    resume.addEventListener('click', () => this.on.resume());
    const evo = h('button', 'btn', 'EVOLUTIONS');
    evo.addEventListener('click', () => this.showEvolutions(() => this.showPause()));
    const restart = h('button', 'btn', 'RESTART');
    restart.addEventListener('click', () => this.on.restart());
    const quit = h('button', 'btn', 'QUIT TO TITLE');
    quit.addEventListener('click', () => this.on.quit());
    const row = h('div', 'col');
    row.append(resume, evo, this.muteButton(), restart, quit);
    box.append(row);
    el.append(box);
    this.open(el);
    this.navKeys(el, (code) => {
      if (code === 'Escape' || code === 'KeyP') {
        this.on.resume();
        return true;
      }
      return false;
    });
    resume.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- results
  showOver(r: RunResult) {
    this.setHud(false);
    const record = saveBest(r);
    const el = h('div', 'overlay');
    const box = h('div', 'panel');
    box.append(h('h2', r.won ? 'glow win' : 'lose', r.won ? 'SPOTLESS!' : 'WASHED OUT!'));
    box.append(h('p', 'sub', r.won ? 'The Laundry Mountain has been folded. Suds City is saved!' : 'Captain Laundry needs a rinse. Try again!'));
    box.append(img(this.lib.hero[0].img, 'px hero-mid' + (r.won ? ' cheer' : ' sad')));
    const stats = h('div', 'stats');
    const evos = this.game.owned.filter((o) => o.evo).length;
    for (const [k, v] of [
      ['TIME', fmtTime(r.time)],
      ['KNOCKOUTS', r.kills.toLocaleString('en-US')],
      ['LEVEL', String(r.level)],
      ['EVOLUTIONS', String(evos)],
    ])
      stats.append(h('div', 'stat', `<span>${k}</span><b>${v}</b>`));
    box.append(stats);
    if (record) box.append(h('p', 'record', 'NEW PERSONAL BEST!'));
    const again = h('button', 'btn big primary', 'PLAY AGAIN');
    again.addEventListener('click', () => this.on.start(r.stage));
    const sel = h('button', 'btn', 'STAGE SELECT');
    sel.addEventListener('click', () => this.showSelect());
    const col = h('div', 'col');
    col.append(again, sel);
    box.append(col);
    el.append(box);
    this.open(el);
    this.navKeys(el);
    again.focus({ preventScroll: true });
  }
}

