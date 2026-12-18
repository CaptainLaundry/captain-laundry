import { describe, expect, it } from 'vitest';
import { acceptsTrade, aiStep, planTrade, raiseFunds } from '../src/ai';
import { CHEST_CARDS, DECKS, DeckId, GROUP_MEMBERS, JAIL, OWNABLE, SPACES, SPIN_CARDS, TOKENS } from '../src/data';
import { Engine, GameState, SeatSetup, createGame } from '../src/engine';

const seats = (n: number, ai = false): SeatSetup[] =>
  Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, token: TOKENS[i].id, ai, color: '#000' }));

function game(n = 2, seed = 7): Engine {
  return new Engine(createGame(seats(n), seed));
}

function give(g: Engine, pid: number, ...spaces: number[]) {
  for (const i of spaces) g.prop(i).owner = pid;
}

/** Roll forced dice and finish the move. */
function rollTo(g: Engine, d: [number, number]) {
  expect(g.roll(d)).toBe(true);
  if (g.s.phase === 'move') g.land();
}

/** Put a specific card on top of a deck. */
function stack(g: Engine, deck: DeckId, id: number) {
  const d = g.s.decks[deck];
  const at = d.indexOf(id);
  d.splice(at, 1);
  d.unshift(id);
}

describe('board data', () => {
  it('has 40 spaces with 22 properties in 8 groups, 4 routes, 2 utilities, 2 taxes and 6 card spaces', () => {
    expect(SPACES).toHaveLength(40);
    expect(SPACES.filter((s) => s.kind === 'property')).toHaveLength(22);
    expect(Object.keys(GROUP_MEMBERS)).toHaveLength(8);
    expect(SPACES.filter((s) => s.kind === 'route')).toHaveLength(4);
    expect(SPACES.filter((s) => s.kind === 'utility')).toHaveLength(2);
    expect(SPACES.filter((s) => s.kind === 'tax').map((s) => s.tax)).toEqual([200, 100]);
    expect(SPACES.filter((s) => s.kind === 'spin')).toHaveLength(3);
    expect(SPACES.filter((s) => s.kind === 'chest')).toHaveLength(3);
    SPACES.forEach((s, i) => expect(s.i).toBe(i));
  });

  it('has 16 cards in each deck', () => {
    expect(SPIN_CARDS).toHaveLength(16);
    expect(CHEST_CARDS).toHaveLength(16);
  });

  it('rejects fewer than 2 or more than 4 players', () => {
    expect(() => createGame(seats(1))).toThrow();
    expect(() => createGame(seats(5))).toThrow();
    expect(createGame(seats(4)).players).toHaveLength(4);
  });
});

describe('movement', () => {
  it('moves by the dice and pays $200 for passing GO', () => {
    const g = game();
    g.cur.pos = 38;
    rollTo(g, [2, 3]);
    expect(g.cur.pos).toBe(3);
    expect(g.player(0).cash).toBe(1700 - (g.prop(3).owner === 0 ? 60 : 0));
  });

  it('gives an extra roll on doubles and jails on the third double', () => {
    const g = game();
    g.cur.pos = 20;
    rollTo(g, [1, 1]); // lands on Spin Cycle (22)
    if (g.s.phase === 'card') g.applyCard();
    while (g.s.phase === 'move') g.land();
    if (g.s.phase === 'buy') g.decline();
    while (g.s.phase === 'auction') g.passBid(g.s.auction!.current);
    if (g.s.phase === 'debt') g.declareBankruptcy();
    if (!g.cur.inJail) {
      expect(g.s.phase).toBe('roll');
      expect(g.s.turn).toBe(0);
    }
    const h = game();
    h.cur.pos = 0;
    h.s.doubles = 2;
    h.roll([3, 3]);
    expect(h.cur.pos).toBe(JAIL);
    expect(h.cur.inJail).toBe(true);
    h.land();
    expect(h.s.phase).toBe('end');
  });

  it('a plain roll ends the turn after landing', () => {
    const g = game();
    g.cur.pos = 20;
    rollTo(g, [2, 3]); // South Delivery Route (25)
    expect(g.s.phase).toBe('buy');
    g.buy();
    expect(g.s.phase).toBe('end');
    g.endTurn();
    expect(g.s.turn).toBe(1);
  });

  it('sends a player to the Lint Trap from Go To Lint Trap without paying GO', () => {
    const g = game();
    g.cur.pos = 25;
    rollTo(g, [2, 3]);
    expect(g.cur.pos).toBe(JAIL);
    expect(g.cur.inJail).toBe(true);
    g.land();
    expect(g.cur.cash).toBe(1500);
    expect(g.s.phase).toBe('end');
  });
});

