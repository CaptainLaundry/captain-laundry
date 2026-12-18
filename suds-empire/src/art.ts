// Vector art for Suds Empire. Every token, building and card illustration is an SVG <symbol> in a
// single hidden sprite sheet, so it renders razor-sharp at any size and devicePixelRatio. The
// character colours follow DESIGN.md (the quest ramps `R`, plus HAIR for the redheads).

import type { CardDef, TokenId } from './data';
import { FIGURES, FIG_VIEWBOX, pieceSVG } from './figures';
import { MINIS, MINI_VIEWBOX, deckFace } from './minis';
import { GRADIENTS, INK } from './paint';

const VIEWBOX: Record<string, string> = {
  ...MINI_VIEWBOX,
  ...Object.fromEntries(Object.keys(FIGURES).map((id) => [`fig-${id}`, FIG_VIEWBOX])),
};

let installed = false;

/** Inject the sprite sheet once; every later `use()` references its symbols. */
export function installArt() {
  if (installed) return;
  installed = true;
  const sym = (id: string, body: string) => `<symbol id="se-${id}" viewBox="${VIEWBOX[id] ?? '0 0 100 100'}" overflow="visible">${body}</symbol>`;
  const symbols = [
    ...Object.entries(MINIS).map(([id, body]) => sym(id, body)),
    ...Object.entries(FIGURES).map(([id, body]) => sym(`fig-${id}`, body)),
  ].join('');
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

/** A token piece (figurine on its seat-coloured pedestal) as a standalone SVG. */
export function tokenBadge(t: TokenId, color: string, cls = 'tok'): string {
  return pieceSVG(t, color, cls);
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
  const deckBg = card.deck === 'spin' ? 'url(#se-artSpin)' : 'url(#se-artChest)';
  const inner = (() => {
    switch (card.art) {
      case 'go':
        return `<path d="M30 60H86L76 48M86 60L76 72" fill="none" stroke="#d6232a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><text x="60" y="38" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="22" fill="#d6232a">GO</text>`;
      case 'van':
        return use('fig-van', 22, 0, 76, 91);
      case 'cash':
        return `<g transform="rotate(-8 60 50)"><rect x="22" y="30" width="62" height="34" rx="4" fill="url(#se-cash)" stroke="#1f5c28" stroke-width="2"/><circle cx="53" cy="47" r="10" fill="#e9f7e4" stroke="#1f5c28" stroke-width="1.5"/><text x="53" y="52.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="15" fill="#1f5c28">$</text></g><g><ellipse cx="88" cy="70" rx="13" ry="5" fill="#a87508"/><ellipse cx="88" cy="66" rx="13" ry="5" fill="url(#se-gold)" stroke="#a87508"/><ellipse cx="88" cy="61" rx="13" ry="5" fill="url(#se-gold)" stroke="#a87508"/></g>`;
      case 'rescue':
        return `<path d="M60 6L69 32H96L74 48L82 76L60 60L38 76L46 48L24 32H51Z" fill="url(#se-gold)" stroke="#a87508" stroke-width="2"/>${use('fig-captain', 38, 14, 44, 53)}`;
      case 'jail':
        return `<rect x="26" y="14" width="68" height="62" rx="8" fill="#868c99" stroke="#33363f" stroke-width="2.5"/><rect x="32" y="20" width="56" height="50" rx="4" fill="#cdd2db"/><path d="M38 20V70M46 20V70M54 20V70M62 20V70M70 20V70M78 20V70M32 28H88M32 36H88M32 44H88M32 52H88M32 60H88" stroke="#9aa0ac" stroke-width="1"/><g fill="#bbb7cd" stroke="#6e6888" stroke-width="1"><circle cx="50" cy="42" r="9"/><circle cx="62" cy="48" r="11"/><circle cx="72" cy="40" r="7"/></g><path d="M40 14V76M60 14V76M80 14V76" stroke="#33363f" stroke-width="4"/>`;
      case 'repair':
        return `${use('fig-washer', 14, 2, 70, 84)}<g transform="rotate(35 84 44)"><rect x="80" y="22" width="9" height="50" rx="3" fill="url(#se-steel)" stroke="#33363f" stroke-width="1.5"/><path d="M76 22a10 10 0 1 1 17 0l-4 3h-9z" fill="url(#se-steel)" stroke="#33363f" stroke-width="1.5"/></g>`;
      case 'washer':
        return use('fig-washer', 22, 0, 76, 91);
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
  <ellipse cx="60" cy="82" rx="44" ry="6" fill="url(#se-shadow)" opacity=".7"/>
  <g opacity=".6"><circle cx="12" cy="14" r="5" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="108" cy="78" r="7" fill="url(#se-bub)" stroke="#9fdcff"/><circle cx="104" cy="12" r="3.5" fill="url(#se-bub)" stroke="#9fdcff"/></g>
  <g filter="url(#se-drop)">${inner}</g>
  <rect x="0" y="0" width="120" height="90" rx="10" fill="url(#se-sheen)"/></svg>`;
}

/** The top card of a deck, scaled to w x h (used for the card modal header). */
export function deckBack(deck: 'spin' | 'chest', w: number, h: number): string {
  return `<g transform="scale(${w / 150} ${h / 96})">${deckFace(deck)}</g>`;
}
