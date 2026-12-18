// Tabletop miniatures for Suds Empire: the Laundromat and Commercial Laundry Plant buildings (the
// same models stand on the property bands, in the panels and as display pieces in the middle of
// the board) and the Spin Cycle / Wash Day Chest card decks. All are drawn in a cabinet projection
// lit from the top left: the front face is lit, the right side is in shade and the roof catches
// the light, with a cast shadow on the table.

import type { DeckId } from './data';
import { INK } from './paint';

const EDGE = '#2f3542';

/** A small boxy rooftop unit at (x, y) (front-bottom-left corner), w wide, h tall, depth d. */
function roofBox(x: number, y: number, w: number, h: number, d: number, dx = 0.75, dy = -0.5): string {
  const tx = d * dx;
  const ty = d * dy;
  return `<path d="M${x} ${y - h}h${w}l${tx} ${ty}h${-w}Z" fill="#eef1f6" stroke="${EDGE}" stroke-width=".25"/>
  <path d="M${x} ${y - h}h${w}v${h}h${-w}Z" fill="url(#se-metalF)" stroke="${EDGE}" stroke-width=".25"/>
  <path d="M${x + w} ${y - h}l${tx} ${ty}v${h}l${-tx} ${-ty}Z" fill="url(#se-metalS)" stroke="${EDGE}" stroke-width=".25"/>`;
}

