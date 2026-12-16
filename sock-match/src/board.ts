// Sock Match board rules: matching, specials, gravity and move search. No drawing here.

export const N = 8;
export type Sp = 'none' | 'row' | 'col' | 'bomb' | 'color';

export interface Piece {
  id: number;
  kind: number;
  sp: Sp;
  lone: boolean;
  /** Visual position in cell units (column, row); tweens toward the grid slot. */
  px: number;
  py: number;
  vy: number;
  /** Clear animation timer; the piece is removed when it runs out. */
  dying: number;
}

export type Grid = (Piece | null)[][];
export type Cell = [number, number];

export interface Group {
  kind: number;
  cells: Cell[];
  maxLen: number;
  horiz: boolean;
  vert: boolean;
  /** Direction of the longest run. */
  dir: 'h' | 'v';
}

let nextId = 1;
export function piece(kind: number, c: number, r: number, sp: Sp = 'none', lone = false): Piece {
  return { id: nextId++, kind, sp, lone, px: c, py: r, vy: 0, dying: 0 };
}

const matchable = (p: Piece | null): p is Piece => !!p && !p.lone && p.sp !== 'color' && !p.dying;

export function findGroups(g: Grid): Group[] {
  type Run = { cells: Cell[]; kind: number; dir: 'h' | 'v' };
  const runs: Run[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; ) {
      const p = g[r][c];
      let e = c + 1;
      if (matchable(p)) while (e < N && matchable(g[r][e]) && g[r][e]!.kind === p.kind) e++;
      if (matchable(p) && e - c >= 3) runs.push({ kind: p.kind, dir: 'h', cells: Array.from({ length: e - c }, (_, i) => [r, c + i] as Cell) });
      c = e;
    }
  for (let c = 0; c < N; c++)
    for (let r = 0; r < N; ) {
      const p = g[r][c];
      let e = r + 1;
      if (matchable(p)) while (e < N && matchable(g[e][c]) && g[e][c]!.kind === p.kind) e++;
      if (matchable(p) && e - r >= 3) runs.push({ kind: p.kind, dir: 'v', cells: Array.from({ length: e - r }, (_, i) => [r + i, c] as Cell) });
      r = e;
    }
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map<string, number>();
  runs.forEach((run, i) =>
    run.cells.forEach(([r, c]) => {
      const k = `${r},${c}`;
      const o = owner.get(k);
      if (o !== undefined) parent[find(i)] = find(o);
      else owner.set(k, i);
    }),
  );
  const groups = new Map<number, Group>();
  runs.forEach((run, i) => {
    const root = find(i);
    let gr = groups.get(root);
    if (!gr) {
      gr = { kind: run.kind, cells: [], maxLen: 0, horiz: false, vert: false, dir: run.dir };
      groups.set(root, gr);
    }
    for (const cell of run.cells) if (!gr.cells.some(([r, c]) => r === cell[0] && c === cell[1])) gr.cells.push(cell);
    if (run.cells.length > gr.maxLen) {
      gr.maxLen = run.cells.length;
      gr.dir = run.dir;
    }
    if (run.dir === 'h') gr.horiz = true;
    else gr.vert = true;
  });
  return [...groups.values()];
}

/** Which special a group makes, if any. */
export function specialFor(gr: Group): Sp {
  if (gr.maxLen >= 5) return 'color';
  if (gr.horiz && gr.vert) return 'bomb';
  if (gr.maxLen === 4) return gr.dir === 'h' ? 'row' : 'col';
  return 'none';
}

/** Cells a special clears when it goes off. */
export function blast(g: Grid, r: number, c: number, sp: Sp, colorKind = -1): Cell[] {
  const out: Cell[] = [];
  if (sp === 'row') for (let i = 0; i < N; i++) out.push([r, i]);
  else if (sp === 'col') for (let i = 0; i < N; i++) out.push([i, c]);
  else if (sp === 'bomb') {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inside(r + dr, c + dc)) out.push([r + dr, c + dc]);
  } else if (sp === 'color') {
    const k = colorKind >= 0 ? colorKind : commonest(g);
    for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) if (g[rr][cc] && !g[rr][cc]!.lone && g[rr][cc]!.kind === k) out.push([rr, cc]);
    out.push([r, c]);
  }
  return out;
}

export const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < N && c < N;

function commonest(g: Grid): number {
  const n = new Map<number, number>();
  for (const row of g) for (const p of row) if (p && !p.lone && p.sp !== 'color') n.set(p.kind, (n.get(p.kind) ?? 0) + 1);
  let best = 0,
    bk = 0;
  for (const [k, v] of n) if (v > best) [best, bk] = [v, k];
  return bk;
}

