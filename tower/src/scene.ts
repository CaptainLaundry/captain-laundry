// Static stage backdrops (wall, windows, ladders, girders) plus the animated belts and suds pit.
import { canvas, ctx, INK, noise2 } from '../../quest/src/gfx';
import { clothesline } from '../../quest/src/tiles';
import type { StageDef, Theme } from './levels';

export interface Plat {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  belt: number;
  flip: number;
  roll: number;
  raft?: boolean;
  /** Previous frame height, for moving lifts. */
  py: number;
}

export interface Ladder {
  x: number;
  top: number;
  bottom: number;
}

export const surf = (p: Plat, x: number) => (p.x1 === p.x0 ? p.y0 : p.y0 + ((p.y1 - p.y0) * (x - p.x0)) / (p.x1 - p.x0));

interface Pal {
  wall: string;
  grout: string;
  tileHi: string;
  hi: string;
  top: string;
  mid: string;
  dark: string;
  web: string;
  rivet: string;
  stripes?: boolean;
  suds?: boolean;
}

export const PAL: Record<Theme, Pal> = {
  steel: { wall: '#1a2552', grout: '#0f1636', tileHi: '#24326c', hi: '#a8c8ff', top: '#4672d0', mid: '#2e50b0', dark: '#121f4e', web: '#20398a', rivet: '#f8d457', suds: true },
  fold: { wall: '#123c3e', grout: '#0a2426', tileHi: '#1a4f50', hi: '#a5e8da', top: '#3ea39b', mid: '#27807d', dark: '#0b2a2c', web: '#1b5f60', rivet: '#f8d457' },
  bubble: { wall: '#2c1648', grout: '#1a0b30', tileHi: '#3a1f5e', hi: '#ffffff', top: '#e7ecf4', mid: '#b9c3d4', dark: '#4e566a', web: '#8a95ab', rivet: '#f58fb7' },
  control: { wall: '#3a1618', grout: '#240c0e', tileHi: '#4a2022', hi: '#fff1a6', top: '#f8d457', mid: '#e2ae1e', dark: '#4a3000', web: '#a87508', rivet: '#ffffff', stripes: true },
};

function wall(g: CanvasRenderingContext2D, W: number, H: number, pal: Pal, seed: number) {
  g.fillStyle = pal.wall;
  g.fillRect(0, 0, W, H);
  for (let ty = 0; ty < H; ty += 16)
    for (let tx = 0; tx < W; tx += 16) {
      const n = noise2(tx, ty, seed);
      g.fillStyle = n > 0.82 ? pal.tileHi : n < 0.12 ? pal.grout : pal.wall;
      g.fillRect(tx + 1, ty + 1, 14, 14);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(tx + 1, ty + 1, 14, 1);
      g.fillStyle = pal.grout;
      g.fillRect(tx, ty, 16, 1);
      g.fillRect(tx, ty, 1, 16);
    }
}

