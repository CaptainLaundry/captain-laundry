// Vector art for Suds Empire. Every token, building and card illustration is an SVG <symbol> in a
// single hidden sprite sheet, so it renders razor-sharp at any size and devicePixelRatio. The
// character colours follow DESIGN.md (the quest ramps `R`, plus HAIR for the redheads).

import type { CardDef, TokenId } from './data';

const INK = '#16131f';

const GRADIENTS = `
<linearGradient id="se-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f9fc"/><stop offset=".45" stop-color="#d3d9e4"/><stop offset="1" stop-color="#626b80"/></linearGradient>
<radialGradient id="se-dome" cx=".35" cy=".25" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#d3d9e4"/><stop offset=".75" stop-color="#8891a5"/><stop offset="1" stop-color="#41485b"/></radialGradient>
<linearGradient id="se-navy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f7ef0"/><stop offset=".5" stop-color="#2546b8"/><stop offset="1" stop-color="#0e1f66"/></linearGradient>
<linearGradient id="se-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f06b55"/><stop offset=".5" stop-color="#be2730"/><stop offset="1" stop-color="#6c1320"/></linearGradient>
<radialGradient id="se-yellow" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff6c2"/><stop offset=".35" stop-color="#ffe77a"/><stop offset=".75" stop-color="#f9d23a"/><stop offset="1" stop-color="#c08a06"/></radialGradient>
<linearGradient id="se-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a6"/><stop offset=".45" stop-color="#f8d457"/><stop offset=".8" stop-color="#e2ae1e"/><stop offset="1" stop-color="#a87508"/></linearGradient>
<radialGradient id="se-goldR" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff6c8"/><stop offset=".4" stop-color="#f8d457"/><stop offset=".85" stop-color="#c8920f"/><stop offset="1" stop-color="#7a5200"/></radialGradient>
<linearGradient id="se-teal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8f4f8"/><stop offset=".45" stop-color="#1fb2c6"/><stop offset="1" stop-color="#0b5266"/></linearGradient>
<linearGradient id="se-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e2e9f5"/><stop offset="1" stop-color="#97a8c6"/></linearGradient>
<linearGradient id="se-hair" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#ffad5e"/><stop offset=".25" stop-color="#ee7a2a"/><stop offset=".55" stop-color="#d14f16"/><stop offset=".8" stop-color="#a8310f"/><stop offset="1" stop-color="#4f0f09"/></linearGradient>
<radialGradient id="se-skin" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffe4c4"/><stop offset=".6" stop-color="#f5c79a"/><stop offset="1" stop-color="#c27c4c"/></radialGradient>
<linearGradient id="se-purple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b27ff0"/><stop offset=".5" stop-color="#6c2fae"/><stop offset="1" stop-color="#33135a"/></linearGradient>
<linearGradient id="se-lime" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2ff9a"/><stop offset=".5" stop-color="#8fd63a"/><stop offset="1" stop-color="#3f7d12"/></linearGradient>
<linearGradient id="se-suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b4f5b"/><stop offset=".5" stop-color="#22242d"/><stop offset="1" stop-color="#0b0c10"/></linearGradient>
<linearGradient id="se-felt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ad3ff"/><stop offset=".5" stop-color="#2d8fe6"/><stop offset="1" stop-color="#1450b8"/></linearGradient>
<radialGradient id="se-bubble" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".35" stop-color="#d8f6ff" stop-opacity=".85"/><stop offset=".7" stop-color="#8fd8ff" stop-opacity=".8"/><stop offset=".88" stop-color="#c7a6ff" stop-opacity=".85"/><stop offset="1" stop-color="#ff9ad5" stop-opacity=".9"/></radialGradient>
<radialGradient id="se-bub" cx=".32" cy=".3" r=".7"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".6" stop-color="#bfeaff" stop-opacity=".25"/><stop offset=".9" stop-color="#9fdcff" stop-opacity=".5"/><stop offset="1" stop-color="#ffffff" stop-opacity=".85"/></radialGradient>
<linearGradient id="se-wicker" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0cf86"/><stop offset=".5" stop-color="#c08a4c"/><stop offset="1" stop-color="#64401c"/></linearGradient>
<linearGradient id="se-awning" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4ea4e0"/><stop offset="1" stop-color="#1a5aa0"/></linearGradient>
<linearGradient id="se-brick" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef5a45"/><stop offset=".6" stop-color="#c8302a"/><stop offset="1" stop-color="#7d1a16"/></linearGradient>
<linearGradient id="se-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#626b80"/><stop offset=".35" stop-color="#e7ecf4"/><stop offset=".7" stop-color="#adb5c5"/><stop offset="1" stop-color="#4b4f5b"/></linearGradient>
<linearGradient id="se-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6f7ff"/><stop offset=".5" stop-color="#8fd3f4"/><stop offset="1" stop-color="#2a7fc6"/></linearGradient>
<linearGradient id="se-cash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8f0c0"/><stop offset="1" stop-color="#3f9a4a"/></linearGradient>
<linearGradient id="se-van" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e4eaf4"/><stop offset="1" stop-color="#a9b5ca"/></linearGradient>
`;

