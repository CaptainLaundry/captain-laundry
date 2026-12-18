// The Suds Empire controller. It owns the engine, saves after every action, plays back each
// action's events (dice, hops, cash, cards) as animations and sounds, paces the AI turns and draws
// the side panels and modals. The engine itself never waits, so the flow is a simple loop:
// apply an action -> present its events -> render -> animate a pending move -> ask the next actor.

import { acceptsTrade, aiStep, evaluateTrade, planTrade } from './ai';
import { cardArt, deckBack, dieSVG, icon, tokenBadge } from './art';
import { sfx, sound } from './audio';
import { BoardView, Spot } from './board';
import { DECK_NAME, GROUPS, JAIL, JAIL_FINE, OWNABLE, PLANT_LEVEL, SPACES, TOKEN_BY_ID, TokenId, mortgageValue, normalizeToken } from './data';
import { deedCard, unmortgageLabel } from './deed';
import { button, closeAll, closeModal, confirmBox, esc, findModal, h, money, openModal, toast, topModal, wait } from './dom';
import { Engine, GameEvent, GameState, PlayerState, SeatSetup, TradeOffer, createGame } from './engine';
import { Speed, hideSetup, showSetup } from './setup';

const SAVE_KEY = 'suds-empire-save-v1';
const SPEED_KEY = 'suds-empire-speed';
const SPEED_F: Record<Speed, number> = { normal: 1, fast: 0.5, turbo: 0.16 };
const SPEED_LABEL: Record<Speed, string> = { normal: 'Normal', fast: 'Fast', turbo: 'Turbo' };

const DECLINES = [
  'Not enough suds in that deal.',
  'I would rather fold.',
  'That offer is all lint and no laundry.',
  'Sweeten the rinse and ask again.',
  'Nice try. My quarters stay in my pocket.',
];

interface Els {
  app: HTMLElement;
  setup: HTMLElement;
  stage: HTMLElement;
  boardWrap: HTMLElement;
  boardHost: HTMLElement;
  panel: HTMLElement;
  side: HTMLElement;
  players: HTMLElement;
  log: HTMLElement;
  round: HTMLElement;
  speedBtn: HTMLButtonElement;
  muteBtn: HTMLButtonElement;
  banner: HTMLElement;
}

export class App {
  g: Engine | null = null;
  board: BoardView;
  speed: Speed;
  private view = { pos: [] as number[], jail: [] as boolean[] };
  private pumping = false;
  private again = false;
  private gen = 0;
  private lastTurnKey = '';
  private lastHuman = -1;
  private tradeKey = '';
  private pendingGo = false;
  private cardKey = '';
  private seats: SeatSetup[] = [];
  private moving = -1;
  private victoryShown = false;

