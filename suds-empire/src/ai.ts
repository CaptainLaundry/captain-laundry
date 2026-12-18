// CPU opponents for Suds Empire. Every decision reads the engine state and returns or applies one
// move, so the UI can pace AI turns with short delays and the tests can run whole AI-only games.

import { GROUPS, GROUP_MEMBERS, GroupId, JAIL_FINE, OWNABLE, ROUTES, SPACES, UTILITIES, unmortgageCost } from './data';
import { Engine, TradeOffer } from './engine';

/** Cash an AI tries to keep in hand, growing as the board fills with buildings. */
export function reserve(g: Engine, pid: number): number {
  let threat = 0;
  for (const i of OWNABLE) {
    const st = g.prop(i);
    if (st.owner >= 0 && st.owner !== pid && !st.mortgaged) threat = Math.max(threat, g.rentFor(i, 7).amount);
  }
  return Math.min(450, Math.max(80, Math.round(threat * 0.6)));
}

/** How much a set of holdings is worth to its owner, with big bonuses for complete sets. */
export function holdingValue(g: Engine, owned: Set<number>): number {
  let v = 0;
  for (const gid of Object.keys(GROUP_MEMBERS) as GroupId[]) {
    const m = GROUP_MEMBERS[gid];
    const mine = m.filter((i) => owned.has(i));
    if (!mine.length) continue;
    const base = mine.reduce((a, i) => a + (g.prop(i).mortgaged ? 0.6 : 1) * SPACES[i].price!, 0);
    if (mine.length === m.length) v += base * 2.4 + GROUPS[gid].buildCost * 3;
    else v += base * (1 + 0.18 * (mine.length - 1));
  }
  const r = ROUTES.filter((i) => owned.has(i));
  if (r.length) v += r.reduce((a, i) => a + (g.prop(i).mortgaged ? 120 : 200), 0) * (1 + 0.22 * (r.length - 1));
  const u = UTILITIES.filter((i) => owned.has(i));
  if (u.length) v += u.reduce((a, i) => a + (g.prop(i).mortgaged ? 90 : 150), 0) * (u.length === 2 ? 1.25 : 1);
  return v;
}

function ownedSet(g: Engine, pid: number): Set<number> {
  return new Set(g.owned(pid));
}

/** What owning `space` is worth to `pid`, including completing a set or blocking someone else's. */
export function spaceValue(g: Engine, pid: number, space: number): number {
  const mine = ownedSet(g, pid);
  const before = holdingValue(g, mine);
  mine.add(space);
  let v = holdingValue(g, mine) - before;
  const gid = SPACES[space].group;
  if (gid) {
    for (const q of g.active()) {
      if (q.id === pid) continue;
      const others = GROUP_MEMBERS[gid].filter((i) => i !== space);
      if (others.every((i) => g.prop(i).owner === q.id)) v += SPACES[space].price! * 0.6;
    }
  }
  return v;
}

export function shouldBuy(g: Engine, pid: number, space: number): boolean {
  const p = g.player(pid);
  const price = SPACES[space].price!;
  if (p.cash < price) return false;
  const value = spaceValue(g, pid, space);
  const left = p.cash - price;
  if (value > price * 1.9 && left >= 0) return true;
  return left >= reserve(g, pid) * (g.s.round < 6 ? 0.5 : 1);
}

export function maxBid(g: Engine, pid: number, space: number): number {
  const p = g.player(pid);
  const price = SPACES[space].price!;
  const value = spaceValue(g, pid, space);
  const cap = Math.max(price * 0.5, Math.min(value, price * 2.4));
  return Math.floor(Math.max(0, Math.min(cap, p.cash - reserve(g, pid) * 0.5)));
}

/** One auction decision for the AI whose turn it is to bid. */
export function auctionMove(g: Engine, pid: number): { bid: number } | { pass: true } {
  const a = g.s.auction!;
  const limit = maxBid(g, pid, a.space);
  const min = g.minBid();
  if (min > limit) return { pass: true };
  const step = a.high < 60 ? 10 : a.high < 200 ? 20 : 25;
  const want = a.bidder < 0 ? Math.min(limit, Math.max(min, Math.round(SPACES[a.space].price! * 0.4 / 10) * 10)) : Math.min(limit, a.high + step);
  return { bid: Math.max(min, want) };
}