export const MINIS: Record<string, string> = {
  // ---------------------------------------------------------------- Laundromat storefront (40 x 40)
  laundromat: `
  <ellipse cx="22" cy="36.4" rx="19.6" ry="3.6" fill="url(#se-shadow)"/>
  <path d="M1 35.4H29.2L38.6 29H10.4Z" fill="#cfd4dd" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M1 35.4H29.2V37.4H1Z" fill="url(#se-slab)" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M29.2 35.4L38.6 29V31L29.2 37.4Z" fill="#5f6779" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M27 14L36 8V29L27 35Z" fill="url(#se-stoneS)" stroke="${EDGE}" stroke-width=".35"/>
  <path d="M27 14L36 8V29L27 35Z" fill="url(#se-blocks)"/>
  <path d="M29.6 20.4L33.6 17.8V23.4L29.6 26Z" fill="url(#se-glass)" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M29.6 20.4L33.6 17.8" stroke="#fff" stroke-width=".4" opacity=".7"/>
  <rect x="3" y="14" width="24" height="21" fill="url(#se-stoneF)" stroke="${EDGE}" stroke-width=".35"/>
  <rect x="3" y="14" width="24" height="21" fill="url(#se-blocks)"/>
  <path d="M3 14H27L36 8H12Z" fill="url(#se-roof)" stroke="${EDGE}" stroke-width=".35" stroke-linejoin="round"/>
  <path d="M2.6 12.6H27.4V14.6H2.6Z" fill="#f2f4f8" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M27.4 12.6L36.4 6.6V8.6L27.4 14.6Z" fill="#b9c0cd" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M2.6 12.6L11.6 6.6H36.4L27.4 12.6Z" fill="none" stroke="#f2f4f8" stroke-width=".7"/>
  ${roofBox(14, 12.2, 5.4, 2.8, 4)}
  <path d="M15 10.2h3.4M15 11.2h3.4" stroke="#7a8396" stroke-width=".25"/>
  <rect x="24.2" y="6.2" width="1.6" height="4" fill="url(#se-chrome)" stroke="${EDGE}" stroke-width=".25"/><ellipse cx="25" cy="6.2" rx=".8" ry=".35" fill="#3b4252"/>
  <rect x="4.2" y="15.2" width="21.6" height="3.6" rx=".5" fill="url(#se-navy)" stroke="#0b1438" stroke-width=".3"/>
  <text x="15" y="17.95" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="2.55" fill="#fff" letter-spacing=".05">LAUNDROMAT</text>
  <path d="M2.4 19.2H27.6L28.8 22.4H1.2Z" fill="url(#se-awnB)" stroke="#0e3a73" stroke-width=".3" stroke-linejoin="round"/>
  <path d="M5 19.2L4.4 22.4M8.6 19.2V22.4M12.2 19.2V22.4M15.8 19.2V22.4M19.4 19.2V22.4M23 19.2V22.4M26.4 19.2L26.8 22.4" stroke="#fff" stroke-width="1.1" opacity=".9"/>
  <path d="M1.2 22.4Q2.6 23.6 4 22.4Q5.4 23.6 6.8 22.4Q8.2 23.6 9.6 22.4Q11 23.6 12.4 22.4Q13.8 23.6 15.2 22.4Q16.6 23.6 18 22.4Q19.4 23.6 20.8 22.4Q22.2 23.6 23.6 22.4Q25 23.6 26.4 22.4Q27.6 23.6 28.8 22.4Z" fill="#1a5aa0" stroke="#0e3a73" stroke-width=".25"/>
  <rect x="4.2" y="23.8" width="15.6" height="10" fill="#d9ecfa" stroke="${EDGE}" stroke-width=".35"/>
  <g stroke="${EDGE}" stroke-width=".2">
    <rect x="5" y="26.6" width="4.4" height="6.6" rx=".4" fill="#fbfcfe"/><rect x="9.8" y="26.6" width="4.4" height="6.6" rx=".4" fill="#fbfcfe"/><rect x="14.6" y="26.6" width="4.4" height="6.6" rx=".4" fill="#fbfcfe"/>
  </g>
  <g fill="url(#se-glassR)" stroke="#41485b" stroke-width=".3"><circle cx="7.2" cy="30.4" r="1.6"/><circle cx="12" cy="30.4" r="1.6"/><circle cx="16.8" cy="30.4" r="1.6"/></g>
  <path d="M5 27.6h4.4M9.8 27.6h4.4M14.6 27.6h4.4" stroke="#9aa6bd" stroke-width=".3"/>
  <path d="M4.2 23.8H19.8V33.8H4.2Z" fill="url(#se-sheen)"/>
  <path d="M6 33.4L11 23.8H13L8 33.4ZM13.4 33.4L18.4 23.8H19.2L14.2 33.4Z" fill="#fff" opacity=".35"/>
  <rect x="20.8" y="23.8" width="5.2" height="11.2" fill="url(#se-navy)" stroke="#0b1438" stroke-width=".35"/>
  <rect x="21.6" y="24.6" width="3.6" height="4.6" fill="url(#se-glass)" stroke="#0b1438" stroke-width=".25"/>
  <circle cx="24.8" cy="30.6" r=".4" fill="#ffd85c"/>
  <circle cx="3.6" cy="34" r="1.3" fill="#3f9a4a" stroke="#1f5c28" stroke-width=".25"/><rect x="2.6" y="34.2" width="2" height="1.2" fill="#8a93a6"/>
  <path d="M3 14.4V34.6" stroke="#fff" stroke-width=".5" opacity=".6"/>`,

  // ---------------------------------------------------------------- Commercial Laundry Plant (54 x 46)
  plant: `
  <ellipse cx="26" cy="42.6" rx="26" ry="4" fill="url(#se-shadow)"/>
  <g fill="#fff" opacity=".88"><circle cx="19.6" cy="2.4" r="2.2"/><circle cx="22.4" cy="1.2" r="1.8"/><circle cx="24.6" cy="2.8" r="1.4"/><circle cx="28.2" cy="1" r="1.9"/><circle cx="31" cy="0" r="1.5"/></g>
  <path d="M0 42.4H36.4L49.4 34H13Z" fill="#cfd4dd" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M0 42.4H36.4V44.6H0Z" fill="url(#se-slab)" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M36.4 42.4L49.4 34V36.2L36.4 44.6Z" fill="#5f6779" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M34 20L46 12V33L34 41Z" fill="url(#se-brickS)" stroke="${EDGE}" stroke-width=".35"/>
  <path d="M34 20L46 12V33L34 41Z" fill="url(#se-bricks)"/>
  <path d="M34 20L46 12V18L34 26Z" fill="url(#se-metalS)" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M34 20L46 12V18L34 26Z" fill="url(#se-ribs)"/>
  <g fill="#1f2a3d" stroke="${EDGE}" stroke-width=".2"><path d="M36 29.2L39 27.2V30L36 32Z"/><path d="M41 25.8L44 23.8V26.6L41 28.6Z"/></g>
  <path d="M36.6 41.2V34.8L43.4 30.2V36.6Z" fill="#7f8798" stroke="${EDGE}" stroke-width=".3"/>
  <path d="M36.6 35.8L43.4 31.2M36.6 37L43.4 32.4M36.6 38.2L43.4 33.6M36.6 39.4L43.4 34.8" stroke="#4b5263" stroke-width=".25"/>
  <rect x="2" y="20" width="32" height="21" fill="url(#se-brickF)" stroke="${EDGE}" stroke-width=".35"/>
  <rect x="2" y="20" width="32" height="21" fill="url(#se-bricks)"/>
  <rect x="2" y="20" width="32" height="9" fill="url(#se-metalF)" stroke="${EDGE}" stroke-width=".3"/>
  <rect x="2" y="20" width="32" height="9" fill="url(#se-ribs)"/>
  <path d="M2 20H34L46 12H14Z" fill="url(#se-roof)" stroke="${EDGE}" stroke-width=".35" stroke-linejoin="round"/>
  <g stroke="${EDGE}" stroke-width=".25"><path d="M6 18.6L14.6 12.8H17L8.4 18.6Z" fill="url(#se-glass)"/><path d="M12.4 18.6L21 12.8H23.4L14.8 18.6Z" fill="url(#se-glass)"/><path d="M27.2 18.6L35.8 12.8H38.2L29.6 18.6Z" fill="url(#se-glass)"/></g>
  <path d="M2 20H34" stroke="#ffd23a" stroke-width=".5"/><path d="M2 18.8H34L46 10.8" fill="none" stroke="#ffd23a" stroke-width=".45"/>
  <path d="M4 18.8V20M10 18.8V20M16 18.8V20M22 18.8V20M28 18.8V20M34 18.8V20M38 16.1V17.4M42 13.5V14.8M46 10.8V12" stroke="#e0a800" stroke-width=".35"/>
  <rect x="18" y="4.6" width="3.8" height="11.6" fill="url(#se-chrome)" stroke="${EDGE}" stroke-width=".3"/>
  <rect x="18" y="6.4" width="3.8" height="1.4" fill="#c8302a"/>
  <ellipse cx="19.9" cy="4.6" rx="1.9" ry=".7" fill="#2a2f3a" stroke="${EDGE}" stroke-width=".2"/>
  <rect x="25.6" y="3" width="3.8" height="12" fill="url(#se-chrome)" stroke="${EDGE}" stroke-width=".3"/>
  <rect x="25.6" y="4.8" width="3.8" height="1.4" fill="#c8302a"/>
  <ellipse cx="27.5" cy="3" rx="1.9" ry=".7" fill="#2a2f3a" stroke="${EDGE}" stroke-width=".2"/>
  <rect x="4" y="21" width="24" height="6.6" rx=".6" fill="#fbfcfe" stroke="${EDGE}" stroke-width=".35"/>
  <text x="16" y="23.75" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="2.6" fill="#c8302a" letter-spacing=".05">COMMERCIAL</text>
  <text x="16" y="26.6" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="2.4" fill="#1c3488" letter-spacing=".05">LAUNDRY PLANT</text>
  <rect x="29.4" y="21.4" width="3.2" height="3" fill="url(#se-glass)" stroke="${EDGE}" stroke-width=".25"/>
  <rect x="4.6" y="31" width="11" height="10" fill="#2a2f3a" stroke="${EDGE}" stroke-width=".3"/>
  <rect x="5.2" y="31.6" width="9.8" height="9.4" fill="#9aa1b0"/>
  <path d="M5.2 32.8h9.8M5.2 34h9.8M5.2 35.2h9.8M5.2 36.4h9.8M5.2 37.6h9.8M5.2 38.8h9.8M5.2 40h9.8" stroke="#6b7282" stroke-width=".3"/>
  <path d="M4.6 41.4h1.4l1 1H3.6ZM14.2 41.4h1.4l1 1h-3.4Z" fill="#ffd23a"/>
  <rect x="3.4" y="38.6" width=".9" height="2.8" fill="#ffd23a" stroke="${INK}" stroke-width=".15"/><rect x="15.9" y="38.6" width=".9" height="2.8" fill="#ffd23a" stroke="${INK}" stroke-width=".15"/>
  <g fill="url(#se-glass)" stroke="${EDGE}" stroke-width=".25"><rect x="18.6" y="31.2" width="3.6" height="3.4"/><rect x="23.4" y="31.2" width="3.6" height="3.4"/><rect x="28.2" y="31.2" width="3.6" height="3.4"/></g>
  <rect x="20.4" y="35.8" width="4.2" height="5.2" fill="url(#se-navy)" stroke="#0b1438" stroke-width=".3"/>
  <path d="M2 29H34" stroke="#3b4252" stroke-width=".5"/>
  <path d="M2.4 20.4V40.6" stroke="#fff" stroke-width=".5" opacity=".45"/>`,
};