/** Curbside swirl emblem, centred on (cx, cy) with radius r. */
function swirl(cx: number, cy: number, r: number, bg = '#ffffff', fg = '#2b5fd9'): string {
  const k = r / 10;
  return `<g transform="translate(${cx} ${cy}) scale(${k})"><circle r="10" fill="${bg}" stroke="${fg}" stroke-width="1.2"/><path d="M-6.5 3.5c-1.8-5.5 2.8-10.6 8.3-9.4c-3.6.4-5.6 3.6-4.6 6.4c.9 2.6 4.3 3.4 6.4 1.4c-.2 4.4-6.6 7.3-10.1 1.6z" fill="${fg}"/><circle cx="4.6" cy="-4.2" r="1.7" fill="${fg}"/><circle cx="6.8" cy="1.2" r="1.1" fill="${fg}"/></g>`;
}

function face(cx: number, cy: number, opts: { lashes?: boolean; cheeks?: boolean; smile?: number } = {}): string {
  const s = opts.smile ?? 1;
  const lash = opts.lashes
    ? `<path d="M${cx - 11.2} ${cy - 3.6}q3.7-3.6 7.4 0M${cx + 3.8} ${cy - 3.6}q3.7-3.6 7.4 0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M${cx - 11.2} ${cy - 3.6}l-2.2-1.2M${cx + 11.2} ${cy - 3.6}l2.2-1.2" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><path d="M${cx - 12} ${cy - 9.5}q4.5-2.6 9 -.6M${cx + 3} ${cy - 10.1}q4.5-2 9 .6" stroke="#7c1c0c" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    : '';
  const cheeks = opts.cheeks ? `<ellipse cx="${cx - 12}" cy="${cy + 5}" rx="4" ry="2.4" fill="#ff9f8a" opacity=".75"/><ellipse cx="${cx + 12}" cy="${cy + 5}" rx="4" ry="2.4" fill="#ff9f8a" opacity=".75"/>` : '';
  return `${cheeks}
  <ellipse cx="${cx - 7.5}" cy="${cy - 1}" rx="3.4" ry="4.4" fill="${INK}"/><ellipse cx="${cx + 7.5}" cy="${cy - 1}" rx="3.4" ry="4.4" fill="${INK}"/>
  <circle cx="${cx - 6.4}" cy="${cy - 2.6}" r="1.3" fill="#fff"/><circle cx="${cx + 8.6}" cy="${cy - 2.6}" r="1.3" fill="#fff"/>${lash}
  <path d="M${cx - 6} ${cy + 7}q6 ${5 * s} 12 0" fill="#fff" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
}