describe('rent', () => {
  it('charges base rent, doubles it for a full unimproved set, and scales with buildings', () => {
    const g = game();
    give(g, 1, 6);
    expect(g.rentFor(6).amount).toBe(6);
    give(g, 1, 8, 9);
    expect(g.rentFor(6).amount).toBe(12);
    g.prop(6).level = 1;
    expect(g.rentFor(6).amount).toBe(30);
    g.prop(6).level = 4;
    expect(g.rentFor(6).amount).toBe(400);
    g.prop(6).level = 5;
    expect(g.rentFor(6).amount).toBe(550);
    g.prop(6).mortgaged = true;
    expect(g.rentFor(6).amount).toBe(0);
  });

  it('charges routes $25/$50/$100/$200 and utilities 4x or 10x the dice', () => {
    const g = game();
    give(g, 1, 5);
    expect(g.rentFor(5).amount).toBe(25);
    give(g, 1, 15);
    expect(g.rentFor(5).amount).toBe(50);
    give(g, 1, 25);
    expect(g.rentFor(5).amount).toBe(100);
    give(g, 1, 35);
    expect(g.rentFor(5).amount).toBe(200);
    expect(g.rentFor(5, 7, 'route2').amount).toBe(400);
    give(g, 1, 12);
    expect(g.rentFor(12, 8).amount).toBe(32);
    give(g, 1, 28);
    expect(g.rentFor(12, 8).amount).toBe(80);
  });

  it('transfers rent from the lander to the owner', () => {
    const g = game();
    give(g, 1, 16, 18, 19);
    g.prop(19).level = 2;
    g.cur.pos = 14;
    rollTo(g, [2, 3]);
    expect(g.player(0).cash).toBe(1500 - 220);
    expect(g.player(1).cash).toBe(1500 + 220);
    expect(g.player(1).stats.rentCollected).toBe(220);
  });
});

describe('buying and auctions', () => {
  it('lets the lander buy an unowned property', () => {
    const g = game();
    rollTo(g, [1, 2]);
    expect(g.s.phase).toBe('buy');
    expect(g.buy()).toBe(true);
    expect(g.prop(3).owner).toBe(0);
    expect(g.cur.cash).toBe(1440);
    expect(g.s.phase).toBe('end');
  });

  it('runs an auction when the lander declines; highest bidder pays', () => {
    const g = game(3);
    rollTo(g, [2, 4]); // Bubble Street Laundromat
    g.decline();
    expect(g.s.phase).toBe('auction');
    expect(g.s.auction!.current).toBe(1);
    expect(g.bid(1, 5)).toBe(false); // below the $10 minimum
    expect(g.bid(1, 40)).toBe(true);
    expect(g.s.auction!.current).toBe(2);
    expect(g.bid(2, 40)).toBe(false); // must beat the high bid
    expect(g.bid(2, 55)).toBe(true);
    expect(g.passBid(0)).toBe(true);
    expect(g.passBid(1)).toBe(true);
    expect(g.prop(6).owner).toBe(2);
    expect(g.player(2).cash).toBe(1445);
    expect(g.s.phase).toBe('end');
  });

  it('leaves the property with the bank if nobody bids', () => {
    const g = game(2);
    rollTo(g, [2, 4]);
    g.decline();
    g.passBid(1);
    g.passBid(0);
    expect(g.prop(6).owner).toBe(-1);
    expect(g.s.auction).toBeNull();
  });

  it('cannot bid more than your cash', () => {
    const g = game(2);
    rollTo(g, [2, 4]);
    g.decline();
    expect(g.bid(1, 1501)).toBe(false);
  });

  it('tells a bidder who cannot beat the high bid that they are short, then lets them pass', () => {
    const g = game(3);
    rollTo(g, [2, 4]);
    g.decline();
    expect(g.bid(1, 170)).toBe(true);
    g.player(2).cash = 151;
    expect(g.minBid()).toBe(171);
    expect(g.cantOutbid(2)).toBe(true);
    expect(g.cantOutbid(1)).toBe(false);
    const msg = g.bidError(2, 180);
    expect(msg).toBe('Not enough cash to beat $170 (you have $151).');
    expect(g.bidError(2, 151)).toBe(msg);
    expect(msg).not.toMatch(/between/);
    expect(g.bid(2, 180)).toBe(false);
    expect(g.bid(2, 151)).toBe(false);
    expect(g.s.auction!.high).toBe(170);
    expect(g.s.auction!.current).toBe(2);
    expect(g.passBid(2)).toBe(true);
    expect(g.s.auction!.current).toBe(0);
    expect(g.passBid(0)).toBe(true);
    expect(g.prop(6).owner).toBe(1);
    expect(g.player(1).cash).toBe(1330);
    expect(g.player(2).cash).toBe(151);
    expect(g.s.phase).toBe('end');
  });

  it('explains a short opening bid and keeps the range message for affordable bidders', () => {
    const g = game(2);
    rollTo(g, [2, 4]);
    g.decline();
    expect(g.bidError(1, 5)).toBe('Bid between $10 and $1500.');
    expect(g.bidError(1, 40)).toBeNull();
    expect(g.bidError(0, 40)).toMatch(/turn to bid/);
    g.player(1).cash = 6;
    expect(g.cantOutbid(1)).toBe(true);
    expect(g.bidError(1, 6)).toBe('Not enough cash for the $10 opening bid (you have $6).');
  });
});

