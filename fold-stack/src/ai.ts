// A small placement-search autoplayer (?auto) used for demos and for soak-testing levels.
import { PieceId, SHAPES } from './pieces';

export type Grid = (unknown | null)[][];

export function fits(grid: Grid, t: PieceId, rot: number, x: number, y: number): boolean {
  for (const [cx, cy] of SHAPES[t][rot]) {
    const gx = x + cx,
      gy = y + cy;
    if (gx < 0 || gx >= grid[0].length || gy >= grid.length) return false;
    if (gy >= 0 && grid[gy][gx]) return false;
  }
  return true;
}

export function bestMove(grid: Grid, t: PieceId): { rot: number; x: number } {
  const cols = grid[0].length,
    rows = grid.length;
  let best = { rot: 0, x: 3 },
    bestScore = -Infinity;
  for (let rot = 0; rot < (t === 'towel' ? 1 : 4); rot++)
    for (let x = -2; x < cols; x++) {
      if (!fits(grid, t, rot, x, 0)) continue;
      let y = 0;
      while (fits(grid, t, rot, x, y + 1)) y++;
      const g = grid.map((r) => r.map((c) => !!c));
      for (const [cx, cy] of SHAPES[t][rot]) if (y + cy >= 0) g[y + cy][x + cx] = true;
      let lines = 0;
      for (let r = rows - 1; r >= 0; r--)
        if (g[r].every(Boolean)) {
          g.splice(r, 1);
          lines++;
        }
      while (g.length < rows) g.unshift(new Array(cols).fill(false));
      const heights: number[] = [];
      let holes = 0;
      for (let c = 0; c < cols; c++) {
        let h = 0;
        let seen = false;
        for (let r = 0; r < rows; r++) {
          if (g[r][c]) {
            if (!seen) h = rows - r;
            seen = true;
          } else if (seen) holes++;
        }
        heights.push(h);
      }
      const agg = heights.reduce((a, b) => a + b, 0);
      let bump = 0;
      for (let c = 0; c < cols - 1; c++) bump += Math.abs(heights[c] - heights[c + 1]);
      const score = -0.51 * agg + 0.76 * lines - 0.36 * holes - 0.18 * bump;
      if (score > bestScore) {
        bestScore = score;
        best = { rot, x };
      }
    }
  return best;
}