const SYMBOLS: Record<string, string> = {
  // ---------------------------------------------------------------- characters (busts)
  captain: `
  <path d="M10 100C12 74 26 63 50 61C74 63 88 74 90 100Z" fill="url(#se-red)" stroke="#3d0a10" stroke-width="1.4"/>
  <path d="M21 100C21 81 32 71 50 71C68 71 79 81 79 100Z" fill="url(#se-navy)" stroke="#0b1438" stroke-width="1.5"/>
  <path d="M38 96h24" stroke="url(#se-gold)" stroke-width="5"/>
  <ellipse cx="26" cy="81" rx="10" ry="7.5" fill="url(#se-silver)" stroke="#41485b" stroke-width="1.2"/>
  <ellipse cx="74" cy="81" rx="10" ry="7.5" fill="url(#se-silver)" stroke="#41485b" stroke-width="1.2"/>
  ${swirl(50, 85, 8)}
  <circle cx="50" cy="42" r="25" fill="url(#se-yellow)" stroke="#7a4e00" stroke-width="1.6"/>
  <ellipse cx="22.5" cy="44" rx="5.5" ry="9" fill="url(#se-silver)" stroke="#41485b" stroke-width="1.3"/>
  <ellipse cx="77.5" cy="44" rx="5.5" ry="9" fill="url(#se-silver)" stroke="#41485b" stroke-width="1.3"/>
  <path d="M22 41C22 18 35 9 50 9C65 9 78 18 78 41C71 34 61 31 50 31C39 31 29 34 22 41Z" fill="url(#se-dome)" stroke="#41485b" stroke-width="1.6"/>
  <path d="M27 36C33 31.5 41 29.6 50 29.6C59 29.6 67 31.5 73 36" fill="none" stroke="#f7f9fc" stroke-width="1.2" opacity=".8"/>
  <ellipse cx="37" cy="18" rx="7" ry="3.2" fill="#fff" opacity=".85" transform="rotate(-28 37 18)"/>
  <ellipse cx="41.5" cy="44" rx="3.4" ry="4.8" fill="${INK}"/><ellipse cx="58.5" cy="44" rx="3.4" ry="4.8" fill="${INK}"/>
  <circle cx="42.6" cy="42.3" r="1.2" fill="#fff"/><circle cx="59.6" cy="42.3" r="1.2" fill="#fff"/>
  <path d="M35 52Q50 66 65 52" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`,

  ironing: `
  <path d="M12 100C14 76 27 65 50 63C73 65 86 76 88 100Z" fill="url(#se-white)" stroke="#6f7fa0" stroke-width="1.3"/>
  <path d="M24 30C18 44 18 62 22 78C30 84 70 84 78 78C82 62 82 44 76 30Z" fill="url(#se-hair)" stroke="#4f0f09" stroke-width="1.3"/>
  <path d="M74 28C90 30 94 48 88 64C86 56 82 50 77 48Z" fill="url(#se-hair)" stroke="#4f0f09" stroke-width="1.2"/>
  <path d="M22 100C22 82 33 73 50 73C67 73 78 82 78 100Z" fill="url(#se-white)" stroke="#6f7fa0" stroke-width="1.4"/>
  <path d="M22 100C22 86 26 79 32 76L40 100ZM78 100C78 86 74 79 68 76L60 100Z" fill="url(#se-teal)"/>
  <path d="M42 74L50 82L58 74" fill="none" stroke="url(#se-teal)" stroke-width="3"/>
  <g transform="translate(50 90)"><path d="M-9 4L-6 -4H6Q9 -4 9 0V4Z" fill="#1fb2c6" stroke="#0b5266" stroke-width="1"/><path d="M-3 -4V-7H5" fill="none" stroke="#0b5266" stroke-width="1.6" stroke-linecap="round"/><path d="M-6 7q2-2 0-4M0 7q2-2 0-4M6 7q2-2 0-4" stroke="#a8f4f8" stroke-width="1" fill="none"/></g>
  <ellipse cx="50" cy="45" rx="21" ry="23" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.3"/>
  <path d="M27 42C26 22 38 14 50 14C64 14 75 22 73 42C70 34 64 29 58 28C52 34 40 36 30 34C29 37 28 39 27 42Z" fill="url(#se-hair)" stroke="#4f0f09" stroke-width="1.3"/>
  <path d="M40 22q-4 6-9 10M55 19q-2 6-7 11M64 24q1 5 4 9" stroke="#7c1c0c" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M29 30C38 25 62 25 71 30" fill="none" stroke="url(#se-silver)" stroke-width="5" stroke-linecap="round"/>
  <path d="M29 30C38 25 62 25 71 30" fill="none" stroke="#41485b" stroke-width=".8" stroke-linecap="round" transform="translate(0 2.4)"/>
  <path d="M45 24.6L48 21.6H54L55.6 25.4Z" fill="url(#se-gold)" stroke="#a87508" stroke-width=".8"/>
  <circle cx="50.5" cy="27.4" r="2" fill="#4fdae6" stroke="#0b5266" stroke-width=".7"/>
  ${face(50, 48, { lashes: true, cheeks: true })}`,

  suzy: `
  <path d="M16 100C18 78 30 68 50 66C70 68 82 78 84 100Z" fill="url(#se-lime)" stroke="#3f7d12" stroke-width="1.3"/>
  <g fill="url(#se-hair)" stroke="#4f0f09" stroke-width="1.2">
    <circle cx="25" cy="52" r="10"/><circle cx="75" cy="52" r="10"/><circle cx="24" cy="66" r="9"/><circle cx="76" cy="66" r="9"/>
    <circle cx="28" cy="36" r="11"/><circle cx="72" cy="36" r="11"/><circle cx="38" cy="22" r="12"/><circle cx="62" cy="22" r="12"/><circle cx="50" cy="18" r="12"/>
  </g>
  <path d="M22 100C22 83 33 74 50 74C67 74 78 83 78 100Z" fill="url(#se-purple)" stroke="#1c0b33" stroke-width="1.4"/>
  <path d="M38 75L50 86L62 75" fill="url(#se-lime)" stroke="#3f7d12" stroke-width="1"/>
  <g transform="translate(50 93)"><rect x="-4.5" y="-5" width="9" height="11" rx="2" fill="#fff" stroke="#3f7d12" stroke-width="1"/><path d="M-2.5 -5V-8H4L6 -6.5" fill="none" stroke="#8fd63a" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 -8l3-1.5M8.5 -5.5l3 .5" stroke="#d8f6ff" stroke-width="1.2" stroke-linecap="round"/></g>
  <ellipse cx="50" cy="47" rx="20" ry="22" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.3"/>
  <path d="M30 38C32 26 42 22 50 22C60 22 69 27 70 38C64 33 58 33 54 30C48 35 38 36 30 38Z" fill="url(#se-hair)" stroke="#4f0f09" stroke-width="1.2"/>
  <g transform="translate(0 0)"><path d="M30 33Q50 26 70 33" fill="none" stroke="#3f7d12" stroke-width="4.5" stroke-linecap="round"/><circle cx="41" cy="31" r="5.4" fill="url(#se-glass)" stroke="#3f7d12" stroke-width="1.8"/><circle cx="59" cy="31" r="5.4" fill="url(#se-glass)" stroke="#3f7d12" stroke-width="1.8"/></g>
  <g fill="#c27c4c" opacity=".8"><circle cx="38" cy="54" r=".9"/><circle cx="41" cy="56" r=".9"/><circle cx="36" cy="57" r=".9"/><circle cx="62" cy="54" r=".9"/><circle cx="59" cy="56" r=".9"/><circle cx="64" cy="57" r=".9"/></g>
  ${face(50, 50, { lashes: true, cheeks: true })}`,

  foldfather: `
  <path d="M18 100C18 82 30 72 50 72C70 72 82 82 82 100Z" fill="url(#se-suit)" stroke="${INK}" stroke-width="1.4"/>
  <path d="M27 100V84M35 100V77M65 100V77M73 100V84" stroke="#6b7080" stroke-width=".7" opacity=".7"/>
  <path d="M40 72L50 100L60 72Z" fill="#fff" stroke="#9fb0cc" stroke-width=".8"/>
  <path d="M47 76L53 76L54.5 81L50 98L45.5 81Z" fill="url(#se-red)" stroke="#3d0a10" stroke-width=".8"/>
  <path d="M40 72L46 88L36 82ZM60 72L54 88L64 82Z" fill="#33363f"/>
  <path d="M64 86h9l-1.5 4h-6Z" fill="#fff" stroke="#9fb0cc" stroke-width=".8"/><path d="M65.5 86l2-2.5 2 2.5 2-2.5 1.5 2.5" fill="#fff" stroke="#9fb0cc" stroke-width=".6"/>
  <ellipse cx="50" cy="50" rx="20" ry="22" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.3"/>
  <path d="M30 50q-3-8 1-12M70 50q3-8-1-12" stroke="#9aa0ac" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <path d="M38 44q4-2.5 8 0M54 44q4-2.5 8 0" stroke="#5e636e" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <ellipse cx="42" cy="49" rx="2.6" ry="3" fill="${INK}"/><ellipse cx="58" cy="49" rx="2.6" ry="3" fill="${INK}"/>
  <circle cx="42.8" cy="48" r=".9" fill="#fff"/><circle cx="58.8" cy="48" r=".9" fill="#fff"/>
  <path d="M40 60q10-6 20 0q-4 3-10 1q-6 2-10-1Z" fill="#b8bcc6" stroke="#5e636e" stroke-width="1"/>
  <path d="M45 65q5 2.5 10 0" stroke="${INK}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <ellipse cx="50" cy="31" rx="33" ry="7" fill="url(#se-suit)" stroke="${INK}" stroke-width="1.3"/>
  <path d="M30 31C30 14 38 9 50 9C62 9 70 14 70 31Z" fill="url(#se-suit)" stroke="${INK}" stroke-width="1.3"/>
  <path d="M44 10q6 4 12 0" stroke="${INK}" stroke-width="1.4" fill="none"/>
  <path d="M30.5 24.5Q50 28 69.5 24.5V30.5Q50 33.5 30.5 30.5Z" fill="#f4f6fb" stroke="#9fb0cc" stroke-width=".7"/>`,

  dan: `
  <path d="M18 100C18 82 30 72 50 72C70 72 82 82 82 100Z" fill="url(#se-navy)" stroke="#0b1438" stroke-width="1.4"/>
  <path d="M38 72L50 82L62 72L58 70H42Z" fill="#fff" stroke="#9fb0cc" stroke-width=".8"/>
  ${swirl(66, 85, 5.5)}
  <rect x="30" y="86" width="40" height="18" rx="2" fill="#c69a5a" stroke="#6e4a2c" stroke-width="1.3"/>
  <path d="M30 92h40" stroke="#93673e" stroke-width="1"/><rect x="46" y="86" width="8" height="18" fill="#e7cf9a" opacity=".85"/>
  <ellipse cx="50" cy="49" rx="20" ry="22" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.3"/>
  <path d="M30 44q-1 8 2 14M70 44q1 8-2 14" stroke="#6e4a2c" stroke-width="4" fill="none" stroke-linecap="round"/>
  <ellipse cx="42" cy="47" rx="2.8" ry="3.6" fill="${INK}"/><ellipse cx="58" cy="47" rx="2.8" ry="3.6" fill="${INK}"/>
  <circle cx="43" cy="45.8" r="1" fill="#fff"/><circle cx="59" cy="45.8" r="1" fill="#fff"/>
  <path d="M39 57q5.5-4 11-1q5.5-3 11 1q-5 3-11 1q-6 2-11-1Z" fill="#6e4a2c" stroke="#4a2f1c" stroke-width=".8"/>
  <path d="M42 62q8 6 16 0" stroke="${INK}" stroke-width="1.8" fill="#fff" stroke-linejoin="round"/>
  <ellipse cx="33" cy="54" rx="3.4" ry="2" fill="#ff9f8a" opacity=".6"/><ellipse cx="67" cy="54" rx="3.4" ry="2" fill="#ff9f8a" opacity=".6"/>
  <path d="M28 38C28 20 38 14 50 14C62 14 72 20 72 38Z" fill="url(#se-navy)" stroke="#0b1438" stroke-width="1.4"/>
  <path d="M26 38Q50 32 86 40Q80 46 72 44Q50 38 28 42Z" fill="#1c3488" stroke="#0b1438" stroke-width="1.3"/>
  ${swirl(50, 27, 6.5)}
  <circle cx="50" cy="14.5" r="2" fill="#2546b8" stroke="#0b1438"/>`,

  bubbles: `
  <circle cx="16" cy="22" r="6" fill="url(#se-bub)" stroke="#8fd8ff" stroke-width=".8"/>
  <circle cx="86" cy="30" r="4.5" fill="url(#se-bub)" stroke="#8fd8ff" stroke-width=".8"/>
  <circle cx="84" cy="84" r="6" fill="url(#se-bub)" stroke="#8fd8ff" stroke-width=".8"/>
  <ellipse cx="25" cy="72" rx="7" ry="6" fill="#fff" stroke="#6f7fa0" stroke-width="1.2"/>
  <ellipse cx="75" cy="72" rx="7" ry="6" fill="#fff" stroke="#6f7fa0" stroke-width="1.2"/>
  <circle cx="50" cy="55" r="33" fill="url(#se-bubble)" stroke="#5aa8e0" stroke-width="1.6"/>
  <path d="M28 40A26 26 0 0 1 46 26" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".9"/>
  <circle cx="26" cy="49" r="2.6" fill="#fff" opacity=".9"/>
  <path d="M50 22c-2-9 6-14 12-10c-5 0-7 4-5 7c2 2 5 1 6-1c1 6-8 9-13 4z" fill="#3aa0e8" stroke="#1a5aa0" stroke-width="1"/>
  <ellipse cx="41" cy="54" rx="5" ry="6.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><ellipse cx="59" cy="54" rx="5" ry="6.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/>
  <circle cx="42" cy="55.5" r="3" fill="#1a5aa0"/><circle cx="60" cy="55.5" r="3" fill="#1a5aa0"/>
  <circle cx="43" cy="54.2" r="1.1" fill="#fff"/><circle cx="61" cy="54.2" r="1.1" fill="#fff"/>
  <path d="M40 66q10 11 20 0Z" fill="#c2364a" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M45 70.6q5 3.2 10 0" fill="#ff8aa0"/>
  <ellipse cx="33" cy="64" rx="4" ry="2.4" fill="#ff9ad5" opacity=".7"/><ellipse cx="67" cy="64" rx="4" ry="2.4" fill="#ff9ad5" opacity=".7"/>`,

  // ---------------------------------------------------------------- collectible tokens
  van: `
  <ellipse cx="50" cy="80" rx="42" ry="5" fill="#000" opacity=".18"/>
  <path d="M8 72V38Q8 30 16 30H60Q66 30 70 35L84 50Q92 52 92 60V72Z" fill="url(#se-van)" stroke="#41485b" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M62 35H67L80 50H62Z" fill="url(#se-glass)" stroke="#41485b" stroke-width="1.2"/>
  <rect x="44" y="36" width="14" height="12" rx="1.5" fill="url(#se-glass)" stroke="#41485b" stroke-width="1.2"/>
  <path d="M8 58H92V64H8Z" fill="#2546b8"/>
  <path d="M8 54H92" stroke="#4fdae6" stroke-width="2"/>
  ${swirl(27, 45, 9.5)}
  <rect x="86" y="60" width="6" height="4" fill="#ffd85c"/>
  <circle cx="25" cy="72" r="9" fill="#22242d" stroke="${INK}" stroke-width="1.2"/><circle cx="25" cy="72" r="4" fill="url(#se-silver)"/>
  <circle cx="74" cy="72" r="9" fill="#22242d" stroke="${INK}" stroke-width="1.2"/><circle cx="74" cy="72" r="4" fill="url(#se-silver)"/>`,

  washer: `
  <ellipse cx="50" cy="90" rx="34" ry="5" fill="#000" opacity=".18"/>
  <rect x="17" y="10" width="66" height="78" rx="8" fill="url(#se-goldR)" stroke="#7a5200" stroke-width="1.8"/>
  <rect x="17" y="10" width="66" height="17" rx="8" fill="url(#se-gold)" stroke="#7a5200" stroke-width="1.4"/>
  <rect x="24" y="15" width="22" height="7" rx="2" fill="#2a3c4f"/><rect x="26" y="17" width="9" height="3" rx="1" fill="#4fdae6"/>
  <circle cx="66" cy="18.5" r="4" fill="url(#se-silver)" stroke="#7a5200" stroke-width="1"/><circle cx="75" cy="18.5" r="2.6" fill="url(#se-silver)" stroke="#7a5200" stroke-width="1"/>
  <circle cx="50" cy="57" r="24" fill="url(#se-silver)" stroke="#7a5200" stroke-width="1.6"/>
  <circle cx="50" cy="57" r="18" fill="url(#se-glass)" stroke="#41485b" stroke-width="1.4"/>
  <path d="M34 60q8-7 16 0t16 0V66Q58 75 50 75Q40 75 34 66Z" fill="#1a5aa0" opacity=".75"/>
  <circle cx="44" cy="54" r="3" fill="#fff" opacity=".9"/><circle cx="56" cy="62" r="2" fill="#fff" opacity=".8"/>
  <path d="M38 47a14 14 0 0 1 10-5" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,

  basket: `
  <ellipse cx="50" cy="90" rx="38" ry="5" fill="#000" opacity=".18"/>
  <path d="M20 42Q20 28 34 30Q40 18 52 26Q62 18 70 30Q82 28 80 42Z" fill="#e85fa6" stroke="#8e1f5c" stroke-width="1.3"/>
  <path d="M30 42Q34 30 46 34Q54 28 62 36Q70 32 72 42Z" fill="#8fd3f4" stroke="#2b7ea6" stroke-width="1.3"/>
  <path d="M50 42Q52 32 64 33Q72 34 70 42Z" fill="#fcd116" stroke="#8c6f00" stroke-width="1.2"/>
  <path d="M14 42H86L78 88H22Z" fill="url(#se-wicker)" stroke="#3a220e" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M16 54H84M18 66H82M20 78H80" stroke="#64401c" stroke-width="1.4"/>
  <path d="M26 42L30 88M38 42L40 88M50 42V88M62 42L60 88M74 42L70 88" stroke="#8d5f2c" stroke-width="1.2" opacity=".8"/>
  <rect x="12" y="39" width="76" height="7" rx="3.5" fill="url(#se-wicker)" stroke="#3a220e" stroke-width="1.4"/>
  ${swirl(50, 64, 8)}`,

  iron: `
  <ellipse cx="50" cy="84" rx="40" ry="5" fill="#000" opacity=".18"/>
  <g fill="#fff" opacity=".9"><circle cx="16" cy="30" r="6"/><circle cx="24" cy="22" r="7"/><circle cx="14" cy="16" r="5"/></g>
  <path d="M10 78Q16 56 40 52H86Q92 52 92 60V78Z" fill="url(#se-silver)" stroke="#41485b" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M14 72Q20 58 40 57H86V72Z" fill="url(#se-navy)" stroke="#0b1438" stroke-width="1.2"/>
  <path d="M10 78H92V82Q92 84 88 84H12Z" fill="url(#se-steel)" stroke="#41485b" stroke-width="1.2"/>
  <path d="M46 52V40Q46 30 56 30H80Q88 30 88 40V52" fill="none" stroke="#2a3c4f" stroke-width="7" stroke-linejoin="round"/>
  <path d="M46 52V40Q46 30 56 30H80Q88 30 88 40V52" fill="none" stroke="#5d86e8" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="66" cy="65" r="5" fill="url(#se-gold)" stroke="#a87508"/>
  <path d="M30 70h6" stroke="#4fdae6" stroke-width="2.4" stroke-linecap="round"/>`,

  // ---------------------------------------------------------------- buildings
  laundromat: `
  <rect x="2" y="33" width="36" height="5" rx="1" fill="#9aa3b5" stroke="#3a4250" stroke-width=".8"/>
  <rect x="5" y="12" width="30" height="22" fill="#f4f6fb" stroke="#3a4250" stroke-width="1.1"/>
  <rect x="3.5" y="7.5" width="33" height="5.5" rx="1" fill="#1c3488" stroke="#0b1438" stroke-width=".9"/>
  <rect x="9" y="9" width="22" height="2.4" rx="1" fill="#fff"/>
  <path d="M3 13H37L36 19Q34.6 21 33.2 19Q31.8 21 30.4 19Q29 21 27.6 19Q26.2 21 24.8 19Q23.4 21 22 19Q20.6 21 19.2 19Q17.8 21 16.4 19Q15 21 13.6 19Q12.2 21 10.8 19Q9.4 21 8 19Q6.6 21 5.2 19Q3.8 21 4 19Z" fill="url(#se-awning)" stroke="#0e3a73" stroke-width=".8"/>
  <path d="M8.8 13.5L8 19M16.4 13.5V19M24 13.5V19M31.6 13.5L32 19" stroke="#ffffff" stroke-width="2.2" opacity=".85"/>
  <rect x="7.5" y="22" width="17" height="10" rx="1" fill="url(#se-glass)" stroke="#3a4250" stroke-width=".9"/>
  <circle cx="12" cy="27" r="3.2" fill="#fff" stroke="#3a4250" stroke-width=".8"/><circle cx="12" cy="27" r="1.9" fill="#4ea4e0"/>
  <circle cx="20" cy="27" r="3.2" fill="#fff" stroke="#3a4250" stroke-width=".8"/><circle cx="20" cy="27" r="1.9" fill="#4ea4e0"/>
  <rect x="27" y="22" width="6" height="11.5" rx=".8" fill="#2546b8" stroke="#0b1438" stroke-width=".8"/>
  <circle cx="31.6" cy="28" r=".7" fill="#ffd85c"/>`,

  plant: `
  <g fill="#fff" stroke="#c7d2e4" stroke-width=".6"><circle cx="40" cy="5" r="3.6"/><circle cx="44" cy="3.4" r="3"/><circle cx="47.4" cy="6" r="2.6"/><circle cx="31" cy="9" r="3"/><circle cx="34" cy="6.8" r="2.6"/></g>
  <rect x="36.5" y="8" width="6" height="18" fill="url(#se-steel)" stroke="#33363f" stroke-width=".9"/>
  <rect x="28" y="12" width="5" height="14" fill="url(#se-steel)" stroke="#33363f" stroke-width=".9"/>
  <path d="M36.5 11h6M28 15h5" stroke="#c8302a" stroke-width="1.6"/>
  <rect x="2" y="41" width="50" height="4" rx="1" fill="#9aa3b5" stroke="#3a4250" stroke-width=".8"/>
  <path d="M4 22L12 17L20 22L28 17L36 22L44 17L50 21V42H4Z" fill="url(#se-steel)" stroke="#33363f" stroke-width="1" stroke-linejoin="round"/>
  <rect x="4" y="24" width="46" height="18" fill="url(#se-brick)" stroke="#5a1210" stroke-width="1"/>
  <rect x="6" y="26" width="42" height="4.6" rx=".8" fill="#f4f6fb" stroke="#33363f" stroke-width=".6"/>
  <text x="27" y="29.6" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="4.2" fill="#c8302a" letter-spacing=".2">PLANT</text>
  <rect x="7" y="32.5" width="16" height="9.5" fill="#868c99" stroke="#33363f" stroke-width=".8"/>
  <path d="M7 35h16M7 37.5h16M7 40h16" stroke="#4b4f5b" stroke-width=".6"/>
  <rect x="27" y="33" width="6" height="4" fill="url(#se-glass)" stroke="#33363f" stroke-width=".6"/>
  <rect x="36" y="33" width="6" height="4" fill="url(#se-glass)" stroke="#33363f" stroke-width=".6"/>
  <rect x="44" y="32.5" width="4" height="9.5" fill="#33363f"/>
  <path d="M7 42h3l1.5-1.5M14 42h3M20 42h3" stroke="#ffd85c" stroke-width="1"/>`,
};

const VIEWBOX: Record<string, string> = { laundromat: '0 0 40 40', plant: '0 0 54 46' };

let installed = false;

/** Inject the sprite sheet once; every later `use()` references its symbols. */
export function installArt() {
  if (installed) return;
  installed = true;
  const symbols = Object.entries(SYMBOLS)
    .map(([id, body]) => `<symbol id="se-${id}" viewBox="${VIEWBOX[id] ?? '0 0 100 100'}">${body}</symbol>`)
    .join('');
  const div = document.createElement('div');
  div.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${GRADIENTS}</defs>${symbols}</svg>`;
  document.body.prepend(div.firstElementChild!);
}

/** An inline <use> referencing a symbol, sized to x/y/w/h inside an enclosing SVG. */
export function use(id: string, x: number, y: number, w: number, h: number, extra = ''): string {
  return `<use href="#se-${id}" x="${x}" y="${y}" width="${w}" height="${h}" ${extra}/>`;
}

/** A standalone SVG element for HTML contexts (setup screen, panels, modals). */
export function icon(id: string, cls = '', vb = VIEWBOX[id] ?? '0 0 100 100'): string {
  return `<svg class="${cls}" viewBox="${vb}" aria-hidden="true"><use href="#se-${id}"/></svg>`;
}

export function tokenSymbol(t: TokenId): string {
  return t;
}

/** A round token disc with the seat-colour ring, as used on the board and in panels. */
export function tokenDisc(t: TokenId, color: string, size = 100): string {
  const r = size / 2;
  return `<circle cx="${r}" cy="${r}" r="${r - 2}" fill="${color}" stroke="${INK}" stroke-width="${size * 0.03}"/>
  <circle cx="${r}" cy="${r}" r="${r * 0.82}" fill="url(#se-felt)" stroke="#ffffff" stroke-width="${size * 0.035}"/>
  <svg x="${size * 0.14}" y="${size * 0.12}" width="${size * 0.72}" height="${size * 0.72}" viewBox="0 0 100 100" overflow="visible"><clipPath id="clip-${t}-${size}"><circle cx="50" cy="52.8" r="56"/></clipPath><g clip-path="url(#clip-${t}-${size})"><use href="#se-${t}"/></g></svg>`;
}

export function tokenBadge(t: TokenId, color: string, cls = 'tok'): string {
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${tokenDisc(t, color, 100)}</svg>`;
}

// ---------------------------------------------------------------- dice

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

export function dieSVG(n: number): string {
  const pips = PIPS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.6" fill="${n === 1 ? '#d6232a' : INK}"/>`).join('');
  return `<svg class="die" viewBox="0 0 100 100" aria-label="${n}"><defs><linearGradient id="dg${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe6f2"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="18" fill="url(#dg${n})" stroke="#9aa6bd" stroke-width="3"/>${pips}</svg>`;
}