export const MINI_VIEWBOX: Record<string, string> = { laundromat: '0 0 40 40', plant: '0 0 54 46' };

const DECK = {
  spin: { fill: 'url(#se-spinDeck)', deep: '#0c2266', title: 'SPIN CYCLE' },
  chest: { fill: 'url(#se-chestDeck)', deep: '#0b5c2f', title: 'WASH DAY CHEST' },
} as const;

/** The face of the top card of a deck, 150 x 96. */
export function deckFace(deck: DeckId): string {
  const d = DECK[deck];
  const art =
    deck === 'spin'
      ? `<ellipse cx="75" cy="88" rx="30" ry="3.6" fill="#0c2266" opacity=".18"/>
    <circle cx="75" cy="59" r="27" fill="url(#se-chrome)" stroke="#2f3542" stroke-width="1.2"/>
    <circle cx="75" cy="59" r="22.6" fill="url(#se-pedrim)" stroke="#5a6276" stroke-width=".9"/>
    <circle cx="75" cy="59" r="19" fill="url(#se-water)" stroke="#0a2c69" stroke-width="1.2"/>
    <path d="M75 59m-13 0a13 13 0 0 1 13-13a10 10 0 0 1 10 10a7 7 0 0 1-7 7a4.6 4.6 0 0 1-4.6-4.6" fill="none" stroke="#e9f9ff" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>
    <path d="M60.4 66a16 16 0 0 0 26 4" fill="none" stroke="#7acdf5" stroke-width="2" stroke-linecap="round" opacity=".9"/>
    <path d="M62 50a15 15 0 0 1 10-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g fill="#fff" opacity=".9"><circle cx="83" cy="66" r="1.8"/><circle cx="69" cy="69" r="1.2"/><circle cx="86" cy="53" r="1"/></g>
    <rect x="99" y="54" width="5" height="11" rx="2.2" fill="url(#se-chromeV)" stroke="#2f3542" stroke-width=".7"/>
    <g opacity=".85"><circle cx="24" cy="48" r="6" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="34" cy="72" r="4" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="124" cy="70" r="6.6" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="118" cy="44" r="3.4" fill="url(#se-bub)" stroke="#9fdcff"/></g>`
      : `<ellipse cx="75" cy="88" rx="34" ry="3.6" fill="#0b5c2f" opacity=".2"/>
    <rect x="54" y="38" width="42" height="9" rx="3.4" fill="url(#se-white)" stroke="#97a8c6" stroke-width=".9"/>
    <rect x="57" y="31" width="36" height="8" rx="3.2" fill="#ffffff" stroke="#97a8c6" stroke-width=".9"/>
    <rect x="55" y="45" width="40" height="7" rx="3" fill="#bfe3fb" stroke="#2b7ea6" stroke-width=".9"/>
    <path d="M48 50H102L96 86Q75 91 54 86Z" fill="url(#se-wickerF)" stroke="#3a220e" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M48 50H102L96 86Q75 91 54 86Z" fill="url(#se-weave)"/>
    <path d="M49.6 60H100.4M51.2 70H98.8M52.8 79H97.2" stroke="#5a3616" stroke-width=".9" opacity=".75"/>
    <rect x="45" y="47" width="60" height="6" rx="3" fill="url(#se-wickerF)" stroke="#3a220e" stroke-width="1"/>
    <path d="M88 48Q95 58 92 70Q90 76 86 73Q88 62 82 52Z" fill="url(#se-red)" stroke="#6c1320" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M85 54q3 1 5 4" stroke="#fff" stroke-width="1.6" fill="none"/>
    <g transform="translate(118 44)"><ellipse cx="0" cy="2" rx="10" ry="10" fill="#a87508"/><circle r="10" fill="url(#se-goldR)" stroke="#7a5200" stroke-width="1"/><circle r="7" fill="none" stroke="#fff6c2" stroke-width=".9"/><text y="4" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="11" fill="#7a5200">$</text></g>
    <g opacity=".8"><circle cx="26" cy="50" r="5" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="32" cy="74" r="3.6" fill="url(#se-bub)" stroke="#9fdcff"/></g>`;
  return `<rect x="0" y="0" width="150" height="96" rx="9" fill="${d.fill}" stroke="${d.deep}" stroke-width="1.6"/>
  <rect x="4.5" y="4.5" width="141" height="87" rx="6.5" fill="url(#se-cardF)" stroke="#fff" stroke-width="1"/>
  <path d="M4.5 11Q4.5 4.5 11 4.5H139Q145.5 4.5 145.5 11V27H4.5Z" fill="${d.fill}"/>
  <path d="M4.5 27H145.5" stroke="${d.deep}" stroke-width="1"/>
  <path d="M8 8.6H142" stroke="#fff" stroke-width="1.2" opacity=".35" stroke-linecap="round"/>
  <text x="75" y="21.6" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="15" fill="${d.deep}" letter-spacing="1" opacity=".7" transform="translate(0 1.2)">${d.title}</text>
  <text x="75" y="21.6" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="15" fill="#fff" letter-spacing="1">${d.title}</text>
  <rect x="4.5" y="27" width="141" height="64.5" fill="url(#se-artBg)" opacity=".7"/>
  ${art}
  <rect x="0" y="0" width="150" height="96" rx="9" fill="url(#se-sheen)"/>`;
}

/**
 * A physical deck lying on the board: a cast shadow, the stacked white and silver card edges and
 * the top card, tilted into perspective. Drawn in the deck's own 150 x 96 units.
 */
export function deckPile(deck: DeckId): string {
  const edges = Array.from({ length: 7 }, (_, j) => {
    const k = 7 - j;
    return `<rect x="${k * 0.45}" y="${k * 1.45}" width="150" height="96" rx="9" fill="${k % 2 ? '#ffffff' : '#c3cbd8'}" stroke="#7d879b" stroke-width=".6"/>`;
  }).join('');
  return `<rect x="10" y="18" width="152" height="96" rx="12" fill="#001233" opacity=".55" filter="url(#se-blur5)"/>
  <rect x="3" y="9" width="150" height="96" rx="9" fill="#001233" opacity=".35" filter="url(#se-blur2)"/>
  <g transform="matrix(1 0 -0.12 0.9 6 0)">
    ${edges}
    <g transform="translate(-1.5 -0.6) rotate(-2.2 75 48)" opacity=".98"><rect x="0" y="0" width="150" height="96" rx="9" fill="#e9eef5" stroke="#7d879b" stroke-width=".6"/></g>
    ${deckFace(deck)}
  </g>`;
}