describe('Laundromats and Commercial Laundry Plants', () => {
  it('requires the full colour set and builds evenly', () => {
    const g = game();
    give(g, 0, 1);
    expect(g.canBuild(0, 1)).toMatch(/whole colour group/);
    give(g, 0, 3);
    expect(g.build(0, 1)).toBe(true);
    expect(g.canBuild(0, 1)).toMatch(/evenly/);
    expect(g.build(0, 3)).toBe(true);
    expect(g.build(0, 1)).toBe(true);
    expect(g.prop(1).level).toBe(2);
    expect(g.cur.cash).toBe(1500 - 150);
    expect(g.s.supply.laundromats).toBe(29);
  });

  it('upgrades 4 Laundromats to a Plant only after the group has 4 each, returning 4 Laundromats', () => {
    const g = game();
    give(g, 0, 37, 39);
    g.cur.cash = 5000;
    for (let k = 0; k < 4; k++) {
      g.build(0, 37);
      g.build(0, 39);
    }
    expect(g.s.supply.laundromats).toBe(24);
    expect(g.build(0, 37)).toBe(true);
    expect(g.prop(37).level).toBe(5);
    expect(g.s.supply.plants).toBe(11);
    expect(g.s.supply.laundromats).toBe(28);
    expect(g.canBuild(0, 37)).toMatch(/Plant/);
    expect(g.rentFor(37).amount).toBe(1500);
  });

  it('sells evenly and breaks a Plant back into 4 Laundromats', () => {
    const g = game();
    give(g, 0, 37, 39);
    g.cur.cash = 5000;
    for (let k = 0; k < 5; k++) {
      g.build(0, 37);
      g.build(0, 39);
    }
    const cash = g.cur.cash;
    expect(g.sellBuilding(0, 37)).toBe(true);
    expect(g.prop(37).level).toBe(4);
    expect(g.cur.cash).toBe(cash + 100);
    expect(g.canSell(0, 37)).toMatch(/evenly/);
    expect(g.sellBuilding(0, 39)).toBe(true);
    expect(g.sellBuilding(0, 39)).toBe(true);
    expect(g.prop(39).level).toBe(3);
  });

  it('blocks building on a mortgaged group and mortgaging a developed group', () => {
    const g = game();
    give(g, 0, 1, 3);
    g.mortgage(0, 3);
    expect(g.canBuild(0, 1)).toMatch(/Unmortgage/);
    g.unmortgage(0, 3);
    g.build(0, 1);
    expect(g.canMortgage(0, 3)).toMatch(/Sell every building/);
  });

  it('mortgages for half price and unmortgages for 110%', () => {
    const g = game();
    give(g, 0, 39);
    g.mortgage(0, 39);
    expect(g.cur.cash).toBe(1700);
    g.unmortgage(0, 39);
    expect(g.cur.cash).toBe(1700 - 220);
  });

  it('is limited by the bank supply', () => {
    const g = game();
    give(g, 0, 1, 3);
    g.s.supply.laundromats = 0;
    expect(g.canBuild(0, 1)).toMatch(/No Laundromats/);
  });
});

