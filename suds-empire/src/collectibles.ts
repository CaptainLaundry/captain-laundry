// The four collectible tokens (Delivery Van, Golden Washer, Laundry Basket, Steam Iron), painted
// as classic Monopoly-style pieces. Each is a <symbol> body in a 100 x 120 box (the same box the
// character figurines use) that stands with its base on y = 116, the centre of the pedestal top.
// The boxy pieces are projected from a small oblique-projection helper so every face lines up.

import { INK, swirl } from './paint';

const OUT = '#41485b';
const f1 = (n: number) => Math.round(n * 10) / 10;

interface Proj {
  /** Screen point of (s along the first axis, d along the depth axis, h up). */
  p: (s: number, d: number, h: number) => string;
  /** SVG matrix that lays the (s, h) plane (d = 0) onto the screen. */
  front: string;
  /** SVG matrix that lays the (d, h) plane (s = 0) onto the screen. */
  side: string;
}

function projection(ox: number, oy: number, ax: number, ay: number, bx: number, by: number): Proj {
  return {
    p: (s, d, h) => `${f1(ox + s * ax + d * bx)} ${f1(oy + s * ay + d * by - h)}`,
    front: `matrix(${ax} ${ay} 0 -1 ${ox} ${oy})`,
    side: `matrix(${bx} ${by} 0 -1 ${ox} ${oy})`,
  };
}

const poly = (pts: string[], attrs: string) => `<path d="M${pts.join('L')}Z" ${attrs}/>`;
const SPARK = (x: number, y: number, s = 1) =>
  `<path d="M${x} ${y - 3 * s}L${x + 0.8 * s} ${y - 0.8 * s}L${x + 3 * s} ${y}L${x + 0.8 * s} ${y + 0.8 * s}L${x} ${y + 3 * s}L${x - 0.8 * s} ${y + 0.8 * s}L${x - 3 * s} ${y}L${x - 0.8 * s} ${y - 0.8 * s}Z" fill="#fff"/>`;

// ---------------------------------------------------------------- Delivery Van

