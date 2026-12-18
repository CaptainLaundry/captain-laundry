import { describe, expect, it } from 'vitest';
import { TOKENS, TOKEN_BY_ID, normalizeToken } from '../src/data';
import { FIGURES, pedestal, piece, pieceSVG } from '../src/figures';

/** cyrb53: a small, dependency-free string hash, enough to detect any edit to a figure. */
function hash(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

describe('player tokens', () => {
  it('offers exactly the six classic-style tokens', () => {
    expect(TOKENS.map((t) => t.id)).toEqual(['captain', 'ironing', 'van', 'washer', 'basket', 'iron']);
    expect(TOKENS.map((t) => t.name)).toEqual(['Captain Laundry', 'Ironing Girl', 'Delivery Van', 'Golden Washer', 'Laundry Basket', 'Steam Iron']);
    expect(Object.keys(TOKEN_BY_ID).sort()).toEqual(TOKENS.map((t) => t.id).sort());
  });

  it('paints a figure for every token and nothing else', () => {
    expect(Object.keys(FIGURES).sort()).toEqual(TOKENS.map((t) => t.id).sort());
    for (const t of TOKENS) expect(FIGURES[t.id].length).toBeGreaterThan(500);
  });

  it('keeps the Captain Laundry and Ironing Girl figurines exactly as they were', () => {
    expect(hash(FIGURES.captain)).toBe('14ab6b0303282b');
    expect(hash(FIGURES.ironing)).toBe('360b3929ffbe2');
  });

  it('stands every token on the same silver pedestal with the seat colour band', () => {
    for (const t of TOKENS) {
      const svg = pieceSVG(t.id, '#2b7de9', 'tok');
      expect(svg).toContain(pedestal('#2b7de9'));
      expect(svg).toContain(`href="#se-fig-${t.id}"`);
      expect(piece(t.id, '#2b7de9').startsWith(pedestal('#2b7de9'))).toBe(true);
    }
  });

  it('paints the collectibles with their signature details', () => {
    expect(FIGURES.van).toContain('se-vanGlass');
    expect(FIGURES.van).toContain('se-royal');
    expect(FIGURES.washer).toContain('se-doorGlass');
    expect(FIGURES.washer).toContain('se-goldF');
    expect(FIGURES.basket).toContain('se-wickerF');
    expect(FIGURES.basket).toContain('#17b3b3');
    expect(FIGURES.iron).toContain('se-ironShell');
    for (const id of ['van', 'basket'] as const) expect(FIGURES[id]).toContain('#1f4fc9');
  });

  it('maps tokens from older saves onto the six tokens without duplicates', () => {
    expect(normalizeToken('captain')).toBe('captain');
    expect(normalizeToken('suzy')).toBe('basket');
    expect(normalizeToken('foldfather')).toBe('van');
    expect(normalizeToken('dan')).toBe('iron');
    expect(normalizeToken('bubbles')).toBe('washer');
    expect(normalizeToken('suzy', ['basket'])).toBe('captain');
    expect(normalizeToken('nonsense', ['captain', 'ironing'])).toBe('van');
    const used: string[] = [];
    for (const old of ['suzy', 'suzy', 'foldfather', 'dan']) used.push(normalizeToken(old, used as never));
    expect(new Set(used).size).toBe(4);
  });
});
