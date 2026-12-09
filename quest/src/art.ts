import { dragonBody, dragonHead, dragonNeck, spinKing } from './bosses';
import { flipX, R, rotate90, silhouette } from './gfx';
import { buildHero, Dir, HeroFrames, plungerBlade } from './hero';
import { buildIcons, heart, ItemId, quarter, smallKey } from './items';
import { buildMonsters, MonsterLib } from './monsters';
import * as P from './props';
import { boulder, brazier, bush, chest, clothesline, DungeonTheme, floorSwitch, fountain, laundromat, lintPile, pushBlock, shop, signPost, statue, tree } from './tiles';

const rot4 = (up: HTMLCanvasElement): Record<Dir, HTMLCanvasElement> => ({ up, right: rotate90(up, 1), down: rotate90(up, 2), left: rotate90(up, 3) });

export const KEEP: DungeonTheme = { wall: R.purple, floor: R.stone, accent: R.pink };

export function buildArt() {
  const hero: HeroFrames = buildHero();
  const mon: MonsterLib = buildMonsters();
  const icons = buildIcons();
  const white = (a: HTMLCanvasElement[]) => a.map((c) => silhouette(c, '#ffffff'));
  return {
    hero,
    heroFlash: {
      down: white(hero.walk.down),
      up: white(hero.walk.up),
      left: white(hero.walk.left),
      right: white(hero.walk.right),
    } as Record<Dir, HTMLCanvasElement[]>,
    blade: plungerBlade(),
    mon,
    monFlash: {
      lobber: white(mon.lobber),
      brute: white(mon.brute),
      bruteL: white(mon.bruteL),
      moth: white(mon.moth),
      skeleton: white(mon.skeleton),
      wizard: white(mon.wizard),
      mimic: white(mon.mimic),
    },
    icons,
    hearts: [heart(0), heart(1), heart(2)],
    coin: quarter('sm'),
    coinBig: quarter('lg'),
    key: smallKey(),
    trees: [tree(1), tree(2), tree(3)],
    bushes: [bush(4), bush(5), bush(8)],
    boulders: [boulder(1), boulder(2), boulder(3)],
    sign: signPost(),
    lines: [clothesline(9), clothesline(12), clothesline(4)],
    fountains: [0, 1, 2, 3].map((t) => fountain(t)),
    laundromat: laundromat(),
    shop: shop(),
    braziers: [0, 0.35, 0.7].map((t) => brazier(t)),
    lintPiles: [1, 2, 3].map(lintPile),
    chest: [chest(false), chest(true)],
    switches: [floorSwitch(false), floorSwitch(true)],
    orbs: [P.orbSwitch(false), P.orbSwitch(true)],
    statue: (th: DungeonTheme) => statue(th),
    block: (th: DungeonTheme) => pushBlock(th),
    cave: P.caveMouth(),
    vent: P.ventEntrance(),
    gate: P.keepGate(),
    crackedRock: P.crackedRock(),
    stairs: P.stairsHole(),
    pit: P.pitTile(),
    post: P.hookPost(),
    shopkeeper: P.shopkeeper(),
    sage: P.sage(),
    kid: P.mopKid(),
    washer: P.washerProp(false),
    dryer: P.washerProp(true),
    counter: P.counter(144),
    zap: P.zapBolt(),
    fire: [P.fireball(0), P.fireball(1)],
    sock: P.sockShot(),
    beam: rot4(P.sudsBeam()),
    jet: rot4(P.sprayJet()),
    pin: rot4(rotate90(mon.pin, 2)),
    poof: [0, 1, 2, 3].map(P.poof),
    blast: [0, 1, 2, 3].map(P.blast),
    shield: P.smallShield(),
    dragon: {
      body: [dragonBody(0), dragonBody(1)],
      head: [dragonHead(false), dragonHead(true)],
      headHurt: [dragonHead(false, true), dragonHead(true, true)],
      neck: dragonNeck(),
    },
    king: {
      spin: [0, 1, 2, 3].map((f) => spinKing(f, 'spin')),
      dizzy: [spinKing(0, 'dizzy'), spinKing(1, 'dizzy')],
      hurt: spinKing(0, 'hurt'),
    },
    flipX,
  };
}

export type Art = ReturnType<typeof buildArt>;
export type { ItemId };
