// Shared painting kit for the Suds Empire vector art: the ink outline, the gradient ramps (the quest
// ramps `R` and HAIR from DESIGN.md as SVG gradients, lit from the top left) and small reusable motifs.

export const INK = '#16131f';

export const GRADIENTS = `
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
<linearGradient id="se-chrome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#454c5e"/><stop offset=".1" stop-color="#a9b2c2"/><stop offset=".26" stop-color="#ffffff"/><stop offset=".42" stop-color="#c3cad7"/><stop offset=".62" stop-color="#6f788c"/><stop offset=".82" stop-color="#dfe5ee"/><stop offset="1" stop-color="#5a6276"/></linearGradient>
<linearGradient id="se-chromeV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#dfe4ec"/><stop offset=".55" stop-color="#8d96a9"/><stop offset=".75" stop-color="#c9d0db"/><stop offset="1" stop-color="#4f576a"/></linearGradient>
<radialGradient id="se-pedtop" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#e6ebf2"/><stop offset=".75" stop-color="#b4bccb"/><stop offset="1" stop-color="#87909f"/></radialGradient>
<linearGradient id="se-pedrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa3b4"/><stop offset=".35" stop-color="#eef2f7"/><stop offset=".7" stop-color="#ffffff"/><stop offset="1" stop-color="#8a93a6"/></linearGradient>
<linearGradient id="se-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".26" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
<linearGradient id="se-shadeV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<radialGradient id="se-shadow"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".55" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="se-navyR" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#86a8ff"/><stop offset=".3" stop-color="#3d68df"/><stop offset=".65" stop-color="#2442ad"/><stop offset="1" stop-color="#0c1a58"/></radialGradient>
<radialGradient id="se-silverR" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#eef2f7"/><stop offset=".6" stop-color="#aeb6c6"/><stop offset="1" stop-color="#555e72"/></radialGradient>
<linearGradient id="se-capeR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5e0f1a"/><stop offset=".22" stop-color="#c22a33"/><stop offset=".42" stop-color="#f36d57"/><stop offset=".62" stop-color="#c62b33"/><stop offset=".85" stop-color="#8e1a25"/><stop offset="1" stop-color="#4e0c16"/></linearGradient>
<linearGradient id="se-capeW" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8496b8"/><stop offset=".25" stop-color="#e4ebf6"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".7" stop-color="#d0d9e8"/><stop offset="1" stop-color="#7486a8"/></linearGradient>
<radialGradient id="se-whiteR" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#f0f4fa"/><stop offset=".8" stop-color="#c6d1e3"/><stop offset="1" stop-color="#8697b8"/></radialGradient>
<radialGradient id="se-tealR" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#bafcff"/><stop offset=".3" stop-color="#3fcbdc"/><stop offset=".68" stop-color="#1494aa"/><stop offset="1" stop-color="#08475a"/></radialGradient>
<radialGradient id="se-hairR" cx=".35" cy=".22" r=".95"><stop offset="0" stop-color="#ffc07a"/><stop offset=".2" stop-color="#f58a33"/><stop offset=".48" stop-color="#d9531b"/><stop offset=".75" stop-color="#a52f10"/><stop offset="1" stop-color="#4a0d08"/></radialGradient>
<radialGradient id="se-purpleR" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#d2aaff"/><stop offset=".35" stop-color="#8a45d0"/><stop offset=".7" stop-color="#5a2496"/><stop offset="1" stop-color="#2a0f4c"/></radialGradient>
<radialGradient id="se-limeR" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#f0ffc4"/><stop offset=".35" stop-color="#a6e450"/><stop offset=".7" stop-color="#6aaa22"/><stop offset="1" stop-color="#2f610c"/></radialGradient>
<radialGradient id="se-suitR" cx=".35" cy=".22" r=".9"><stop offset="0" stop-color="#6a6f7e"/><stop offset=".35" stop-color="#333743"/><stop offset=".7" stop-color="#1b1d24"/><stop offset="1" stop-color="#060709"/></radialGradient>
<radialGradient id="se-iris" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="#c8ecff"/><stop offset=".4" stop-color="#3d9de9"/><stop offset=".8" stop-color="#1857b0"/><stop offset="1" stop-color="#0a2a63"/></radialGradient>
<linearGradient id="se-goldF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".3" stop-color="#f8d457"/><stop offset=".7" stop-color="#dba522"/><stop offset="1" stop-color="#94650a"/></linearGradient>
<linearGradient id="se-goldS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9a425"/><stop offset=".6" stop-color="#a77409"/><stop offset="1" stop-color="#674300"/></linearGradient>
<linearGradient id="se-goldT" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff9d6"/><stop offset="1" stop-color="#f5d462"/></linearGradient>
<radialGradient id="se-glassR" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".2" stop-color="#c6ecff"/><stop offset=".6" stop-color="#4aa6e0"/><stop offset="1" stop-color="#123f7a"/></radialGradient>
<radialGradient id="se-water" cx=".45" cy=".45" r=".6"><stop offset="0" stop-color="#e9f9ff"/><stop offset=".35" stop-color="#7acdf5"/><stop offset=".75" stop-color="#1f6fc4"/><stop offset="1" stop-color="#0a2c69"/></radialGradient>
<linearGradient id="se-vanS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef2f8"/><stop offset="1" stop-color="#b3bfd3"/></linearGradient>
<linearGradient id="se-vanF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9c4d6"/><stop offset="1" stop-color="#e9eef6"/></linearGradient>
<linearGradient id="se-wickerF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b4420"/><stop offset=".25" stop-color="#c58d4c"/><stop offset=".45" stop-color="#e6b672"/><stop offset=".75" stop-color="#a8723a"/><stop offset="1" stop-color="#5a3818"/></linearGradient>
<linearGradient id="se-brickF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0573f"/><stop offset=".6" stop-color="#b9362b"/><stop offset="1" stop-color="#84201a"/></linearGradient>
<linearGradient id="se-brickS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a42d24"/><stop offset="1" stop-color="#5e1512"/></linearGradient>
<linearGradient id="se-stoneF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7eaf0"/><stop offset="1" stop-color="#b1b8c6"/></linearGradient>
<linearGradient id="se-stoneS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7afbf"/><stop offset="1" stop-color="#737c8f"/></linearGradient>
<linearGradient id="se-roof" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a92a3"/><stop offset="1" stop-color="#4b5263"/></linearGradient>
<linearGradient id="se-metalF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf3"/><stop offset="1" stop-color="#a3abbb"/></linearGradient>
<linearGradient id="se-metalS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a1a9b9"/><stop offset="1" stop-color="#666f82"/></linearGradient>
<linearGradient id="se-slab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c0cc"/><stop offset="1" stop-color="#6c7486"/></linearGradient>
<linearGradient id="se-awnB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa6f0"/><stop offset="1" stop-color="#1450b8"/></linearGradient>
<linearGradient id="se-cardF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f4f6fa"/><stop offset="1" stop-color="#dfe5ee"/></linearGradient>
<linearGradient id="se-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity=".08"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>
<linearGradient id="se-spinDeck" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d86f2"/><stop offset=".5" stop-color="#1f4fbf"/><stop offset="1" stop-color="#0c2266"/></linearGradient>
<linearGradient id="se-chestDeck" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fd486"/><stop offset=".5" stop-color="#1fa55a"/><stop offset="1" stop-color="#0b5c2f"/></linearGradient>
<radialGradient id="se-artBg" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e9f1fb"/><stop offset="1" stop-color="#c7d6ea"/></radialGradient>
<pattern id="se-bricks" width="4" height="2.4" patternUnits="userSpaceOnUse"><path d="M0 1.2H4M0 2.4H4M1 0V1.2M3 1.2V2.4" stroke="#5a120e" stroke-width=".28" opacity=".55" fill="none"/></pattern>
<pattern id="se-blocks" width="5" height="2.6" patternUnits="userSpaceOnUse"><path d="M0 1.3H5M0 2.6H5M1.2 0V1.3M3.7 1.3V2.6" stroke="#6e7689" stroke-width=".25" opacity=".6" fill="none"/></pattern>
<pattern id="se-ribs" width="1.6" height="4" patternUnits="userSpaceOnUse"><path d="M.8 0V4" stroke="#5d6578" stroke-width=".3" opacity=".55"/></pattern>
<pattern id="se-weave" width="6" height="5" patternUnits="userSpaceOnUse"><path d="M0 1.25Q1.5 0 3 1.25T6 1.25M0 3.75Q1.5 5 3 3.75T6 3.75" stroke="#5a3616" stroke-width=".55" fill="none" opacity=".75"/><path d="M1.5 0V2.5M4.5 2.5V5" stroke="#3d240e" stroke-width=".5" opacity=".6"/></pattern>
<radialGradient id="se-artSpin" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e3f0ff"/><stop offset="1" stop-color="#a9c8f2"/></radialGradient>
<radialGradient id="se-artChest" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e9f8e4"/><stop offset="1" stop-color="#b4e0a8"/></radialGradient>
<filter id="se-drop" x="-15%" y="-15%" width="130%" height="140%"><feDropShadow dx="1.2" dy="2.4" stdDeviation="1.6" flood-color="#0b1a3a" flood-opacity=".38"/></filter>
<filter id="se-blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="se-blur5" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="se-emboss" x="-5%" y="-5%" width="110%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation=".6" result="b"/><feOffset in="b" dy="1.1" result="o"/><feFlood flood-color="#000" flood-opacity=".45"/><feComposite in2="o" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
`;

/** Curbside swirl emblem, centred on (cx, cy) with radius r. */
export function swirl(cx: number, cy: number, r: number, bg = '#ffffff', fg = '#2b5fd9'): string {
  const k = r / 10;
  return `<g transform="translate(${cx} ${cy}) scale(${k})"><circle r="10" fill="${bg}" stroke="${fg}" stroke-width="1.2"/><path d="M-6.5 3.5c-1.8-5.5 2.8-10.6 8.3-9.4c-3.6.4-5.6 3.6-4.6 6.4c.9 2.6 4.3 3.4 6.4 1.4c-.2 4.4-6.6 7.3-10.1 1.6z" fill="${fg}"/><circle cx="4.6" cy="-4.2" r="1.7" fill="${fg}"/><circle cx="6.8" cy="1.2" r="1.1" fill="${fg}"/></g>`;
}

export function face(cx: number, cy: number, opts: { lashes?: boolean; cheeks?: boolean; smile?: number } = {}): string {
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
