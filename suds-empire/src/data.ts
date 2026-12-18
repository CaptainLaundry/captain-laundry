// Static game data for Suds Empire: the 40-space board, colour groups, rent tables, the two card
// decks and the playable tokens. Everything here is plain data so the rules engine stays testable.

export type GroupId = 'brown' | 'lightblue' | 'pink' | 'orange' | 'red' | 'yellow' | 'green' | 'darkblue';

export interface GroupDef {
  id: GroupId;
  name: string;
  color: string;
  /** Darker shade for text and outlines on the colour band. */
  deep: string;
  /** Cost of one Laundromat (and of the Commercial Laundry Plant upgrade). */
  buildCost: number;
}

export const GROUPS: Record<GroupId, GroupDef> = {
  brown: { id: 'brown', name: 'Brown', color: '#8a5a3b', deep: '#4e301d', buildCost: 50 },
  lightblue: { id: 'lightblue', name: 'Light Blue', color: '#8fd3f4', deep: '#2b7ea6', buildCost: 50 },
  pink: { id: 'pink', name: 'Pink', color: '#e85fa6', deep: '#8e1f5c', buildCost: 100 },
  orange: { id: 'orange', name: 'Orange', color: '#f7941d', deep: '#9a5205', buildCost: 100 },
  red: { id: 'red', name: 'Red', color: '#e5332a', deep: '#86130e', buildCost: 150 },
  yellow: { id: 'yellow', name: 'Yellow', color: '#fcd116', deep: '#8c6f00', buildCost: 150 },
  green: { id: 'green', name: 'Green', color: '#1fa55a', deep: '#0b5c2f', buildCost: 200 },
  darkblue: { id: 'darkblue', name: 'Dark Blue', color: '#1f4fbf', deep: '#0c2266', buildCost: 200 },
};

export type SpaceKind = 'go' | 'property' | 'route' | 'utility' | 'tax' | 'spin' | 'chest' | 'jail' | 'free' | 'gotojail';

export interface SpaceDef {
  i: number;
  kind: SpaceKind;
  name: string;
  /** Line breaks used when the name is drawn on the board. */
  lines: string[];
  price?: number;
  group?: GroupId;
  /** Rent with 0-4 Laundromats, then with a Commercial Laundry Plant. */
  rent?: [number, number, number, number, number, number];
  tax?: number;
}

const P = (
  i: number,
  name: string,
  lines: string[],
  group: GroupId,
  price: number,
  rent: [number, number, number, number, number, number],
): SpaceDef => ({ i, kind: 'property', name, lines, group, price, rent });