function van(): string {
  const L = 70; // body length
  const W = 33; // body width
  const P = projection(29, 117.5, 0.74, -0.08, -0.4, -0.2);
  const roofH = 47;
  const wheel = (s: number) => `<circle cx="${s}" cy="7.6" r="9.6" fill="#161821"/>
    <circle cx="${s}" cy="7.6" r="7.7" fill="#262a35" stroke="${INK}" stroke-width="1"/>
    <circle cx="${s}" cy="7.6" r="4.9" fill="url(#se-silverR)" stroke="${OUT}" stroke-width=".9"/>
    <circle cx="${s}" cy="7.6" r="2.3" fill="#8891a5" stroke="${OUT}" stroke-width=".6"/>
    <path d="M${s} 3.2V12M${s - 4.4} 7.6H${s + 4.4}M${s - 3.1} 4.5L${s + 3.1} 10.7M${s + 3.1} 4.5L${s - 3.1} 10.7" stroke="#8891a5" stroke-width=".7"/>
    <path d="M${s - 6} 10.6Q${s - 7.4} 6 ${s - 3.2} 2.8" stroke="#fff" stroke-width="1" fill="none" opacity=".35" stroke-linecap="round"/>`;
  const front = P.front;
  const side = P.side;
  const roof = poly([P.p(29, 0, roofH - 1), P.p(29, W, roofH - 1), P.p(L, W, roofH), P.p(L, 0, roofH)], `fill="url(#se-vanRoof)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"`);
  const hoodTop = poly([P.p(0, 0, 21), P.p(0, W, 21), P.p(13, W, 25), P.p(13, 0, 25)], `fill="url(#se-vanS)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"`);
  const wsFrame = poly([P.p(13, 0, 25), P.p(13, W, 25), P.p(29, W, roofH - 1), P.p(29, 0, roofH - 1)], `fill="#eef2f8" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"`);
  const ws = (t0: number, t1: number, d0: number, d1: number) => {
    const at = (t: number) => ({ s: 13 + 16 * t, h: 25 + 21 * t });
    const a = at(t0);
    const b = at(t1);
    return poly([P.p(a.s, d0, a.h), P.p(a.s, d1, a.h), P.p(b.s, d1, b.h), P.p(b.s, d0, b.h)], 'fill="url(#se-vanGlass)" stroke="#0b1020" stroke-width=".9" stroke-linejoin="round"');
  };
  const glare = (() => {
    const at = (t: number) => ({ s: 13 + 16 * t, h: 25 + 21 * t });
    const a = at(0.22);
    const b = at(0.8);
    return poly([P.p(a.s, 6, a.h), P.p(a.s, 11, a.h), P.p(b.s, 17, b.h), P.p(b.s, 12, b.h)], 'fill="#fff" opacity=".28"');
  })();
  return `<ellipse cx="50" cy="114" rx="40" ry="6.4" fill="url(#se-shadow)"/>
  ${roof}${hoodTop}${wsFrame}${ws(0.1, 0.9, 2.6, W - 2.6)}${glare}
  <g transform="${front}">
    <path d="M0 6L0 21L13 25L29 ${roofH - 1}L${L} ${roofH}L${L} 6Z" fill="url(#se-vanS)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M30 ${roofH - 1.2}L${L} ${roofH - 1.2}" stroke="#fff" stroke-width="1.2" opacity=".9"/>
    <path d="M0 6V17H${L}V6Z" fill="url(#se-royal)" stroke="#0e2a7a" stroke-width="1"/>
    <path d="M0 18.4H${L}" stroke="#8fd3ff" stroke-width="1.4"/>
    <path d="M0 17.2H${L}" stroke="#fff" stroke-width=".6" opacity=".7"/>
    <path d="M17.4 28.6L31.2 28.6L31.2 43.6L28.2 43.6Z" fill="url(#se-vanGlass)" stroke="#0b1020" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M20 30L26 30L29 40L28.4 41.4Z" fill="#fff" opacity=".22"/>
    <path d="M33.4 18.6V${roofH - 1.6}" stroke="${OUT}" stroke-width=".8" opacity=".75"/>
    <rect x="29.4" y="24.2" width="2.8" height="1.3" rx=".5" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width=".5"/>
    <path d="M70 6V${roofH}" stroke="${OUT}" stroke-width=".8" opacity=".4"/>
    <circle cx="52" cy="30.8" r="12.6" fill="#fff" opacity=".0"/>
    ${swirl(51.6, 31.6, 11.6, '#ffffff', '#1f4fc9')}
    <path d="M0 6H${L}" stroke="${INK}" stroke-width="1.4"/>
    <rect x="${L - 3}" y="8.6" width="3.2" height="3" rx="1" fill="#e63946" stroke="#7d1a16" stroke-width=".5"/>
    ${wheel(14.4)}${wheel(55)}
  </g>
  <g transform="${side}">
    <path d="M0 6H${W}V21H0Z" fill="url(#se-vanF)" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M0 6H${W}V10H0Z" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width=".9"/>
    <path d="M0 16.8H${W}V10.4H0Z" fill="url(#se-royal)" stroke="#0e2a7a" stroke-width=".8"/>
    <rect x="5.4" y="12.4" width="22.2" height="6" rx="1.2" fill="#1b2230" stroke="${INK}" stroke-width=".8"/>
    <path d="M7.4 14.4H25.6M7.4 16.4H25.6" stroke="#6b7488" stroke-width=".8"/>
    <rect x="1.6" y="15.8" width="3.8" height="4.2" rx="1.6" fill="#fff6b0" stroke="#8c6f00" stroke-width=".7"/>
    <rect x="27.8" y="15.8" width="3.8" height="4.2" rx="1.6" fill="#fff6b0" stroke="#8c6f00" stroke-width=".7"/>
  </g>`;
}

// ---------------------------------------------------------------- Golden Washer