/** Build Laundromats evenly on the AI's best monopolies while staying above its cash reserve. */
export function aiBuild(g: Engine, pid: number): number {
  let built = 0;
  const keep = reserve(g, pid);
  for (let guard = 0; guard < 40; guard++) {
    const p = g.player(pid);
    let best = -1;
    let bestScore = -Infinity;
    for (const i of g.owned(pid)) {
      if (g.canBuild(pid, i)) continue;
      const cost = GROUPS[SPACES[i].group!].buildCost;
      if (p.cash - cost < keep) continue;
      const st = g.prop(i);
      const rent = SPACES[i].rent!;
      // Prefer the jump to 3 Laundromats and cheaper, busier groups.
      const gain = rent[Math.min(5, st.level + 1)] - (st.level === 0 ? rent[0] * 2 : rent[st.level]);
      const score = gain / cost - st.level * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0) break;
    g.build(pid, best);
    built++;
  }
  return built;
}

export function aiUnmortgage(g: Engine, pid: number) {
  const keep = reserve(g, pid) + 150;
  const list = g
    .owned(pid)
    .filter((i) => g.prop(i).mortgaged)
    .sort((a, b) => spaceValue(g, pid, b) - spaceValue(g, pid, a));
  for (const i of list) {
    if (g.player(pid).cash - unmortgageCost(i) < keep) break;
    g.unmortgage(pid, i);
  }
}

/** Raise cash: sell buildings from the weakest groups, then mortgage the least useful properties. */
export function raiseFunds(g: Engine, pid: number, target: number): boolean {
  for (let guard = 0; guard < 80 && g.player(pid).cash < target; guard++) {
    const sellable = g.owned(pid).filter((i) => !g.canSell(pid, i));
    if (sellable.length) {
      sellable.sort((a, b) => SPACES[a].rent![g.prop(a).level] - SPACES[b].rent![g.prop(b).level]);
      g.sellBuilding(pid, sellable[0]);
      continue;
    }
    const mort = g.owned(pid).filter((i) => !g.canMortgage(pid, i));
    if (!mort.length) break;
    mort.sort((a, b) => {
      const ma = g.ownsGroup(pid, a) ? 1 : 0;
      const mb = g.ownsGroup(pid, b) ? 1 : 0;
      return ma - mb || SPACES[a].price! - SPACES[b].price!;
    });
    g.mortgage(pid, mort[0]);
  }
  return g.player(pid).cash >= target;
}

export function jailChoice(g: Engine, pid: number): 'card' | 'pay' | 'roll' {
  const p = g.player(pid);
  const unowned = OWNABLE.filter((i) => g.prop(i).owner < 0).length;
  const developed = OWNABLE.some((i) => g.prop(i).owner >= 0 && g.prop(i).owner !== pid && g.prop(i).level >= 3);
  const wantOut = unowned >= 6 && !developed;
  if (wantOut && p.getOut.length) return 'card';
  if (wantOut && p.cash >= JAIL_FINE + reserve(g, pid)) return 'pay';
  return 'roll';
}

/** True when the game has stalled: well into the match and nobody owns a full colour set yet. */
export function stagnant(g: Engine): boolean {
  if (g.s.round < 12) return false;
  return !g.active().some((p) => (Object.keys(GROUP_MEMBERS) as GroupId[]).some((gid) => GROUP_MEMBERS[gid].every((i) => g.prop(i).owner === p.id)));
}

/** Net gain of a trade for `pid` (positive means the AI likes it). */
export function evaluateTrade(g: Engine, pid: number, o: TradeOffer): number {
  const other = o.from === pid ? o.to : o.from;
  const mine = ownedSet(g, pid);
  const theirs = ownedSet(g, other);
  const before = holdingValue(g, mine);
  const theirBefore = holdingValue(g, theirs);
  const iGive = o.from === pid ? o.give : o.get;
  const iGet = o.from === pid ? o.get : o.give;
  const cashIn = o.from === pid ? o.getCash - o.giveCash : o.giveCash - o.getCash;
  const cardsIn = o.from === pid ? o.getCards - o.giveCards : o.giveCards - o.getCards;
  for (const i of iGive) {
    mine.delete(i);
    theirs.add(i);
  }
  for (const i of iGet) {
    mine.add(i);
    theirs.delete(i);
  }
  const myGain = holdingValue(g, mine) - before + cashIn + cardsIn * 40;
  const theirGain = holdingValue(g, theirs) - theirBefore - cashIn - cardsIn * 40;
  // Cash matters more when it is scarce.
  const p = g.player(pid);
  const squeeze = cashIn < 0 && p.cash + cashIn < reserve(g, pid) ? -cashIn * 0.5 : 0;
  const rivalry = stagnant(g) ? 0.15 : 0.55;
  return myGain - Math.max(0, theirGain) * rivalry - squeeze;
}