  constructor(private els: Els) {
    let sp: Speed = 'normal';
    try {
      const v = localStorage.getItem(SPEED_KEY) as Speed | null;
      if (v && v in SPEED_F) sp = v;
    } catch {
      /* ignore */
    }
    this.speed = sp;
    this.board = new BoardView(els.boardHost);
    this.board.onSpace = (i) => this.openDeed(i);
    els.speedBtn.addEventListener('click', () => this.setSpeed(this.speed === 'normal' ? 'fast' : this.speed === 'fast' ? 'turbo' : 'normal'));
    els.muteBtn.addEventListener('click', () => {
      sound.unlock();
      sound.toggleMute();
      this.renderHeader();
    });
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('keydown', (e) => this.onKey(e));
    document.addEventListener('pointerdown', () => sound.unlock(), { once: false });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) sound.suspend();
      else sound.resume();
    });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.anchorToasts()).observe(els.panel);
    this.renderHeader();
    this.layout();
  }

  /** Keeps the action toast sitting just above the centre turn card, however tall that card grows. */
  private anchorToasts() {
    const wrap = this.els.boardWrap;
    if (!this.els.panel.classList.contains('overlay')) {
      wrap.style.removeProperty('--panel-top');
      return;
    }
    const top = this.els.panel.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
    wrap.style.setProperty('--panel-top', `${Math.round(top)}px`);
  }

  // ---------------------------------------------------------------- lifecycle

  boot(opts: { auto?: boolean; seed?: number } = {}) {
    const saved = this.loadSave();
    if (opts.auto) {
      this.start(
        [
          { name: 'Captain Laundry', token: 'captain', ai: true, color: '#e63946' },
          { name: 'Ironing Girl', token: 'ironing', ai: true, color: '#2b7de9' },
          { name: 'The Fold Father', token: 'van', ai: true, color: '#22b573' },
          { name: 'Stain Slayer Suzy', token: 'washer', ai: true, color: '#f2a20c' },
        ],
        opts.seed,
      );
      return;
    }
    this.showSetupScreen(saved);
  }

  showSetupScreen(saved = this.loadSave()) {
    showSetup(this.els.setup, {
      saved,
      speed: this.speed,
      onSpeed: (s) => this.setSpeed(s),
      onStart: (seats) => this.start(seats),
      onResume: () => {
        if (saved) this.resume(saved);
      },
    });
  }

  start(seats: SeatSetup[], seed?: number) {
    sound.unlock();
    sfx('select');
    this.seats = seats;
    this.resume(createGame(seats, seed), true);
  }

  resume(state: GameState, fresh = false) {
    hideSetup(this.els.setup);
    closeAll();
    this.gen++;
    this.pumping = false;
    this.again = false;
    this.g = new Engine(state);
    if (!this.seats.length) this.seats = state.players.map((p) => ({ name: p.name, token: p.token, ai: p.ai, color: p.color }));
    this.lastTurnKey = '';
    this.lastHuman = -1;
    this.tradeKey = '';
    this.cardKey = '';
    this.victoryShown = false;
    this.moving = -1;
    this.view.pos = state.players.map((p) => p.pos);
    this.view.jail = state.players.map((p) => p.inJail);
    if (state.move) {
      this.view.pos[state.turn] = state.move.from;
      this.view.jail[state.turn] = false;
    }
    this.board.ensureTokens(this.g);
    this.layoutTokens();
    this.els.app.classList.add('playing');
    this.layout();
    if (fresh) toast(`<b>Wash day is here!</b> ${esc(state.players[0].name)} rolls first.`, 'info');
    this.pump();
  }

  private loadSave(): GameState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as GameState;
      if (s && s.version === 1 && Array.isArray(s.players)) {
        const used: TokenId[] = [];
        for (const p of s.players) {
          p.token = normalizeToken(String(p.token), used);
          used.push(p.token);
        }
        return s;
      }
    } catch {
      /* ignore */
    }
    return null;
  }

  private save() {
    if (!this.g) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.g.s));
    } catch {
      /* storage blocked */
    }
  }

  setSpeed(s: Speed) {
    this.speed = s;
    try {
      localStorage.setItem(SPEED_KEY, s);
    } catch {
      /* ignore */
    }
    this.renderHeader();
  }

  private ms(base: number) {
    return Math.max(16, base * SPEED_F[this.speed]);
  }

  /** Delay for presentation that humans watch (dice, cards); never fully skipped. */
  private showMs(base: number) {
    return Math.max(base * 0.3, base * SPEED_F[this.speed]);
  }

  // ---------------------------------------------------------------- the main loop

  async pump() {
    if (this.pumping) {
      this.again = true;
      return;
    }
    this.pumping = true;
    const gen = this.gen;
    try {
      do {
        this.again = false;
        await this.tick(gen);
      } while (this.again && gen === this.gen);
    } finally {
      if (gen === this.gen) this.pumping = false;
    }
  }

  private async tick(gen: number) {
    const g = this.g;
    if (!g) return;
    await this.present(g.drainEvents(), gen);
    if (gen !== this.gen) return;
    this.save();
    this.render();
    const s = g.s;
    if (s.phase === 'gameover') {
      this.showVictory();
      return;
    }
    if (s.phase === 'move') {
      await this.animateMove(gen);
      if (gen !== this.gen) return;
      g.land();
      this.again = true;
      return;
    }
    const turnKey = `${s.round}:${s.turn}`;
    if (turnKey !== this.lastTurnKey) {
      this.lastTurnKey = turnKey;
      this.turnBanner(g.cur);
    }
    const actor = g.actor();
    const p = g.player(actor);
    if (s.phase === 'auction') this.showAuction();
    else closeModal('auction');

    if (p.ai) {
      if (s.phase === 'card') {
        this.showCard(false);
        await wait(this.showMs(2200));
        if (gen !== this.gen) return;
        closeModal('card');
        g.applyCard();
        this.again = true;
        return;
      }
      if (s.phase === 'roll' && this.tradeKey !== turnKey) {
        this.tradeKey = turnKey;
        const offer = planTrade(g, actor);
        if (offer) {
          await this.handleAiOffer(offer, gen);
          this.again = true;
          return;
        }
      }
      const base = s.phase === 'auction' ? 520 : s.phase === 'buy' ? 850 : s.phase === 'end' ? 450 : 700;
      await wait(this.ms(base));
      if (gen !== this.gen) return;
      aiStep(g);
      this.again = true;
      return;
    }

    // A human is up.
    if (this.humanCount() > 1 && actor !== this.lastHuman) {
      await this.handoff(p, s.phase === 'debt' && actor !== s.turn ? `You owe ${money(s.debts[0].amount)}. Raise funds or declare bankruptcy.` : s.phase === 'auction' ? 'Your bid in the auction.' : 'Your turn!');
      if (gen !== this.gen) return;
    }
    this.lastHuman = actor;
    // Hand control to the human: the loop ends here and their clicks start the next one.
    this.pumping = false;
    this.again = false;
    if (s.phase === 'auction') this.showAuction();
    if (s.phase === 'card') this.showCard(true);
    this.renderPanel();
    this.refreshModals();
  }

  private humanCount() {
    return this.g ? this.g.s.players.filter((p) => !p.ai && !p.bankrupt).length : 0;
  }

  /** Run a human action, then continue the loop. */
  private act(fn: (g: Engine) => unknown) {
    const g = this.g;
    if (!g || this.pumping) return;
    sound.unlock();
    fn(g);
    this.pump();
  }

  /** The human allowed to manage properties right now, or -1. */
  private manager(): number {
    const g = this.g;
    if (!g || this.pumping) return -1;
    const a = g.actor();
    if (g.player(a).ai) return -1;
    return ['roll', 'end', 'debt', 'buy'].includes(g.s.phase) ? a : -1;
  }

  // ---------------------------------------------------------------- events -> animation and sound

  private async present(events: GameEvent[], gen: number) {
    const g = this.g!;
    for (const e of events) {
      if (gen !== this.gen) return;
      switch (e.type) {
        case 'dice':
          await this.rollDice(e.dice);
          break;
        case 'passGo':
          if (g.s.phase === 'move' || g.s.phase === 'debt') this.pendingGo = true;
          else {
            sfx('cash');
            toast(`<b>${esc(g.player(e.player).name)}</b> passes GO / Wash Day: <b>+$200</b>`, 'money');
          }
          break;
        case 'cash':
          this.floatCash(e.player, e.delta);
          break;
        case 'rent': {
          sfx('pay');
          this.board.pulse(e.space, 'rent');
          const a = g.player(e.from);
          const b = g.player(e.to);
          toast(`<b>${esc(a.name)}</b> pays <b>${esc(b.name)}</b> <b>${money(e.amount)}</b> rent<br><small>${esc(SPACES[e.space].name)}: ${esc(e.detail)}</small>`, 'rent', 4200);
          break;
        }
        case 'buy':
          sfx('cash');
          this.board.pulse(e.space, 'buy');
          toast(`<b>${esc(g.player(e.player).name)}</b> buys <b>${esc(SPACES[e.space].name)}</b> for ${money(e.price)}`, 'buy');
          break;
        case 'build':
          sfx('build');
          this.board.pulse(e.space, 'build');
          if (e.level === PLANT_LEVEL) toast(`<b>${esc(g.player(e.player).name)}</b> opens a <b>Commercial Laundry Plant</b> on ${esc(SPACES[e.space].name)}!`, 'build');
          break;
        case 'sell':
          sfx('sell');
          break;
        case 'mortgage':
          sfx(e.on ? 'pay' : 'cash');
          break;
        case 'jail':
          sfx('jail');
          toast(`<b>${esc(g.player(e.player).name)}</b> is sent to the <b>Lint Trap</b>!`, 'jail');
          break;
        case 'free':
          sfx('free');
          break;
        case 'card':
          sfx('card');
          break;
        case 'bid':
          sfx('bid');
          break;
        case 'auction':
          sfx('gavel');
          if (e.winner >= 0) toast(`<b>${esc(g.player(e.winner).name)}</b> wins <b>${esc(SPACES[e.space].name)}</b> at auction for ${money(e.amount)}`, 'buy');
          else toast(`No bids: ${esc(SPACES[e.space].name)} stays with the Bank`, 'info');
          break;
        case 'tax':
          sfx('pay');
          toast(`<b>${esc(g.player(e.player).name)}</b> pays <b>${money(e.amount)}</b> ${esc(SPACES[g.player(e.player).pos].name)}`, 'rent');
          break;
        case 'trade':
          sfx('trade');
          toast(`Trade complete between <b>${esc(g.player(e.a).name)}</b> and <b>${esc(g.player(e.b).name)}</b>`, 'buy');
          break;
        case 'bankrupt':
          sfx('bad');
          toast(`<b>${esc(g.player(e.player).name)}</b> is washed out!`, 'bad', 5000);
          this.board.ensureTokens(g);
          break;
        case 'win':
          break;
      }
    }
  }

  private floatCash(pid: number, delta: number) {
    const card = this.els.players.querySelector(`[data-pid="${pid}"] .pc-cash`) as HTMLElement | null;
    if (!card || !delta) return;
    const r = card.getBoundingClientRect();
    if (!r.width) return;
    const f = h('div', `float-cash ${delta > 0 ? 'up' : 'down'}`, `${delta > 0 ? '+' : '&minus;'}${money(Math.abs(delta))}`);
    const row = (card.closest('.pcard') as HTMLElement | null)?.getBoundingClientRect() ?? r;
    f.style.left = `${row.right - 12}px`;
    f.style.top = `${r.top}px`;
    document.body.append(f);
    setTimeout(() => f.remove(), 1300);
  }

  private async rollDice(d: [number, number]) {
    sfx('dice');
    const dice = Array.from(this.els.panel.querySelectorAll('.dice .die-wrap')) as HTMLElement[];
    const dur = this.showMs(650);
    const t0 = performance.now();
    dice.forEach((el) => el.classList.add('rolling'));
    while (performance.now() - t0 < dur) {
      dice.forEach((el) => (el.innerHTML = dieSVG(1 + Math.floor(Math.random() * 6))));
      await wait(70);
    }
    dice.forEach((el, k) => {
      el.classList.remove('rolling');
      el.innerHTML = dieSVG(d[k]);
    });
    await wait(this.showMs(220));
  }

  // ---------------------------------------------------------------- token movement

  private layoutTokens() {
    const g = this.g;
    if (!g) return;
    const groups = new Map<string, number[]>();
    for (const p of g.s.players) {
      if (p.bankrupt || p.id === this.moving) continue;
      const pos = this.view.pos[p.id];
      const key = pos === JAIL ? `${pos}:${this.view.jail[p.id] ? 'in' : 'out'}` : String(pos);
      const arr = groups.get(key) ?? [];
      arr.push(p.id);
      groups.set(key, arr);
    }
    const actor = g.s.phase === 'gameover' ? -1 : g.s.turn;
    for (const [, ids] of groups) {
      ids.forEach((pid, k) => {
        const pos = this.view.pos[pid];
        const [x, y, sc] = this.board.tokenSpot(pos, k, ids.length, pos === JAIL && this.view.jail[pid]);
        this.board.setToken(pid, x, y, 0, pid === actor, sc);
      });
    }
    this.board.sortDepth(this.moving);
    this.board.liftLabels(g.s.players.filter((p) => !p.bankrupt && p.id !== this.moving).map((p) => this.view.pos[p.id]));
  }

  private hop(pid: number, from: Spot, to: Spot, ms: number, lift: number): Promise<void> {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const x = from[0] + (to[0] - from[0]) * e;
        const y = from[1] + (to[1] - from[1]) * e;
        this.board.setToken(pid, x, y, Math.sin(Math.PI * t) * lift, true, from[2] + (to[2] - from[2]) * e);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  private async animateMove(gen: number) {
    const g = this.g!;
    const mv = g.s.move;
    if (!mv) return;
    const pid = g.s.turn;
    this.moving = pid;
    this.board.raise(pid);
    this.layoutTokens();
    let pos = this.view.pos[pid];
    const spot = (i: number) => this.board.tokenSpot(i, 0, 1, false);
    if (mv.jail) {
      await this.hop(pid, spot(pos), this.board.tokenSpot(JAIL, 0, 1, true), this.showMs(650), 90);
      pos = JAIL;
    } else {
      const steps = (mv.backwards ? (pos - mv.to + 40) % 40 : (mv.to - pos + 40) % 40) || (mv.steps >= 40 ? 40 : 0);
      const per = Math.min(this.ms(190), 2600 / Math.max(1, steps));
      for (let k = 0; k < steps; k++) {
        if (gen !== this.gen) return;
        const next = mv.backwards ? (pos + 39) % 40 : (pos + 1) % 40;
        sfx('hop');
        await this.hop(pid, spot(pos), spot(next), Math.max(45, per), 26);
        pos = next;
        if (pos === 0 && !mv.backwards && this.pendingGo) {
          this.pendingGo = false;
          sfx('cash');
          toast(`<b>${esc(g.cur.name)}</b> passes GO / Wash Day: <b>+$200</b>`, 'money');
        }
      }
    }
    if (this.pendingGo) {
      this.pendingGo = false;
      toast(`<b>${esc(g.cur.name)}</b> collects <b>$200</b> for passing GO`, 'money');
    }
    this.view.pos[pid] = mv.to;
    this.view.jail[pid] = g.cur.inJail;
    this.moving = -1;
    this.layoutTokens();
    await wait(this.ms(120));
  }

  // ---------------------------------------------------------------- rendering

  private render() {
    const g = this.g;
    if (!g) return;
    for (const p of g.s.players) {
      // A pending move (even one waiting on a debt) is animated later from where the token stands.
      if (p.id === this.moving || (g.s.move && p.id === g.s.turn)) continue;
      this.view.pos[p.id] = p.pos;
      this.view.jail[p.id] = p.inJail;
    }
    this.board.ensureTokens(g);
    const hl = g.s.phase === 'buy' || g.s.phase === 'auction' ? [g.s.auction?.space ?? g.cur.pos] : [];
    this.board.update(g, hl);
    this.layoutTokens();
    this.renderHeader();
    this.renderPlayers();
    this.renderPanel();
    this.renderLog();
    this.refreshModals();
  }

  private renderHeader() {
    const e = this.els;
    e.speedBtn.innerHTML = `<span class="k">AI<span class="kx"> speed</span></span> ${SPEED_LABEL[this.speed]}`;
    e.muteBtn.innerHTML = sound.muted ? '<span class="k">Sound</span> Off' : '<span class="k">Sound</span> On';
    e.muteBtn.classList.toggle('off', sound.muted);
    e.round.textContent = this.g ? `Round ${this.g.s.round}` : '';
  }

  private renderPlayers() {
    const g = this.g!;
    const root = this.els.players;
    root.innerHTML = '';
    const actor = g.s.phase === 'gameover' ? -1 : g.actor();
    for (const p of g.s.players) {
      const card = h('div', `pcard ${p.id === g.s.turn ? 'turn' : ''} ${p.id === actor ? 'acting' : ''} ${p.bankrupt ? 'out' : ''}`);
      card.dataset.pid = String(p.id);
      card.style.setProperty('--seat', p.color);
      const owned = g.owned(p.id);
      const chips = OWNABLE.filter((i) => owned.includes(i))
        .map((i) => {
          const sp = SPACES[i];
          const st = g.prop(i);
          const color = sp.group ? GROUPS[sp.group].color : sp.kind === 'route' ? '#2a3c4f' : '#8a93a6';
          return `<i class="chip ${st.mortgaged ? 'mort' : ''}" style="--c:${color}" title="${esc(sp.name)}${st.mortgaged ? ' (mortgaged)' : ''}">${st.level === PLANT_LEVEL ? '<b>P</b>' : st.level ? `<b>${st.level}</b>` : ''}</i>`;
        })
        .join('');
      const status = p.bankrupt
        ? '<em class="tag bad">Washed out</em>'
        : `${p.inJail ? '<em class="tag jail">Lint Trap</em>' : ''}${p.getOut.length ? `<em class="tag card" title="Captain's Rescue cards">Rescue &times;${p.getOut.length}</em>` : ''}${p.ai ? '<em class="tag ai">AI</em>' : ''}`;
      card.innerHTML = `${tokenBadge(p.token, p.color, 'tok')}
        <div class="pc-main"><div class="pc-name"><b>${esc(p.name)}</b>${status}</div>
        <div class="pc-sub"><span class="pc-cash">${money(p.cash)}</span><span class="pc-worth">worth ${money(g.netWorth(p.id))}</span></div>
        <div class="pc-chips">${chips || '<span class="none">No properties yet</span>'}</div></div>`;
      card.addEventListener('click', () => this.openManage(p.id));
      root.append(card);
    }
  }

  private renderLog() {
    const g = this.g!;
    const items = g.s.log
      .slice(-80)
      .reverse()
      .map((l) => {
        const c = l.player >= 0 ? g.s.players[l.player].color : '#8a93a6';
        return `<li class="lg-${l.kind}"><i style="background:${c}"></i><span>${esc(l.text)}</span></li>`;
      })
      .join('');
    this.els.log.innerHTML = `<h4>Activity</h4><ul>${items}</ul>`;
  }

  private renderPanel() {
    const g = this.g;
    const root = this.els.panel;
    if (!g) return;
    const s = g.s;
    const actor = s.phase === 'gameover' ? s.winner ?? 0 : g.actor();
    const p = g.player(actor);
    const human = !p.ai && !this.pumping;
    root.innerHTML = '';
    root.style.setProperty('--seat', p.color);
    const head = h(
      'div',
      'pn-head',
      `${tokenBadge(p.token, p.color, 'tok')}<div><b>${esc(p.name)}</b><span>${money(p.cash)}${p.inJail ? ' &middot; in the Lint Trap' : ''}${p.ai ? ' &middot; AI' : ''}</span></div>`,
    );
    root.append(head);
    const dice = h('div', 'dice', `<div class="die-wrap">${dieSVG(s.dice[0])}</div><div class="die-wrap">${dieSVG(s.dice[1])}</div>`);
    root.append(dice);
    const msg = h('div', 'pn-msg');
    const actions = h('div', 'pn-actions');
    const sub = h('div', 'pn-sub');
    root.append(msg, actions, sub);

    const mgr = this.manager();
    const canTrade = human && actor === s.turn && (s.phase === 'roll' || s.phase === 'end') && g.active().length > 1;
    const addSub = () => {
      if (mgr >= 0) sub.append(button('Manage', 'ghost', () => this.openManage(actor), { title: 'Build, sell and mortgage (M)' }));
      if (canTrade) sub.append(button('Trade', 'ghost', () => this.openTrade(), { title: 'Trade with another player (T)' }));
    };

    switch (s.phase) {
      case 'roll':
        if (!human) {
          msg.innerHTML = `${esc(p.name)} is thinking<span class="dots"></span>`;
          break;
        }
        if (p.inJail) {
          msg.innerHTML = `You are in the <b>Lint Trap</b> (roll ${p.jailTurns + 1} of 3). Roll doubles, pay ${money(JAIL_FINE)} or use a Captain's Rescue card.`;
          actions.append(button('Roll for doubles', 'primary', () => this.act((e) => e.roll()), { title: 'Space / Enter' }));
          actions.append(button(`Pay ${money(JAIL_FINE)}`, '', () => this.act((e) => e.payJail()), { disabled: p.cash < JAIL_FINE }));
          if (p.getOut.length) actions.append(button(`Use Captain's Rescue`, 'gold', () => this.act((e) => e.useGetOut())));
        } else {
          msg.innerHTML = s.doubles > 0 ? `<b>Doubles!</b> Roll again.` : `Your turn. Roll the dice!`;
          actions.append(button('Roll Dice', 'primary big', () => this.act((e) => e.roll()), { title: 'Space / Enter' }));
        }
        addSub();
        break;
      case 'move':
        msg.innerHTML = `${esc(p.name)} is on the move<span class="dots"></span>`;
        break;
      case 'buy': {
        const sp = SPACES[p.pos];
        if (!human) {
          msg.innerHTML = `${esc(p.name)} is considering <b>${esc(sp.name)}</b><span class="dots"></span>`;
          break;
        }
        msg.innerHTML = `<b>${esc(sp.name)}</b> is for sale for <b>${money(sp.price!)}</b>.`;
        const deedBtn = button('View deed', 'link', () => this.openDeed(p.pos));
        msg.append(' ', deedBtn);
        actions.append(
          button(`Buy ${money(sp.price!)}`, 'primary', () => this.act((e) => e.buy()), {
            disabled: p.cash < sp.price!,
            title: p.cash < sp.price! ? 'Not enough cash: mortgage something or auction it' : 'Space / Enter',
          }),
          button('Auction', '', () => this.act((e) => e.decline()), { title: 'Let everyone bid on it' }),
        );
        addSub();
        break;
      }
      case 'auction':
        msg.innerHTML = `Auction for <b>${esc(SPACES[s.auction!.space].name)}</b> in progress.`;
        if (!findModal('auction')) actions.append(button('Open auction', 'primary', () => this.showAuction()));
        break;
      case 'card':
        msg.innerHTML = `${esc(g.cur.name)} drew a card.`;
        if (human && !findModal('card')) actions.append(button('Show card', 'primary', () => this.showCard(true)));
        break;
      case 'debt': {
        const d = s.debts[0];
        if (!human) {
          msg.innerHTML = `${esc(p.name)} is raising funds<span class="dots"></span>`;
          break;
        }
        msg.innerHTML = `You owe <b>${money(d.amount)}</b> to <b>${esc(g.name(d.creditor))}</b> (${esc(d.reason)}). Sell buildings or mortgage to raise cash.`;
        actions.append(
          button(`Pay ${money(d.amount)}`, 'primary', () => this.act((e) => e.payDebt()), { disabled: p.cash < d.amount }),
          button('Raise funds', 'gold', () => this.openManage(actor)),
          button('Declare bankruptcy', 'danger', () => this.confirmBankrupt()),
        );
        break;
      }
      case 'end':
        if (!human) {
          msg.innerHTML = `${esc(p.name)} is wrapping up<span class="dots"></span>`;
          break;
        }
        msg.innerHTML = this.endMessage(p);
        actions.append(button('End Turn', 'primary big', () => this.act((e) => e.endTurn()), { title: 'Space / Enter' }));
        addSub();
        break;
      case 'gameover':
        msg.innerHTML = `<b>${esc(p.name)}</b> wins the Suds Empire!`;
        actions.append(button('Results', 'primary', () => this.showVictory(true)));
        break;
    }
  }

  private endMessage(p: PlayerState): string {
    const g = this.g!;
    const buildable = g.owned(p.id).filter((i) => !g.canBuild(p.id, i));
    if (buildable.length) return `You can build Laundromats! Open <b>Manage</b>, or end your turn.`;
    return 'Manage your empire, propose a trade, or end your turn.';
  }

  private refreshModals() {
    const m = findModal('manage');
    if (m) this.fillManage(m.box, Number(m.box.dataset.pid));
    const d = findModal('deed');
    if (d) this.fillDeed(d.box, Number(d.box.dataset.space));
  }

  // ---------------------------------------------------------------- layout

  layout() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const header = (document.querySelector('.top') as HTMLElement)?.offsetHeight || 52;
    const wide = W >= 760 && W / H > 1.12;
    document.body.classList.toggle('wide', wide);
    let S: number;
    if (wide) {
      const side = Math.max(270, Math.min(390, W * 0.27));
      this.els.side.style.width = `${side}px`;
      S = Math.min(H - header - 20, W - side - 34);
    } else {
      this.els.side.style.width = '';
      S = Math.min(W - 12, 900);
    }
    S = Math.max(280, Math.floor(S));
    const wrap = this.els.boardWrap;
    wrap.style.width = `${S}px`;
    wrap.style.height = `${S}px`;
    document.documentElement.style.setProperty('--S', `${S}px`);
    const overlay = S >= 600;
    const panel = this.els.panel;
    panel.classList.toggle('overlay', overlay);
    if (overlay) {
      if (panel.parentElement !== wrap) wrap.append(panel);
    } else if (wide) {
      if (panel.parentElement !== this.els.side) this.els.side.prepend(panel);
    } else if (panel.previousElementSibling !== wrap) {
      wrap.after(panel);
    }
    this.anchorToasts();
  }

  // ---------------------------------------------------------------- banners and handoff

  private turnBanner(p: PlayerState) {
    const b = this.els.banner;
    b.innerHTML = `${tokenBadge(p.token, p.color, 'tok')}<span><b>${esc(p.name)}</b>${p.ai ? "'s turn" : this.humanCount() > 1 ? "'s turn" : ', your turn!'}</span>`;
    b.style.setProperty('--seat', p.color);
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    if (!p.ai) sfx('turn');
    clearTimeout((b as unknown as { _t: number })._t);
    (b as unknown as { _t: number })._t = window.setTimeout(() => b.classList.remove('show'), Math.max(900, this.showMs(1500)));
  }

  private handoff(p: PlayerState, text: string): Promise<void> {
    return new Promise((resolve) => {
      sfx('turn');
      const body = h('div', 'handoff');
      body.style.setProperty('--seat', p.color);
      body.innerHTML = `<small>Pass the device to</small>${tokenBadge(p.token, p.color, 'tok huge')}<h2>${esc(p.name)}</h2><p>${esc(text)}</p>`;
      const m = openModal('handoff', body, { cls: 'handoff-modal', dismissable: false });
      const go = button(`I'm ${esc(p.name)}, let's go!`, 'primary big', () => {
        m.close();
        this.lastHuman = p.id;
        resolve();
      });
      body.append(go);
      go.focus();
    });
  }

  // ---------------------------------------------------------------- cards

  private showCard(interactive: boolean) {
    const g = this.g!;
    const card = g.currentCard();
    if (!card) return;
    const key = `${g.s.round}:${g.s.turn}:${card.deck}:${card.id}:${g.s.log.length}`;
    if (findModal('card') && this.cardKey === key) return;
    this.cardKey = key;
    const p = g.cur;
    const body = h('div', `card-modal ${card.deck}`);
    body.innerHTML = `<div class="card-flip"><div class="card-face">
      <div class="card-head"><svg viewBox="0 0 150 96" class="card-deck">${deckBack(card.deck, 150, 96)}</svg><div><small>${esc(DECK_NAME[card.deck]).toUpperCase()}</small><span>${esc(p.name)} draws</span></div></div>
      ${cardArt(card)}
      <h3>${esc(card.title)}</h3><p>${esc(card.text)}</p></div></div>`;
    const m = openModal('card', body, { cls: 'card-wrap', dismissable: false });
    if (interactive) {
      const ok = button(card.effect.t === 'getOut' ? 'Keep card' : 'OK', 'primary big', () => {
        m.close();
        this.act((e) => e.applyCard());
      }, { title: 'Space / Enter' });
      body.querySelector('.card-face')!.append(ok);
      setTimeout(() => ok.focus(), 50);
    }
  }

  // ---------------------------------------------------------------- auctions

  private showAuction() {
    const g = this.g!;
    const a = g.s.auction;
    if (!a) return;
    let m = findModal('auction');
    if (!m) m = openModal('auction', h('div', 'auction'), { cls: 'auction-wrap', dismissable: false });
    const body = m.box.querySelector('.auction') as HTMLElement;
    body.innerHTML = '';
    const sp = SPACES[a.space];
    const cur = g.player(a.current);
    const left = h('div', 'auc-deed', deedCard(g, a.space));
    const right = h('div', 'auc-main');
    right.innerHTML = `<h2>Auction</h2><div class="auc-high">${a.bidder >= 0 ? `<span>High bid</span><b>${money(a.high)}</b><em>${esc(g.name(a.bidder))}</em>` : `<span>No bids yet</span><b>&mdash;</b><em>Opening bid ${money(g.minBid())}</em>`}</div>`;
    const list = h('div', 'auc-list');
    for (const p of g.s.players) {
      if (p.bankrupt) continue;
      const out = !a.active.includes(p.id);
      list.innerHTML += `<div class="auc-p ${out ? 'out' : ''} ${p.id === a.current ? 'cur' : ''} ${p.id === a.bidder ? 'lead' : ''}">${tokenBadge(p.token, p.color, 'tok tiny')}<span>${esc(p.name)}</span><em>${out ? 'out' : p.id === a.bidder ? 'leading' : p.id === a.current ? 'bidding' : `${money(p.cash)}`}</em></div>`;
    }
    right.append(list);
    const ctl = h('div', 'auc-ctl');
    if (!cur.ai && !this.pumping) {
      const min = g.minBid();
      const broke = g.cantOutbid(cur.id);
      ctl.innerHTML = `<div class="auc-turn"><b>${esc(cur.name)}</b>, your bid (cash ${money(cur.cash)})</div>`;
      if (broke) {
        const what = a.bidder < 0 ? `make the ${money(min)} opening bid` : `outbid ${money(a.high)}`;
        ctl.append(h('div', 'auc-warn', `<b>Not enough cash to ${what}</b> &mdash; you have ${money(cur.cash)}. Click <b>Pass</b> to drop out.`));
      }
      const quick = h('div', 'row');
      const bidTo = (amt: number) => this.act((e) => e.bid(cur.id, amt));
      const amounts = [1, 10, 50, 100].map((inc) => (a.bidder < 0 ? Math.max(min, inc === 1 ? min : inc) : a.high + inc));
      const suggested = amounts.find((amt, k) => k >= 1 && amt <= cur.cash) ?? (amounts[0] <= cur.cash ? amounts[0] : -1);
      amounts.forEach((amt, k) => {
        if (amounts.indexOf(amt) !== k) return;
        const ok = !broke && amt >= min && amt <= cur.cash;
        quick.append(button(`${money(amt)}`, ok && amt === suggested ? 'primary' : '', () => bidTo(amt), { disabled: !ok, title: ok ? undefined : `You have ${money(cur.cash)}` }));
      });
      ctl.append(quick);
      const custom = h('div', 'row custom');
      const input = h('input') as HTMLInputElement;
      input.type = 'number';
      input.min = String(min);
      input.max = String(Math.max(min, cur.cash));
      input.step = '1';
      input.value = broke ? '' : String(Math.min(cur.cash, Math.max(min, Math.round(sp.price! * 0.5))));
      input.placeholder = broke ? '—' : `${money(min)}-${money(cur.cash)}`;
      input.disabled = broke;
      input.setAttribute('aria-label', 'Custom bid');
      const bidBtn = button('Bid', broke ? '' : 'primary', () => {
        const v = Number(input.value);
        const err = g.bidError(cur.id, v);
        if (err) toast(esc(err), 'bad');
        else bidTo(v);
      }, { disabled: broke });
      const passBtn = button('Pass', broke ? 'primary danger big pass-only' : 'danger', () => this.act((e) => e.passBid(cur.id)), { title: broke ? 'Space / Enter' : undefined });
      custom.append(input, bidBtn, passBtn);
      ctl.append(custom);
      if (broke) requestAnimationFrame(() => passBtn.focus());
    } else {
      ctl.innerHTML = `<div class="auc-turn">${esc(cur.name)} is deciding<span class="dots"></span></div>`;
    }
    right.append(ctl);
    body.append(left, right);
  }

  // ---------------------------------------------------------------- deeds and property management

  openDeed(i: number) {
    if (!this.g) return;
    sfx('select');
    const m = openModal('deed', h('div'), { cls: 'deed-wrap' });
    m.box.dataset.space = String(i);
    this.fillDeed(m.box, i);
  }

  private fillDeed(box: HTMLElement, i: number) {
    const g = this.g!;
    const x = box.querySelector('.modal-x');
    box.innerHTML = '';
    if (x) box.append(x);
    box.insertAdjacentHTML('beforeend', deedCard(g, i));
    const st = g.s.props[i];
    const mgr = this.manager();
    if (st && st.owner >= 0 && st.owner === mgr) {
      const row = h('div', 'deed-actions');
      this.propButtons(row, mgr, i);
      box.append(row);
    } else if (st && st.owner >= 0 && !g.player(st.owner).ai && mgr < 0 && st.owner === g.actor()) {
      box.insertAdjacentHTML('beforeend', '<p class="hint">You can manage this property on your turn.</p>');
    }
  }

  private propButtons(row: HTMLElement, pid: number, i: number) {
    const g = this.g!;
    const sp = SPACES[i];
    const st = g.prop(i);
    if (sp.kind === 'property') {
      const cost = GROUPS[sp.group!].buildCost;
      const why = g.canBuild(pid, i);
      const label = st.level === 4 ? `${icon('plant', 'ico-plant')} Upgrade to Plant ${money(cost)}` : `${icon('laundromat', 'ico-lm')} Build ${money(cost)}`;
      if (st.level < PLANT_LEVEL) row.append(button(label, 'build', () => this.act((e) => e.build(pid, i)), { disabled: !!why, title: why ?? `Build on ${sp.name}` }));
      if (st.level > 0) {
        const swhy = g.canSell(pid, i);
        row.append(button(`Sell ${st.level === PLANT_LEVEL ? 'Plant' : 'Laundromat'} +${money(cost / 2)}`, '', () => this.act((e) => e.sellBuilding(pid, i)), { disabled: !!swhy, title: swhy ?? '' }));
      }
    }
    if (st.mortgaged) {
      const uwhy = g.canUnmortgage(pid, i);
      row.append(button(unmortgageLabel(i), 'gold', () => this.act((e) => e.unmortgage(pid, i)), { disabled: !!uwhy, title: uwhy ?? '' }));
    } else {
      const mwhy = g.canMortgage(pid, i);
      row.append(button(`Mortgage +${money(mortgageValue(i))}`, 'ghost', () => this.act((e) => e.mortgage(pid, i)), { disabled: !!mwhy, title: mwhy ?? '' }));
    }
  }

  openManage(pid: number) {
    if (!this.g) return;
    sfx('select');
    const m = openModal('manage', h('div'), { cls: 'manage-wrap' });
    m.box.dataset.pid = String(pid);
    this.fillManage(m.box, pid);
  }

  private fillManage(box: HTMLElement, pid: number) {
    const g = this.g!;
    const p = g.player(pid);
    const editable = this.manager() === pid;
    const x = box.querySelector('.modal-x');
    box.innerHTML = '';
    if (x) box.append(x);
    const head = h(
      'div',
      'mg-head',
      `${tokenBadge(p.token, p.color, 'tok')}<div><h2>${esc(p.name)}'s Empire</h2><span>Cash <b>${money(p.cash)}</b> &middot; Net worth <b>${money(g.netWorth(pid))}</b>${p.getOut.length ? ` &middot; Captain's Rescue &times;${p.getOut.length}` : ''}</span></div>`,
    );
    box.append(head);
    if (g.s.phase === 'debt' && g.s.debts[0]?.debtor === pid) {
      const d = g.s.debts[0];
      const debt = h('div', 'mg-debt', `<span>You owe <b>${money(d.amount)}</b> to <b>${esc(g.name(d.creditor))}</b>. You can raise up to <b>${money(g.liquidValue(pid))}</b>.</span>`);
      if (editable) {
        debt.append(button(`Pay ${money(d.amount)}`, 'primary', () => this.act((e) => e.payDebt()), { disabled: p.cash < d.amount }));
        debt.append(button('Declare bankruptcy', 'danger', () => this.confirmBankrupt()));
      }
      box.append(debt);
    }
    const owned = g.owned(pid);
    if (!owned.length) {
      box.append(h('p', 'hint', 'No properties yet. Land on an unowned space to buy it, or win it at auction.'));
      return;
    }
    if (!editable && !p.bankrupt) box.append(h('p', 'hint', g.player(pid).ai ? 'An AI rival\u2019s holdings.' : 'You can build, sell and mortgage on your own turn.'));
    const list = h('div', 'mg-list');
    for (const i of OWNABLE) {
      if (!owned.includes(i)) continue;
      const sp = SPACES[i];
      const st = g.prop(i);
      const color = sp.group ? GROUPS[sp.group].color : sp.kind === 'route' ? '#2a3c4f' : '#8a93a6';
      const row = h('div', `mg-row ${st.mortgaged ? 'mort' : ''}`);
      row.style.setProperty('--band', color);
      const rent = g.rentFor(i, 7);
      const lvl = st.level === PLANT_LEVEL ? icon('plant', 'ico-plant') : Array.from({ length: st.level }, () => icon('laundromat', 'ico-lm')).join('');
      const nameBtn = button(`<b>${esc(sp.name)}</b>`, 'mg-name', () => this.openDeed(i));
      const info = h('div', 'mg-info', `${lvl}${st.mortgaged ? '<em class="tag bad">Mortgaged</em>' : `<span>Rent ${sp.kind === 'utility' ? `${g.ownsGroup(pid, i) || g.owned(pid).filter((u) => SPACES[u].kind === 'utility').length > 1 ? '10' : '4'}&times; dice` : money(rent.amount)}</span>`}${sp.group && g.ownsGroup(pid, i) ? '<em class="tag set">Full set</em>' : ''}`);
      const left = h('div', 'mg-left');
      left.append(nameBtn, info);
      row.append(left);
      if (editable) {
        const btns = h('div', 'mg-btns');
        this.propButtons(btns, pid, i);
        row.append(btns);
      }
      list.append(row);
    }
    box.append(list);
  }

  private async confirmBankrupt() {
    const g = this.g!;
    const pid = g.actor();
    const can = g.liquidValue(pid);
    const d = g.s.debts[0];
    const note = can >= d.amount ? `You could still raise ${money(can)} by selling buildings and mortgaging, which covers the ${money(d.amount)} you owe.` : `Even selling everything only raises ${money(can)} of the ${money(d.amount)} you owe.`;
    const ok = await confirmBox('Declare bankruptcy?', `${note} Everything you own goes to ${esc(g.name(d.creditor))} and you are out of the game.`, 'Declare bankruptcy');
    if (ok) {
      closeModal('manage');
      this.act((e) => e.declareBankruptcy());
    }
  }

  // ---------------------------------------------------------------- trading

  openTrade(partner?: number) {
    const g = this.g!;
    const me = g.actor();
    const others = g.active().filter((p) => p.id !== me);
    if (!others.length) return;
    sfx('select');
    const st = {
      to: partner ?? others[0].id,
      give: new Set<number>(),
      get: new Set<number>(),
      giveCash: 0,
      getCash: 0,
      giveCards: 0,
      getCards: 0,
    };
    const m = openModal('trade', h('div', 'trade'), { cls: 'trade-wrap' });
    const body = m.box.querySelector('.trade') as HTMLElement;
    const offer = (): TradeOffer => ({ from: me, to: st.to, give: [...st.give], get: [...st.get], giveCash: st.giveCash, getCash: st.getCash, giveCards: st.giveCards, getCards: st.getCards });

    const column = (pid: number, picked: Set<number>, cashKey: 'giveCash' | 'getCash', cardKey: 'giveCards' | 'getCards', title: string) => {
      const p = g.player(pid);
      const col = h('div', 'tr-col');
      col.style.setProperty('--seat', p.color);
      col.innerHTML = `<div class="tr-head">${tokenBadge(p.token, p.color, 'tok tiny')}<b>${title}</b><span>${money(p.cash)}</span></div>`;
      const props = h('div', 'tr-props');
      const owned = g.owned(pid);
      if (!owned.length) props.innerHTML = '<p class="hint">No properties</p>';
      for (const i of OWNABLE) {
        if (!owned.includes(i)) continue;
        const sp = SPACES[i];
        const blocked = g.groupHasBuildings(i);
        const color = sp.group ? GROUPS[sp.group].color : sp.kind === 'route' ? '#2a3c4f' : '#8a93a6';
        const b = button(`<i style="background:${color}"></i><span>${esc(sp.name)}</span>${g.prop(i).mortgaged ? '<em class="tag bad">M</em>' : ''}`, `tr-prop ${picked.has(i) ? 'on' : ''}`, () => {
          if (picked.has(i)) picked.delete(i);
          else picked.add(i);
          draw();
        }, { disabled: blocked, title: blocked ? 'Sell the buildings in this colour group first' : sp.name });
        props.append(b);
      }
      col.append(props);
      const cash = h('label', 'tr-cash', '<span>Cash</span>');
      const input = h('input') as HTMLInputElement;
      input.type = 'number';
      input.min = '0';
      input.max = String(p.cash);
      input.step = '10';
      input.value = String(st[cashKey]);
      input.addEventListener('change', () => {
        st[cashKey] = Math.max(0, Math.min(p.cash, Math.floor(Number(input.value) || 0)));
        draw();
      });
      cash.append(input);
      col.append(cash);
      if (p.getOut.length) {
        const cards = h('label', 'tr-cash', `<span>Captain's Rescue (has ${p.getOut.length})</span>`);
        const ci = h('input') as HTMLInputElement;
        ci.type = 'number';
        ci.min = '0';
        ci.max = String(p.getOut.length);
        ci.value = String(st[cardKey]);
        ci.addEventListener('change', () => {
          st[cardKey] = Math.max(0, Math.min(p.getOut.length, Math.floor(Number(ci.value) || 0)));
          draw();
        });
        cards.append(ci);
        col.append(cards);
      }
      return col;
    };

    const draw = () => {
      body.innerHTML = '<h2>Propose a Trade</h2>';
      const tabs = h('div', 'seg');
      for (const o of others) {
        tabs.append(
          button(`${tokenBadge(o.token, o.color, 'tok tiny')} ${esc(o.name)}`, o.id === st.to ? 'on' : '', () => {
            st.to = o.id;
            st.get.clear();
            st.getCash = 0;
            st.getCards = 0;
            draw();
          }),
        );
      }
      body.append(tabs);
      const cols = h('div', 'tr-cols');
      cols.append(column(me, st.give, 'giveCash', 'giveCards', 'You give'), h('div', 'tr-swap', '&#8644;'), column(st.to, st.get, 'getCash', 'getCards', `${esc(g.player(st.to).name)} gives`));
      body.append(cols);
      const err = g.validateTrade(offer());
      const foot = h('div', 'tr-foot');
      const partnerAI = g.player(st.to).ai;
      if (partnerAI && !err) {
        const v = evaluateTrade(g, st.to, offer());
        const mood = v > 15 ? ['keen', 'looks interested'] : v > -80 ? ['meh', 'is on the fence'] : ['no', 'looks unimpressed'];
        foot.innerHTML = `<span class="mood ${mood[0]}">${esc(g.player(st.to).name)} ${mood[1]}</span>`;
      } else if (err) {
        foot.innerHTML = `<span class="hint">${esc(err)}</span>`;
      }
      foot.append(button('Cancel', '', () => m.close()), button('Propose Trade', 'primary', () => this.propose(offer(), m), { disabled: !!err }));
      body.append(foot);
    };
    draw();
  }

  private async propose(o: TradeOffer, m: { close: () => void }) {
    const g = this.g!;
    const partner = g.player(o.to);
    if (partner.ai) {
      if (acceptsTrade(g, o.to, o)) {
        m.close();
        toast(`<b>${esc(partner.name)}</b>: "Deal!"`, 'buy');
        this.act((e) => e.executeTrade(o));
      } else {
        sfx('bad');
        toast(`<b>${esc(partner.name)}</b>: "${DECLINES[Math.floor(Math.random() * DECLINES.length)]}"`, 'bad');
      }
      return;
    }
    m.close();
    const from = g.player(o.from);
    if (this.humanCount() > 1) await this.handoff(partner, `${from.name} is offering you a trade.`);
    const yes = await this.reviewTrade(o, `${from.name} offers you a trade`);
    this.lastHuman = partner.id;
    if (yes) this.act((e) => e.executeTrade(o));
    else {
      toast(`<b>${esc(partner.name)}</b> declines the trade.`, 'bad');
      this.pump();
    }
  }

  private reviewTrade(o: TradeOffer, title: string): Promise<boolean> {
    const g = this.g!;
    return new Promise((resolve) => {
      const a = g.player(o.from);
      const b = g.player(o.to);
      const list = (props: number[], cash: number, cards: number) =>
        [
          ...props.map((i) => {
            const sp = SPACES[i];
            const color = sp.group ? GROUPS[sp.group].color : sp.kind === 'route' ? '#2a3c4f' : '#8a93a6';
            return `<li><i style="background:${color}"></i>${esc(sp.name)}${g.prop(i).mortgaged ? ' <em class="tag bad">M</em>' : ''}</li>`;
          }),
          cash ? `<li class="cash">${money(cash)}</li>` : '',
          cards ? `<li>Captain's Rescue &times;${cards}</li>` : '',
        ].join('') || '<li class="none">Nothing</li>';
      const body = h(
        'div',
        'trade review',
        `<h2>${esc(title)}</h2><div class="tr-cols">
          <div class="tr-col" style="--seat:${a.color}"><div class="tr-head">${tokenBadge(a.token, a.color, 'tok tiny')}<b>${esc(a.name)} gives</b></div><ul>${list(o.give, o.giveCash, o.giveCards)}</ul></div>
          <div class="tr-swap">&#8644;</div>
          <div class="tr-col" style="--seat:${b.color}"><div class="tr-head">${tokenBadge(b.token, b.color, 'tok tiny')}<b>${esc(b.name)} gives</b></div><ul>${list(o.get, o.getCash, o.getCards)}</ul></div>
        </div>`,
      );
      let done = false;
      const finish = (v: boolean) => {
        if (done) return;
        done = true;
        m.close();
        resolve(v);
      };
      const foot = h('div', 'tr-foot');
      foot.append(button('Decline', 'danger', () => finish(false)), button('Accept', 'primary', () => finish(true)));
      body.append(foot);
      const m = openModal('review', body, { cls: 'trade-wrap', dismissable: false });
      sfx('trade');
    });
  }

  private async handleAiOffer(o: TradeOffer, gen: number) {
    const g = this.g!;
    const from = g.player(o.from);
    const to = g.player(o.to);
    if (to.ai) {
      if (acceptsTrade(g, o.to, o)) g.executeTrade(o);
      return;
    }
    if (this.humanCount() > 1 && this.lastHuman !== to.id) {
      await this.handoff(to, `${from.name} wants to trade with you.`);
      if (gen !== this.gen) return;
    }
    const yes = await this.reviewTrade(o, `${from.name} proposes a trade`);
    if (gen !== this.gen) return;
    if (yes && !g.validateTrade(o)) g.executeTrade(o);
    else toast(`You turn down ${esc(from.name)}'s offer.`, 'info');
  }

  // ---------------------------------------------------------------- victory

  private showVictory(force = false) {
    const g = this.g!;
    if (this.victoryShown && !force) return;
    this.victoryShown = true;
    const w = g.player(g.s.winner ?? 0);
    if (!force) sfx('victory');
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    const ranked = g.s.players.slice().sort((a, b) => {
      if (a.id === w.id) return -1;
      if (b.id === w.id) return 1;
      return b.outRound - a.outRound || g.netWorth(b.id) - g.netWorth(a.id);
    });
    const rows = ranked
      .map(
        (p, k) => `<tr class="${p.id === w.id ? 'win' : ''}"><td>${k + 1}</td><td>${tokenBadge(p.token, p.color, 'tok tiny')} ${esc(p.name)}</td><td>${money(g.netWorth(p.id))}</td><td>${g.owned(p.id).length}</td><td>${money(p.stats.rentCollected)}</td><td>${money(p.stats.rentPaid)}</td><td>${p.stats.built}</td><td>${p.stats.laps}</td></tr>`,
      )
      .join('');
    const body = h(
      'div',
      'victory',
      `<canvas class="confetti"></canvas>
      <div class="v-inner"><small>THE SUDS EMPIRE BELONGS TO</small>
      <div class="v-tok">${tokenBadge(w.token, w.color, 'tok huge')}</div>
      <h1>${esc(w.name)}</h1><p>${esc(TOKEN_BY_ID[w.token].name)} wins after ${g.s.round} rounds!</p>
      <table class="v-stats"><thead><tr><th>#</th><th>Player</th><th>Net worth</th><th>Props</th><th>Rent in</th><th>Rent out</th><th>Built</th><th>Laps</th></tr></thead><tbody>${rows}</tbody></table></div>`,
    );
    const foot = h('div', 'v-foot');
    foot.append(
      button('Play Again', 'primary big', () => this.start(this.seats.length ? this.seats : g.s.players.map((p) => ({ name: p.name, token: p.token, ai: p.ai, color: p.color })))),
      button('New Setup', '', () => {
        closeAll();
        this.showSetupScreen(null);
      }),
      button('Arcade Hub', 'ghost', () => (location.href = '../')),
    );
    body.querySelector('.v-inner')!.append(foot);
    openModal('victory', body, { cls: 'victory-wrap', dismissable: false });
    confetti(body.querySelector('canvas') as HTMLCanvasElement, w.color);
  }

  // ---------------------------------------------------------------- menus and keys

  async newGame() {
    if (this.g && this.g.s.phase !== 'gameover') {
      const ok = await confirmBox('Start a new game?', 'Your current game is saved and can be resumed from the setup screen until you start a new one.', 'Go to setup');
      if (!ok) return;
    }
    this.gen++;
    this.pumping = false;
    closeAll();
    this.showSetupScreen();
  }

  showRules() {
    openModal(
      'rules',
      `<div class="rules"><h2>How to play Suds Empire</h2>
      <ul>
        <li><b>Goal:</b> be the last laundry tycoon standing. Everyone starts with $1,500.</li>
        <li><b>Roll and move.</b> Doubles roll again; three doubles in a row sends you to the <b>Lint Trap</b>. Pass <b>GO / Wash Day</b> to collect $200.</li>
        <li><b>Buy</b> unowned properties, Delivery Routes and Utilities, or send them to <b>auction</b> where everyone can bid.</li>
        <li><b>Rent:</b> owning a full colour set doubles the base rent. Delivery Routes pay $25 / $50 / $100 / $200; Utilities pay 4&times; or 10&times; the dice.</li>
        <li><b>Build</b> ${icon('laundromat', 'ico-lm')} Laundromats evenly across a full colour set, then upgrade 4 Laundromats to a ${icon('plant', 'ico-plant')} <b>Commercial Laundry Plant</b> for top rent.</li>
        <li><b>Spin Cycle</b> and <b>Wash Day Chest</b> cards bring windfalls, repairs and surprises.</li>
        <li><b>Lint Trap:</b> pay $50, play a Captain's Rescue card, or try to roll doubles. After 3 failed rolls you pay $50 and move.</li>
        <li><b>Short on cash?</b> Sell buildings for half price or mortgage properties. If you still cannot pay, you are washed out.</li>
        <li>Click any space for its <b>Property Deed</b>. Click a player to see their empire. <b>Trade</b> properties, cash and Captain's Rescue cards on your turn.</li>
        <li>Keys: <b>Space / Enter</b> main action, <b>M</b> manage, <b>T</b> trade, <b>Esc</b> close.</li>
      </ul></div>`,
      { cls: 'rules-wrap' },
    );
  }

  private onKey(e: KeyboardEvent) {
    if (!this.g || this.els.setup.classList.contains('show')) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'Escape') {
      const t = topModal();
      if (t && t.el.querySelector('.modal-x')) t.close();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      const t = topModal();
      const scope = t ? t.box : this.els.panel;
      const primary = scope.querySelector('.btn.primary:not(:disabled)') as HTMLButtonElement | null;
      if (primary) {
        e.preventDefault();
        primary.click();
      }
      return;
    }
    if (topModal()) return;
    if (e.key === 'm' || e.key === 'M') {
      const mgr = this.manager();
      if (mgr >= 0) this.openManage(mgr);
    } else if (e.key === 't' || e.key === 'T') {
      const g = this.g;
      if (!this.pumping && !g.cur.ai && (g.s.phase === 'roll' || g.s.phase === 'end')) this.openTrade();
    }
  }
}

