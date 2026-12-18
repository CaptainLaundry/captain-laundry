// The Suds Empire board: one SVG in board units (1000 x 1000 plus a rim for owner tabs). Spaces are
// drawn upright so every label reads without tilting your head, the colour band faces the centre,
// and Laundromats / Commercial Laundry Plants sit on the band of each developed property.

import { use } from './art';
import { GROUPS, JAIL, PLANT_LEVEL, SPACES, SpaceDef, TokenId } from './data';
import type { Engine } from './engine';
import { piece } from './figures';
import { deckPile } from './minis';

export const BOARD = 1000;
export const CORNER = 134;
export const CELL = (BOARD - CORNER * 2) / 9;
export const BAND = 28;
export const RIM = 28;
/** Width of a token piece on the board; its height is 1.4x and its anchor is the pedestal base. */
const FIG = 46;
/** Board point where a piece's pedestal stands, plus its scale. */
export type Spot = [x: number, y: number, scale: number];

export type Side = 'bottom' | 'left' | 'top' | 'right' | 'corner';

export interface CellBox {
  x: number;
  y: number;
  w: number;
  h: number;
  side: Side;
}

export function cellBox(i: number): CellBox {
  const F = BOARD - CORNER;
  if (i === 0) return { x: F, y: F, w: CORNER, h: CORNER, side: 'corner' };
  if (i < 10) return { x: F - i * CELL, y: F, w: CELL, h: CORNER, side: 'bottom' };
  if (i === 10) return { x: 0, y: F, w: CORNER, h: CORNER, side: 'corner' };
  if (i < 20) return { x: 0, y: F - (i - 10) * CELL, w: CORNER, h: CELL, side: 'left' };
  if (i === 20) return { x: 0, y: 0, w: CORNER, h: CORNER, side: 'corner' };
  if (i < 30) return { x: CORNER + (i - 21) * CELL, y: 0, w: CELL, h: CORNER, side: 'top' };
  if (i === 30) return { x: F, y: 0, w: CORNER, h: CORNER, side: 'corner' };
  return { x: F, y: CORNER + (i - 31) * CELL, w: CORNER, h: CELL, side: 'right' };
}

/** The part of a cell not covered by the colour band. */
function textArea(b: CellBox): { x: number; y: number; w: number; h: number } {
  switch (b.side) {
    case 'bottom':
      return { x: b.x, y: b.y + BAND, w: b.w, h: b.h - BAND };
    case 'top':
      return { x: b.x, y: b.y, w: b.w, h: b.h - BAND };
    case 'left':
      return { x: b.x, y: b.y, w: b.w - BAND, h: b.h };
    case 'right':
      return { x: b.x + BAND, y: b.y, w: b.w - BAND, h: b.h };
    default:
      return b;
  }
}