function washer(): string {
  const W = 44;
  const H = 54;
  const D = 27;
  const P = projection(17, 111, 0.93, 0.15, 0.92, -0.4);
  const top = poly([P.p(0, 0, H), P.p(W, 0, H), P.p(W, D, H), P.p(0, D, H)], `fill="url(#se-goldT)" stroke="#7a5200" stroke-width="1.2" stroke-linejoin="round"`);
  const sidef = poly([P.p(W, 0, 0), P.p(W, D, 0), P.p(W, D, H), P.p(W, 0, H)], `fill="url(#se-goldS)" stroke="#7a5200" stroke-width="1.2" stroke-linejoin="round"`);
  const suds = [
    [-4.4, -2.6, 3.4],
    [0.6, -4.4, 2.6],
    [4.8, -1.2, 3.8],
    [-1.6, 2.4, 3],
    [3, 4.6, 2.2],
    [-6.2, 3.8, 2.2],
    [7.4, 3.4, 1.8],
    [-3, 6.4, 1.6],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" fill-opacity=".72" stroke="#cfeaff" stroke-width=".5"/>`)
    .join('');
  return `<ellipse cx="50" cy="114" rx="40" ry="6.4" fill="url(#se-shadow)"/>
  ${sidef}
  <path d="${`M${P.p(W, 6, 0)}L${P.p(W, 6, H)}`}" stroke="#ffe48a" stroke-width="1" opacity=".5"/>
  ${top}
  <path d="M${P.p(1.6, 1.6, H - 0.2)}L${P.p(W - 1.6, 1.6, H - 0.2)}" stroke="#fff" stroke-width="1.2" opacity=".9" stroke-linecap="round"/>
  <g transform="${P.front}">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#se-goldF)" stroke="#7a5200" stroke-width="1.3"/>
    <rect x="0" y="0" width="${W}" height="3.4" fill="#a87508" opacity=".55"/>
    <rect x="0" y="${H - 13}" width="${W}" height="13" fill="url(#se-gold)" stroke="#7a5200" stroke-width="1"/>
    <path d="M0 ${H - 13.6}H${W}" stroke="#fff6c8" stroke-width=".9" opacity=".85"/>
    <rect x="3.4" y="${H - 9.6}" width="14.4" height="6.2" rx="1.2" fill="#14202e" stroke="#7a5200" stroke-width=".7"/>
    <rect x="4.8" y="${H - 8.2}" width="6.6" height="3.4" rx=".6" fill="#4fdae6"/>
    <path d="M13 ${H - 6.4}H16.4" stroke="#4fdae6" stroke-width="1" stroke-linecap="round"/>
    <circle cx="30.6" cy="${H - 6.6}" r="4.6" fill="url(#se-silverR)" stroke="#6e4800" stroke-width=".9"/>
    <circle cx="30.6" cy="${H - 6.6}" r="3" fill="url(#se-gold)" stroke="#a87508" stroke-width=".5"/>
    <path d="M30.6 ${H - 6.6}V${H - 10.4}" stroke="#41485b" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="39.4" cy="${H - 6.6}" r="2.2" fill="url(#se-silverR)" stroke="#6e4800" stroke-width=".7"/>
    <g transform="translate(22 ${H - 13 - 20.4})">
      <circle r="19" fill="url(#se-goldR)" stroke="#6e4800" stroke-width="1.3"/>
      <circle r="17.2" fill="url(#se-chrome)" stroke="#41485b" stroke-width=".8"/>
      <circle r="14.4" fill="#2a3040" stroke="#14192a" stroke-width="1"/>
      <circle r="13" fill="url(#se-doorGlass)" stroke="#05080f" stroke-width=".8"/>
      <g clip-path="inset(0)">${suds}</g>
      <path d="M-11 2.4Q-6.6 -1.6 -2.2 2.4T6.6 2.4T11 1" stroke="#bfe9ff" stroke-width="1.3" fill="none" opacity=".55" stroke-linecap="round"/>
      <path d="M-9.4 -4A11 11 0 0 1 -1.6 -10.8" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/>
      <circle cx="7.6" cy="-6.8" r="1.3" fill="#fff" opacity=".8"/>
    </g>
    <rect x="${W - 5.6}" y="${H - 13 - 24}" width="3.4" height="8.4" rx="1.6" fill="url(#se-silverR)" stroke="#6e4800" stroke-width=".7"/>
    <path d="M1.6 2V${H - 14}" stroke="#fff6c8" stroke-width="1.4" opacity=".8"/>
  </g>
  <path d="M${P.p(3, 0, 0)}l4 .6v3l-4-.6ZM${P.p(W - 8, 0, 0)}l4 .6v3l-4-.6Z" fill="#3a2a00"/>
  ${SPARK(13, 64, 1.5)}${SPARK(81, 74, 1)}`;
}

// ---------------------------------------------------------------- Laundry Basket

function basket(): string {
  const weave = (cx: number, cy: number, rx: number, ry: number) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"`;
  return `<ellipse cx="50" cy="116" rx="40" ry="6.8" fill="url(#se-shadow)"/>
  <g transform="translate(0 3.4)">${weave(50, 66, 36, 10.6)} fill="#3a220e"/>
  <ellipse cx="50" cy="68" rx="33.6" ry="9.4" fill="#2b5fd9"/>
  <path d="M20 66Q14 52 26 49Q24 38 36 38Q40 26 51 32Q58 22 68 33Q80 33 78 46Q88 52 80 66Z" fill="#2b5fd9" stroke="#0e1f66" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M24 72Q20 50 32 50Q34 40 44 44Q50 38 56 46Q46 52 46 74L26 72Z" fill="#e63946" stroke="#7d1a16" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M30 51Q34 46 40 48M26 58Q30 54 36 55" stroke="#ffb0a8" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>
  <path d="M52 74Q50 50 62 46Q74 44 78 54Q82 62 78 74Z" fill="#fcd116" stroke="#8c6f00" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M58 52H74M57 57H77" stroke="#e0a800" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M38 52Q44 40 58 40Q66 42 66 52Q60 58 50 58Q42 58 38 52Z" fill="#17b3b3" stroke="#0a5e66" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M44 48Q50 43 58 45" stroke="#9ff3f0" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".9"/>
  <path d="M36 46Q30 42 24 44Q22 50 28 52Z" fill="#17b3b3" stroke="#0a5e66" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M72 44Q82 42 86 50Q84 58 78 56Q80 50 72 48Z" fill="#e63946" stroke="#7d1a16" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M16 62Q10 60 9 68Q12 74 20 72L24 66Z" fill="#fcd116" stroke="#8c6f00" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M82 64Q90 62 91 70Q88 78 80 74Z" fill="#2b5fd9" stroke="#0e1f66" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M15 66L23 106A27 7.8 0 0 0 77 106L85 66A35 10.6 0 0 1 15 66Z" fill="url(#se-wickerF)" stroke="#3a220e" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M15 66L23 106A27 7.8 0 0 0 77 106L85 66A35 10.6 0 0 1 15 66Z" fill="url(#se-weave)"/>
  <path d="M16.6 76A34 10 0 0 0 83.4 76M18.4 86A32 9.4 0 0 0 81.6 86M20.2 96A30 8.8 0 0 0 79.8 96M22 104A28 8 0 0 0 78 104" fill="none" stroke="#5a3616" stroke-width="1.1" opacity=".8"/>
  <path d="M25 68L31 104M75 68L69 104" stroke="#3a220e" stroke-width=".8" opacity=".35"/>
  <path d="M60 68Q66 80 62 92Q58 96 56 90Q58 80 54 70Z" fill="#17b3b3" stroke="#0a5e66" stroke-width="1.1" stroke-linejoin="round"/>
  ${weave(50, 66, 35, 10.6)} fill="none" stroke="url(#se-wickerF)" stroke-width="5.4"/>
  ${weave(50, 66, 35, 10.6)} fill="none" stroke="#3a220e" stroke-width=".9" stroke-dasharray="2.4 1.6" opacity=".7"/>
  ${weave(50, 66, 38, 13.2)} fill="none" stroke="#3a220e" stroke-width=".9" opacity=".55"/>
  <path d="M14.6 66.6Q10 74 13 82M85.4 66.6Q90 74 87 82" stroke="#5a3616" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <path d="M14.6 66.6Q10 74 13 82M85.4 66.6Q90 74 87 82" stroke="#d9a35c" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <g transform="translate(40 89) scale(1 .94)">${swirl(0, 0, 9.4, '#ffffff', '#1f4fc9')}</g>
  <path d="M22 70L28 106" stroke="#f0cf86" stroke-width="1.6" opacity=".5" stroke-linecap="round"/></g>`;
}

// ---------------------------------------------------------------- Steam Iron

function iron(): string {
  const shell = 'M15 102V73Q15 61.6 27 61.6H50Q60 61.6 70.6 72.6Q80 82 91 102Z';
  return `<ellipse cx="50" cy="117" rx="40" ry="6" fill="url(#se-shadow)"/>
  <g transform="translate(50 117.4) scale(.9) translate(-54 -114)">
  <g fill="#fff" opacity=".92"><circle cx="96" cy="70" r="3.6"/><circle cx="100.4" cy="62" r="2.8"/><circle cx="96.4" cy="55" r="2.2"/></g>
  <path d="M13 100.6H79Q89.6 100.6 94.6 109.4Q93.4 113.2 88 113.2H17Q12 113.2 12 108.4Z" fill="url(#se-chromeV)" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M14 103.2H80Q88 103.4 91.6 108.6H15Z" fill="#fff" opacity=".55"/>
  <path d="M13.6 109.2H90.6" stroke="#2b5fd9" stroke-width="1.6" opacity=".85"/>
  <path d="M18 111.6H86" stroke="#3b4252" stroke-width=".8" opacity=".55"/>
  <path d="${shell}" fill="url(#se-ironShell)" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M20 98V74.6Q20 66.6 28 66.6H49.6Q58 66.6 66 75.6Q72 82.6 80.4 98Z" fill="url(#se-ironPanel)" stroke="#fff" stroke-width="1" opacity=".95"/>
  <path d="M21 71Q22 66.6 28 66.6H48" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M30 96H78" stroke="#8891a5" stroke-width="1" opacity=".7"/>
  <path d="M30 100.4Q36 98 44 98H70" stroke="#fff" stroke-width="1.2" opacity=".7" fill="none"/>
  <g fill="#3a4258"><ellipse cx="58" cy="86" rx="1.5" ry="1.1"/><ellipse cx="64" cy="92" rx="1.5" ry="1.1"/><ellipse cx="70" cy="97.6" rx="1.5" ry="1.1"/><ellipse cx="52" cy="82" rx="1.5" ry="1.1"/></g>
  <path d="M25 63C22 46 28 40.4 40 40.4H52Q61 40.4 60.4 63" fill="none" stroke="#243247" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M25 63C22 46 28 40.4 40 40.4H52Q61 40.4 60.4 63" fill="none" stroke="url(#se-chromeV)" stroke-width="6.6" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M26.6 60C25 48 30 43.2 40 43.2H52" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".95"/>
  <path d="M33 55.4V62M33 50.4V54" stroke="#243247" stroke-width="0"/>
  <path d="M38.6 66.6V61A8.6 3.8 0 0 1 55.8 61V66.6A8.6 3.8 0 0 1 38.6 66.6Z" fill="url(#se-chrome)" stroke="${OUT}" stroke-width=".9"/>
  <ellipse cx="47.2" cy="61" rx="8.6" ry="3.8" fill="url(#se-pedtop)" stroke="${OUT}" stroke-width=".9"/>
  <ellipse cx="47.2" cy="61" rx="5.2" ry="2.2" fill="none" stroke="#8891a5" stroke-width=".7"/>
  <path d="M47.2 61L51.4 59.6" stroke="#2b5fd9" stroke-width="1.7" stroke-linecap="round"/>
  <circle cx="22.6" cy="92" r="2.1" fill="#4fdae6" stroke="${OUT}" stroke-width=".6"/>
  </g>`;
}

export const COLLECTIBLES = {
  van: van(),
  washer: washer(),
  basket: basket(),
  iron: iron(),
};