export const swappable = (p: Piece | null): p is Piece => !!p && !p.lone && !p.dying;

/** Would swapping these two cells do something? */
export function swapWorks(g: Grid, a: Cell, b: Cell): boolean {
  const pa = g[a[0]][a[1]],
    pb = g[b[0]][b[1]];
  if (!swappable(pa) || !swappable(pb)) return false;
  if (pa.sp === 'color' || pb.sp === 'color') return true;
  if (pa.sp !== 'none' && pb.sp !== 'none') return true;
  g[a[0]][a[1]] = pb;
  g[b[0]][b[1]] = pa;
  const ok = lineAt(g, a) || lineAt(g, b);
  g[a[0]][a[1]] = pa;
  g[b[0]][b[1]] = pb;
  return ok;
}

function lineAt(g: Grid, [r, c]: Cell): boolean {
  const p = g[r][c];
  if (!matchable(p)) return false;
  const same = (rr: number, cc: number) => inside(rr, cc) && matchable(g[rr][cc]) && g[rr][cc]!.kind === p.kind;
  let h = 1,
    v = 1;
  for (let i = c - 1; same(r, i); i--) h++;
  for (let i = c + 1; same(r, i); i++) h++;
  for (let i = r - 1; same(i, c); i--) v++;
  for (let i = r + 1; same(i, c); i++) v++;
  return h >= 3 || v >= 3;
}

export function findMove(g: Grid): [Cell, Cell] | null {
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      if (c + 1 < N && swapWorks(g, [r, c], [r, c + 1])) return [
        [r, c],
        [r, c + 1],
      ];
      if (r + 1 < N && swapWorks(g, [r, c], [r + 1, c])) return [
        [r, c],
        [r + 1, c],
      ];
    }
  return null;
}

/** All working moves, scored roughly by how much they would clear (for the autoplayer and hints). */
export function allMoves(g: Grid): { a: Cell; b: Cell; score: number }[] {
  const out: { a: Cell; b: Cell; score: number }[] = [];
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ]) {
        const a: Cell = [r, c],
          b: Cell = [r + dr, c + dc];
        if (!inside(b[0], b[1]) || !swapWorks(g, a, b)) continue;
        const pa = g[a[0]][a[1]]!,
          pb = g[b[0]][b[1]]!;
        let score = 0;
        if (pa.sp !== 'none' && pb.sp !== 'none') score = 40;
        else if (pa.sp === 'color' || pb.sp === 'color') score = 30;
        else {
          g[a[0]][a[1]] = pb;
          g[b[0]][b[1]] = pa;
          for (const gr of findGroups(g)) {
            score += gr.cells.length;
            const s = specialFor(gr);
            score += s === 'color' ? 20 : s === 'bomb' ? 10 : s === 'none' ? 0 : 6;
            score += gr.cells.reduce((acc, [rr, cc]) => acc + (g[rr][cc]!.sp !== 'none' ? 8 : 0), 0);
          }
          g[a[0]][a[1]] = pa;
          g[b[0]][b[1]] = pb;
          score += (a[0] + b[0]) * 0.1;
        }
        out.push({ a, b, score });
      }
  return out;
}

/** Fill a board with no ready-made matches and at least one move. */
export function fresh(colours: number, rnd = Math.random): Grid {
  for (let tries = 0; tries < 200; tries++) {
    const g: Grid = Array.from({ length: N }, () => new Array<Piece | null>(N).fill(null));
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        let k = 0;
        for (let t = 0; t < 20; t++) {
          k = Math.floor(rnd() * colours);
          const h = c >= 2 && g[r][c - 1]!.kind === k && g[r][c - 2]!.kind === k;
          const v = r >= 2 && g[r - 1][c]!.kind === k && g[r - 2][c]!.kind === k;
          if (!h && !v) break;
        }
        g[r][c] = piece(k, c, r);
      }
    if (findMove(g)) return g;
  }
  throw new Error('could not build a board');
}

/** Shuffle the movable socks in place until there are no matches and a move exists. */
export function shuffle(g: Grid, rnd = Math.random) {
  const slots: Cell[] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (swappable(g[r][c])) slots.push([r, c]);
  const ps = slots.map(([r, c]) => g[r][c]!);
  for (let t = 0; t < 100; t++) {
    for (let i = ps.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [ps[i], ps[j]] = [ps[j], ps[i]];
    }
    slots.forEach(([r, c], i) => (g[r][c] = ps[i]));
    if (!findGroups(g).length && findMove(g)) return;
  }
}