function porthole(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, seed: number) {
  g.fillStyle = INK;
  g.beginPath();
  g.arc(cx, cy, r + 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#626b80';
  g.beginPath();
  g.arc(cx, cy, r + 3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#adb5c5';
  g.beginPath();
  g.arc(cx - 1, cy - 1, r + 2, Math.PI * 0.9, Math.PI * 1.7);
  g.lineTo(cx, cy);
  g.fill();
  const sky = g.createLinearGradient(0, cy - r, 0, cy + r);
  sky.addColorStop(0, '#0a1030');
  sky.addColorStop(1, '#2b3f88');
  g.fillStyle = sky;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 3 ? '#9fb0cc' : '#ffffff';
    g.fillRect(Math.round(cx - r + noise2(i, seed, 3) * r * 2), Math.round(cy - r + noise2(seed, i, 5) * r * 1.4), 1, 1);
  }
  g.fillStyle = '#fff6c2';
  g.beginPath();
  g.arc(cx + r * 0.35, cy - r * 0.3, r * 0.22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0d1636';
  for (let x = cx - r; x < cx + r; x += 6) {
    const h = 6 + noise2(x, seed, 9) * r * 0.6;
    g.fillRect(x, cy + r - h, 5, h);
  }
  g.restore();
}

export function drawLadder(g: CanvasRenderingContext2D, l: Ladder) {
  const top = Math.round(l.top),
    bot = Math.round(l.bottom);
  const x = Math.round(l.x);
  for (let y = bot - 4; y > top; y -= 6) {
    g.fillStyle = INK;
    g.fillRect(x - 5, y - 1, 10, 3);
    g.fillStyle = '#adb5c5';
    g.fillRect(x - 5, y, 10, 1);
  }
  for (const rx of [x - 7, x + 5]) {
    g.fillStyle = INK;
    g.fillRect(rx - 1, top, 4, bot - top);
    g.fillStyle = '#8891a5';
    g.fillRect(rx, top, 2, bot - top);
    g.fillStyle = '#e8ecf4';
    g.fillRect(rx, top, 1, bot - top);
  }
}

export function drawGirder(g: CanvasRenderingContext2D, p: Plat, pal: Pal, seed = 0) {
  for (let x = p.x0; x < p.x1; x += 8) {
    const w = Math.min(8, p.x1 - x);
    const y = Math.round(surf(p, x + w / 2));
    g.fillStyle = INK;
    g.fillRect(x, y - 1, w, 10);
    g.fillStyle = pal.dark;
    g.fillRect(x, y + 2, w, 4);
    for (let i = 0; i < w; i++) {
      const k = (x + i) % 8;
      const row = Math.min(3, Math.abs(k - 4));
      g.fillStyle = pal.web;
      g.fillRect(x + i, y + 2 + row, 1, 1);
    }
    g.fillStyle = pal.top;
    g.fillRect(x, y, w, 2);
    g.fillStyle = pal.hi;
    g.fillRect(x, y, w, 1);
    g.fillStyle = pal.mid;
    g.fillRect(x, y + 6, w, 2);
    if (pal.stripes)
      for (let i = 0; i < w; i++)
        if ((x + i) % 8 < 3) {
          g.fillStyle = '#2a1a06';
          g.fillRect(x + i, y + 6, 1, 2);
        }
    if ((x + 4) % 16 === 0) {
      g.fillStyle = pal.rivet;
      g.fillRect(x, y + 1, 1, 1);
      g.fillRect(x, y + 6, 1, 1);
    }
    if (pal.suds && noise2(x, y, seed) > 0.84) {
      g.fillStyle = '#ffffff';
      g.fillRect(x + 2, y - 2, 3, 2);
      g.fillStyle = '#d6f1ff';
      g.fillRect(x + 5, y - 1, 2, 1);
    }
  }
  g.fillStyle = INK;
  g.fillRect(p.x0 - 1, Math.round(p.y0) - 1, 1, 10);
  g.fillRect(p.x1, Math.round(p.y1) - 1, 1, 10);
}

export function drawBelt(g: CanvasRenderingContext2D, p: Plat, t: number) {
  const y = Math.round(p.y0);
  const w = p.x1 - p.x0;
  g.fillStyle = INK;
  g.fillRect(p.x0, y - 1, w, 10);
  g.fillStyle = '#2a2d3a';
  g.fillRect(p.x0, y, w, 8);
  g.fillStyle = '#4a4f62';
  g.fillRect(p.x0, y, w, 1);
  const dir = Math.sign(p.belt);
  const off = (((t * p.belt) % 12) + 12) % 12;
  g.save();
  g.beginPath();
  g.rect(p.x0 + 6, y, w - 12, 8);
  g.clip();
  g.fillStyle = '#f8d457';
  for (let x = p.x0 - 12 + off; x < p.x1 + 12; x += 12) {
    for (let k = 0; k < 3; k++) {
      const ax = Math.round(x + (dir > 0 ? k : 2 - k));
      g.fillRect(ax, y + 2 + k, 2, 1);
      g.fillRect(ax, y + 6 - k, 2, 1);
    }
  }
  g.restore();
  for (const rx of [p.x0 + 4, p.x1 - 4]) {
    g.fillStyle = INK;
    g.fillRect(rx - 4, y + 1, 8, 7);
    g.fillStyle = '#adb5c5';
    g.fillRect(rx - 3, y + 2, 6, 5);
    g.fillStyle = '#626b80';
    const a = t * p.belt * 0.3;
    g.fillRect(Math.round(rx + Math.cos(a) * 2) - 1, Math.round(y + 4 + Math.sin(a) * 2) - 1, 2, 2);
  }
}

export function drawPit(g: CanvasRenderingContext2D, x0: number, x1: number, H: number, t: number) {
  const top = H - 10;
  g.fillStyle = '#2a7fc6';
  g.fillRect(x0, top, x1 - x0, 10);
  for (let x = x0; x < x1; x += 2) {
    const h = Math.round(2 + Math.sin(x * 0.2 + t * 3) * 1.5 + Math.sin(x * 0.07 - t * 2) * 1.5);
    g.fillStyle = '#d6f1ff';
    g.fillRect(x, top - h, 2, h + 2);
    g.fillStyle = '#ffffff';
    g.fillRect(x, top - h, 2, 1);
  }
  for (let i = 0; i < 8; i++) {
    const bx = x0 + ((i * 53 + t * 20) % (x1 - x0));
    const by = top - 4 - ((t * 18 + i * 7) % 14);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(Math.round(bx), Math.round(by), 2, 2);
  }
}

export function buildBackground(def: StageDef, plats: Plat[], ladders: Ladder[], W: number, H: number, seed: number): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const pal = PAL[def.theme];
  wall(g, W, H, pal, seed);
  const windows: Record<Theme, [number, number, number][]> = {
    steel: [
      [60, 90, 22],
      [220, 316, 16],
      [330, 196, 14],
    ],
    fold: [
      [330, 80, 18],
      [100, 380, 14],
      [272, 264, 14],
    ],
    bubble: [
      [192, 80, 26],
      [48, 200, 14],
      [330, 330, 16],
    ],
    control: [
      [330, 90, 18],
      [40, 380, 0],
    ],
  };
  windows[def.theme].forEach(([x, y, r], i) => r && porthole(g, x, y, r, seed + i));
  g.globalAlpha = 0.35;
  if (def.theme === 'steel') g.drawImage(clothesline(9), 180, 132);
  if (def.theme === 'fold') g.drawImage(clothesline(4), 150, 196);
  if (def.theme === 'bubble') g.drawImage(clothesline(12), 290, 150);
  g.globalAlpha = 1;
  if (def.theme === 'control') {
    // a wall of control lights behind The Agitator
    for (let i = 0; i < 18; i++) {
      const x = 104 + (i % 9) * 20,
        y = 44 + Math.floor(i / 9) * 10;
      g.fillStyle = INK;
      g.fillRect(x, y, 8, 6);
      g.fillStyle = ['#ef4b4f', '#f8d457', '#5ee07a'][(i * 7) % 3];
      g.fillRect(x + 1, y + 1, 6, 4);
    }
  }
  for (const l of def.lifts ?? []) {
    g.fillStyle = 'rgba(160,210,255,0.08)';
    g.fillRect(l.x - l.w / 2, 120, l.w, H - 120);
    g.fillStyle = 'rgba(200,230,255,0.25)';
    for (let y = 130; y < H; y += 9) g.fillRect(Math.round(l.x - l.w / 2 + noise2(y, l.x, 2) * l.w), y, 2, 2);
  }
  const vg = g.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(5,8,25,0.45)');
  vg.addColorStop(0.5, 'rgba(5,8,25,0.15)');
  vg.addColorStop(1, 'rgba(5,8,25,0.4)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  for (const l of ladders) drawLadder(g, l);
  plats.forEach((p, i) => {
    if (!p.belt && !p.raft) drawGirder(g, p, pal, seed + i);
  });
  return c;
}