export const SPACES: SpaceDef[] = [
  { i: 0, kind: 'go', name: 'GO / Wash Day', lines: ['GO'] },
  P(1, 'Soapy Corner Coin-Op', ['SOAPY', 'CORNER', 'COIN-OP'], 'brown', 60, [2, 10, 30, 90, 160, 250]),
  { i: 2, kind: 'chest', name: 'Wash Day Chest', lines: ['WASH DAY', 'CHEST'] },
  P(3, 'Crisp Fold Coin Laundry', ['CRISP FOLD', 'COIN', 'LAUNDRY'], 'brown', 60, [4, 20, 60, 180, 320, 450]),
  { i: 4, kind: 'tax', name: 'Lint Tax', lines: ['LINT', 'TAX'], tax: 200 },
  { i: 5, kind: 'route', name: 'North Delivery Route', lines: ['NORTH', 'DELIVERY', 'ROUTE'], price: 200 },
  P(6, 'Bubble Street Laundromat', ['BUBBLE', 'STREET', 'LAUNDROMAT'], 'lightblue', 100, [6, 30, 90, 270, 400, 550]),
  { i: 7, kind: 'spin', name: 'Spin Cycle', lines: ['SPIN', 'CYCLE'] },
  P(8, 'Quarter Spin Wash', ['QUARTER', 'SPIN', 'WASH'], 'lightblue', 100, [6, 30, 90, 270, 400, 550]),
  P(9, 'Fresh Folds Express', ['FRESH', 'FOLDS', 'EXPRESS'], 'lightblue', 120, [8, 40, 100, 300, 450, 600]),
  { i: 10, kind: 'jail', name: 'Lint Trap / Just Folding', lines: ['LINT TRAP'] },
  P(11, 'Suds Street Wash', ['SUDS', 'STREET', 'WASH'], 'pink', 140, [10, 50, 150, 450, 625, 750]),
  { i: 12, kind: 'utility', name: 'Steam Utility', lines: ['STEAM', 'UTILITY'], price: 150 },
  P(13, 'Soft Spin Laundry', ['SOFT', 'SPIN', 'LAUNDRY'], 'pink', 140, [10, 50, 150, 450, 625, 750]),
  P(14, 'Press & Fold Co.', ['PRESS &', 'FOLD CO.'], 'pink', 160, [12, 60, 180, 500, 700, 900]),
  { i: 15, kind: 'route', name: 'East Delivery Route', lines: ['EAST', 'DELIVERY', 'ROUTE'], price: 200 },
  P(16, 'Rinse Road Laundromat', ['RINSE', 'ROAD', 'LAUNDROMAT'], 'orange', 180, [14, 70, 200, 550, 750, 950]),
  { i: 17, kind: 'chest', name: 'Wash Day Chest', lines: ['WASH DAY', 'CHEST'] },
  P(18, 'Spin City Wash', ['SPIN', 'CITY', 'WASH'], 'orange', 180, [14, 70, 200, 550, 750, 950]),
  P(19, 'Dryer Lane Express', ['DRYER', 'LANE', 'EXPRESS'], 'orange', 200, [16, 80, 220, 600, 800, 1000]),
  { i: 20, kind: 'free', name: 'Free Folding', lines: ['FREE', 'FOLDING'] },
  P(21, 'Steam Press Laundry', ['STEAM', 'PRESS', 'LAUNDRY'], 'red', 220, [18, 90, 250, 700, 875, 1050]),
  { i: 22, kind: 'spin', name: 'Spin Cycle', lines: ['SPIN', 'CYCLE'] },
  P(23, 'Wrinkle Free Wash', ['WRINKLE', 'FREE', 'WASH'], 'red', 220, [18, 90, 250, 700, 875, 1050]),
  P(24, 'Tumble Dry Plaza', ['TUMBLE', 'DRY', 'PLAZA'], 'red', 240, [20, 100, 300, 750, 925, 1100]),
  { i: 25, kind: 'route', name: 'South Delivery Route', lines: ['SOUTH', 'DELIVERY', 'ROUTE'], price: 200 },
  P(26, 'Fluff & Fold Deluxe', ['FLUFF &', 'FOLD', 'DELUXE'], 'yellow', 260, [22, 110, 330, 800, 975, 1150]),
  P(27, 'Crisp Collar Cleaners', ['CRISP', 'COLLAR', 'CLEANERS'], 'yellow', 260, [22, 110, 330, 800, 975, 1150]),
  { i: 28, kind: 'utility', name: 'Water Works', lines: ['WATER', 'WORKS'], price: 150 },
  P(29, 'Hotel Linen Plant', ['HOTEL', 'LINEN', 'PLANT'], 'yellow', 280, [24, 120, 360, 850, 1025, 1200]),
  { i: 30, kind: 'gotojail', name: 'Go To Lint Trap', lines: ['GO TO', 'LINT TRAP'] },
  P(31, 'Riverside Linen Plant', ['RIVERSIDE', 'LINEN', 'PLANT'], 'green', 300, [26, 130, 390, 900, 1100, 1275]),
  P(32, 'Hospital Laundry Hub', ['HOSPITAL', 'LAUNDRY', 'HUB'], 'green', 300, [26, 130, 390, 900, 1100, 1275]),
  { i: 33, kind: 'chest', name: 'Wash Day Chest', lines: ['WASH DAY', 'CHEST'] },
  P(34, 'Uniform Service Center', ['UNIFORM', 'SERVICE', 'CENTER'], 'green', 320, [28, 150, 450, 1000, 1200, 1400]),
  { i: 35, kind: 'route', name: 'West Delivery Route', lines: ['WEST', 'DELIVERY', 'ROUTE'], price: 200 },
  { i: 36, kind: 'spin', name: 'Spin Cycle', lines: ['SPIN', 'CYCLE'] },
  P(37, 'Curbside Mega-Hub', ['CURBSIDE', 'MEGA-HUB'], 'darkblue', 350, [35, 175, 500, 1100, 1300, 1500]),
  { i: 38, kind: 'tax', name: 'Sock Tax', lines: ['SOCK', 'TAX'], tax: 100 },
  P(39, "Captain's Flagship Laundry", ["CAPTAIN'S", 'FLAGSHIP', 'LAUNDRY'], 'darkblue', 400, [50, 200, 600, 1400, 1700, 2000]),
];

