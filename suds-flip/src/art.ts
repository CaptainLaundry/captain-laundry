// Vector art for Suds Flip. The heroes are the approved Suds Empire figurines (DESIGN.md): the same
// <symbol> bodies and gradient ramps, so Captain Laundry and the red-haired Ironing Girl look exactly
// as they do on the Suds Empire board. On top of that sit swappable mouth overlays for the reactive
// expressions, and the disc emblems are head-and-shoulders crops of the same figures.

import { FIGURES, pedestal } from '../../suds-empire/src/figures';
import { GRADIENTS, INK } from '../../suds-empire/src/paint';
import { CAPTAIN, type Player } from './engine';

export type Mood = 'idle' | 'grin' | 'shock' | 'sad' | 'think';

export const FIG_ID: Record<Player, 'captain' | 'ironing'> = { 1: 'captain', 2: 'ironing' };
/** Seat colours, from DESIGN.md: Captain's royal blue and Ironing Girl's HUD coral. */
export const SEAT: Record<Player, string> = { 1: '#2b5fd9', 2: '#ff7a64' };

// The lower half of each face, below the eyes: the region a mood overlay repaints.
const CLIPS = `
<clipPath id="sf-capLow"><rect x="20" y="42.05" width="60" height="20"/></clipPath>
<clipPath id="sf-ironLow"><rect x="20" y="43.6" width="60" height="20"/></clipPath>`;

const CAP_FACE = `<circle cx="50" cy="34" r="21" fill="url(#se-yellow)" stroke="#7a4e00" stroke-width="1.4"/>
<ellipse cx="34" cy="44" rx="3.4" ry="2" fill="#ff9a3c" opacity=".35"/><ellipse cx="66" cy="44" rx="3.4" ry="2" fill="#ff9a3c" opacity=".35"/>`;

const IRON_FACE = `<ellipse cx="50" cy="36" rx="15.6" ry="17.2" fill="url(#se-skin)" stroke="#91502b" stroke-width="1.2"/>
<path d="M34 30C29.6 40 30.6 50 35.4 56.4C36 48 36.8 40 38.4 33ZM66.4 30C70.8 40 69.8 50 65 56.4C64.4 48 63.6 40 62 33Z" fill="url(#se-hairR)" stroke="#4f0f09" stroke-width="1.1" stroke-linejoin="round"/>
<ellipse cx="40" cy="44.2" rx="3" ry="1.8" fill="#ff8f7a" opacity=".6"/><ellipse cx="60" cy="44.2" rx="3" ry="1.8" fill="#ff8f7a" opacity=".6"/>`;

const MOUTHS: Record<Player, Record<Exclude<Mood, 'idle'>, string>> = {
  1: {
    grin: `<path d="M37.2 43.4Q50 45.6 62.8 43.4Q61.4 56.6 50 56.6Q38.6 56.6 37.2 43.4Z" fill="#6a1424" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M38.6 44.4Q50 46.4 61.4 44.4L61 47Q50 48.8 39 47Z" fill="#fff"/>
      <path d="M43 53.6Q50 50 57 53.6Q53.6 56 50 56Q46.4 56 43 53.6Z" fill="#ff6f7d"/>`,
    shock: `<ellipse cx="50" cy="49" rx="4.6" ry="5.4" fill="#5a1420" stroke="${INK}" stroke-width="2"/><ellipse cx="50" cy="51.4" rx="2.6" ry="1.8" fill="#ff6f7d"/>`,
    sad: `<path d="M40.6 51.4Q50 43.4 59.4 51.4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
    think: `<path d="M43.4 48.2Q50 46.6 56.6 47.4" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`,
  },
  2: {
    grin: `<path d="M44.4 45.2Q50 46.6 55.6 45.2Q54.8 52.4 50 52.4Q45.2 52.4 44.4 45.2Z" fill="#7a1f2b" stroke="#9a2f2a" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M45 45.6Q50 46.8 55 45.6L54.8 47.2Q50 48.2 45.2 47.2Z" fill="#fff"/>
      <path d="M46.6 50.8Q50 49 53.4 50.8Q51.8 52 50 52Q48.2 52 46.6 50.8Z" fill="#ff7f8a"/>`,
    shock: `<ellipse cx="50" cy="48" rx="2.5" ry="3.1" fill="#6a1a24" stroke="#9a2f2a" stroke-width="1"/>`,
    sad: `<path d="M46 49.2Q50 45.8 54 49.2" fill="none" stroke="#9a2f2a" stroke-width="1.4" stroke-linecap="round"/>`,
    think: `<path d="M46.8 47.6Q50 46.8 53.6 47" fill="none" stroke="#9a2f2a" stroke-width="1.3" stroke-linecap="round"/>`,
  },
};

/** The overlay markup for a mood (empty for the figure's own smile). */
export function moodSVG(p: Player, mood: Mood): string {
  if (mood === 'idle') return '';
  const face = p === CAPTAIN ? CAP_FACE : IRON_FACE;
  const clip = p === CAPTAIN ? 'sf-capLow' : 'sf-ironLow';
  return `<g clip-path="url(#${clip})">${face}</g>${MOUTHS[p][mood]}`;
}

let installed = false;

/** Inject the shared gradients and the two hero symbols once. */
export function installArt() {
  if (installed) return;
  installed = true;
  const sym = (id: string) => `<symbol id="sf-fig-${id}" viewBox="0 0 100 120" overflow="visible">${FIGURES[id as 'captain']}</symbol>`;
  const div = document.createElement('div');
  div.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${GRADIENTS}${CLIPS}</defs>${sym('captain')}${sym('ironing')}</svg>`;
  document.body.prepend(div.firstElementChild!);
  const root = document.documentElement.style;
  root.setProperty('--emblem-cap', `url("${emblemURL(CAPTAIN)}")`);
  root.setProperty('--emblem-iron', `url("${emblemURL(2)}")`);
}

/**
 * A full-body portrait on its seat-coloured pedestal, with a `.mood` group for expressions.
 * viewBox covers the figure (0-120) and the pedestal below it (to 140).
 */
export function portraitSVG(p: Player, cls = 'fig'): string {
  return `<svg class="${cls}" viewBox="0 -2 100 142" aria-hidden="true">${pedestal(SEAT[p])}<use href="#sf-fig-${FIG_ID[p]}" x="0" y="0" width="100" height="120"/><g class="mood"></g></svg>`;
}

/** Just the figure (no pedestal), for compact cards and the title. */
export function figureSVG(p: Player, cls = 'fig'): string {
  return `<svg class="${cls}" viewBox="0 0 100 120" aria-hidden="true"><use href="#sf-fig-${FIG_ID[p]}" x="0" y="0" width="100" height="120"/><g class="mood"></g></svg>`;
}

export function setMood(svg: Element | null | undefined, p: Player, mood: Mood) {
  const g = svg?.querySelector('.mood');
  if (g) g.innerHTML = moodSVG(p, mood);
}

/** The emblem printed on each side of a disc: a round head-and-shoulders crop of the hero figure. */
export function emblemSVG(p: Player): string {
  const [cx, cy, r] = p === CAPTAIN ? [50, 33, 29] : [50, 37, 28];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx - r} ${cy - r} ${r * 2} ${r * 2}"><defs>${GRADIENTS}<clipPath id="c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs><g clip-path="url(#c)">${FIGURES[FIG_ID[p]]}</g></svg>`;
}

export function emblemURL(p: Player): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(emblemSVG(p))}`;
}
