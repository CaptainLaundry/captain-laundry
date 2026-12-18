// The player tokens: collectible figurines standing on beveled silver pedestals, like the approved
// Suds Empire mockup. Each figure is a <symbol> (viewBox 0 0 100 120, feet on y = 116) and the
// pedestal is drawn per player so its enamel band carries the seat colour. A piece is 100 x 140
// with the centre of the pedestal top at (50, 116); on the board that point is the anchor.

import type { TokenId } from './data';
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

const SPARK = (x: number, y: number, s = 1) =>
  `<path d="M${x} ${y - 3 * s}L${x + 0.8 * s} ${y - 0.8 * s}L${x + 3 * s} ${y}L${x + 0.8 * s} ${y + 0.8 * s}L${x} ${y + 3 * s}L${x - 0.8 * s} ${y + 0.8 * s}L${x - 3 * s} ${y}L${x - 0.8 * s} ${y - 0.8 * s}Z" fill="#fff"/>`;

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

  // ---------------------------------------------------------------- Stain Slayer Suzy (a redhead, DESIGN.md)
  suzy: `${contact(23)}
  <g fill="url(#se-hairR)" stroke="#4f0f09" stroke-width="1.1">
    <circle cx="27" cy="46" r="8.6"/><circle cx="73" cy="46" r="8.6"/><circle cx="26.6" cy="58" r="7.6"/><circle cx="73.4" cy="58" r="7.6"/>
    <circle cx="29.4" cy="33" r="9.6"/><circle cx="70.6" cy="33" r="9.6"/><circle cx="38" cy="21" r="10.4"/><circle cx="62" cy="21" r="10.4"/><circle cx="50" cy="16.4" r="10.6"/>
  </g>
  <g fill="#ffb469" opacity=".7"><circle cx="35" cy="17" r="2.6"/><circle cx="47" cy="12" r="2.6"/><circle cx="25.4" cy="29.6" r="2.4"/><circle cx="23.6" cy="43" r="2.2"/></g>
  <path d="M38.4 86L37.6 99.5H48.4L49.4 88ZM61.6 86L62.4 99.5H51.6L50.6 88Z" fill="url(#se-limeR)" stroke="#2f610c" stroke-width="1.2" stroke-linejoin="round"/>
  ${boot(35.8, 1, 'url(#se-purpleR)', '#1c0b33')}${boot(64.2, -1, 'url(#se-purpleR)', '#1c0b33')}
  <path d="M37 57.8Q50 53.6 63 57.8Q65.4 70 61.6 84H38.4Q34.6 70 37 57.8Z" fill="url(#se-purpleR)" stroke="#1c0b33" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M42 56.4L50 66L58 56.4L55 55.2L50 61L45 55.2Z" fill="url(#se-limeR)" stroke="#2f610c" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M47 57.6L50 61L53 57.6V84H47Z" fill="url(#se-limeR)" opacity=".9"/>
  <rect x="37.4" y="79.6" width="25.2" height="4.4" rx="2" fill="url(#se-limeR)" stroke="#2f610c" stroke-width=".9"/>
  <g transform="translate(43.4 70.4)"><rect x="-3" y="-3.4" width="6" height="7.6" rx="1.4" fill="#fff" stroke="#2f610c" stroke-width=".8"/><path d="M-1.6 -3.4V-5.4H2.6L4 -4.4" fill="none" stroke="#8fd63a" stroke-width="1.6" stroke-linejoin="round"/></g>
  <path d="M37.6 58.8Q30.6 61.6 29.4 69.6Q29 74 32.4 77L36.6 73.4Q35.2 69.4 38 65.4Z" fill="url(#se-purpleR)" stroke="#1c0b33" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M29 69.8Q27.2 76 31.2 80.4Q34.6 83.4 38.2 81Q40.2 77.6 37.6 74.4L33.2 72Z" fill="url(#se-limeR)" stroke="#2f610c" stroke-width="1.1" stroke-linejoin="round"/>
  <circle cx="36" cy="79.4" r="3.8" fill="url(#se-limeR)" stroke="#2f610c" stroke-width="1"/>
  <path d="M62.4 58.8Q69.4 60.8 71.6 67.6L67.8 70.4Q66.6 66.6 62.2 65.4Z" fill="url(#se-purpleR)" stroke="#1c0b33" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M67.6 70.4Q71.6 73 75 69.6L75.4 63Q72.4 60.8 69.6 62.8Z" fill="url(#se-limeR)" stroke="#2f610c" stroke-width="1.1" stroke-linejoin="round"/>
  <g transform="translate(76 52) rotate(14)">
    <path d="M-5 0H5L6 20Q6 23 3 23H-3Q-6 23 -6 20Z" fill="url(#se-whiteR)" stroke="#2f610c" stroke-width="1"/>
    <rect x="-5" y="8" width="10.6" height="8" rx="1" fill="url(#se-limeR)"/>
    <path d="M-2.6 0V-4H4.4L8 -2.6V-0.6L4.4 -1.4V0Z" fill="url(#se-limeR)" stroke="#2f610c" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M-2 -4L-5 -1" stroke="#2f610c" stroke-width="1.4" stroke-linecap="round"/>
    <g fill="#d8f6ff" opacity=".95"><circle cx="11.6" cy="-4.4" r="1.4"/><circle cx="14.6" cy="-2" r="1"/><circle cx="13.4" cy="-6.8" r=".9"/></g>
  </g>
  <circle cx="71" cy="63.2" r="3.8" fill="url(#se-limeR)" stroke="#2f610c" stroke-width="1"/>
  <path d="M45.6 50.4h8.8v4.4h-8.8z" fill="url(#se-skin)"/>
  <ellipse cx="50" cy="37" rx="15.4" ry="16.6" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.2"/>
  <path d="M34.6 33C36 22.4 43 19.4 50 19.4C58.4 19.4 64.6 23.4 65.4 33C61 29 57 29.4 53.6 26.8C48.4 31 41 31.6 34.6 33Z" fill="url(#se-hairR)" stroke="#4f0f09" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M34 28.6Q50 22.6 66 28.6" fill="none" stroke="#2f610c" stroke-width="3.6" stroke-linecap="round"/>
  <circle cx="42.4" cy="26.4" r="4.6" fill="url(#se-glassR)" stroke="#2f610c" stroke-width="1.6"/><circle cx="57.6" cy="26.4" r="4.6" fill="url(#se-glassR)" stroke="#2f610c" stroke-width="1.6"/>
  <ellipse cx="44.2" cy="39" rx="2.8" ry="3.6" fill="${INK}"/><ellipse cx="55.8" cy="39" rx="2.8" ry="3.6" fill="${INK}"/>
  <circle cx="43.2" cy="37.6" r="1.1" fill="#fff"/><circle cx="54.8" cy="37.6" r="1.1" fill="#fff"/>
  <path d="M40.6 35.4q3.6-2.6 7 0M52.4 35.4q3.6-2.6 7 0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <g fill="#c27c4c" opacity=".85"><circle cx="40.6" cy="43.4" r=".75"/><circle cx="43" cy="44.6" r=".75"/><circle cx="39.6" cy="45.4" r=".75"/><circle cx="59.4" cy="43.4" r=".75"/><circle cx="57" cy="44.6" r=".75"/><circle cx="60.4" cy="45.4" r=".75"/></g>
  <path d="M44.6 46.4Q50 52.2 55.4 46.4Z" fill="#fff" stroke="#9a2f2a" stroke-width="1.1" stroke-linejoin="round"/>
  <ellipse cx="39.8" cy="45" rx="2.6" ry="1.6" fill="#ff8f7a" opacity=".55"/><ellipse cx="60.2" cy="45" rx="2.6" ry="1.6" fill="#ff8f7a" opacity=".55"/>`,

  // ---------------------------------------------------------------- The Fold Father
  foldfather: `${contact(23)}
  <path d="M38 85L37 102H48.6L49.6 87ZM62 85L63 102H51.4L50.4 87Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M42 88V101M58 88V101" stroke="#6b7080" stroke-width=".6" opacity=".7"/>
  <path d="M35.4 101.6Q35 108 34.4 111.6Q34 116 38 116H49Q50.4 116 50 113L49 101.6Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M64.6 101.6Q65 108 65.6 111.6Q66 116 62 116H51Q49.6 116 50 113L51 101.6Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M37 111h10M53 111h10" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>
  <path d="M34 58Q50 53 66 58Q69 72 64.4 88H35.6Q31 72 34 58Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M38 60V87M42.6 57.6V87M57.4 57.6V87M62 60V87" stroke="#7a8090" stroke-width=".55" opacity=".75"/>
  <path d="M43 55.6L50 72L57 55.6Q50 54 43 55.6Z" fill="url(#se-white)" stroke="#9fb0cc" stroke-width=".8"/>
  <path d="M48 57.6H52L53 61.6L50 71L47 61.6Z" fill="url(#se-red)" stroke="#3d0a10" stroke-width=".7" stroke-linejoin="round"/>
  <path d="M43 55.6L49 70L41 64ZM57 55.6L51 70L59 64Z" fill="#30333d" stroke="${INK}" stroke-width=".7"/>
  <path d="M57.8 64.6h6.4l-1 3.4h-4.4Z" fill="#fff" stroke="#9fb0cc" stroke-width=".6"/><path d="M58.8 64.6l1.5-2 1.5 2 1.5-2 .9 2" fill="#fff" stroke="#9fb0cc" stroke-width=".5"/>
  <circle cx="50" cy="76" r=".9" fill="#c9cfdc"/><circle cx="50" cy="81" r=".9" fill="#c9cfdc"/>
  <path d="M34.6 59.4Q27.6 62.4 26.6 71Q26.4 76 30 79L35.4 75Q33.6 71 35.8 66.6Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <circle cx="32" cy="79.6" r="3.8" fill="url(#se-skin)" stroke="#91502b" stroke-width="1"/>
  <path d="M65.4 59.4Q72.4 62.4 73.4 70L68.4 72.6Q67 68.6 64.2 66.6Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <g transform="translate(70.6 74)"><rect x="-8.6" y="-2" width="17.2" height="5" rx="1.6" fill="#fff" stroke="#97a8c6" stroke-width=".9"/><rect x="-7.8" y="-6.6" width="15.6" height="4.8" rx="1.6" fill="#8fd3f4" stroke="#2b7ea6" stroke-width=".9"/><rect x="-8.2" y="-11" width="16.4" height="4.6" rx="1.6" fill="#ff8fc4" stroke="#b83c72" stroke-width=".9"/></g>
  <circle cx="67.6" cy="76.6" r="3.6" fill="url(#se-skin)" stroke="#91502b" stroke-width="1"/>
  <path d="M45.6 50.6h8.8v4.4h-8.8z" fill="url(#se-skin)"/>
  <ellipse cx="50" cy="38" rx="15.6" ry="16.8" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.2"/>
  <path d="M34.6 38q-2.6-7 .8-10.6M65.4 38q2.6-7-.8-10.6" stroke="#a3a9b4" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  <path d="M40 33.6q3.6-2.4 7.2 0M52.8 33.6q3.6-2.4 7.2 0" stroke="#5e636e" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <ellipse cx="43.6" cy="38" rx="2.4" ry="2.8" fill="${INK}"/><ellipse cx="56.4" cy="38" rx="2.4" ry="2.8" fill="${INK}"/>
  <circle cx="44.3" cy="37" r=".9" fill="#fff"/><circle cx="57.1" cy="37" r=".9" fill="#fff"/>
  <path d="M48.6 40.6q1.4 2.4 2.8 0" stroke="#b06a40" stroke-width=".9" fill="none"/>
  <path d="M41.4 46.6q8.6-5.4 17.2 0q-3.4 2.8-8.6 1q-5.2 1.8-8.6-1Z" fill="url(#se-silver)" stroke="#5e636e" stroke-width=".9"/>
  <path d="M45.6 50.4q4.4 2 8.8 0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
  <ellipse cx="50" cy="25.8" rx="28" ry="6.4" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2"/>
  <path d="M33.4 25.8C33 11 40 6.4 50 6.4C60 6.4 67 11 66.6 25.8Z" fill="url(#se-suitR)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M44.4 7.2q5.6 4 11.2 0" stroke="${INK}" stroke-width="1.3" fill="none"/>
  <path d="M33.8 19.6Q50 23 66.2 19.6V25Q50 28 33.8 25Z" fill="#f4f6fb" stroke="#9fb0cc" stroke-width=".6"/>
  <ellipse cx="40" cy="12" rx="4" ry="1.8" fill="#fff" opacity=".28" transform="rotate(-24 40 12)"/>`,

  // ---------------------------------------------------------------- Delivery Dan
  dan: `${contact(23)}
  <path d="M38 85L37 102H48.6L49.6 87ZM62 85L63 102H51.4L50.4 87Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M35.4 101.6Q35 108 34.4 111.6Q34 116 38 116H49Q50.4 116 50 113L49 101.6Z" fill="#7a4a24" stroke="#3a220e" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M64.6 101.6Q65 108 65.6 111.6Q66 116 62 116H51Q49.6 116 50 113L51 101.6Z" fill="#7a4a24" stroke="#3a220e" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M37 111h10M53 111h10" stroke="#c69a5a" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>
  <path d="M34 58Q50 53 66 58Q69 72 64.4 88H35.6Q31 72 34 58Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M42 56L50 64L58 56L55.6 54.6H44.4Z" fill="#fff" stroke="#9fb0cc" stroke-width=".8"/>
  <path d="M34.8 59.6Q28 63 27.6 71Q28 75 32 76L36 72Q34.6 68 36.4 65Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M65.2 59.6Q72 63 72.4 71Q72 75 68 76L64 72Q65.4 68 63.6 65Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <g transform="translate(50 79)"><path d="M-17 -10L17 -10L19 -14L-15 -14Z" fill="#e2b97c" stroke="#6e4a2c" stroke-width="1"/><path d="M17 -10L19 -14V6L17 10Z" fill="#9a6a3a" stroke="#6e4a2c" stroke-width="1"/><rect x="-17" y="-10" width="34" height="20" rx="1" fill="#c69a5a" stroke="#6e4a2c" stroke-width="1.2"/><rect x="-3.4" y="-10" width="6.8" height="20" fill="#e7cf9a" opacity=".9"/>${swirl(9.6, 1.6, 4.4)}<path d="M-14 6h8" stroke="#6e4a2c" stroke-width="1"/></g>
  <circle cx="31.4" cy="73" r="3.8" fill="url(#se-skin)" stroke="#91502b" stroke-width="1"/><circle cx="68.6" cy="73" r="3.8" fill="url(#se-skin)" stroke="#91502b" stroke-width="1"/>
  <path d="M45.6 50.6h8.8v4.4h-8.8z" fill="url(#se-skin)"/>
  <ellipse cx="50" cy="38.4" rx="15.6" ry="16.6" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.2"/>
  <path d="M34.6 34q-1 7 1.6 12.4M65.4 34q1 7-1.6 12.4" stroke="#6e4a2c" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  <ellipse cx="43.6" cy="37.6" rx="2.6" ry="3.2" fill="${INK}"/><ellipse cx="56.4" cy="37.6" rx="2.6" ry="3.2" fill="${INK}"/>
  <circle cx="44.4" cy="36.4" r=".95" fill="#fff"/><circle cx="57.2" cy="36.4" r=".95" fill="#fff"/>
  <path d="M40.6 45.4q4.7-3.4 9.4-.8q4.7-2.6 9.4.8q-4.4 2.6-9.4.8q-5 1.8-9.4-.8Z" fill="#6e4a2c" stroke="#4a2f1c" stroke-width=".8"/>
  <path d="M43.4 49.4q6.6 5 13.2 0" stroke="${INK}" stroke-width="1.5" fill="#fff" stroke-linejoin="round"/>
  <ellipse cx="38" cy="44" rx="2.8" ry="1.7" fill="#ff9f8a" opacity=".55"/><ellipse cx="62" cy="44" rx="2.8" ry="1.7" fill="#ff9f8a" opacity=".55"/>
  <path d="M33.4 29C33.4 13.4 41.6 8.4 50 8.4C58.4 8.4 66.6 13.4 66.6 29Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M31.6 29Q50 24 78 30.6Q74 36 66 34Q50 29.4 33.6 32.6Z" fill="#1c3488" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  ${swirl(50, 19.4, 5.6)}
  <circle cx="50" cy="8.8" r="1.8" fill="#2546b8" stroke="${NAVY_INK}"/>
  <ellipse cx="41" cy="14" rx="3.4" ry="1.6" fill="#fff" opacity=".35" transform="rotate(-30 41 14)"/>`,

  // ---------------------------------------------------------------- Bubbles McSpin
  bubbles: `${contact(22)}
  <path d="M38 98Q37 108 36.4 111.6Q36 116 40 116H48.6Q50 116 49.6 113L48.6 98ZM62 98Q63 108 63.6 111.6Q64 116 60 116H51.4Q50 116 50.4 113L51.4 98Z" fill="url(#se-navyR)" stroke="${NAVY_INK}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M37.4 112h11M51.6 112h11" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
  <ellipse cx="22" cy="72" rx="6.4" ry="5.6" fill="url(#se-whiteR)" stroke="#6f7fa0" stroke-width="1.1"/>
  <ellipse cx="80" cy="58" rx="6.4" ry="5.6" fill="url(#se-whiteR)" stroke="#6f7fa0" stroke-width="1.1"/>
  <circle cx="50" cy="64" r="34" fill="url(#se-bubble)" stroke="#4a96d4" stroke-width="1.5"/>
  <circle cx="50" cy="64" r="34" fill="none" stroke="#fff" stroke-width="1" opacity=".55" stroke-dasharray="30 18"/>
  <path d="M27 48A27 27 0 0 1 46 34" stroke="#fff" stroke-width="4.6" fill="none" stroke-linecap="round" opacity=".95"/>
  <circle cx="25.4" cy="57" r="2.6" fill="#fff" opacity=".95"/>
  <path d="M71 86A27 27 0 0 1 58 95" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/>
  <path d="M50 30c-2-9 6-14 12-10c-5 0-7 4-5 7c2 2 5 1 6-1c1 6-8 9-13 4z" fill="#3aa0e8" stroke="#1a5aa0" stroke-width="1"/>
  <ellipse cx="41" cy="61" rx="5.2" ry="6.4" fill="#fff" stroke="${INK}" stroke-width="1.2"/><ellipse cx="59" cy="61" rx="5.2" ry="6.4" fill="#fff" stroke="${INK}" stroke-width="1.2"/>
  <circle cx="42" cy="62.6" r="3.2" fill="url(#se-iris)"/><circle cx="60" cy="62.6" r="3.2" fill="url(#se-iris)"/>
  <circle cx="42" cy="62.8" r="1.4" fill="${INK}"/><circle cx="60" cy="62.8" r="1.4" fill="${INK}"/>
  <circle cx="43.2" cy="61.2" r="1.1" fill="#fff"/><circle cx="61.2" cy="61.2" r="1.1" fill="#fff"/>
  <path d="M40 74q10 11.6 20 0Z" fill="#c2364a" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M45 78.8q5 3.2 10 0" fill="#ff8aa0"/>
  <ellipse cx="33" cy="72" rx="4" ry="2.4" fill="#ff9ad5" opacity=".7"/><ellipse cx="67" cy="72" rx="4" ry="2.4" fill="#ff9ad5" opacity=".7"/>
  <circle cx="14" cy="34" r="5" fill="url(#se-bub)" stroke="#8fd8ff" stroke-width=".8"/>
  <circle cx="87" cy="36" r="3.6" fill="url(#se-bub)" stroke="#8fd8ff" stroke-width=".8"/>
  <circle cx="84" cy="88" r="4.4" fill="url(#se-bub)" stroke="#8fd8ff" stroke-width=".8"/>`,

  // ---------------------------------------------------------------- Delivery Van (3/4 view)
  van: `<g transform="translate(0 9)"><ellipse cx="50" cy="111" rx="44" ry="7" fill="url(#se-shadow)"/>
  <path d="M17.6 49.4L35.4 57.4L95 46L78 38.6Z" fill="url(#se-vanS)" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M35.4 57.4L95 46V91L27 99.4V81L31.4 75.6Z" fill="url(#se-vanS)" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M27 87.6L95 79.4V87.4L27 95.4Z" fill="url(#se-navy)"/>
  <path d="M27 85.4L95 77.2" stroke="#4fdae6" stroke-width="1.6"/>
  <path d="M17.6 49.4L35.4 57.4L31.4 75.6L10 67Z" fill="url(#se-glassR)" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M15 54l10 4.6M13.6 59.6l6 2.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
  <path d="M10 67L31.4 75.6L27 81L5.4 72.6Z" fill="url(#se-vanF)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M5.4 72.6L27 81V99.4L5.4 90.6Z" fill="url(#se-vanF)" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M8 80.4L24.4 86.8V92.4L8 86Z" fill="#2a3346" stroke="${INK}" stroke-width=".8"/>
  <path d="M10 82.4l12.4 4.8M10 84.4l12.4 4.8" stroke="#6b7488" stroke-width=".6"/>
  <path d="M5.6 75.4L10.4 77.2V81L5.6 79.2ZM22 81.8L26.8 83.6V87.4L22 85.6Z" fill="#fff6b0" stroke="#8c6f00" stroke-width=".6"/>
  <path d="M5.4 90.6L27 99.4V102L5.4 93.2Z" fill="#4b5263" stroke="${INK}" stroke-width=".8"/>
  <path d="M36.6 60.4L47.4 58.4V71.4L35.6 73.6Z" fill="url(#se-glassR)" stroke="${OUT}" stroke-width="1"/>
  <path d="M48.4 58.4V96" stroke="#9aa6bd" stroke-width=".9"/>
  <path d="M32.6 60.2L29 62L29.8 66L33.4 64.8Z" fill="#2a3346"/>
  <g transform="translate(72 64.8) skewY(-10.8)">${swirl(0, 0, 11)}</g>
  <path d="M86 50.8L93.4 49.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
  <ellipse cx="38.6" cy="97.4" rx="6.6" ry="7.6" fill="#22242d" stroke="${INK}" stroke-width="1.2"/><ellipse cx="38.6" cy="97.4" rx="3.2" ry="3.7" fill="url(#se-silverR)"/>
  <ellipse cx="81.4" cy="91.8" rx="6.6" ry="7.6" fill="#22242d" stroke="${INK}" stroke-width="1.2"/><ellipse cx="81.4" cy="91.8" rx="3.2" ry="3.7" fill="url(#se-silverR)"/>
  <ellipse cx="11.6" cy="93.4" rx="4" ry="5.4" fill="#22242d" stroke="${INK}" stroke-width="1"/>
  <path d="M20 44.6l14 6.4" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/></g>`,

  // ---------------------------------------------------------------- Golden Washer (3/4 view)
  washer: `<g transform="translate(0 4)"><ellipse cx="50" cy="112" rx="42" ry="6.4" fill="url(#se-shadow)"/>
  <path d="M12 50L58 57.3L82 46.6L36 39.3Z" fill="url(#se-goldT)" stroke="#7a5200" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M58 57.3L82 46.6V104.6L58 115.3Z" fill="url(#se-goldS)" stroke="#7a5200" stroke-width="1.3" stroke-linejoin="round"/>
  <g transform="translate(12 50) skewY(9)">
    <rect x="0" y="0" width="46" height="58" fill="url(#se-goldF)" stroke="#7a5200" stroke-width="1.3"/>
    <rect x="0" y="0" width="46" height="12" fill="url(#se-gold)" stroke="#7a5200" stroke-width="1"/>
    <rect x="4" y="3.4" width="16" height="5.4" rx="1.2" fill="#2a3c4f" stroke="#7a5200" stroke-width=".6"/><rect x="5.6" y="4.8" width="6.4" height="2.6" rx=".6" fill="#4fdae6"/>
    <circle cx="34" cy="6" r="4.2" fill="url(#se-silverR)" stroke="#7a5200" stroke-width=".9"/><path d="M34 2.6V5.4" stroke="#41485b" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="41.4" cy="6" r="2.2" fill="url(#se-silverR)" stroke="#7a5200" stroke-width=".7"/>
    <circle cx="23" cy="34.6" r="17" fill="url(#se-chrome)" stroke="#6e4800" stroke-width="1.3"/>
    <circle cx="23" cy="34.6" r="13.6" fill="url(#se-pedrim)" stroke="#41485b" stroke-width=".8"/>
    <circle cx="23" cy="34.6" r="11.4" fill="url(#se-water)" stroke="#123f7a" stroke-width="1"/>
    <path d="M14 36q4.6-5.4 9 0t9 0" stroke="#bfe9ff" stroke-width="1.4" fill="none" opacity=".9"/>
    <path d="M15.6 30a9 9 0 0 1 7-5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <circle cx="27" cy="38" r="1.6" fill="#fff" opacity=".8"/><circle cx="19.4" cy="39" r="1.1" fill="#fff" opacity=".8"/>
    <rect x="38.6" y="31" width="3.6" height="8" rx="1.6" fill="url(#se-silverR)" stroke="#6e4800" stroke-width=".7"/>
    <path d="M3 52H43" stroke="#7a5200" stroke-width=".8" opacity=".6"/>
    <path d="M2 1.4V56" stroke="#fff6c8" stroke-width="1.4" opacity=".8"/>
  </g>
  <path d="M14 108.6L18 109.2V112.4L14 111.8ZM52 114.6L56 115.2V117L52 116.4Z" fill="#3a2a00"/>
  <path d="M60.4 60V110" stroke="#ffe48a" stroke-width="1" opacity=".5"/>
  ${SPARK(28, 44, 1.4)}${SPARK(76, 56, 1)}</g>`,

  // ---------------------------------------------------------------- Laundry Basket
  basket: `<g transform="translate(0 4)"><ellipse cx="50" cy="111.6" rx="40" ry="6.6" fill="url(#se-shadow)"/>
  <ellipse cx="50" cy="62" rx="35" ry="10.6" fill="#4a2c12"/>
  <path d="M20 62Q18 44 32 44Q36 32 48 38Q56 28 66 38Q80 36 80 62Z" fill="#2b5fd9" stroke="#0e1f66" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M24 62Q24 48 38 50Q44 40 54 46Q48 54 46 62Z" fill="#e63946" stroke="#7d1a16" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M52 62Q52 48 64 46Q74 46 76 62Z" fill="#fcd116" stroke="#8c6f00" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M38 50Q46 44 56 50Q52 56 44 56Z" fill="#22b573" stroke="#0b5c2f" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M58 44Q64 36 72 42Q70 48 62 50Z" fill="#ff8fc4" stroke="#b83c72" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M30 50q4-3 8-1M60 52q5-3 10 0M42 42q3-2 6 0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".55"/>
  <path d="M15 62L23 106A27 7.6 0 0 0 77 106L85 62A35 10.6 0 0 1 15 62Z" fill="url(#se-wickerF)" stroke="#3a220e" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M15 62L23 106A27 7.6 0 0 0 77 106L85 62A35 10.6 0 0 1 15 62Z" fill="url(#se-weave)"/>
  <path d="M16.8 72A34 10 0 0 0 83.2 72M18.6 82A32 9.4 0 0 0 81.4 82M20.4 92A30 8.8 0 0 0 79.6 92M22 101A28 8 0 0 0 78 101" fill="none" stroke="#5a3616" stroke-width="1.1" opacity=".8"/>
  <path d="M60 64Q66 76 62 88Q58 92 56 86Q58 76 54 66Z" fill="#e63946" stroke="#7d1a16" stroke-width="1.1" stroke-linejoin="round"/>
  <ellipse cx="50" cy="62" rx="35" ry="10.6" fill="none" stroke="url(#se-wickerF)" stroke-width="5"/>
  <ellipse cx="50" cy="62" rx="35" ry="10.6" fill="none" stroke="#3a220e" stroke-width=".9" stroke-dasharray="2.4 1.6" opacity=".7"/>
  <ellipse cx="50" cy="62" rx="37.6" ry="13" fill="none" stroke="#3a220e" stroke-width=".9" opacity=".5"/>
  <g transform="translate(40 84) scale(1 .92)">${swirl(0, 0, 8.4)}</g>
  <path d="M22 66L28 104" stroke="#f0cf86" stroke-width="1.6" opacity=".5" stroke-linecap="round"/></g>`,

  // ---------------------------------------------------------------- Steam Iron (3/4 view, chrome)
  iron: `<g transform="translate(0 4)"><ellipse cx="52" cy="111" rx="44" ry="6.4" fill="url(#se-shadow)"/>
  <g fill="#fff" opacity=".9"><circle cx="10" cy="72" r="5"/><circle cx="7" cy="64" r="4"/><circle cx="12" cy="57" r="3.2"/><circle cx="6.6" cy="52" r="2.4"/></g>
  <path d="M6 102L80 112L96 100L30 92Z" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M6 102L80 112V107L6 97.6Z" fill="url(#se-chrome)" stroke="${OUT}" stroke-width="1" stroke-linejoin="round"/>
  <path d="M80 112L96 100V95.4L80 107Z" fill="#6f788c" stroke="${OUT}" stroke-width="1" stroke-linejoin="round"/>
  <path d="M6 97.6L80 107L96 95.4Q92 76 74 70L36 70Q16 76 6 97.6Z" fill="url(#se-silverR)" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M14 94.4L78 102.4L90 93.6Q86 84 76 80L40 80Q22 84 14 94.4Z" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M15.4 95.6L78 103.4L90.6 94.6" fill="none" stroke="#2b5fd9" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M24 88Q34 82 46 82" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M40 72L74 72Q86 74 90 84" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
  <path d="M36 72C36 52 42 42 54 42H74Q86 42 86 56V74" fill="none" stroke="#2a3c4f" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M36 72C36 52 42 42 54 42H74Q86 42 86 56V74" fill="none" stroke="url(#se-chromeV)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M40 60C41 50 46 46 54 46H72" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>
  <path d="M46 46H72" stroke="#2b5fd9" stroke-width="3" stroke-linecap="round" opacity=".85"/>
  <ellipse cx="62" cy="88" rx="5.6" ry="4" fill="url(#se-gold)" stroke="#a87508" stroke-width=".9"/>
  <path d="M62 85.4v2.8" stroke="#7a4e00" stroke-width="1" stroke-linecap="round"/>
  <path d="M28 90h8" stroke="#4fdae6" stroke-width="2" stroke-linecap="round"/>
  ${SPARK(80, 66, 1.4)}${SPARK(24, 82, 1)}</g>`,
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