export const JAIL = 10;
export const GO_TO_JAIL = 30;
export const GO_SALARY = 200;
export const JAIL_FINE = 50;
export const START_CASH = 1500;
export const ROUTE_RENT = [0, 25, 50, 100, 200];
export const UTILITY_MULT = [0, 4, 10];
export const LAUNDROMAT_SUPPLY = 32;
export const PLANT_SUPPLY = 12;
export const PLANT_LEVEL = 5;

export const OWNABLE = SPACES.filter((s) => s.price !== undefined).map((s) => s.i);
export const ROUTES = SPACES.filter((s) => s.kind === 'route').map((s) => s.i);
export const UTILITIES = SPACES.filter((s) => s.kind === 'utility').map((s) => s.i);

export const GROUP_MEMBERS: Record<GroupId, number[]> = (Object.keys(GROUPS) as GroupId[]).reduce(
  (acc, g) => {
    acc[g] = SPACES.filter((s) => s.group === g).map((s) => s.i);
    return acc;
  },
  {} as Record<GroupId, number[]>,
);

export const mortgageValue = (i: number) => Math.floor((SPACES[i].price ?? 0) / 2);
export const unmortgageCost = (i: number) => Math.ceil((mortgageValue(i) * 11) / 10);

// ---------------------------------------------------------------- cards

export type CardEffect =
  | { t: 'cash'; amount: number }
  | { t: 'advance'; to: number }
  | { t: 'back'; steps: number }
  | { t: 'nearestRoute' }
  | { t: 'nearestUtility' }
  | { t: 'jail' }
  | { t: 'getOut' }
  | { t: 'repairs'; perLaundromat: number; perPlant: number }
  | { t: 'payEach'; amount: number }
  | { t: 'collectEach'; amount: number };

export type DeckId = 'spin' | 'chest';

export interface CardDef {
  id: number;
  deck: DeckId;
  title: string;
  text: string;
  /** Illustration key used by the card art. */
  art: 'go' | 'van' | 'cash' | 'rescue' | 'jail' | 'repair' | 'washer' | 'building' | 'sock' | 'phone' | 'linen' | 'award' | 'back';
  effect: CardEffect;
}

