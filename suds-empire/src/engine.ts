// The Suds Empire rules engine. All game state lives in one JSON-serialisable object so a match can
// be saved to localStorage after every action and resumed after a refresh. The engine never waits:
// each method applies one action and moves the game to its next phase, and the UI animates the
// result (dice, token hops, card reveals) before asking for the next action.

import {
  CardDef,
  DECKS,
  DECK_NAME,
  DeckId,
  GO_SALARY,
  GROUPS,
  GROUP_MEMBERS,
  JAIL,
  JAIL_FINE,
  LAUNDROMAT_SUPPLY,
  OWNABLE,
  PLANT_LEVEL,
  PLANT_SUPPLY,
  ROUTES,
  ROUTE_RENT,
  SPACES,
  START_CASH,
  TokenId,
  UTILITIES,
  UTILITY_MULT,
  mortgageValue,
  unmortgageCost,
} from './data';

export type Phase = 'roll' | 'move' | 'buy' | 'auction' | 'card' | 'debt' | 'end' | 'gameover';

export interface PlayerStats {
  rentPaid: number;
  rentCollected: number;
  laps: number;
  bought: number;
  built: number;
  turns: number;
  jailed: number;
}

export interface PlayerState {
  id: number;
  name: string;
  token: TokenId;
  color: string;
  ai: boolean;
  cash: number;
  pos: number;
  inJail: boolean;
  jailTurns: number;
  /** Captain's Rescue cards held, by the deck they came from. */
  getOut: DeckId[];
  bankrupt: boolean;
  /** Round in which the player went bankrupt (for the final standings). */
  outRound: number;
  stats: PlayerStats;
}

export interface PropState {
  /** Seat index of the owner, or -1 when the bank owns it. */
  owner: number;
  /** 0-4 Laundromats, 5 = Commercial Laundry Plant. */
  level: number;
  mortgaged: boolean;
}

export interface Auction {
  space: number;
  high: number;
  /** Highest bidder, or -1 before the first bid. */
  bidder: number;
  /** Players still in the bidding. */
  active: number[];
  /** Whose turn it is to bid or pass. */
  current: number;
}

export interface Debt {
  debtor: number;
  /** Seat index of the creditor, or -1 for the bank. */
  creditor: number;
  amount: number;
  reason: string;
}

export interface PendingMove {
  from: number;
  to: number;
  steps: number;
  backwards: boolean;
  /** Sent straight to the Lint Trap: the token flies rather than hops. */
  jail: boolean;
}

export type LandingMod = 'route2' | 'util10' | null;

export interface LogEntry {
  text: string;
  kind: 'info' | 'money' | 'buy' | 'build' | 'jail' | 'card' | 'turn' | 'bad' | 'win';
  player: number;
}

export interface SeatSetup {
  name: string;
  token: TokenId;
  ai: boolean;
  color: string;
}

export interface GameState {
  version: 1;
  players: PlayerState[];
  props: (PropState | null)[];
  turn: number;
  phase: Phase;
  /** Phase to return to once all debts are settled. */
  resume: Phase | null;
  dice: [number, number];
  doubles: number;
  extraRoll: boolean;
  move: PendingMove | null;
  landingMod: LandingMod;
  card: { deck: DeckId; id: number } | null;
  auction: Auction | null;
  debts: Debt[];
  decks: Record<DeckId, number[]>;
  supply: { laundromats: number; plants: number };
  seed: number;
  round: number;
  log: LogEntry[];
  winner: number | null;
  /** Round when an AI last offered a given trade, keyed `from>to:space`. */
  tradeMemo: Record<string, number>;
}

export type GameEvent =
  | { type: 'dice'; dice: [number, number] }
  | { type: 'passGo'; player: number }
  | { type: 'cash'; player: number; delta: number }
  | { type: 'rent'; from: number; to: number; amount: number; space: number; detail: string }
  | { type: 'buy'; player: number; space: number; price: number }
  | { type: 'build'; player: number; space: number; level: number }
  | { type: 'sell'; player: number; space: number; level: number }
  | { type: 'mortgage'; player: number; space: number; on: boolean }
  | { type: 'jail'; player: number }
  | { type: 'free'; player: number }
  | { type: 'card'; player: number; card: CardDef }
  | { type: 'auction'; space: number; winner: number; amount: number }
  | { type: 'bid'; player: number; amount: number }
  | { type: 'tax'; player: number; amount: number }
  | { type: 'trade'; a: number; b: number }
  | { type: 'bankrupt'; player: number; creditor: number }
  | { type: 'win'; player: number };

export interface TradeOffer {
  from: number;
  to: number;
  /** Spaces `from` gives to `to`. */
  give: number[];
  /** Spaces `to` gives to `from`. */
  get: number[];
  giveCash: number;
  getCash: number;
  giveCards: number;
  getCards: number;
}

const LOG_MAX = 250;

