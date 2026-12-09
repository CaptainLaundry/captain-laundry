import type { Art } from './art';
import { KEEP } from './art';
import { canvas, ctx, R } from './gfx';
import { DoorKind, dungeonFrame, DungeonTheme, LINT_LAIR, paintGround, RH, RW, T } from './tiles';
import { RoomDef, roomAt } from './world';

export type Side = 'n' | 's' | 'e' | 'w';
export type Mode = 'walk' | 'hero' | 'fly' | 'shot';

const CAVE_TH: DungeonTheme = { wall: R.stone, floor: R.dirt, accent: R.stone };
const HOUSE_TH: DungeonTheme = { wall: R.brick, floor: R.enamel, accent: R.wood };

export const THEMES: Record<string, DungeonTheme> = { lair: LINT_LAIR, keep: KEEP, cave: CAVE_TH, house: HOUSE_TH };

/** Tiles everything walks on. */
const FLOOR = new Set(['.', ',', 'c', 'F', 'D', 'E', 'L', 's', 'z']);
/** Solid for walkers but shots and flyers pass over. */
const LOW = new Set(['~', 'h', 'p', 'g']);

const bgCache = new Map<string, HTMLCanvasElement>();

export interface Flags {
  [k: string]: boolean | undefined;
}

export class Room {
  def: RoomDef;
  tiles: string[][];
  /** Blocks that can be shoved; positions in tiles. */
  blocks: { tx: number; ty: number; ox: number; oy: number; t: number; fixed: boolean }[] = [];
  pushed = false;
  trapArmed = false;
  /** Door the hero walked in through stays open until they clear it. */
  graceSide: Side | null = null;

