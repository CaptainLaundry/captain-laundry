// The player tokens: collectible figurines standing on beveled silver pedestals, like the approved
// Suds Empire mockup. Each figure is a <symbol> (viewBox 0 0 100 120, feet on y = 116) and the
// pedestal is drawn per player so its enamel band carries the seat colour. A piece is 100 x 140
// with the centre of the pedestal top at (50, 116); on the board that point is the anchor.

import type { TokenId } from './data';
import { COLLECTIBLES } from './collectibles';
import { INK, swirl } from './paint';

export const FIG_VIEWBOX = '0 0 100 120';
export const PIECE_W = 100;
export const PIECE_H = 140;
/** Where the figure stands, in piece units. */
export const PIECE_ANCHOR_Y = 120;

const OUT = '#41485b';
const NAVY_INK = '#0b1438';
const contact = (rx = 22) => `<ellipse cx="50" cy="116" rx="${rx}" ry="4.2" fill="url(#se-shadow)"/>`;

/** A silver boot with a rolled cuff; `dir` mirrors it for the right foot. */
function boot(x: number, dir: 1 | -1, fill = 'url(#se-silverR)', stroke = OUT): string {
  const p = (dx: number) => x + dx * dir;
  return `<path d="M${p(0)} 98Q${p(-0.6)} 108 ${p(-1.6)} 112.4Q${p(-2)} 116 ${p(1.8)} 116H${p(14.6)}Q${p(16.4)} 116 ${p(15.8)} 112.6L${p(14.6)} 98Q${p(7.4)} 96 ${p(0)} 98Z" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M${p(0.2)} 98.4Q${p(7.4)} 96.6 ${p(14.4)} 98.4L${p(14.5)} 101.4Q${p(7.4)} 99.8 ${p(0)} 101.4Z" fill="#fff" opacity=".55"/>
  <path d="M${p(2.4)} 103V111" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>`;
}