describe('Lint Trap', () => {
  it('frees on doubles and moves by the roll', () => {
    const g = game();
    g.sendToJail(0);
    g.land();
    g.endTurn();
    g.endTurn = g.endTurn.bind(g);
    // Player 2 takes a quiet turn.
    g.s.phase = 'end';
    g.endTurn();
    expect(g.cur.id).toBe(0);
    expect(g.cur.inJail).toBe(true);
    g.roll([2, 2]);
    expect(g.cur.inJail).toBe(false);
    expect(g.cur.pos).toBe(14);
    expect(g.s.extraRoll).toBe(false);
  });

  it('auto-releases with a $50 fine after 3 failed rolls', () => {
    const g = game();
    g.sendToJail(0);
    g.land();
    for (let k = 1; k <= 2; k++) {
      g.s.phase = 'roll';
      g.roll([1, 2]);
      expect(g.cur.inJail).toBe(true);
      expect(g.cur.jailTurns).toBe(k);
      expect(g.s.phase).toBe('end');
    }
    g.s.phase = 'roll';
    g.roll([1, 3]);
    expect(g.cur.inJail).toBe(false);
    expect(g.cur.cash).toBe(1450);
    expect(g.cur.pos).toBe(14);
  });

  it('can pay $50 or use a Captain\'s Rescue card', () => {
    const g = game();
    g.sendToJail(0);
    g.land();
    g.s.phase = 'roll';
    expect(g.payJail()).toBe(true);
    expect(g.cur.cash).toBe(1450);
    expect(g.cur.inJail).toBe(false);
    g.sendToJail(0);
    g.land();
    g.s.phase = 'roll';
    expect(g.useGetOut()).toBe(false);
    g.cur.getOut.push('spin');
    const deckLen = g.s.decks.spin.length;
    expect(g.useGetOut()).toBe(true);
    expect(g.cur.inJail).toBe(false);
    expect(g.s.decks.spin.length).toBe(deckLen + 1);
  });
});

describe('cards', () => {
  const landOnCard = (g: Engine, deck: DeckId, id: number) => {
    stack(g, deck, id);
    g.cur.pos = deck === 'spin' ? 4 : 0;
    rollTo(g, deck === 'spin' ? [1, 2] : [1, 1]);
    expect(g.s.phase).toBe('card');
    expect(g.currentCard()!.id).toBe(id);
    g.applyCard();
  };

  it('pays cash cards', () => {
    const g = game();
    landOnCard(g, 'chest', 1);
    expect(g.cur.cash).toBe(1700);
  });

  it('Red Sock in the Whites sends you to the Lint Trap', () => {
    const g = game();
    landOnCard(g, 'spin', 10);
    expect(g.cur.inJail).toBe(true);
    expect(g.cur.pos).toBe(JAIL);
  });

  it("Captain's Rescue is kept and removed from the deck", () => {
    const g = game();
    landOnCard(g, 'spin', 8);
    expect(g.cur.getOut).toEqual(['spin']);
    expect(g.s.decks.spin).not.toContain(8);
    expect(g.s.decks.spin).toHaveLength(15);
  });

  it('washer repairs charge per Laundromat and per Plant', () => {
    const g = game();
    give(g, 0, 1, 3, 37, 39);
    g.prop(1).level = 2;
    g.prop(3).level = 3;
    g.prop(37).level = 5;
    g.prop(39).level = 5;
    landOnCard(g, 'spin', 11);
    expect(g.cur.cash).toBe(1500 - (5 * 25 + 2 * 100));
  });

  it('washer repairs with no buildings cost nothing', () => {
    const g = game();
    landOnCard(g, 'spin', 11);
    expect(g.cur.cash).toBe(1500);
    expect(g.s.debts).toHaveLength(0);
    expect(g.s.log[g.s.log.length - 1].text).toContain('no buildings to repair');
  });

  it('Lost Sock Found collects $25 from each player', () => {
    const g = game(4);
    landOnCard(g, 'chest', 8);
    expect(g.player(0).cash).toBe(1575);
    expect(g.player(3).cash).toBe(1475);
  });

  it('advance cards move the token and pay GO when passing it', () => {
    const g = game();
    landOnCard(g, 'spin', 3); // from 7 to Suds Street Wash (11)
    expect(g.s.phase).toBe('move');
    g.land();
    expect(g.cur.pos).toBe(11);
    expect(g.cur.cash).toBe(1500);
    const h = game();
    stack(h, 'spin', 3);
    h.cur.pos = 34;
    rollTo(h, [1, 1]); // to 36 (Spin Cycle)
    h.applyCard();
    h.land();
    expect(h.cur.pos).toBe(11);
    expect(h.cur.cash).toBe(1700);
  });

  it('Rush Delivery doubles route rent', () => {
    const g = game();
    give(g, 1, 15);
    landOnCard(g, 'spin', 4); // from 7 to East Delivery Route (15)
    g.land();
    expect(g.cur.pos).toBe(15);
    expect(g.player(1).cash).toBe(1550);
  });

  it('go back 3 spaces', () => {
    const g = game();
    landOnCard(g, 'spin', 9);
    expect(g.s.move!.backwards).toBe(true);
    g.land();
    expect(g.cur.pos).toBe(4);
    expect(g.cur.cash).toBe(1300); // Lint Tax
  });

  it('every card can be applied without breaking the game', () => {
    for (const deck of ['spin', 'chest'] as DeckId[]) {
      for (const c of DECKS[deck]) {
        const g = game(3, c.id + 11);
        give(g, 1, 5, 12);
        landOnCard(g, deck, c.id);
        while (g.s.phase === 'move') g.land();
        expect(['end', 'roll', 'buy', 'card', 'debt']).toContain(g.s.phase);
      }
    }
  });
});