function bandRect(b: CellBox): { x: number; y: number; w: number; h: number } {
  switch (b.side) {
    case 'bottom':
      return { x: b.x, y: b.y, w: b.w, h: BAND };
    case 'top':
      return { x: b.x, y: b.y + b.h - BAND, w: b.w, h: BAND };
    case 'left':
      return { x: b.x + b.w - BAND, y: b.y, w: BAND, h: b.h };
    case 'right':
      return { x: b.x, y: b.y, w: BAND, h: b.h };
    default:
      return b;
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#39;');

function labelLines(lines: string[], cx: number, top: number, size = 12.6, lh = 13.4): string {
  return lines
    .map((l, k) => `<text x="${cx}" y="${top + size + k * lh}" class="b-name" font-size="${size}" text-anchor="middle">${esc(l)}</text>`)
    .join('');
}

function spaceIcon(sp: SpaceDef, cx: number, cy: number, s: number): string {
  switch (sp.kind) {
    case 'route':
      return use('fig-van', cx - s / 2, cy - s * 0.6, s, s * 1.2);
    case 'utility':
      return sp.name.startsWith('Water')
        ? `<g transform="translate(${cx} ${cy}) scale(${s / 40})"><path d="M0 -17C7 -6 12 0 12 6A12 12 0 0 1 -12 6C-12 0 -7 -6 0 -17Z" fill="url(#se-glass)" stroke="#1a5aa0" stroke-width="2"/><path d="M-5 4a6 6 0 0 0 5 7" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`
        : `<g transform="translate(${cx} ${cy}) scale(${s / 40})"><rect x="-9" y="-4" width="18" height="18" rx="2" fill="url(#se-steel)" stroke="#33363f" stroke-width="1.6"/><rect x="-4" y="-14" width="8" height="10" fill="url(#se-steel)" stroke="#33363f" stroke-width="1.4"/><g fill="#fff" stroke="#c2cee2" stroke-width=".8"><circle cx="4" cy="-17" r="4"/><circle cx="9" cy="-20" r="3.4"/><circle cx="-2" cy="-20" r="3"/></g><circle cx="0" cy="5" r="4" fill="url(#se-red)"/></g>`;
    case 'tax':
      return sp.name.startsWith('Lint')
        ? `<g transform="translate(${cx} ${cy}) scale(${s / 40})"><rect x="-14" y="-12" width="28" height="24" rx="4" fill="#cdd2db" stroke="#4b4f5b" stroke-width="2"/><path d="M-14 -4H14M-14 4H14M-7 -12V12M0 -12V12M7 -12V12" stroke="#9aa0ac" stroke-width="1"/><g fill="#bbb7cd" stroke="#6e6888"><circle cx="-2" cy="0" r="6"/><circle cx="6" cy="3" r="5"/></g></g>`
        : `<g transform="translate(${cx} ${cy}) scale(${s / 40}) rotate(-10)"><path d="M-8 -16H6V2Q6 6 10 8L15 11Q19 15 15 18Q12 20 8 17L-4 10Q-8 8 -8 4Z" fill="url(#se-red)" stroke="#3d0a10" stroke-width="1.6" stroke-linejoin="round"/><path d="M-8 -12H6M-8 -8H6" stroke="#fff" stroke-width="2"/></g>`;
    case 'spin':
      return `<g transform="translate(${cx} ${cy}) scale(${s / 40})"><circle r="16" fill="url(#se-silver)" stroke="#0c2266" stroke-width="2"/><circle r="11" fill="url(#se-glass)" stroke="#41485b" stroke-width="1.4"/><path d="M-7 2q7-8 14 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M8 -8a11 11 0 0 1 2 6" stroke="#1f4fbf" stroke-width="2" fill="none"/></g>`;
    case 'chest':
      return `<g transform="translate(${cx} ${cy}) scale(${s / 40})"><path d="M-16 -6H16L13 15H-13Z" fill="url(#se-wicker)" stroke="#3a220e" stroke-width="1.8" stroke-linejoin="round"/><path d="M-15 1H15M-14 8H14" stroke="#64401c" stroke-width="1.2"/><rect x="-12" y="-14" width="24" height="8" rx="3" fill="#fff" stroke="#97a8c6" stroke-width="1.4"/><rect x="-9" y="-19" width="18" height="6" rx="2.5" fill="#8fd3f4" stroke="#2b7ea6" stroke-width="1.2"/></g>`;
    default:
      return '';
  }
}

function priceText(sp: SpaceDef, cx: number, y: number): string {
  if (sp.price) return `<text x="${cx}" y="${y}" class="b-price" text-anchor="middle">$${sp.price}</text>`;
  if (sp.kind === 'tax') return `<text x="${cx}" y="${y}" class="b-price" text-anchor="middle">PAY $${sp.tax}</text>`;
  return '';
}

function drawCell(sp: SpaceDef): string {
  const b = cellBox(sp.i);
  const t = textArea(b);
  const cx = t.x + t.w / 2;
  let out = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" class="b-cell"/>`;
  if (sp.kind === 'property') {
    const br = bandRect(b);
    const g = GROUPS[sp.group!];
    out += `<rect x="${br.x}" y="${br.y}" width="${br.w}" height="${br.h}" fill="${g.color}" stroke="#1d2233" stroke-width="1.2"/>`;
    out += `<rect x="${br.x + 1.5}" y="${br.y + 1.5}" width="${br.w - 3}" height="${Math.min(6, br.h - 3)}" fill="#fff" opacity=".22"/>`;
    const top = b.side === 'left' || b.side === 'right' ? t.y + 6 : t.y + 9;
    out += labelLines(sp.lines, cx, top);
    out += priceText(sp, cx, t.y + t.h - (b.side === 'left' || b.side === 'right' ? 8 : 11));
  } else {
    const horizontal = b.side === 'left' || b.side === 'right';
    const area = horizontal ? { x: b.x, y: b.y, w: b.w, h: b.h } : { x: b.x, y: b.y, w: b.w, h: b.h };
    const acx = area.x + area.w / 2;
    if (horizontal) {
      // Landscape cell: icon on the inner side, label on the outer side.
      const iconX = b.side === 'left' ? area.x + area.w - 26 : area.x + 26;
      const textX = b.side === 'left' ? area.x + (area.w - 44) / 2 : area.x + 44 + (area.w - 44) / 2;
      out += spaceIcon(sp, iconX, area.y + area.h / 2, 38);
      const n = sp.lines.length;
      const hasPrice = !!(sp.price || sp.tax);
      const block = n * 13.4 + (hasPrice ? 16 : 0);
      const top = area.y + (area.h - block) / 2 - 1;
      out += labelLines(sp.lines, textX, top);
      if (hasPrice) out += priceText(sp, textX, top + n * 13.4 + 15);
    } else {
      out += labelLines(sp.lines, acx, area.y + 9);
      const lines = sp.lines.length;
      const iconTop = area.y + 12 + lines * 13.4;
      const iconBottom = area.y + area.h - (sp.price || sp.tax ? 24 : 8);
      const s = Math.min(46, iconBottom - iconTop);
      out += spaceIcon(sp, acx, (iconTop + iconBottom) / 2, s);
      out += priceText(sp, acx, area.y + area.h - 11);
    }
  }
  return `<g class="b-space" data-i="${sp.i}">${out}<rect class="b-hit" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/></g>`;
}

function drawCorners(): string {
  const F = BOARD - CORNER;
  const C = CORNER;
  // GO / Wash Day
  const go = `<g class="b-space" data-i="0"><rect x="${F}" y="${F}" width="${C}" height="${C}" class="b-cell"/>
    <text x="${F + C / 2}" y="${F + 20}" class="b-corner-sub" text-anchor="middle">COLLECT $200</text>
    <text x="${F + C / 2}" y="${F + 33}" class="b-corner-sub" text-anchor="middle">AS YOU PASS</text>
    <text x="${F + C / 2}" y="${F + 77}" class="b-go" text-anchor="middle">GO</text>
    <text x="${F + C / 2}" y="${F + 94}" class="b-corner-sub strong" text-anchor="middle">WASH DAY</text>
    <path d="M${F + 108} ${F + 120}H${F + 26}M${F + 40} ${F + 111}L${F + 26} ${F + 120}L${F + 40} ${F + 129}" stroke="#d6232a" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect class="b-hit" x="${F}" y="${F}" width="${C}" height="${C}"/></g>`;
  // Lint Trap / Just Folding (bottom-left)
  const jx = 0;
  const jy = F;
  const cell = 92;
  const jail = `<g class="b-space" data-i="10"><rect x="${jx}" y="${jy}" width="${C}" height="${C}" class="b-cell"/>
    <rect x="${jx + C - cell}" y="${jy}" width="${cell}" height="${cell}" fill="#f7941d" stroke="#1d2233" stroke-width="1.4"/>
    <rect x="${jx + C - cell + 8}" y="${jy + 8}" width="${cell - 16}" height="${cell - 16}" rx="4" fill="#cdd2db" stroke="#4b4f5b" stroke-width="1.4"/>
    <g fill="#bbb7cd" stroke="#6e6888" stroke-width="1"><circle cx="${jx + C - cell / 2 - 8}" cy="${jy + cell / 2 + 10}" r="9"/><circle cx="${jx + C - cell / 2 + 6}" cy="${jy + cell / 2 + 14}" r="11"/></g>
    <path d="${[0, 1, 2, 3, 4].map((k) => `M${jx + C - cell + 18 + k * 14} ${jy + 8}V${jy + cell - 8}`).join('')}" stroke="#2a3c4f" stroke-width="3.4"/>
    <rect x="${jx + C - cell + 10}" y="${jy + 14}" width="${cell - 20}" height="17" rx="3" fill="#fff" stroke="#1d2233" stroke-width="1"/>
    <text x="${jx + C - cell / 2}" y="${jy + 27}" class="b-name" font-size="12.6" text-anchor="middle">LINT TRAP</text>
    <text x="${jx + 20}" y="${jy + 64}" class="b-corner-sub strong" text-anchor="middle" transform="rotate(-90 ${jx + 20} ${jy + 64})">JUST</text>
    <text x="${jx + 67}" y="${jy + C - 14}" class="b-corner-sub strong" text-anchor="middle">FOLDING</text>
    <rect class="b-hit" x="${jx}" y="${jy}" width="${C}" height="${C}"/></g>`;
  // Free Folding (top-left)
  const free = `<g class="b-space" data-i="20"><rect x="0" y="0" width="${C}" height="${C}" class="b-cell"/>
    <text x="${C / 2}" y="28" class="b-corner-title" text-anchor="middle">FREE</text>
    <g transform="translate(${C / 2} 70)"><rect x="-34" y="10" width="68" height="14" rx="5" fill="#fff" stroke="#97a8c6" stroke-width="1.6"/><rect x="-30" y="-4" width="60" height="14" rx="5" fill="#e85fa6" stroke="#8e1f5c" stroke-width="1.6"/><rect x="-34" y="-18" width="68" height="14" rx="5" fill="#8fd3f4" stroke="#2b7ea6" stroke-width="1.6"/><rect x="-26" y="-32" width="52" height="14" rx="5" fill="#fcd116" stroke="#8c6f00" stroke-width="1.6"/></g>
    <text x="${C / 2}" y="${C - 14}" class="b-corner-title" text-anchor="middle">FOLDING</text>
    <rect class="b-hit" x="0" y="0" width="${C}" height="${C}"/></g>`;
  // Go To Lint Trap (top-right)
  const gtj = `<g class="b-space" data-i="30"><rect x="${F}" y="0" width="${C}" height="${C}" class="b-cell"/>
    <text x="${F + C / 2}" y="28" class="b-corner-title" text-anchor="middle">GO TO</text>
    <g transform="translate(${F + C / 2} 68)"><path d="M0 -28L24 -18V2Q24 20 0 30Q-24 20 -24 2V-18Z" fill="url(#se-navy)" stroke="#0b1438" stroke-width="2"/><path d="M0 -21L17 -14V1Q17 14 0 22Q-17 14 -17 1V-14Z" fill="none" stroke="url(#se-gold)" stroke-width="2.4"/><path d="M0 -10l3.4 7h7.6l-6 4.6 2.3 7.4L0 4.6-7.3 9l2.3-7.4-6-4.6h7.6z" fill="url(#se-gold)"/></g>
    <text x="${F + C / 2}" y="${C - 14}" class="b-corner-title" text-anchor="middle">LINT TRAP</text>
    <rect class="b-hit" x="${F}" y="0" width="${C}" height="${C}"/></g>`;
  return go + jail + free + gtj;
}

function drawCenter(): string {
  const a = CORNER;
  const w = BOARD - CORNER * 2;
  const bubbles = [
    [180, 170, 16], [820, 180, 12], [205, 520, 9], [800, 470, 18], [470, 830, 10], [610, 180, 8], [300, 610, 7], [720, 820, 9], [160, 830, 12], [850, 640, 8], [380, 160, 6],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#se-bub)" stroke="#d6f1ff" stroke-width="1.2" opacity=".9"/>`)
    .join('');
  return `<rect x="${a}" y="${a}" width="${w}" height="${w}" fill="url(#se-felt)"/>
  <g opacity=".14" fill="none" stroke="#fff" stroke-width="18"><circle cx="500" cy="540" r="250"/><circle cx="500" cy="540" r="170"/></g>
  ${bubbles}
  <text x="500" y="214" text-anchor="middle" class="c-kicker">CAPTAIN LAUNDRY:</text>
  <text x="500" y="290" text-anchor="middle" class="c-logo">SUDS EMPIRE</text>
  <g class="c-hero">
    <ellipse cx="200" cy="297" rx="54" ry="10" fill="url(#se-shadow)"/>
    ${use('fig-captain', 132, 140, 136, 163.2)}
    <ellipse cx="796" cy="297" rx="54" ry="10" fill="url(#se-shadow)"/>
    ${use('fig-ironing', 728, 140, 136, 163.2)}
  </g>
  <g transform="translate(170 716) rotate(-9)" class="c-deck" data-deck="spin">${deckPile('spin')}</g>
  <g transform="translate(676 702) rotate(8)" class="c-deck" data-deck="chest">${deckPile('chest')}</g>
  <g class="c-deco">${use('laundromat', 346, 708, 132, 132)}${use('plant', 500, 696, 164, 139.7)}</g>`;
}

export class BoardView {
  svg: SVGSVGElement;
  private dyn: SVGGElement;
  private tokens: SVGGElement;
  private topLabels: SVGGElement;
  private labelHTML = new Map<number, string>();
  private tokenEls = new Map<number, SVGGElement>();
  onSpace: (i: number) => void = () => {};

  constructor(host: HTMLElement) {
    const spaces = SPACES.filter((s) => ![0, 10, 20, 30].includes(s.i)).map(drawCell).join('');
    host.innerHTML = `<svg class="board-svg" viewBox="${-RIM} ${-RIM} ${BOARD + RIM * 2} ${BOARD + RIM * 2}" xmlns="http://www.w3.org/2000/svg" text-rendering="geometricPrecision" shape-rendering="geometricPrecision">
      <rect x="${-RIM}" y="${-RIM}" width="${BOARD + RIM * 2}" height="${BOARD + RIM * 2}" rx="18" class="b-rim"/>
      <rect x="-3" y="-3" width="${BOARD + 6}" height="${BOARD + 6}" fill="#1d2233"/>
      ${drawCenter()}
      <g class="b-spaces">${spaces}${drawCorners()}</g>
      <rect x="${CORNER}" y="${CORNER}" width="${BOARD - CORNER * 2}" height="${BOARD - CORNER * 2}" fill="none" stroke="#1d2233" stroke-width="2.4"/>
      <g class="b-dyn"></g>
      <g class="b-tokens"></g>
      <g class="b-toplabels"></g>
    </svg>`;
    this.svg = host.querySelector('svg')!;
    this.dyn = this.svg.querySelector('.b-dyn')!;
    this.tokens = this.svg.querySelector('.b-tokens')!;
    this.topLabels = this.svg.querySelector('.b-toplabels')!;
    for (const el of this.svg.querySelectorAll<SVGGElement>('.b-space')) {
      const i = Number(el.dataset.i);
      const sel = i === JAIL ? '.b-corner-sub' : '.b-name, .b-price, .b-go, .b-corner-sub, .b-corner-title';
      const texts = [...el.querySelectorAll(sel)].map((t) => t.outerHTML).join('');
      this.labelHTML.set(i, texts);
    }
    this.svg.addEventListener('click', (e) => {
      const el = (e.target as Element).closest('.b-space') as SVGGElement | null;
      if (el) this.onSpace(Number(el.dataset.i));
    });
  }

  /** Owner tabs, buildings, mortgage stamps and highlights. */
  update(g: Engine, highlight: number[] = []) {
    let out = '';
    for (const sp of SPACES) {
      const st = g.s.props[sp.i];
      if (!st) continue;
      const b = cellBox(sp.i);
      if (st.owner >= 0) {
        const p = g.s.players[st.owner];
        out += ownerTab(b, p.color, p.token);
      }
      if (st.mortgaged) out += mortgageStamp(b);
      if (st.level > 0) out += buildings(b, st.level);
    }
    for (const i of highlight) {
      const b = cellBox(i);
      out += `<rect x="${b.x + 2}" y="${b.y + 2}" width="${b.w - 4}" height="${b.h - 4}" class="b-highlight"/>`;
    }
    this.dyn.innerHTML = out;
  }

  /**
   * Where the k-th of n pieces sharing a space stands. Pieces stand towards the edge away from the
   * space name so labels stay readable, and shrink a little when a space gets crowded.
   */
  tokenSpot(i: number, k: number, n: number, inJail = false): Spot {
    const b = cellBox(i);
    const row = (cx: number, base: number, s: number, gap: number): Spot => [cx + (k - (n - 1) / 2) * gap, base, s];
    if (i === 0) {
      const s = n <= 2 ? 0.9 : 0.78;
      return row(b.x + CORNER / 2, b.y + CORNER - 7, s, n <= 1 ? 0 : Math.min(FIG * s * 0.9, (CORNER - FIG * s - 8) / (n - 1)));
    }
    if (i === JAIL) {
      if (inJail) {
        const cx = b.x + CORNER - 46;
        const s = n <= 2 ? 0.72 : 0.62;
        const spots: [number, number][] =
          n <= 1 ? [[0, 84]] : n === 2 ? [[-18, 84], [18, 84]] : n === 3 ? [[-18, 62], [18, 62], [0, 86]] : [[-19, 60], [19, 60], [-19, 86], [19, 86]];
        const [dx, y] = spots[k % spots.length];
        return [cx + dx, b.y + y, s];
      }
      const spots: [number, number][] = [[22, 128], [62, 128], [102, 128], [22, 88]];
      const [x, y] = spots[k % 4];
      return [b.x + x, b.y + y, 0.74];
    }
    if (b.side === 'corner') {
      const s = n <= 2 ? 0.9 : 0.74;
      return row(b.x + CORNER / 2, b.y + CORNER - 26, s, Math.min(FIG * s * 0.9, (CORNER - FIG * s - 8) / Math.max(1, n - 1)));
    }
    const t = textArea(b);
    const cx = t.x + t.w / 2;
    if (b.side === 'left' || b.side === 'right') {
      const s = [0.86, 0.82, 0.72, 0.62][Math.min(n, 4) - 1];
      return row(cx, t.y + t.h - 4, s, FIG * s * 0.8);
    }
    const base = t.y + t.h - 6;
    if (n === 1) return [cx, base, 1];
    if (n === 2) return [cx + (k ? 17 : -17), base, 0.88];
    const back = base - 8;
    const front = base + 3;
    if (n === 3) return k < 2 ? [cx + (k ? 18 : -18), back, 0.72] : [cx, front, 0.72];
    return [cx + (k % 2 ? 19 : -19), k < 2 ? back : front, 0.7];
  }

  ensureTokens(g: Engine) {
    for (const p of g.s.players) {
      let el = this.tokenEls.get(p.id);
      if (!el) {
        el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        el.setAttribute('class', 'b-token');
        el.innerHTML = `<g class="b-token-inner"><ellipse class="b-token-glow" cx="0" cy="${FIG * 0.04}" rx="${FIG * 0.6}" ry="${FIG * 0.17}" fill="${p.color}"/><ellipse class="b-token-ring" cx="0" cy="${FIG * 0.03}" rx="${FIG * 0.58}" ry="${FIG * 0.17}"/><svg x="${-FIG / 2}" y="${-FIG * 1.24}" width="${FIG}" height="${FIG * 1.4}" viewBox="0 0 100 140" overflow="visible">${piece(p.token, p.color)}</svg></g>`;
        this.tokens.appendChild(el);
        this.tokenEls.set(p.id, el);
      }
      el.style.display = p.bankrupt ? 'none' : '';
    }
  }

  setToken(pid: number, x: number, y: number, lift = 0, active = false, scale = 1) {
    const el = this.tokenEls.get(pid);
    if (!el) return;
    el.setAttribute('transform', `translate(${x.toFixed(2)} ${(y - lift).toFixed(2)})`);
    el.dataset.y = String(y);
    el.classList.toggle('active', active);
    const inner = el.firstElementChild as SVGGElement;
    const s = scale * (1 + lift / 120);
    inner.setAttribute('transform', `scale(${s.toFixed(3)})`);
  }

  /** Repeat the names of these spaces above the pieces so a figurine never hides what it stands on. */
  liftLabels(spaces: Iterable<number>) {
    const ids = [...new Set(spaces)].sort((a, b) => a - b);
    const key = ids.join(',');
    if (this.topLabels.dataset.key === key) return;
    this.topLabels.dataset.key = key;
    this.topLabels.innerHTML = ids.map((i) => this.labelHTML.get(i) ?? '').join('');
  }

  /** Paint pieces back to front so nearer figurines overlap the ones behind; `top` (moving) goes last. */
  sortDepth(top = -1) {
    const els = [...this.tokenEls.entries()].sort(([a, ea], [b, eb]) => {
      if (a === top) return 1;
      if (b === top) return -1;
      return Number(ea.dataset.y ?? 0) - Number(eb.dataset.y ?? 0);
    });
    for (const [, el] of els) this.tokens.appendChild(el);
  }

  raise(pid: number) {
    const el = this.tokenEls.get(pid);
    if (el) this.tokens.appendChild(el);
  }

  pulse(i: number, kind: 'build' | 'buy' | 'rent' = 'build') {
    const b = cellBox(i);
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', String(b.x));
    r.setAttribute('y', String(b.y));
    r.setAttribute('width', String(b.w));
    r.setAttribute('height', String(b.h));
    r.setAttribute('class', `b-pulse ${kind}`);
    this.svg.insertBefore(r, this.tokens);
    setTimeout(() => r.remove(), 1100);
  }

  /** Client-space rect for a board point (used to position floating labels). */
  toClient(x: number, y: number): [number, number] {
    const m = this.svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = this.svg.createSVGPoint();
    p.x = x;
    p.y = y;
    const q = p.matrixTransform(m);
    return [q.x, q.y];
  }
}

function ownerTab(b: CellBox, color: string, token: TokenId): string {
  const pad = 6;
  let x = 0;
  let y = 0;
  let w = 0;
  let h = 0;
  switch (b.side) {
    case 'bottom':
      [x, y, w, h] = [b.x + pad, BOARD + 4, b.w - pad * 2, RIM - 8];
      break;
    case 'top':
      [x, y, w, h] = [b.x + pad, -RIM + 4, b.w - pad * 2, RIM - 8];
      break;
    case 'left':
      [x, y, w, h] = [-RIM + 4, b.y + pad, RIM - 8, b.h - pad * 2];
      break;
    case 'right':
      [x, y, w, h] = [BOARD + 4, b.y + pad, RIM - 8, b.h - pad * 2];
      break;
    default:
      return '';
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const fh = 25;
  const fw = (fh * 100) / 120;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${color}" stroke="#fff" stroke-width="1.6"/>
  <rect x="${x + 1.5}" y="${y + 1.5}" width="${w - 3}" height="${Math.min(h, w) * 0.4}" rx="${Math.min(w, h) * 0.2}" fill="#fff" opacity=".25"/>
  <g class="b-owner-fig">${use(`fig-${token}`, cx - fw / 2, cy - fh * 0.56, fw, fh)}</g>`;
}

function mortgageStamp(b: CellBox): string {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const rot = b.side === 'left' || b.side === 'right' ? -18 : -60;
  return `<rect x="${b.x + 1}" y="${b.y + 1}" width="${b.w - 2}" height="${b.h - 2}" fill="#1d2233" opacity=".38"/>
  <g transform="translate(${cx} ${cy}) rotate(${rot})"><rect x="-46" y="-11" width="92" height="22" rx="4" fill="#fff" stroke="#d6232a" stroke-width="2.4"/><text x="0" y="6.4" text-anchor="middle" class="b-stamp">MORTGAGED</text></g>`;
}

function buildings(b: CellBox, level: number): string {
  const br = bandRect(b);
  if (level === PLANT_LEVEL) {
    const horizontal = br.w > br.h;
    const w = horizontal ? 40 : 27;
    const h = (w * 46) / 54;
    return `<g class="b-bld">${use('plant', br.x + (br.w - w) / 2, br.y + (br.h - h) / 2 - (horizontal ? 1 : 0), w, h)}</g>`;
  }
  const s = 19;
  const gap = 1.2;
  const total = level * s + (level - 1) * gap;
  let out = '';
  for (let k = 0; k < level; k++) {
    if (br.w > br.h) out += use('laundromat', br.x + (br.w - total) / 2 + k * (s + gap), br.y + (br.h - s) / 2, s, s);
    else out += use('laundromat', br.x + (br.w - s) / 2, br.y + (br.h - total) / 2 + k * (s + gap), s, s);
  }
  return `<g class="b-bld">${out}</g>`;
}