export const FIGURES: Record<TokenId, string> = {
  // ---------------------------------------------------------------- Captain Laundry
  captain: `${contact(24)}
  <path d="M33 55C24 70 17 90 11 111Q20 106.5 28.5 111.5Q39 105.5 50 110.5Q61 105.5 71.5 111.5Q80 106.5 89 111C83 90 76 70 67 55Z" fill="url(#se-capeR)" stroke="#3d0a10" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M36 62C31 77 27 92 24.5 107M64 62C69 77 73 92 75.5 107M50 64V108" stroke="#6c1320" stroke-width="1.3" fill="none" opacity=".45"/>
  <path d="M37.4 86L36.4 99.5H48.6L49.6 88ZM62.6 86L63.6 99.5H51.4L50.4 88Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  ${boot(34.6, 1)}${boot(65.4, -1)}
  <path d="M34 57.5Q50 52.5 66 57.5Q68.6 70 64.6 82.5H35.4Q31.4 70 34 57.5Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.3" stroke-linejoin="round"/>
  <ellipse cx="43" cy="62.5" rx="6.5" ry="3" fill="#fff" opacity=".2"/>
  <path d="M35.6 81H64.4Q63.4 88.6 56 91.4L50 89.4L44 91.4Q36.6 88.6 35.6 81Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
  <rect x="34.6" y="78.2" width="30.8" height="4.8" rx="2.2" fill="url(#se-gold)" stroke="#7a4e00" stroke-width="1"/>
  <rect x="46.6" y="77.6" width="6.8" height="6" rx="1.4" fill="url(#se-goldR)" stroke="#7a4e00" stroke-width=".9"/>
  ${swirl(50, 67.6, 6.4)}
  <path d="M35 58.6Q27 61.6 25.2 69.4Q24.6 74 28 77L33 73.4Q31.2 69.6 35 65.6Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M65 58.6Q73 61.6 74.8 69.4Q75.4 74 72 77L67 73.4Q68.8 69.6 65 65.6Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M24.4 69.6Q22 75.6 26.6 80.6Q30.4 83.8 34.6 81.2Q37 77.4 34 74L29.4 71.6Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M75.6 69.6Q78 75.6 73.4 80.6Q69.6 83.8 65.4 81.2Q63 77.4 66 74L70.6 71.6Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <circle cx="32.4" cy="79.2" r="4.4" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.1"/><circle cx="67.6" cy="79.2" r="4.4" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.1"/>
  <path d="M25.6 61.4Q26.4 52.8 35.6 52.6Q41.2 53.4 40.4 59.8Q34 64.2 25.6 61.4Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M74.4 61.4Q73.6 52.8 64.4 52.6Q58.8 53.4 59.6 59.8Q66 64.2 74.4 61.4Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <circle cx="50" cy="34" r="21" fill="url(#se-yellow)" stroke="#7a4e00" stroke-width="1.4"/>
  <ellipse cx="28.4" cy="33.4" rx="4.6" ry="7.6" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.2"/>
  <ellipse cx="71.6" cy="33.4" rx="4.6" ry="7.6" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.2"/>
  <path d="M28.2 32.6C27.6 14.4 38 6.6 50 6.6C62 6.6 72.4 14.4 71.8 32.6C66 27.6 58.8 25.8 50 25.8C41.2 25.8 34 27.6 28.2 32.6Z" fill="url(#se-dome)" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M46.6 7.2Q45.8 16.4 46.6 25.9H53.4Q54.2 16.4 53.4 7.2Q50 6.4 46.6 7.2Z" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width=".9"/>
  <path d="M31.4 28.6C36.6 25.6 43 24.4 50 24.4C57 24.4 63.4 25.6 68.6 28.6" fill="none" stroke="#fff" stroke-width="1.1" opacity=".85"/>
  <ellipse cx="38.6" cy="14.6" rx="5.6" ry="2.6" fill="#fff" opacity=".9" transform="rotate(-32 38.6 14.6)"/>
  <ellipse cx="43" cy="37.4" rx="3.2" ry="4.6" fill="${INK}"/><ellipse cx="57" cy="37.4" rx="3.2" ry="4.6" fill="${INK}"/>
  <ellipse cx="42" cy="35.6" rx="1.1" ry="1.5" fill="#fff"/><ellipse cx="56" cy="35.6" rx="1.1" ry="1.5" fill="#fff"/>
  <path d="M36.6 43.4Q50 57 63.4 43.4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M35.4 42.2l2.2 2.4M64.6 42.2l-2.2 2.4" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
  <ellipse cx="34" cy="44" rx="3.4" ry="2" fill="#ff9a3c" opacity=".35"/><ellipse cx="66" cy="44" rx="3.4" ry="2" fill="#ff9a3c" opacity=".35"/>`,

  // ---------------------------------------------------------------- Ironing Girl
  ironing: `${contact(24)}
  <path d="M35 56C26 72 19 92 12 111Q24 105.5 35 110.6Q50 104.4 63 110.6Q75 105 88 110C81 91 74 72 65 56Z" fill="url(#se-capeW)" stroke="#6f7fa0" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M38 62C33 78 29 93 26 107M62 62C66 78 70 93 73 106" stroke="#9fb0cc" stroke-width="1.2" fill="none" opacity=".8"/>
  <path d="M34 17C23 21 19 32 22.6 40C17.6 46 19.6 54.6 23.6 58.6C18.6 64.6 20.6 72.6 26.6 76.6C24.6 81 28 85 33 84.6C36.4 80 37.4 74 36.4 67.6L63.6 67.6C62.6 74 63.6 80 67 84.6C72 85 75.4 81 73.4 76.6C79.4 72.6 81.4 64.6 76.4 58.6C80.4 54.6 82.4 46 77.4 40C81 32 77 21 66 17Z" fill="url(#se-hairR)" stroke="#4f0f09" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M25 44q3 6 0 12M27 62q4 5 1 11M75 44q-3 6 0 12M73 62q-4 5-1 11" stroke="#7c1c0c" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>
  <path d="M22.6 40q2-5 6-6M23.8 58.4q2-4 5-4.6M77.4 40q-2-5-6-6M76.4 58.4q-2-4-5-4.6" stroke="#ffb469" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>
  <path d="M38.6 86L37.8 99.5H48.4L49.4 88ZM61.4 86L62.2 99.5H51.6L50.6 88Z" fill="url(#se-tealR)" stroke="#08475a" stroke-width="1.2" stroke-linejoin="round"/>
  ${boot(36, 1)}${boot(64, -1)}
  <path d="M37.4 57.8Q50 53.6 62.6 57.8Q64.8 70 61 84H39Q35.2 70 37.4 57.8Z" fill="url(#se-whiteR)" stroke="#6f7fa0" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M37.4 57.8Q35.2 70 39 84H43.4Q40.4 72 42.6 59ZM62.6 57.8Q64.8 70 61 84H56.6Q59.6 72 57.4 59Z" fill="url(#se-tealR)"/>
  <path d="M39 82.4H61Q60 89.4 54 91.2L50 89.4L46 91.2Q40 89.4 39 82.4Z" fill="url(#se-tealR)" stroke="#08475a" stroke-width="1.1" stroke-linejoin="round"/>
  <rect x="38.2" y="80" width="23.6" height="3.8" rx="1.9" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width=".9"/>
  <circle cx="50" cy="81.9" r="2.2" fill="url(#se-tealR)" stroke="#08475a" stroke-width=".8"/>
  ${swirl(50, 67.4, 5.4, '#ffffff', '#1f6fd0')}
  <path d="M81.4 38.6C87.6 45 92.6 60 92.4 83.4Q81.4 87 70.4 83.4C70.2 60 75.2 45 81.4 38.6Z" fill="url(#se-chrome)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M81.4 44.6C85.4 50 88.4 62 88.4 78.6Q81.4 80.6 74.4 78.6C74.4 62 77.4 50 81.4 44.6Z" fill="url(#se-navyR)" stroke="#0e1f66" stroke-width=".8"/>
  <path d="M92.4 83.4Q81.4 87 70.4 83.4V86Q81.4 89.6 92.4 86Z" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width=".9"/>
  <path d="M81.4 52Q88.6 60 81.4 76" fill="none" stroke="#2a3c4f" stroke-width="4.6" stroke-linecap="round"/>
  <path d="M81.4 52Q88.6 60 81.4 76" fill="none" stroke="url(#se-chromeV)" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M77.6 48.6Q76 56 76 66" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>
  <path d="M38 58.8Q31 61.6 29.8 69.6Q29.4 74 32.8 77L37 73.4Q35.6 69.4 38.4 65.4Z" fill="url(#se-whiteR)" stroke="#6f7fa0" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M29.4 69.8Q27.6 76 31.6 80.4Q35 83.4 38.6 81Q40.6 77.6 38 74.4L33.6 72Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
  <circle cx="36.4" cy="79.4" r="3.8" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1"/>
  <path d="M62 58.8Q68.6 61.2 70.2 68.8L66.6 71.4Q65.8 67.4 61.8 65.4Z" fill="url(#se-whiteR)" stroke="#6f7fa0" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M66.4 71.4Q70.6 74.4 75 71L77.4 64.4Q74.6 61.6 71.2 63.4Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
  <circle cx="76.6" cy="64.4" r="4.2" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1"/>
  <path d="M33 57.4Q34.6 52.4 41 53.2L42.4 58.4Q37.6 60.2 33 57.4ZM67 57.4Q65.4 52.4 59 53.2L57.6 58.4Q62.4 60.2 67 57.4Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1" stroke-linejoin="round"/>
  <path d="M45.6 50.4h8.8v4.4h-8.8z" fill="url(#se-skin)"/>
  <ellipse cx="50" cy="36" rx="15.6" ry="17.2" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.2"/>
  <path d="M33.6 35C32 19.4 41.6 12.4 51.6 12.4C62.4 12.4 69 20 67.2 35C64.6 28.6 60.4 24.2 55.4 23.2C52.2 28.6 44 31.4 37 31.2C35.8 32.4 34.6 33.6 33.6 35Z" fill="url(#se-hairR)" stroke="#4f0f09" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M34 30C29.6 40 30.6 50 35.4 56.4C36 48 36.8 40 38.4 33ZM66.4 30C70.8 40 69.8 50 65 56.4C64.4 48 63.6 40 62 33Z" fill="url(#se-hairR)" stroke="#4f0f09" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M44 17.4q-4 6-8.6 9.4M55 16q-1.4 5-5.6 9.6M61.6 19q2.4 4.4 4.6 9" stroke="#7c1c0c" stroke-width="1.1" fill="none" stroke-linecap="round"/>
  <path d="M42 16.4q5-3 11-2" stroke="#ffc07a" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/>
  <ellipse cx="44" cy="38.6" rx="3.8" ry="4.6" fill="#fff" stroke="#3a2418" stroke-width=".5"/><ellipse cx="56" cy="38.6" rx="3.8" ry="4.6" fill="#fff" stroke="#3a2418" stroke-width=".5"/>
  <circle cx="44.4" cy="39.4" r="3.1" fill="url(#se-iris)"/><circle cx="55.6" cy="39.4" r="3.1" fill="url(#se-iris)"/>
  <circle cx="44.4" cy="39.6" r="1.4" fill="${INK}"/><circle cx="55.6" cy="39.6" r="1.4" fill="${INK}"/>
  <circle cx="43.2" cy="37.8" r="1.1" fill="#fff"/><circle cx="54.4" cy="37.8" r="1.1" fill="#fff"/><circle cx="45.4" cy="41" r=".5" fill="#fff"/><circle cx="56.6" cy="41" r=".5" fill="#fff"/>
  <path d="M39.6 36.2Q44 32.6 48.4 35.6M51.6 35.6Q56 32.6 60.4 36.2" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <path d="M39.8 36.2l-1.8-1.2M60.2 36.2l1.8-1.2" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M40.4 31.6q3.6-2 7.2-.4M52.4 31.2q3.6-1.6 7.2.4" stroke="#8a2a10" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M49.4 42.6q.8 1 1.6 0" stroke="#b06a40" stroke-width=".9" fill="none" stroke-linecap="round"/>
  <path d="M45.4 45.8Q50 50.4 54.6 45.8Q50 47.2 45.4 45.8Z" fill="#fff" stroke="#9a2f2a" stroke-width="1.1" stroke-linejoin="round"/>
  <ellipse cx="40" cy="44.2" rx="3" ry="1.8" fill="#ff8f7a" opacity=".6"/><ellipse cx="60" cy="44.2" rx="3" ry="1.8" fill="#ff8f7a" opacity=".6"/>
  <g fill="#fff" opacity=".9"><circle cx="84" cy="33" r="2.6"/><circle cx="88" cy="29" r="2"/><circle cx="82.4" cy="28" r="1.6"/></g>`,

  ...COLLECTIBLES,
};