export const SPIN_CARDS: CardDef[] = [
  { id: 0, deck: 'spin', title: 'Fresh Start!', text: 'Advance to GO / Wash Day. Collect $200.', art: 'go', effect: { t: 'advance', to: 0 } },
  { id: 1, deck: 'spin', title: 'Flagship Inspection', text: "Advance to Captain's Flagship Laundry.", art: 'building', effect: { t: 'advance', to: 39 } },
  { id: 2, deck: 'spin', title: 'Dryer Day Out', text: 'Advance to Tumble Dry Plaza. If you pass GO, collect $200.', art: 'washer', effect: { t: 'advance', to: 24 } },
  { id: 3, deck: 'spin', title: 'Suds Street Grand Opening', text: 'Advance to Suds Street Wash. If you pass GO, collect $200.', art: 'building', effect: { t: 'advance', to: 11 } },
  { id: 4, deck: 'spin', title: 'Rush Delivery!', text: 'Advance to the nearest Delivery Route. If owned, pay the owner twice the rent.', art: 'van', effect: { t: 'nearestRoute' } },
  { id: 5, deck: 'spin', title: 'Express Pickup', text: 'Advance to the nearest Delivery Route. If owned, pay the owner twice the rent.', art: 'van', effect: { t: 'nearestRoute' } },
  { id: 6, deck: 'spin', title: 'Boiler Check', text: 'Advance to the nearest Utility. If owned, pay the owner 10x your dice roll.', art: 'repair', effect: { t: 'nearestUtility' } },
  { id: 7, deck: 'spin', title: 'Fabric Softener Jackpot!', text: 'Collect $50.', art: 'cash', effect: { t: 'cash', amount: 50 } },
  { id: 8, deck: 'spin', title: "Captain's Rescue", text: 'Get Out of Lint Trap Free. Keep this card until needed, or trade it.', art: 'rescue', effect: { t: 'getOut' } },
  { id: 9, deck: 'spin', title: 'Forgot the Detergent', text: 'Go back 3 spaces.', art: 'back', effect: { t: 'back', steps: 3 } },
  { id: 10, deck: 'spin', title: 'Red Sock in the Whites!', text: 'Everything turned pink. Go directly to the Lint Trap. Do not pass GO.', art: 'sock', effect: { t: 'jail' } },
  { id: 11, deck: 'spin', title: 'Washer Repairs', text: 'Pay $25 for each Laundromat and $100 for each Commercial Laundry Plant.', art: 'repair', effect: { t: 'repairs', perLaundromat: 25, perPlant: 100 } },
  { id: 12, deck: 'spin', title: 'Van Parking Ticket', text: 'Double-parked the delivery van. Pay $15.', art: 'van', effect: { t: 'cash', amount: -15 } },
  { id: 13, deck: 'spin', title: 'Route Planning', text: 'Take a trip to North Delivery Route. If you pass GO, collect $200.', art: 'van', effect: { t: 'advance', to: 5 } },
  { id: 14, deck: 'spin', title: 'Elected Association Chair', text: 'Laundromat Association dinner is on you. Pay each player $50.', art: 'award', effect: { t: 'payEach', amount: 50 } },
  { id: 15, deck: 'spin', title: 'Viral Dryer Sheet Video!', text: 'Your fold-and-flip trick hits a million views. Collect $100.', art: 'phone', effect: { t: 'cash', amount: 100 } },
];

export const CHEST_CARDS: CardDef[] = [
  { id: 0, deck: 'chest', title: 'Wash Day!', text: 'Advance to GO / Wash Day. Collect $200.', art: 'go', effect: { t: 'advance', to: 0 } },
  { id: 1, deck: 'chest', title: 'Coin Counter Miscount', text: 'Bank error in your favour. Collect $200.', art: 'cash', effect: { t: 'cash', amount: 200 } },
  { id: 2, deck: 'chest', title: 'Stain Treatment Supplies', text: 'Pay $50.', art: 'washer', effect: { t: 'cash', amount: -50 } },
  { id: 3, deck: 'chest', title: 'Scrap Dryer Sale', text: 'Sold old dryers for scrap. Collect $50.', art: 'cash', effect: { t: 'cash', amount: 50 } },
  { id: 4, deck: 'chest', title: "Captain's Rescue", text: 'Get Out of Lint Trap Free. Keep this card until needed, or trade it.', art: 'rescue', effect: { t: 'getOut' } },
  { id: 5, deck: 'chest', title: 'Dryer Lint Fire!', text: 'Forgot to clean the lint screen. Go directly to the Lint Trap. Do not pass GO.', art: 'jail', effect: { t: 'jail' } },
  { id: 6, deck: 'chest', title: 'Hotel Linen Contract', text: 'The holiday rush pays off. Collect $100.', art: 'linen', effect: { t: 'cash', amount: 100 } },
  { id: 7, deck: 'chest', title: 'Water Bill Refund', text: 'Collect $20.', art: 'cash', effect: { t: 'cash', amount: 20 } },
  { id: 8, deck: 'chest', title: 'Lost Sock Found!', text: 'Collect $25 from each player.', art: 'sock', effect: { t: 'collectEach', amount: 25 } },
  { id: 9, deck: 'chest', title: 'Loyalty Card Payout', text: 'Your punch-card regulars came through. Collect $100.', art: 'cash', effect: { t: 'cash', amount: 100 } },
  { id: 10, deck: 'chest', title: 'Scrubs Rush Order', text: 'Hospital rush order overtime. Pay $100.', art: 'linen', effect: { t: 'cash', amount: -100 } },
  { id: 11, deck: 'chest', title: 'New Crew Uniforms', text: 'Pay $50.', art: 'linen', effect: { t: 'cash', amount: -50 } },
  { id: 12, deck: 'chest', title: 'Wash-and-Fold Consulting', text: 'Receive a $25 consulting fee.', art: 'cash', effect: { t: 'cash', amount: 25 } },
  { id: 13, deck: 'chest', title: 'Machine Overhaul', text: 'Pay $40 for each Laundromat and $115 for each Commercial Laundry Plant.', art: 'repair', effect: { t: 'repairs', perLaundromat: 40, perPlant: 115 } },
  { id: 14, deck: 'chest', title: 'Fluffiest Towels Award', text: 'You won second prize. Collect $10.', art: 'award', effect: { t: 'cash', amount: 10 } },
  { id: 15, deck: 'chest', title: "Grandma's Quarter Jar", text: 'You inherit $100.', art: 'cash', effect: { t: 'cash', amount: 100 } },
];