export function acceptsTrade(g: Engine, pid: number, o: TradeOffer): boolean {
  if (g.validateTrade(o)) return false;
  return evaluateTrade(g, pid, o) > 15;
}

/** Look for a trade that would complete one of the AI's colour sets. */
export function planTrade(g: Engine, pid: number): TradeOffer | null {
  const s = g.s;
  const p = g.player(pid);
  for (const gid of Object.keys(GROUP_MEMBERS) as GroupId[]) {
    const m = GROUP_MEMBERS[gid];
    const missing = m.filter((i) => g.prop(i).owner !== pid);
    if (missing.length !== 1 || m.length - missing.length < 1) continue;
    const want = missing[0];
    const owner = g.prop(want).owner;
    if (owner < 0 || owner === pid || g.groupHasBuildings(want)) continue;
    const key = `${pid}>${owner}`;
    if (s.tradeMemo[key] !== undefined && s.round - s.tradeMemo[key] < 3) continue;
    // Prefer a swap that also helps the other player towards a set of their own.
    const swaps = g
      .owned(pid)
      .filter((i) => !g.groupHasBuildings(i) && !g.groupOf(i).includes(want) && !g.ownsGroup(pid, i))
      .map((i) => ({ i, help: spaceValue(g, owner, i) }))
      .sort((a, b) => b.help - a.help);
    // Offers grow the longer the match goes without this AI holding a colour set.
    const hasSet = g.owned(pid).some((i) => SPACES[i].group && g.ownsGroup(pid, i));
    const urgency = hasSet ? 0 : Math.max(0, s.round - 15) * 0.2;
    const budget = Math.max(0, Math.floor((p.cash - reserve(g, pid) * 0.5) / 10) * 10);
    const price = SPACES[want].price!;
    const candidates: TradeOffer[] = [];
    for (const { i: give } of swaps.slice(0, 3)) {
      const diff = Math.max(0, price - SPACES[give].price!);
      for (const extra of [50, 50 + price * urgency]) {
        const giveCash = Math.min(budget, Math.round((diff + extra) / 10) * 10);
        candidates.push({ from: pid, to: owner, give: [give], get: [want], giveCash, getCash: 0, giveCards: 0, getCards: 0 });
      }
    }
    for (const mult of [2.2, stagnant(g) ? 3 : 2.2, 2.2 + urgency]) {
      const cash = Math.min(budget, Math.round((price * mult) / 10) * 10);
      if (cash >= price) candidates.push({ from: pid, to: owner, give: [], get: [want], giveCash: cash, getCash: 0, giveCards: 0, getCards: 0 });
    }
    for (const c of candidates) {
      if (g.validateTrade(c)) continue;
      if (evaluateTrade(g, pid, c) <= 0 || evaluateTrade(g, owner, c) <= 15) continue;
      s.tradeMemo[key] = s.round;
      return c;
    }
    s.tradeMemo[key] = s.round;
  }
  return null;
}

/**
 * Apply one AI decision for whichever AI the game is waiting on. Returns false if nothing was done
 * (for example when the game is waiting on an animation or a human).
 */
export function aiStep(g: Engine): boolean {
  const s = g.s;
  const pid = g.actor();
  const p = g.player(pid);
  if (!p.ai || p.bankrupt) return false;
  switch (s.phase) {
    case 'roll':
      aiUnmortgage(g, pid);
      aiBuild(g, pid);
      if (p.inJail) {
        const c = jailChoice(g, pid);
        if (c === 'card') g.useGetOut();
        else if (c === 'pay') g.payJail();
      }
      return g.roll();
    case 'buy': {
      const space = p.pos;
      if (shouldBuy(g, pid, space)) return g.buy();
      return g.decline();
    }
    case 'auction': {
      const m = auctionMove(g, pid);
      if ('pass' in m) return g.passBid(pid);
      return g.bid(pid, m.bid) || g.passBid(pid);
    }
    case 'card':
      return g.applyCard();
    case 'debt': {
      const d = s.debts[0];
      if (raiseFunds(g, pid, d.amount)) return g.payDebt();
      return g.declareBankruptcy();
    }
    case 'end':
      aiUnmortgage(g, pid);
      aiBuild(g, pid);
      return g.endTurn();
    default:
      return false;
  }
}