describe('debts and bankruptcy', () => {
  it('a player who cannot pay must raise funds before the game continues', () => {
    const g = game();
    give(g, 1, 39);
    g.prop(39).level = 0;
    give(g, 1, 37);
    g.prop(37).level = 0;
    g.prop(39).level = 3; // illegal but fine for the test: rent 1400
    g.cur.pos = 35;
    give(g, 0, 21, 23, 24);
    g.cur.cash = 1000;
    rollTo(g, [2, 2]);
    expect(g.s.phase).toBe('debt');
    expect(g.s.debts[0]).toMatchObject({ debtor: 0, creditor: 1, amount: 1400 });
    expect(g.payDebt()).toBe(false);
    g.mortgage(0, 21);
    g.mortgage(0, 23);
    g.mortgage(0, 24);
    expect(g.cur.cash).toBe(1000 + 110 + 110 + 120);
    expect(g.payDebt()).toBe(false);
    g.cur.cash += 100;
    expect(g.payDebt()).toBe(true);
    expect(g.player(1).cash).toBe(1500 + 1400);
    expect(g.s.phase).toBe('roll'); // doubles: roll again
  });

  it('bankruptcy to a player hands over cash, properties and cards, and ends the game', () => {
    const g = game();
    give(g, 1, 39);
    g.prop(39).level = 5;
    give(g, 0, 1, 3);
    g.prop(1).level = 1;
    g.prop(3).level = 1;
    g.cur.getOut.push('chest');
    g.cur.cash = 100;
    g.cur.pos = 34;
    rollTo(g, [2, 3]);
    expect(g.s.phase).toBe('debt');
    expect(raiseFunds(g, 0, 2000)).toBe(false);
    g.declareBankruptcy();
    expect(g.player(0).bankrupt).toBe(true);
    expect(g.prop(1).owner).toBe(1);
    expect(g.prop(1).level).toBe(0);
    expect(g.player(1).getOut).toEqual(['chest']);
    expect(g.s.phase).toBe('gameover');
    expect(g.s.winner).toBe(1);
  });

  it('bankruptcy to the bank returns properties unowned and the game goes on', () => {
    const g = game(3);
    give(g, 0, 6);
    g.mortgage(0, 6);
    g.cur.cash = 50;
    g.cur.pos = 2;
    rollTo(g, [1, 1]); // Lint Tax $200
    expect(g.s.phase).toBe('debt');
    g.declareBankruptcy();
    expect(g.player(0).bankrupt).toBe(true);
    expect(g.prop(6)).toEqual({ owner: -1, level: 0, mortgaged: false });
    expect(g.s.phase).toBe('roll');
    expect(g.s.turn).toBe(1);
  });

  it('a non-current player who cannot pay a card debt is resolved before play resumes', () => {
    const g = game(3);
    g.player(2).cash = 10;
    landOn(g);
    function landOn(e: Engine) {
      stack(e, 'chest', 8);
      e.cur.pos = 0;
      rollTo(e, [1, 1]);
      e.applyCard();
    }
    expect(g.s.phase).toBe('debt');
    expect(g.actor()).toBe(2);
    g.declareBankruptcy();
    expect(g.player(2).bankrupt).toBe(true);
    expect(g.player(0).cash).toBe(1500 + 25 + 10);
    expect(g.s.phase).toBe('roll');
    expect(g.s.turn).toBe(0);
  });
});