export const DECKS: Record<DeckId, CardDef[]> = { spin: SPIN_CARDS, chest: CHEST_CARDS };
export const DECK_NAME: Record<DeckId, string> = { spin: 'Spin Cycle', chest: 'Wash Day Chest' };

// ---------------------------------------------------------------- tokens

export type TokenId = 'captain' | 'ironing' | 'van' | 'washer' | 'basket' | 'iron';

export interface TokenDef {
  id: TokenId;
  name: string;
  kind: 'character' | 'collectible';
  blurb: string;
}

export const TOKENS: TokenDef[] = [
  { id: 'captain', name: 'Captain Laundry', kind: 'character', blurb: 'The caped hero of every laundromat.' },
  { id: 'ironing', name: 'Ironing Girl', kind: 'character', blurb: 'Red-haired steam-iron speedster.' },
  { id: 'van', name: 'Delivery Van', kind: 'collectible', blurb: 'Curbside pickup on wheels.' },
  { id: 'washer', name: 'Golden Washer', kind: 'collectible', blurb: 'A 24-carat front-loader.' },
  { id: 'basket', name: 'Laundry Basket', kind: 'collectible', blurb: 'Wicker, warm and fresh.' },
  { id: 'iron', name: 'Steam Iron', kind: 'collectible', blurb: 'Hot, sharp and wrinkle-free.' },
];

/** Token ids from earlier versions (saved games and setup drafts) mapped to today's six. */
const LEGACY_TOKENS: Record<string, TokenId> = { suzy: 'basket', foldfather: 'van', dan: 'iron', bubbles: 'washer' };

/** A valid token for any stored id, falling back to the first token not already `taken`. */
export function normalizeToken(id: string, taken: Iterable<TokenId> = []): TokenId {
  const used = new Set<TokenId>(taken);
  const known = (t: string): t is TokenId => TOKENS.some((d) => d.id === t);
  const want = known(id) ? id : LEGACY_TOKENS[id];
  if (want && !used.has(want)) return want;
  return (TOKENS.find((t) => !used.has(t.id)) ?? TOKENS[0]).id;
}

export const TOKEN_BY_ID = Object.fromEntries(TOKENS.map((t) => [t.id, t])) as Record<TokenId, TokenDef>;

/** Seat colours for owner markers and the player panels. */
export const SEAT_COLORS = ['#e63946', '#2b7de9', '#22b573', '#f2a20c'];
export const SEAT_NAMES = ['Red', 'Blue', 'Green', 'Gold'];