function nextSeed(s: number): [number, number] {
  // mulberry32
  let t = (s + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return [t, ((r ^ (r >>> 14)) >>> 0) / 4294967296];
}

export function createGame(seats: SeatSetup[], seed = (Math.random() * 2 ** 31) | 0): GameState {
  if (seats.length < 2 || seats.length > 4) throw new Error('Suds Empire needs 2 to 4 players');
  const props: (PropState | null)[] = SPACES.map((s) => (s.price !== undefined ? { owner: -1, level: 0, mortgaged: false } : null));
  const state: GameState = {
    version: 1,
    players: seats.map((s, id) => ({
      id,
      name: s.name,
      token: s.token,
      color: s.color,
      ai: s.ai,
      cash: START_CASH,
      pos: 0,
      inJail: false,
      jailTurns: 0,
      getOut: [],
      bankrupt: false,
      outRound: 0,
      stats: { rentPaid: 0, rentCollected: 0, laps: 0, bought: 0, built: 0, turns: 0, jailed: 0 },
    })),
    props,
    turn: 0,
    phase: 'roll',
    resume: null,
    dice: [1, 1],
    doubles: 0,
    extraRoll: false,
    move: null,
    landingMod: null,
    card: null,
    auction: null,
    debts: [],
    decks: { spin: [], chest: [] },
    supply: { laundromats: LAUNDROMAT_SUPPLY, plants: PLANT_SUPPLY },
    seed,
    round: 1,
    log: [],
    winner: null,
    tradeMemo: {},
  };
  const g = new Engine(state);
  state.decks.spin = g.shuffle(DECKS.spin.map((c) => c.id));
  state.decks.chest = g.shuffle(DECKS.chest.map((c) => c.id));
  g.log(`${state.players[0].name} goes first. Wash day is here!`, 'turn', 0);
  g.events = [];
  return state;
}

export class Engine {
  events: GameEvent[] = [];
  constructor(public s: GameState) {}

  // ---------------------------------------------------------------- helpers

  rand(): number {
    const [seed, r] = nextSeed(this.s.seed);
    this.s.seed = seed;
    return r;
  }

  shuffle<T>(a: T[]): T[] {
    const out = a.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  log(text: string, kind: LogEntry['kind'] = 'info', player = -1) {
    this.s.log.push({ text, kind, player });
    if (this.s.log.length > LOG_MAX) this.s.log.splice(0, this.s.log.length - LOG_MAX);
  }

  get cur(): PlayerState {
    return this.s.players[this.s.turn];
  }

  player(id: number): PlayerState {
    return this.s.players[id];
  }

  prop(i: number): PropState {
    const p = this.s.props[i];
    if (!p) throw new Error(`Space ${i} cannot be owned`);
    return p;
  }

  name(id: number): string {
    return id < 0 ? 'the Bank' : this.s.players[id].name;
  }

  active(): PlayerState[] {
    return this.s.players.filter((p) => !p.bankrupt);
  }

  /** The player whose input the game is waiting for. */
  actor(): number {
    const s = this.s;
    if (s.phase === 'auction' && s.auction) return s.auction.current;
    if (s.phase === 'debt' && s.debts.length) return s.debts[0].debtor;
    return s.turn;
  }

  owned(pid: number): number[] {
    return OWNABLE.filter((i) => this.prop(i).owner === pid);
  }

  ownsGroup(pid: number, space: number): boolean {
    const g = SPACES[space].group;
    return !!g && GROUP_MEMBERS[g].every((m) => this.prop(m).owner === pid);
  }

  groupOf(space: number): number[] {
    const g = SPACES[space].group;
    return g ? GROUP_MEMBERS[g] : [space];
  }

  groupHasBuildings(space: number): boolean {
    const g = SPACES[space].group;
    return !!g && GROUP_MEMBERS[g].some((m) => this.prop(m).level > 0);
  }

  buildingCounts(pid: number): { laundromats: number; plants: number } {
    let laundromats = 0;
    let plants = 0;
    for (const i of this.owned(pid)) {
      const l = this.prop(i).level;
      if (l === PLANT_LEVEL) plants++;
      else laundromats += l;
    }
    return { laundromats, plants };
  }

  netWorth(pid: number): number {
    const p = this.s.players[pid];
    if (p.bankrupt) return 0;
    let w = p.cash;
    for (const i of this.owned(pid)) {
      const st = this.prop(i);
      w += st.mortgaged ? mortgageValue(i) : SPACES[i].price ?? 0;
      const g = SPACES[i].group;
      if (g) w += st.level * GROUPS[g].buildCost;
    }
    return w;
  }

  /** Cash the player could raise by selling every building and mortgaging every property. */
  liquidValue(pid: number): number {
    let v = this.s.players[pid].cash;
    for (const i of this.owned(pid)) {
      const st = this.prop(i);
      const g = SPACES[i].group;
      if (g) v += (st.level * GROUPS[g].buildCost) / 2;
      if (!st.mortgaged) v += mortgageValue(i);
    }
    return Math.floor(v);
  }

  // ---------------------------------------------------------------- rent

  rentFor(space: number, diceTotal = this.s.dice[0] + this.s.dice[1], mod: LandingMod = null): { amount: number; detail: string } {
    const sp = SPACES[space];
    const st = this.prop(space);
    if (st.owner < 0 || st.mortgaged) return { amount: 0, detail: st.mortgaged ? 'mortgaged' : 'unowned' };
    if (sp.kind === 'route') {
      const n = ROUTES.filter((r) => this.prop(r).owner === st.owner).length;
      const base = ROUTE_RENT[n];
      if (mod === 'route2') return { amount: base * 2, detail: `${n} route${n > 1 ? 's' : ''} owned, doubled by Rush Delivery` };
      return { amount: base, detail: `${n} route${n > 1 ? 's' : ''} owned` };
    }
    if (sp.kind === 'utility') {
      const n = UTILITIES.filter((u) => this.prop(u).owner === st.owner).length;
      const mult = mod === 'util10' ? 10 : UTILITY_MULT[n];
      return { amount: mult * diceTotal, detail: `${mult}x dice roll of ${diceTotal}` };
    }
    const rent = sp.rent!;
    if (st.level === PLANT_LEVEL) return { amount: rent[5], detail: 'with a Commercial Laundry Plant' };
    if (st.level > 0) return { amount: rent[st.level], detail: `with ${st.level} Laundromat${st.level > 1 ? 's' : ''}` };
    if (this.ownsGroup(st.owner, space)) return { amount: rent[0] * 2, detail: 'full colour set, double rent' };
    return { amount: rent[0], detail: 'base rent' };
  }

  // ---------------------------------------------------------------- money

  private give(pid: number, amount: number) {
    if (pid < 0 || amount === 0) return;
    this.s.players[pid].cash += amount;
    this.events.push({ type: 'cash', player: pid, delta: amount });
  }

  /** Charge a player. If they cannot cover it the amount becomes a debt they must settle. */
  charge(pid: number, amount: number, creditor: number, reason: string): boolean {
    if (amount <= 0) return true;
    const p = this.s.players[pid];
    if (p.cash >= amount) {
      p.cash -= amount;
      this.events.push({ type: 'cash', player: pid, delta: -amount });
      this.give(creditor, amount);
      return true;
    }
    this.s.debts.push({ debtor: pid, creditor, amount, reason });
    this.log(`${p.name} owes $${amount} to ${this.name(creditor)} (${reason}) and must raise funds.`, 'bad', pid);
    return false;
  }

  /** Move to `next`, unless debts are outstanding, in which case settle them first. */
  private settle(next: Phase) {
    if (this.s.debts.length) {
      this.s.phase = 'debt';
      this.s.resume = next;
    } else {
      this.s.phase = next;
      this.s.resume = null;
    }
    if (next === 'end' || next === 'roll') this.s.landingMod = null;
  }

  private afterLanding(): Phase {
    const p = this.cur;
    if (p.bankrupt) return 'end';
    return this.s.extraRoll && !p.inJail ? 'roll' : 'end';
  }

  // ---------------------------------------------------------------- rolling and moving

  roll(forced?: [number, number]): boolean {
    const s = this.s;
    if (s.phase !== 'roll') return false;
    const p = this.cur;
    const d: [number, number] = forced ?? [1 + Math.floor(this.rand() * 6), 1 + Math.floor(this.rand() * 6)];
    s.dice = d;
    this.events.push({ type: 'dice', dice: d });
    const total = d[0] + d[1];
    const dbl = d[0] === d[1];
    if (p.inJail) {
      if (dbl) {
        p.inJail = false;
        p.jailTurns = 0;
        s.extraRoll = false;
        this.log(`${p.name} rolls ${d[0]} + ${d[1]}: doubles! Out of the Lint Trap.`, 'jail', p.id);
        this.events.push({ type: 'free', player: p.id });
        this.startMove(total);
        return true;
      }
      p.jailTurns++;
      if (p.jailTurns >= 3) {
        this.log(`${p.name} misses doubles a third time, pays the $${JAIL_FINE} fine and leaves the Lint Trap.`, 'jail', p.id);
        p.inJail = false;
        p.jailTurns = 0;
        s.extraRoll = false;
        this.charge(p.id, JAIL_FINE, -1, 'Lint Trap fine');
        this.events.push({ type: 'free', player: p.id });
        this.startMove(total);
        return true;
      }
      this.log(`${p.name} rolls ${d[0]} + ${d[1]}, no doubles. Still stuck in the Lint Trap (try ${p.jailTurns} of 3).`, 'jail', p.id);
      s.extraRoll = false;
      this.settle('end');
      return true;
    }
    if (dbl) {
      s.doubles++;
      if (s.doubles >= 3) {
        this.log(`${p.name} rolls a third double in a row. Too much spin! Off to the Lint Trap.`, 'jail', p.id);
        this.sendToJail(p.id);
        return true;
      }
      s.extraRoll = true;
    } else {
      s.extraRoll = false;
    }
    this.log(`${p.name} rolls ${d[0]} + ${d[1]} = ${total}${dbl ? ' (doubles!)' : ''}.`, 'info', p.id);
    this.startMove(total);
    return true;
  }

  private startMove(steps: number) {
    const p = this.cur;
    const from = p.pos;
    const to = (from + steps) % 40;
    if (from + steps >= 40) this.passGo(p.id);
    p.pos = to;
    this.s.move = { from, to, steps, backwards: false, jail: false };
    this.settle('move');
  }

  private passGo(pid: number) {
    const p = this.s.players[pid];
    p.stats.laps++;
    this.give(pid, GO_SALARY);
    this.events.push({ type: 'passGo', player: pid });
    this.log(`${p.name} passes GO / Wash Day and collects $${GO_SALARY}.`, 'money', pid);
  }

  sendToJail(pid: number) {
    const s = this.s;
    const p = s.players[pid];
    const from = p.pos;
    p.pos = JAIL;
    p.inJail = true;
    p.jailTurns = 0;
    p.stats.jailed++;
    s.doubles = 0;
    s.extraRoll = false;
    this.events.push({ type: 'jail', player: pid });
    s.move = { from, to: JAIL, steps: 0, backwards: false, jail: true };
    this.settle('move');
  }

  /** Called by the UI once the token animation finishes: resolves the space the player landed on. */
  land(): boolean {
    const s = this.s;
    if (s.phase !== 'move') return false;
    const mv = s.move;
    s.move = null;
    const p = this.cur;
    if (mv?.jail || p.bankrupt) {
      this.settle(this.afterLanding());
      return true;
    }
    const sp = SPACES[p.pos];
    switch (sp.kind) {
      case 'gotojail':
        this.log(`${p.name} lands on Go To Lint Trap!`, 'jail', p.id);
        this.sendToJail(p.id);
        return true;
      case 'tax':
        this.log(`${p.name} pays $${sp.tax} ${sp.name}.`, 'money', p.id);
        this.events.push({ type: 'tax', player: p.id, amount: sp.tax! });
        this.charge(p.id, sp.tax!, -1, sp.name);
        break;
      case 'spin':
      case 'chest':
        this.draw(sp.kind);
        return true;
      case 'property':
      case 'route':
      case 'utility': {
        const st = this.prop(p.pos);
        if (st.owner < 0) {
          s.phase = 'buy';
          return true;
        }
        if (st.owner === p.id) {
          this.log(`${p.name} visits their own ${sp.name}.`, 'info', p.id);
        } else if (st.mortgaged) {
          this.log(`${sp.name} is mortgaged, so ${p.name} pays no rent.`, 'info', p.id);
        } else {
          const { amount, detail } = this.rentFor(p.pos, s.dice[0] + s.dice[1], s.landingMod);
          const owner = s.players[st.owner];
          this.log(`${p.name} pays ${owner.name} $${amount} rent for ${sp.name} (${detail}).`, 'money', p.id);
          this.events.push({ type: 'rent', from: p.id, to: owner.id, amount, space: p.pos, detail });
          p.stats.rentPaid += amount;
          owner.stats.rentCollected += amount;
          this.charge(p.id, amount, owner.id, `rent for ${sp.name}`);
        }
        break;
      }
      case 'free':
        this.log(`${p.name} relaxes on Free Folding.`, 'info', p.id);
        break;
      case 'jail':
        this.log(`${p.name} is just folding at the Lint Trap.`, 'info', p.id);
        break;
      default:
        break;
    }
    s.landingMod = null;
    this.settle(this.afterLanding());
    return true;
  }

  // ---------------------------------------------------------------- buying and auctions

  buy(): boolean {
    const s = this.s;
    if (s.phase !== 'buy') return false;
    const p = this.cur;
    const price = SPACES[p.pos].price!;
    if (p.cash < price) return false;
    p.cash -= price;
    this.events.push({ type: 'cash', player: p.id, delta: -price });
    this.prop(p.pos).owner = p.id;
    p.stats.bought++;
    this.events.push({ type: 'buy', player: p.id, space: p.pos, price });
    this.log(`${p.name} buys ${SPACES[p.pos].name} for $${price}.`, 'buy', p.id);
    s.landingMod = null;
    this.settle(this.afterLanding());
    return true;
  }

  decline(): boolean {
    const s = this.s;
    if (s.phase !== 'buy') return false;
    const p = this.cur;
    const order: number[] = [];
    for (let k = 1; k <= s.players.length; k++) {
      const q = s.players[(p.id + k) % s.players.length];
      if (!q.bankrupt) order.push(q.id);
    }
    s.auction = { space: p.pos, high: 0, bidder: -1, active: order, current: order[0] };
    s.phase = 'auction';
    this.log(`${p.name} passes on ${SPACES[p.pos].name}. It goes up for auction!`, 'buy', p.id);
    return true;
  }

  minBid(): number {
    const a = this.s.auction;
    if (!a) return 0;
    return a.bidder < 0 ? 10 : a.high + 1;
  }

  /** True when the player can't afford even the minimum bid, so passing is their only move. */
  cantOutbid(pid: number): boolean {
    return !!this.s.auction && this.s.players[pid].cash < this.minBid();
  }

  /** Why a bid is invalid, or null when it would be accepted. */
  bidError(pid: number, amount: number): string | null {
    const a = this.s.auction;
    if (this.s.phase !== 'auction' || !a) return 'There is no auction running.';
    if (a.current !== pid) return `It is ${this.name(a.current)}'s turn to bid.`;
    const min = this.minBid();
    const cash = this.s.players[pid].cash;
    if (cash < min) {
      return a.bidder < 0
        ? `Not enough cash for the $${min} opening bid (you have $${cash}).`
        : `Not enough cash to beat $${a.high} (you have $${cash}).`;
    }
    if (!Number.isFinite(amount)) return `Enter a bid between $${min} and $${cash}.`;
    const v = Math.floor(amount);
    if (v < min || v > cash) return `Bid between $${min} and $${cash}.`;
    return null;
  }

  bid(pid: number, amount: number): boolean {
    const a = this.s.auction;
    if (this.bidError(pid, amount) || !a) return false;
    amount = Math.floor(amount);
    a.high = amount;
    a.bidder = pid;
    this.events.push({ type: 'bid', player: pid, amount });
    this.log(`${this.name(pid)} bids $${amount}.`, 'buy', pid);
    this.advanceAuction(pid);
    return true;
  }

  passBid(pid: number): boolean {
    const a = this.s.auction;
    if (this.s.phase !== 'auction' || !a || a.current !== pid) return false;
    a.active = a.active.filter((x) => x !== pid);
    this.log(`${this.name(pid)} drops out of the auction.`, 'info', pid);
    this.advanceAuction(pid);
    return true;
  }

  private advanceAuction(from: number) {
    const s = this.s;
    const a = s.auction!;
    const done = a.active.length === 0 || (a.active.length === 1 && a.active[0] === a.bidder);
    if (done) {
      this.finishAuction();
      return;
    }
    const n = s.players.length;
    for (let k = 1; k <= n; k++) {
      const c = (from + k) % n;
      if (a.active.includes(c) && c !== a.bidder) {
        a.current = c;
        return;
      }
    }
    this.finishAuction();
  }

  private finishAuction() {
    const s = this.s;
    const a = s.auction!;
    const sp = SPACES[a.space];
    if (a.bidder >= 0) {
      const w = s.players[a.bidder];
      w.cash -= a.high;
      this.events.push({ type: 'cash', player: w.id, delta: -a.high });
      this.prop(a.space).owner = w.id;
      w.stats.bought++;
      this.events.push({ type: 'auction', space: a.space, winner: w.id, amount: a.high });
      this.log(`${w.name} wins the auction for ${sp.name} at $${a.high}!`, 'buy', w.id);
    } else {
      this.events.push({ type: 'auction', space: a.space, winner: -1, amount: 0 });
      this.log(`Nobody bids. ${sp.name} stays with the Bank.`, 'info');
    }
    s.auction = null;
    s.landingMod = null;
    this.settle(this.afterLanding());
  }

  // ---------------------------------------------------------------- cards

  private draw(deck: DeckId) {
    const s = this.s;
    const id = s.decks[deck].shift()!;
    const card = DECKS[deck][id];
    if (card.effect.t !== 'getOut') s.decks[deck].push(id);
    s.card = { deck, id };
    s.phase = 'card';
    this.events.push({ type: 'card', player: s.turn, card });
    this.log(`${this.cur.name} draws ${DECK_NAME[deck]}: "${card.title}"`, 'card', s.turn);
  }

  currentCard(): CardDef | null {
    const c = this.s.card;
    return c ? DECKS[c.deck][c.id] : null;
  }

  /** Apply the card currently shown (called when the player dismisses the card modal). */
  applyCard(): boolean {
    const s = this.s;
    if (s.phase !== 'card' || !s.card) return false;
    const card = DECKS[s.card.deck][s.card.id];
    s.card = null;
    const p = this.cur;
    const e = card.effect;
    switch (e.t) {
      case 'cash':
        if (e.amount > 0) {
          this.give(p.id, e.amount);
          this.log(`${p.name} collects $${e.amount}.`, 'money', p.id);
        } else {
          this.log(`${p.name} pays $${-e.amount}.`, 'money', p.id);
          this.charge(p.id, -e.amount, -1, card.title);
        }
        break;
      case 'advance': {
        const steps = (e.to - p.pos + 40) % 40 || 40;
        this.startMove(steps);
        return true;
      }
      case 'back': {
        const from = p.pos;
        p.pos = (p.pos - e.steps + 40) % 40;
        s.move = { from, to: p.pos, steps: e.steps, backwards: true, jail: false };
        this.settle('move');
        return true;
      }
      case 'nearestRoute':
      case 'nearestUtility': {
        const list = e.t === 'nearestRoute' ? ROUTES : UTILITIES;
        const target = list.find((r) => r > p.pos) ?? list[0];
        s.landingMod = e.t === 'nearestRoute' ? 'route2' : 'util10';
        this.startMove((target - p.pos + 40) % 40);
        return true;
      }
      case 'jail':
        this.sendToJail(p.id);
        return true;
      case 'getOut':
        p.getOut.push(card.deck);
        this.log(`${p.name} keeps the Captain's Rescue card.`, 'card', p.id);
        break;
      case 'repairs': {
        const { laundromats, plants } = this.buildingCounts(p.id);
        const cost = laundromats * e.perLaundromat + plants * e.perPlant;
        if (!cost) {
          this.log(`${p.name} has no buildings to repair.`, 'card', p.id);
          break;
        }
        this.log(`${p.name} pays $${cost} for ${laundromats} Laundromat${laundromats === 1 ? '' : 's'} and ${plants} Plant${plants === 1 ? '' : 's'}.`, 'money', p.id);
        this.charge(p.id, cost, -1, card.title);
        break;
      }
      case 'payEach':
        for (const q of this.active()) {
          if (q.id === p.id) continue;
          this.charge(p.id, e.amount, q.id, card.title);
        }
        this.log(`${p.name} pays every player $${e.amount}.`, 'money', p.id);
        break;
      case 'collectEach':
        for (const q of this.active()) {
          if (q.id === p.id) continue;
          this.charge(q.id, e.amount, p.id, card.title);
        }
        this.log(`Every player pays ${p.name} $${e.amount}.`, 'money', p.id);
        break;
    }
    s.landingMod = null;
    this.settle(this.afterLanding());
    return true;
  }

  // ---------------------------------------------------------------- Lint Trap

  payJail(): boolean {
    const p = this.cur;
    if (this.s.phase !== 'roll' || !p.inJail || p.cash < JAIL_FINE) return false;
    this.charge(p.id, JAIL_FINE, -1, 'Lint Trap fine');
    p.inJail = false;
    p.jailTurns = 0;
    this.events.push({ type: 'free', player: p.id });
    this.log(`${p.name} pays $${JAIL_FINE} to get out of the Lint Trap.`, 'jail', p.id);
    return true;
  }

  useGetOut(): boolean {
    const p = this.cur;
    if (this.s.phase !== 'roll' || !p.inJail || !p.getOut.length) return false;
    const deck = p.getOut.shift()!;
    const id = DECKS[deck].find((c) => c.effect.t === 'getOut')!.id;
    this.s.decks[deck].push(id);
    p.inJail = false;
    p.jailTurns = 0;
    this.events.push({ type: 'free', player: p.id });
    this.log(`${p.name} plays Captain's Rescue and walks out of the Lint Trap!`, 'jail', p.id);
    return true;
  }

  // ---------------------------------------------------------------- building

  canBuild(pid: number, space: number): string | null {
    const sp = SPACES[space];
    if (sp.kind !== 'property') return 'Only colour properties can have Laundromats.';
    const st = this.prop(space);
    if (st.owner !== pid) return 'You do not own this property.';
    if (!this.ownsGroup(pid, space)) return 'Own the whole colour group first.';
    const group = this.groupOf(space);
    if (group.some((m) => this.prop(m).mortgaged)) return 'Unmortgage the whole group first.';
    if (st.level >= PLANT_LEVEL) return 'Already a Commercial Laundry Plant.';
    const min = Math.min(...group.map((m) => this.prop(m).level));
    if (st.level > min) return 'Build evenly: develop the other properties in this group first.';
    const cost = GROUPS[sp.group!].buildCost;
    if (this.s.players[pid].cash < cost) return `You need $${cost}.`;
    if (st.level === 4 && this.s.supply.plants <= 0) return 'No Commercial Laundry Plants left in the bank.';
    if (st.level < 4 && this.s.supply.laundromats <= 0) return 'No Laundromats left in the bank.';
    return null;
  }

  build(pid: number, space: number): boolean {
    if (this.canBuild(pid, space)) return false;
    const st = this.prop(space);
    const sp = SPACES[space];
    const cost = GROUPS[sp.group!].buildCost;
    const p = this.s.players[pid];
    p.cash -= cost;
    this.events.push({ type: 'cash', player: pid, delta: -cost });
    if (st.level === 4) {
      this.s.supply.plants--;
      this.s.supply.laundromats += 4;
      st.level = PLANT_LEVEL;
      this.log(`${p.name} upgrades ${sp.name} to a Commercial Laundry Plant!`, 'build', pid);
    } else {
      this.s.supply.laundromats--;
      st.level++;
      this.log(`${p.name} builds Laundromat #${st.level} on ${sp.name} ($${cost}).`, 'build', pid);
    }
    p.stats.built++;
    this.events.push({ type: 'build', player: pid, space, level: st.level });
    return true;
  }

  canSell(pid: number, space: number): string | null {
    const sp = SPACES[space];
    if (sp.kind !== 'property') return 'Nothing to sell here.';
    const st = this.prop(space);
    if (st.owner !== pid) return 'You do not own this property.';
    if (st.level === 0) return 'No buildings to sell.';
    const max = Math.max(...this.groupOf(space).map((m) => this.prop(m).level));
    if (st.level < max) return 'Sell evenly: sell from the most developed property first.';
    return null;
  }

  sellBuilding(pid: number, space: number): boolean {
    if (this.canSell(pid, space)) return false;
    const st = this.prop(space);
    const sp = SPACES[space];
    const half = GROUPS[sp.group!].buildCost / 2;
    const p = this.s.players[pid];
    if (st.level === PLANT_LEVEL) {
      // Breaking a Plant back down needs 4 Laundromats from the bank; sell further if short.
      const back = Math.min(4, this.s.supply.laundromats);
      this.s.supply.plants++;
      this.s.supply.laundromats -= back;
      const refund = half * (PLANT_LEVEL - back);
      st.level = back;
      this.give(pid, refund);
      this.log(`${p.name} sells the Commercial Laundry Plant on ${sp.name} for $${refund}.`, 'build', pid);
    } else {
      this.s.supply.laundromats++;
      st.level--;
      this.give(pid, half);
      this.log(`${p.name} sells a Laundromat on ${sp.name} for $${half}.`, 'build', pid);
    }
    this.events.push({ type: 'sell', player: pid, space, level: st.level });
    return true;
  }

  canMortgage(pid: number, space: number): string | null {
    const st = this.s.props[space];
    if (!st) return 'This space cannot be mortgaged.';
    if (st.owner !== pid) return 'You do not own this property.';
    if (st.mortgaged) return 'Already mortgaged.';
    if (this.groupHasBuildings(space)) return 'Sell every building in this colour group first.';
    return null;
  }

  mortgage(pid: number, space: number): boolean {
    if (this.canMortgage(pid, space)) return false;
    this.prop(space).mortgaged = true;
    const v = mortgageValue(space);
    this.give(pid, v);
    this.events.push({ type: 'mortgage', player: pid, space, on: true });
    this.log(`${this.name(pid)} mortgages ${SPACES[space].name} for $${v}.`, 'money', pid);
    return true;
  }

  canUnmortgage(pid: number, space: number): string | null {
    const st = this.s.props[space];
    if (!st || st.owner !== pid) return 'You do not own this property.';
    if (!st.mortgaged) return 'Not mortgaged.';
    if (this.s.players[pid].cash < unmortgageCost(space)) return `You need $${unmortgageCost(space)}.`;
    return null;
  }

  unmortgage(pid: number, space: number): boolean {
    if (this.canUnmortgage(pid, space)) return false;
    const cost = unmortgageCost(space);
    const p = this.s.players[pid];
    p.cash -= cost;
    this.events.push({ type: 'cash', player: pid, delta: -cost });
    this.prop(space).mortgaged = false;
    this.events.push({ type: 'mortgage', player: pid, space, on: false });
    this.log(`${p.name} pays off the mortgage on ${SPACES[space].name} ($${cost}).`, 'money', pid);
    return true;
  }

  // ---------------------------------------------------------------- debts and bankruptcy

  payDebt(): boolean {
    const s = this.s;
    if (s.phase !== 'debt' || !s.debts.length) return false;
    const d = s.debts[0];
    const p = s.players[d.debtor];
    if (p.cash < d.amount) return false;
    s.debts.shift();
    p.cash -= d.amount;
    this.events.push({ type: 'cash', player: p.id, delta: -d.amount });
    this.give(d.creditor, d.amount);
    this.log(`${p.name} settles $${d.amount} with ${this.name(d.creditor)}.`, 'money', p.id);
    this.afterDebt();
    return true;
  }

  declareBankruptcy(): boolean {
    const s = this.s;
    if (s.phase !== 'debt' || !s.debts.length) return false;
    const d = s.debts[0];
    this.bankrupt(d.debtor, d.creditor);
    return true;
  }

  private bankrupt(pid: number, creditor: number) {
    const s = this.s;
    const p = s.players[pid];
    if (creditor >= 0 && s.players[creditor].bankrupt) creditor = -1;
    // Buildings go back to the bank at half price; that cash joins the estate.
    for (const i of this.owned(pid)) {
      const st = this.prop(i);
      if (st.level > 0) {
        const g = GROUPS[SPACES[i].group!];
        p.cash += (st.level * g.buildCost) / 2;
        if (st.level === PLANT_LEVEL) s.supply.plants++;
        else s.supply.laundromats += st.level;
        st.level = 0;
      }
    }
    if (creditor >= 0) {
      const c = s.players[creditor];
      for (const i of this.owned(pid)) this.prop(i).owner = creditor;
      c.getOut.push(...p.getOut);
      this.give(creditor, Math.floor(p.cash));
    } else {
      for (const i of this.owned(pid)) {
        const st = this.prop(i);
        st.owner = -1;
        st.mortgaged = false;
      }
      for (const deck of p.getOut) {
        const id = DECKS[deck].find((c) => c.effect.t === 'getOut')!.id;
        s.decks[deck].push(id);
      }
    }
    p.getOut = [];
    p.cash = 0;
    p.bankrupt = true;
    p.inJail = false;
    p.outRound = s.round;
    s.debts = s.debts.filter((x) => x.debtor !== pid);
    for (const x of s.debts) if (x.creditor === pid) x.creditor = -1;
    this.events.push({ type: 'bankrupt', player: pid, creditor });
    this.log(`${p.name} is washed out! Everything goes to ${this.name(creditor)}.`, 'bad', pid);
    if (s.auction) {
      s.auction.active = s.auction.active.filter((x) => x !== pid);
    }
    if (this.checkWinner()) return;
    if (pid === s.turn) {
      s.extraRoll = false;
      s.move = null;
      s.card = null;
      if (s.debts.length) {
        s.phase = 'debt';
        s.resume = 'end';
      } else {
        this.nextTurn();
      }
      return;
    }
    this.afterDebt();
  }

  private afterDebt() {
    const s = this.s;
    if (s.debts.length) return;
    const next = s.resume ?? 'end';
    s.resume = null;
    if (this.cur.bankrupt) {
      this.nextTurn();
      return;
    }
    s.phase = next;
  }

  private checkWinner(): boolean {
    const alive = this.active();
    if (alive.length === 1) {
      const s = this.s;
      s.winner = alive[0].id;
      s.phase = 'gameover';
      s.debts = [];
      s.auction = null;
      s.move = null;
      this.events.push({ type: 'win', player: alive[0].id });
      this.log(`${alive[0].name} builds the Suds Empire and wins the game!`, 'win', alive[0].id);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- turns

  endTurn(): boolean {
    if (this.s.phase !== 'end') return false;
    this.nextTurn();
    return true;
  }

  private nextTurn() {
    const s = this.s;
    s.players[s.turn].stats.turns++;
    const n = s.players.length;
    let t = s.turn;
    for (let k = 0; k < n; k++) {
      t = (t + 1) % n;
      if (t === 0) s.round++;
      if (!s.players[t].bankrupt) break;
    }
    s.turn = t;
    s.doubles = 0;
    s.extraRoll = false;
    s.landingMod = null;
    s.phase = 'roll';
    s.resume = null;
    const p = s.players[t];
    this.log(`${p.name}'s turn${p.inJail ? ' (in the Lint Trap)' : ''}.`, 'turn', t);
  }

  // ---------------------------------------------------------------- trading

  validateTrade(o: TradeOffer): string | null {
    const s = this.s;
    const a = s.players[o.from];
    const b = s.players[o.to];
    if (!a || !b || a.bankrupt || b.bankrupt || o.from === o.to) return 'Pick another player to trade with.';
    if (!o.give.length && !o.get.length && !o.giveCash && !o.getCash && !o.giveCards && !o.getCards) return 'Add something to the trade.';
    for (const i of o.give) if (this.s.props[i]?.owner !== o.from) return `${a.name} does not own ${SPACES[i].name}.`;
    for (const i of o.get) if (this.s.props[i]?.owner !== o.to) return `${b.name} does not own ${SPACES[i].name}.`;
    for (const i of [...o.give, ...o.get]) if (this.groupHasBuildings(i)) return `Sell the buildings in ${SPACES[i].name}'s colour group before trading it.`;
    if (o.giveCash < 0 || o.getCash < 0) return 'Cash amounts must be positive.';
    if (o.giveCash > a.cash) return `${a.name} only has $${a.cash}.`;
    if (o.getCash > b.cash) return `${b.name} only has $${b.cash}.`;
    if (o.giveCards > a.getOut.length) return `${a.name} does not have that many Captain's Rescue cards.`;
    if (o.getCards > b.getOut.length) return `${b.name} does not have that many Captain's Rescue cards.`;
    return null;
  }

  executeTrade(o: TradeOffer): boolean {
    if (this.validateTrade(o)) return false;
    const s = this.s;
    const a = s.players[o.from];
    const b = s.players[o.to];
    for (const i of o.give) this.prop(i).owner = o.to;
    for (const i of o.get) this.prop(i).owner = o.from;
    const net = o.getCash - o.giveCash;
    a.cash += net;
    b.cash -= net;
    if (net) {
      this.events.push({ type: 'cash', player: a.id, delta: net });
      this.events.push({ type: 'cash', player: b.id, delta: -net });
    }
    b.getOut.push(...a.getOut.splice(0, o.giveCards));
    a.getOut.push(...b.getOut.splice(0, o.getCards));
    this.events.push({ type: 'trade', a: a.id, b: b.id });
    const parts = (props: number[], cash: number, cards: number) =>
      [...props.map((i) => SPACES[i].name), cash ? `$${cash}` : '', cards ? `${cards} Captain's Rescue` : ''].filter(Boolean).join(', ') || 'nothing';
    this.log(`Trade done: ${a.name} gives ${parts(o.give, o.giveCash, o.giveCards)}; ${b.name} gives ${parts(o.get, o.getCash, o.getCards)}.`, 'buy', a.id);
    return true;
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}