describe('trading', () => {
  it('swaps properties, cash and cards', () => {
    const g = game();
    give(g, 0, 1);
    give(g, 1, 3);
    g.player(1).getOut.push('spin');
    const ok = g.executeTrade({ from: 0, to: 1, give: [1], get: [3], giveCash: 100, getCash: 0, giveCards: 0, getCards: 1 });
    expect(ok).toBe(true);
    expect(g.prop(1).owner).toBe(1);
    expect(g.prop(3).owner).toBe(0);
    expect(g.player(0).cash).toBe(1400);
    expect(g.player(1).cash).toBe(1600);
    expect(g.player(0).getOut).toEqual(['spin']);
  });

  it('rejects trades of properties in developed groups or cash a player does not have', () => {
    const g = game();
    give(g, 0, 1, 3);
    g.prop(1).level = 1;
    expect(g.validateTrade({ from: 0, to: 1, give: [3], get: [], giveCash: 0, getCash: 0, giveCards: 0, getCards: 0 })).toMatch(/buildings/);
    expect(g.validateTrade({ from: 0, to: 1, give: [], get: [], giveCash: 2000, getCash: 0, giveCards: 0, getCards: 0 })).toMatch(/only has/);
  });

  it('AI refuses to hand over a monopoly for little and accepts generous offers', () => {
    const g = game();
    g.player(1).ai = true;
    give(g, 0, 16, 18);
    give(g, 1, 19);
    expect(acceptsTrade(g, 1, { from: 0, to: 1, give: [], get: [19], giveCash: 210, getCash: 0, giveCards: 0, getCards: 0 })).toBe(false);
    give(g, 1, 37);
    give(g, 0, 39);
    // A fair swap that completes a set for both sides.
    expect(acceptsTrade(g, 1, { from: 0, to: 1, give: [39], get: [19], giveCash: 0, getCash: 0, giveCards: 0, getCards: 0 })).toBe(true);
  });

  it('AI plans a trade to complete a colour set that the owner will accept', () => {
    const g = game();
    give(g, 1, 1);
    give(g, 0, 3);
    expect(planTrade(g, 1)).toBeNull();
    g.s.round = 20;
    g.s.tradeMemo = {};
    const offer = planTrade(g, 1);
    expect(offer).not.toBeNull();
    expect(offer!.get).toEqual([3]);
    expect(acceptsTrade(g, 0, offer!)).toBe(true);
    expect(g.executeTrade(offer!)).toBe(true);
    expect(g.ownsGroup(1, 1)).toBe(true);
  });
});

describe('save and resume', () => {
  it('round-trips through JSON mid-game', () => {
    const g = game(4, 99);
    rollTo(g, [3, 4]);
    const json = JSON.stringify(g.s);
    const h = new Engine(JSON.parse(json) as GameState);
    expect(h.s).toEqual(g.s);
  });
});

describe('AI-only simulation', () => {
  it('plays full 4-player games to a winner without breaking invariants', () => {
    let finished = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = new Engine(createGame(seats(4, true), seed * 7919));
      let steps = 0;
      while (g.s.phase !== 'gameover' && steps < 40000) {
        steps++;
        if (g.s.phase === 'move') {
          g.land();
          continue;
        }
        expect(aiStep(g)).toBe(true);
        if (g.s.phase === 'roll') {
          const offer = planTrade(g, g.s.turn);
          if (offer && acceptsTrade(g, offer.to, offer)) g.executeTrade(offer);
        }
        // Invariants.
        for (const p of g.s.players) expect(p.cash).toBeGreaterThanOrEqual(0);
        const laundromats = OWNABLE.reduce((a, i) => a + (g.prop(i).level < 5 ? g.prop(i).level : 0), 0);
        const plants = OWNABLE.filter((i) => g.prop(i).level === 5).length;
        expect(laundromats + g.s.supply.laundromats).toBe(32);
        expect(plants + g.s.supply.plants).toBe(12);
        for (const i of OWNABLE) {
          const st = g.prop(i);
          if (st.owner >= 0) expect(g.player(st.owner).bankrupt).toBe(false);
          if (st.level > 0) expect(g.ownsGroup(st.owner, i)).toBe(true);
        }
      }
      if (g.s.phase === 'gameover') finished++;
      expect(JSON.parse(JSON.stringify(g.s))).toEqual(g.s);
    }
    expect(finished).toBe(12);
  });
});