function confetti(cv: HTMLCanvasElement, accent: string) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const resize = () => {
    const r = cv.getBoundingClientRect();
    cv.width = Math.max(1, Math.round(r.width * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
  };
  resize();
  const ctx = cv.getContext('2d')!;
  const colors = [accent, '#fcd116', '#8fd3f4', '#e85fa6', '#ffffff', '#1fa55a'];
  const parts = Array.from({ length: 160 }, () => ({
    x: Math.random(),
    y: -Math.random() * 0.6,
    vx: (Math.random() - 0.5) * 0.002,
    vy: 0.0018 + Math.random() * 0.003,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.2,
    s: 5 + Math.random() * 7,
    c: colors[Math.floor(Math.random() * colors.length)],
    bubble: Math.random() < 0.25,
  }));
  const t0 = performance.now();
  const frame = (now: number) => {
    if (!cv.isConnected) return;
    const W = cv.width;
    const H = cv.height;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      if (p.y > 1.05 && now - t0 < 6000) {
        p.y = -0.05;
        p.x = Math.random();
      }
      const x = p.x * W;
      const y = p.y * H;
      const s = p.s * dpr;
      if (p.bubble) {
        ctx.beginPath();
        ctx.arc(x, y, s * 0.9, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 1.5 * dpr;
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-s / 2, -s / 4, s, s / 2);
        ctx.restore();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.addEventListener('resize', resize);
}