// ---------------------------------------------------------------- card art

export function cardArt(card: CardDef): string {
  const deckBg = card.deck === 'spin' ? '#e3f0ff' : '#e9f8e4';
  const inner = (() => {
    switch (card.art) {
      case 'go':
        return `<path d="M30 60H86L76 48M86 60L76 72" fill="none" stroke="#d6232a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><text x="60" y="38" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="22" fill="#d6232a">GO</text>`;
      case 'van':
        return use('van', 20, 8, 80, 80);
      case 'cash':
        return `<g transform="rotate(-8 60 50)"><rect x="22" y="30" width="62" height="34" rx="4" fill="url(#se-cash)" stroke="#1f5c28" stroke-width="2"/><circle cx="53" cy="47" r="10" fill="#e9f7e4" stroke="#1f5c28" stroke-width="1.5"/><text x="53" y="52.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="15" fill="#1f5c28">$</text></g><g><ellipse cx="88" cy="70" rx="13" ry="5" fill="#a87508"/><ellipse cx="88" cy="66" rx="13" ry="5" fill="url(#se-gold)" stroke="#a87508"/><ellipse cx="88" cy="61" rx="13" ry="5" fill="url(#se-gold)" stroke="#a87508"/></g>`;
      case 'rescue':
        return `<path d="M60 6L69 32H96L74 48L82 76L60 60L38 76L46 48L24 32H51Z" fill="url(#se-gold)" stroke="#a87508" stroke-width="2"/>${use('captain', 34, 20, 52, 52)}`;
      case 'jail':
        return `<rect x="26" y="14" width="68" height="62" rx="8" fill="#868c99" stroke="#33363f" stroke-width="2.5"/><rect x="32" y="20" width="56" height="50" rx="4" fill="#cdd2db"/><path d="M38 20V70M46 20V70M54 20V70M62 20V70M70 20V70M78 20V70M32 28H88M32 36H88M32 44H88M32 52H88M32 60H88" stroke="#9aa0ac" stroke-width="1"/><g fill="#bbb7cd" stroke="#6e6888" stroke-width="1"><circle cx="50" cy="42" r="9"/><circle cx="62" cy="48" r="11"/><circle cx="72" cy="40" r="7"/></g><path d="M40 14V76M60 14V76M80 14V76" stroke="#33363f" stroke-width="4"/>`;
      case 'repair':
        return `${use('washer', 18, 10, 64, 72)}<g transform="rotate(35 84 44)"><rect x="80" y="22" width="9" height="50" rx="3" fill="url(#se-steel)" stroke="#33363f" stroke-width="1.5"/><path d="M76 22a10 10 0 1 1 17 0l-4 3h-9z" fill="url(#se-steel)" stroke="#33363f" stroke-width="1.5"/></g>`;
      case 'washer':
        return use('washer', 28, 6, 64, 76);
      case 'building':
        return `${use('laundromat', 14, 8, 62, 62)}${use('plant', 62, 30, 52, 44)}`;
      case 'sock':
        return `<path d="M30 12H54V52Q54 58 60 62L74 70Q84 78 76 86Q70 92 60 86L36 72Q30 68 30 60Z" fill="url(#se-red)" stroke="#3d0a10" stroke-width="2.2" stroke-linejoin="round"/><path d="M30 18H54M30 24H54" stroke="#fff" stroke-width="3"/><g transform="translate(74 18)"><path d="M0 4L10 0H20L30 4L28 14H24V40H6V14H2Z" fill="#ffc4db" stroke="#b83c72" stroke-width="1.8" stroke-linejoin="round"/></g>`;
      case 'phone':
        return `<rect x="40" y="6" width="40" height="76" rx="7" fill="#22242d" stroke="${INK}" stroke-width="2"/><rect x="44" y="14" width="32" height="58" rx="3" fill="url(#se-felt)"/><path d="M55 33V53L70 43Z" fill="#fff"/><path d="M88 22c3-5 10-2 7 4l-7 7-7-7c-3-6 4-9 7-4z" fill="#e85fa6"/><path d="M26 44c2.5-4 8-1.6 5.6 3.2l-5.6 5.6-5.6-5.6c-2.4-4.8 3.1-7.2 5.6-3.2z" fill="#e85fa6"/>`;
      case 'linen':
        return `<g stroke-width="1.8" stroke-linejoin="round"><rect x="24" y="62" width="72" height="16" rx="5" fill="#ffffff" stroke="#97a8c6"/><rect x="28" y="46" width="64" height="16" rx="5" fill="#8fd3f4" stroke="#2b7ea6"/><rect x="24" y="30" width="72" height="16" rx="5" fill="#ffffff" stroke="#97a8c6"/><rect x="30" y="14" width="60" height="16" rx="5" fill="#fcd116" stroke="#8c6f00"/></g><path d="M24 38h72M28 54h64M24 70h72" stroke="#c2cee2" stroke-width="1.2"/>`;
      case 'award':
        return `<path d="M40 12H80V30Q80 52 60 56Q40 52 40 30Z" fill="url(#se-gold)" stroke="#a87508" stroke-width="2"/><path d="M40 18H28Q26 36 42 40M80 18H92Q94 36 78 40" fill="none" stroke="#a87508" stroke-width="4"/><rect x="54" y="56" width="12" height="12" fill="url(#se-gold)" stroke="#a87508" stroke-width="1.5"/><rect x="42" y="68" width="36" height="10" rx="2" fill="#2546b8" stroke="#0b1438" stroke-width="1.5"/><path d="M60 22l3 7h7l-5.5 4.5 2 7-6.5-4-6.5 4 2-7L50 29h7z" fill="#fff6c2"/>`;
      case 'back':
        return `<path d="M90 50H34L46 36M34 50L46 64" fill="none" stroke="#2546b8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(16 18)"><rect x="0" y="16" width="22" height="34" rx="5" fill="#e85fa6" stroke="#8e1f5c" stroke-width="1.8"/><rect x="6" y="8" width="10" height="9" fill="#fff" stroke="#8e1f5c" stroke-width="1.5"/><rect x="3" y="26" width="16" height="12" rx="2" fill="#fff"/></g>`;
    }
  })();
  return `<svg class="card-art" viewBox="0 0 120 90" aria-hidden="true"><rect x="0" y="0" width="120" height="90" rx="10" fill="${deckBg}"/>
  <g opacity=".55"><circle cx="12" cy="14" r="5" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="108" cy="78" r="7" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="104" cy="12" r="3.5" fill="url(#se-bub)" stroke="#9fdcff"/></g>${inner}</svg>`;
}