  constructor(
    public id: string,
    private flags: Flags,
  ) {
    this.def = roomAt(id);
    this.tiles = this.def.map.map((r) => r.split(''));
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 16; x++) {
        const c = this.tiles[y][x];
        if (c === 'b' || c === 'q') {
          this.blocks.push({ tx: x, ty: y, ox: 0, oy: 0, t: 0, fixed: c === 'q' });
          this.tiles[y][x] = '.';
        } else if (c === '!' && flags[this.secretFlag(x, y)]) this.tiles[y][x] = 'D';
        else if (c === 'k' && flags['crack:' + id]) this.tiles[y][x] = this.def.warps?.[`${x},${y}`] ? 'D' : ',';
        else if (c === 'g' && this.def.orbFlag && flags[this.def.orbFlag]) this.tiles[y][x] = '.';
      }
    if (this.def.kind === 'dun') {
      const d = this.def.doors!;
      const mark = (side: Side, cells: [number, number][]) => {
        if (d[side] !== 'wall') for (const [x, y] of cells) this.tiles[y][x] = 'd';
      };
      mark('n', [[7, 0], [8, 0], [7, 1], [8, 1]]);
      mark('s', [[7, 9], [8, 9], [7, 10], [8, 10]]);
      mark('w', [[0, 5], [1, 5]]);
      mark('e', [[14, 5], [15, 5]]);
    }
    if (this.def.puzzle?.kind === 'switch' && flags[this.def.puzzle.flag]) {
      // a solved switch room keeps its block parked on the switch
      const movable = this.blocks.filter((b) => !b.fixed);
      const sw = this.switches();
      movable.forEach((b, i) => {
        if (sw[i]) {
          b.tx = sw[i][0];
          b.ty = sw[i][1];
          b.fixed = true;
        }
      });
    }
  }

  secretFlag(x: number, y: number) {
    return `sec:${this.id}:${x},${y}`;
  }

  get kind() {
    return this.def.kind;
  }

  switches(): [number, number][] {
    const out: [number, number][] = [];
    this.tiles.forEach((r, y) => r.forEach((c, x) => c === 's' && out.push([x, y])));
    return out;
  }

  tile(tx: number, ty: number): string {
    if (this.def.kind === 'over') {
      tx = Math.max(0, Math.min(15, tx));
      ty = Math.max(0, Math.min(10, ty));
    } else if (tx < 0 || ty < 0 || tx > 15 || ty > 10) {
      // let the hero step through a door gap off the edge
      const cx = Math.max(0, Math.min(15, tx)),
        cy = Math.max(0, Math.min(10, ty));
      return this.tiles[cy][cx] === 'd' || this.tiles[cy][cx] === 'E' ? this.tiles[cy][cx] : '#';
    }
    return this.tiles[ty][tx];
  }

  blockAt(tx: number, ty: number) {
    return this.blocks.find((b) => b.tx === tx && b.ty === ty);
  }

  doorSide(tx: number, ty: number): Side | null {
    if (ty <= 1 && (tx === 7 || tx === 8)) return 'n';
    if (ty >= 9 && (tx === 7 || tx === 8)) return 's';
    if (tx <= 1 && ty === 5) return 'w';
    if (tx >= 14 && ty === 5) return 'e';
    return null;
  }

  doorState(side: Side): DoorKind {
    const spec = this.def.doors?.[side] ?? 'wall';
    if (spec === 'wall') return 'wall';
    let st: DoorKind = 'open';
    if (spec !== 'open' && spec !== 'exit') {
      const [kind, flag] = spec.split(':');
      if (!this.flags[flag]) st = kind as DoorKind;
    }
    if (this.def.boss && !this.flags[this.def.bossFlag!] && this.trapArmed) st = 'shut';
    if (side === this.graceSide) st = 'open';
    return st;
  }

  solid(tx: number, ty: number, mode: Mode): boolean {
    const c = this.tile(tx, ty);
    if (c === 'd') {
      const side = this.doorSide(Math.max(0, Math.min(15, tx)), Math.max(0, Math.min(10, ty)));
      return side ? this.doorState(side) !== 'open' : true;
    }
    if (mode === 'fly') return c === '#';
    if (this.blockAt(tx, ty)) return true;
    if (FLOOR.has(c)) return false;
    if (mode === 'hero' && (c === 'p' || c === 'g')) return false;
    if (mode === 'shot' && LOW.has(c)) return false;
    return true;
  }

  /** Is the box (x0..x1, y0..y1) in room pixels clear? */
  boxFree(x0: number, y0: number, x1: number, y1: number, mode: Mode): boolean {
    const tx0 = Math.floor(x0 / T),
      tx1 = Math.floor((x1 - 0.01) / T);
    const ty0 = Math.floor(y0 / T),
      ty1 = Math.floor((y1 - 0.01) / T);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (this.solid(tx, ty, mode)) return false;
    return true;
  }

  // -------------------------------------------------------------- rendering
  background(): HTMLCanvasElement {
    const d = this.def;
    if (d.kind === 'over') {
      const sub = d.groundSub ?? {};
      const map = this.tiles.map((r) => r.map((c) => sub[c] ?? (c === 'D' ? ',' : c === 'h' ? '~' : c)).join(''));
      const key = this.id + map.join('');
      const hit = bgCache.get(key);
      if (hit) return hit;
      const bg = paintGround(map, d.seed ?? 1);
      bgCache.set(key, bg);
      return bg;
    }
    const th = THEMES[d.theme ?? 'lair'];
    const doors =
      d.kind === 'dun'
        ? { n: this.doorState('n'), s: this.doorState('s'), e: this.doorState('e'), w: this.doorState('w') }
        : { n: 'wall' as DoorKind, s: 'open' as DoorKind, e: 'wall' as DoorKind, w: 'wall' as DoorKind };
    const key = `${d.theme}|${doors.n}${doors.s}${doors.e}${doors.w}`;
    let bg = bgCache.get(key);
    if (!bg) {
      bg = dungeonFrame(th, doors);
      bgCache.set(key, bg);
    }
    return bg;
  }

  static clearCache() {
    bgCache.clear();
  }

  /** Flat tile overlays drawn under every sprite. */
  drawFlat(g: CanvasRenderingContext2D, art: Art, ox: number, oy: number, t: number) {
    const th = THEMES[this.def.theme ?? 'lair'];
    for (let ty = 0; ty < 11; ty++)
      for (let tx = 0; tx < 16; tx++) {
        const c = this.tiles[ty][tx];
        const x = ox + tx * T,
          y = oy + ty * T;
        if (c === 'p' || c === 'g') {
          g.drawImage(art.pit, x, y);
          if (this.tiles[ty - 1]?.[tx] === 'p' || this.tiles[ty - 1]?.[tx] === 'g') {
            g.fillStyle = '#04050a';
            g.fillRect(x, y, T, 7);
          }
        } else if (c === 's') {
          g.drawImage(art.switches[this.blockAt(tx, ty) ? 1 : 0], x, y);
        } else if (c === 'L') {
          g.drawImage(art.lintPiles[(tx + ty) % 3], x + 3, y + 8);
        } else if (c === 'D' && this.def.kind === 'over' && this.def.map[ty][tx] === '!') {
          g.drawImage(art.stairs, x, y);
        } else if (c === 'z') {
          g.fillStyle = th.floor[2];
          g.fillRect(x, y, T, T);
        }
      }
    void t;
  }

  /** Tall tiles that sort with sprites by their base line. */
  tallDraws(art: Art, ox: number, oy: number, t: number, out: { y: number; f: (g: CanvasRenderingContext2D) => void }[]) {
    const th = THEMES[this.def.theme ?? 'lair'];
    const block = this.def.kind === 'dun' ? blockArt(art, th) : null;
    for (let ty = 0; ty < 11; ty++)
      for (let tx = 0; tx < 16; tx++) {
        const c = this.tiles[ty][tx];
        const x = ox + tx * T,
          y = oy + ty * T;
        const base = y + T;
        let im: HTMLCanvasElement | null = null;
        let dx = 0,
          dy = 0;
        switch (c) {
          case 'T':
            im = art.trees[(tx * 7 + ty * 3) % 3];
            dx = T / 2 - 17;
            dy = T - 34;
            break;
          case 'R':
            im = art.boulders[(tx + ty * 2) % 3];
            dy = T - 22;
            break;
          case 'B':
          case '!':
            im = art.bushes[(tx * 3 + ty) % 3];
            dy = T - 22;
            break;
          case 'k':
            im = art.crackedRock;
            break;
          case 'S':
            im = art.sign;
            dx = 1;
            dy = T - 24;
            break;
          case 'u':
            im = statueArt(art, th);
            dy = T - 30;
            break;
          case 'f':
            im = art.braziers[Math.floor(t * 8 + tx) % 3];
            dx = 2;
            dy = T - 28;
            break;
          case 'o':
            im = art.orbs[this.def.orbFlag && this.flags[this.def.orbFlag] ? 1 : 0];
            break;
          case 'P':
            im = art.post;
            break;
          case 'C': {
            const open = !!(this.def.chest && this.flags[this.def.chest.flag]);
            im = art.chest[open ? 1 : 0];
            dy = 2;
            break;
          }
        }
        if (im) {
          const draw = im;
          out.push({ y: base - (c === 'k' ? 1 : 0), f: (g) => g.drawImage(draw, x + dx, y + dy) });
        }
      }
    if (block)
      for (const b of this.blocks) {
        const x = ox + b.tx * T + b.ox,
          y = oy + b.ty * T + b.oy;
        out.push({ y: y + T - 0.5, f: (g) => g.drawImage(block, Math.round(x), Math.round(y)) });
      }
    for (const p of this.def.props ?? []) {
      const im = propArt(art, p.art, t);
      out.push({ y: oy + (p.sy ?? p.y + im.height), f: (g) => g.drawImage(im, ox + p.x, oy + p.y) });
    }
  }
}

const statueCache = new Map<DungeonTheme, HTMLCanvasElement>();
function statueArt(art: Art, th: DungeonTheme) {
  let s = statueCache.get(th);
  if (!s) statueCache.set(th, (s = art.statue(th)));
  return s;
}
const blockCache = new Map<DungeonTheme, HTMLCanvasElement>();
function blockArt(art: Art, th: DungeonTheme) {
  let s = blockCache.get(th);
  if (!s) blockCache.set(th, (s = art.block(th)));
  return s;
}

function propArt(art: Art, name: string, t: number): HTMLCanvasElement {
  switch (name) {
    case 'laundromat':
      return art.laundromat;
    case 'shop':
      return art.shop;
    case 'fountain':
      return art.fountains[Math.floor(t * 4) % 4];
    case 'line0':
      return art.lines[0];
    case 'line1':
      return art.lines[1];
    case 'line2':
      return art.lines[2];
    case 'vent':
      return art.vent;
    case 'gate':
      return art.gate;
    case 'cave':
      return art.cave;
  }
  return canvas(1, 1);
}

export const roomPx = { w: RW, h: RH };
export { ctx };