/** The pedestal under every figure, with the seat colour as an enamel band round the upper tier. */
export function pedestal(color: string): string {
  const band = 'M13 117.8V121.8A37 8.4 0 0 0 87 121.8V117.8A37 8.4 0 0 1 13 117.8Z';
  return `<ellipse cx="50" cy="131.6" rx="47" ry="8" fill="url(#se-shadow)"/>
  <path d="M8 124V128.6A42 9.6 0 0 0 92 128.6V124Z" fill="url(#se-chrome)" stroke="#3b4252" stroke-width=".9"/>
  <ellipse cx="50" cy="124" rx="42" ry="9.6" fill="url(#se-pedrim)" stroke="#4a5163" stroke-width=".8"/>
  <path d="M13 116V123.4A37 8.4 0 0 0 87 123.4V116Z" fill="url(#se-chrome)" stroke="#3b4252" stroke-width=".9"/>
  <path d="${band}" fill="${color}"/><path d="${band}" fill="url(#se-gloss)"/>
  <path d="M13 117.8A37 8.4 0 0 0 87 117.8M13 121.8A37 8.4 0 0 0 87 121.8" fill="none" stroke="#2a3040" stroke-width=".5" opacity=".6"/>
  <ellipse cx="50" cy="116" rx="37" ry="8.4" fill="url(#se-pedrim)" stroke="#4a5163" stroke-width=".8"/>
  <ellipse cx="50" cy="115.6" rx="32.4" ry="6.8" fill="url(#se-pedtop)"/>
  <path d="M18.6 117.4A32.4 6.8 0 0 0 81.4 117.4" fill="none" stroke="#fff" stroke-width="1" opacity=".85"/>
  <path d="M22 112.6A32.4 6.8 0 0 1 50 108.8" fill="none" stroke="#fff" stroke-width=".8" opacity=".7"/>`;
}

/** A whole token piece (pedestal plus figure) in piece units, 100 x 140. */
export function piece(t: TokenId, color: string): string {
  return `${pedestal(color)}<use href="#se-fig-${t}" x="0" y="0" width="100" height="120"/>`;
}

/** The piece as a standalone <svg> for HTML (setup, player cards, modals). */
export function pieceSVG(t: TokenId, color: string, cls = 'tok'): string {
  return `<svg class="${cls}" viewBox="0 0 ${PIECE_W} ${PIECE_H}" aria-hidden="true">${piece(t, color)}</svg>`;
}
