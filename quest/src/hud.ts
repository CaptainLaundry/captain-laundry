import { drawText, INK } from './gfx';
import { heart, ItemId, quarter, smallKey } from './items';

export const HUD_H = 48;

export interface HudState {
  /** Health in half hearts. */
  hp: number;
  maxHearts: number;
  quarters: number;
  keys: number;
  pods: number;
  a: ItemId | null;
  b: ItemId | null;
  area: string;
  map: { cols: number; rows: number; x: number; y: number; seen: (x: number, y: number) => boolean };
}

let hearts: HTMLCanvasElement[] | null = null;
let coin: HTMLCanvasElement | null = null;
let key: HTMLCanvasElement | null = null;

export function frame(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = '#121a3a', edge = '#e2ae1e') {
  g.fillStyle = INK;
  g.fillRect(x, y, w, h);
  g.fillStyle = edge;
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = '#5a3c00';
  g.fillRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle = fill;
  g.fillRect(x + 3, y + 3, w - 6, h - 6);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(x + 3, y + 3, w - 6, 2);
}

export function drawHud(g: CanvasRenderingContext2D, ox: number, oy: number, w: number, s: HudState, icons: Record<ItemId, HTMLCanvasElement>, t = 0) {
  if (!hearts) {
    hearts = [heart(0), heart(1), heart(2)];
    coin = quarter('sm');
    key = smallKey();
  }
  const grad = g.createLinearGradient(0, oy, 0, oy + HUD_H);
  grad.addColorStop(0, '#0d1330');
  grad.addColorStop(1, '#070a1a');
  g.fillStyle = grad;
  g.fillRect(ox, oy, w, HUD_H);
  g.fillStyle = '#1c3488';
  g.fillRect(ox, oy + HUD_H - 2, w, 1);
  g.fillStyle = INK;
  g.fillRect(ox, oy + HUD_H - 1, w, 1);

  // minimap
  const mx = ox + 8,
    my = oy + 15,
    mw = 64,
    mh = 26;
  drawText(g, s.area, mx, oy + 4, '#c9d3ef', 8);
  g.fillStyle = '#2a3150';
  g.fillRect(mx, my, mw, mh);
  const cw = Math.floor(mw / s.map.cols),
    ch = Math.floor(mh / s.map.rows);
  for (let yy = 0; yy < s.map.rows; yy++)
    for (let xx = 0; xx < s.map.cols; xx++) {
      if (!s.map.seen(xx, yy)) continue;
      g.fillStyle = '#5d6b9a';
      g.fillRect(mx + xx * cw + 1, my + yy * ch + 1, cw - 2, ch - 2);
    }
  if (Math.floor(t * 3) % 2 === 0) {
    g.fillStyle = '#7dff8a';
    g.fillRect(mx + s.map.x * cw + cw / 2 - 2, my + s.map.y * ch + ch / 2 - 2, 4, 4);
  }

  // counters
  const cx = ox + 94;
  g.drawImage(coin!, cx, oy + 6);
  drawText(g, 'x' + String(s.quarters).padStart(3, '0'), cx + 12, oy + 7, '#ffffff');
  g.drawImage(key!, cx + 1, oy + 17, 6, 11);
  drawText(g, 'x' + s.keys, cx + 12, oy + 20, '#ffffff');
  g.drawImage(icons.pod, cx - 2, oy + 30, 12, 12);
  drawText(g, 'x' + String(s.pods).padStart(2, '0'), cx + 12, oy + 33, '#ffffff');

  // B / A slots
  const slot = (x: number, label: string, item: ItemId | null) => {
    frame(g, x, oy + 10, 26, 32, '#0d1330', '#3d66d1');
    g.fillStyle = '#0d1330';
    g.fillRect(x + 8, oy + 6, 10, 9);
    drawText(g, label, x + 13, oy + 6, '#ffffff', 8, 'center');
    if (item) g.drawImage(icons[item], x + 5, oy + 18);
  };
  slot(ox + 150, 'B', s.b);
  slot(ox + 182, 'A', s.a);

  // life
  const lx = ox + 228;
  drawText(g, '-LIFE-', lx + 64, oy + 5, '#ff5a5a', 8, 'center');
  for (let i = 0; i < s.maxHearts; i++) {
    const v = Math.max(0, Math.min(2, s.hp - i * 2)) as 0 | 1 | 2;
    const hx = lx + (i % 8) * 10 + 24,
      hy = oy + 18 + Math.floor(i / 8) * 10;
    g.drawImage(hearts[v], hx - 24 + 8, hy);
  }
}