/** The deck back used for the piles on the board and the top of the card modal. */
export function deckBack(deck: 'spin' | 'chest', w: number, h: number): string {
  const spin = deck === 'spin';
  const bg = spin ? '#1f4fbf' : '#1fa55a';
  const deep = spin ? '#0c2266' : '#0b5c2f';
  const label = spin ? ['SPIN', 'CYCLE'] : ['WASH DAY', 'CHEST'];
  const art = spin
    ? `<circle cx="${w / 2}" cy="${h * 0.42}" r="${h * 0.22}" fill="url(#se-silver)" stroke="${deep}" stroke-width="2"/><circle cx="${w / 2}" cy="${h * 0.42}" r="${h * 0.15}" fill="url(#se-glass)" stroke="#41485b" stroke-width="1.5"/><path d="M${w / 2 - h * 0.1} ${h * 0.44}q${h * 0.1} -${h * 0.12} ${h * 0.2} 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M${w / 2 - h * 0.24} ${h * 0.3}h${h * 0.48}l-${h * 0.05} ${h * 0.26}h-${h * 0.38}z" fill="url(#se-wicker)" stroke="#3a220e" stroke-width="1.6"/><rect x="${w / 2 - h * 0.18}" y="${h * 0.2}" width="${h * 0.36}" height="${h * 0.1}" rx="${h * 0.04}" fill="#fff" stroke="#97a8c6"/>`;
  return `<rect x="0" y="0" width="${w}" height="${h}" rx="${h * 0.1}" fill="${bg}" stroke="${deep}" stroke-width="3"/>
  <rect x="${h * 0.06}" y="${h * 0.06}" width="${w - h * 0.12}" height="${h * 0.88}" rx="${h * 0.07}" fill="none" stroke="#fff" stroke-width="2" opacity=".75"/>
  ${art}
  <text x="${w / 2}" y="${h * 0.8}" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="${h * (label[0].length > 5 ? 0.15 : 0.18)}" fill="#fff" letter-spacing="1">${label.join(' ')}</text>`;
}
