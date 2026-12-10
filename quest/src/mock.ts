// Static art-direction mockups (?mock=title|village|dungeon|items|sheet). They compose the
// real sprite, tile and HUD painters so the final game reuses all of this art.
import { canvas, ctx, drawText, INK, scaled, textImg } from './gfx';
import { buildHero, plungerBlade } from './hero';
import { drawHud, frame, HUD_H, HudState } from './hud';
import { buildIcons, ItemId, quarter, heart, smallKey } from './items';
import { buildMonsters } from './monsters';
import {
  boulder,
  brazier,
  bush,
  chest,
  clothesline,
  dungeonFrame,
  floorSwitch,
  fountain,
  laundromat,
  LINT_LAIR,
  lintPile,
  paintGround,
  pushBlock,
  RH,
  RW,
  shop,
  signPost,
  statue,
  T,
  tree,
} from './tiles';

export const W = RW;
export const H = RH + HUD_H;

function present(cv: HTMLCanvasElement, src: HTMLCanvasElement, area?: { x: number; y: number; w: number; h: number }) {
  const vw = window.innerWidth,
    vh = window.innerHeight;
  const a = area ?? { x: 0, y: 0, w: vw, h: vh };
  const dpr = window.devicePixelRatio || 1;
  const s = Math.min(a.w / src.width, a.h / src.height);
  const cw = Math.round(src.width * s),
    ch = Math.round(src.height * s);
  cv.style.width = cw + 'px';
  cv.style.height = ch + 'px';
  cv.style.left = Math.round(a.x + (a.w - cw) / 2) + 'px';
  cv.style.top = Math.round(a.y + (a.h - ch) / 2) + 'px';
  cv.width = Math.round(cw * dpr);
  cv.height = Math.round(ch * dpr);
  const g = ctx(cv);
  g.drawImage(src, 0, 0, cv.width, cv.height);
}

function shadow(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number) {
  g.fillStyle = 'rgba(10,14,30,0.35)';
  const ry = Math.max(2, rx * 0.35);
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - (y / ry) ** 2));
    g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}

/** Draw a sprite standing with its feet at (x, y). */
function stand(g: CanvasRenderingContext2D, im: HTMLCanvasElement, x: number, y: number, sh = 0.32) {
  shadow(g, x, y - 1, im.width * sh);
  g.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height));
}

function sparkle(g: CanvasRenderingContext2D, x: number, y: number, col = '#ffffff') {
  g.fillStyle = col;
  g.fillRect(x, y - 2, 1, 5);
  g.fillRect(x - 2, y, 5, 1);
}

const hudBase = (o: Partial<HudState>): HudState => ({
  hp: 9,
  maxHearts: 6,
  quarters: 37,
  keys: 1,
  pods: 6,
  a: 'blade',
  b: 'frisbee',
  area: 'SUDSVILLE',
  map: { cols: 3, rows: 3, x: 1, y: 2, seen: (x, y) => y >= 1 || x === 1 },
  ...o,
});

// ---------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------
export function logo(text: string, size: number, scale: number, top: string, bottom: string): HTMLCanvasElement {
  const raw = textImg(text, '#ffffff', size, null);
  const w = raw.width * scale,
    h = raw.height * scale;
  const pad = 4;
  const c = canvas(w + pad * 2, h + pad * 2 + 3);
  const g = ctx(c);
  const big = scaled(raw, scale);
  const tint = (col: string | CanvasGradient) => {
    const t = canvas(big.width, big.height);
    const tg = ctx(t);
    tg.drawImage(big, 0, 0);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = col;
    tg.fillRect(0, 0, t.width, t.height);
    return t;
  };
  const ink = tint(INK);
  const navy = tint('#1c3488');
  for (let dy = -2; dy <= 5; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3 || (dy > 2 && Math.abs(dx) <= 1)) g.drawImage(ink, pad + dx, pad + dy);
  for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dy) <= 1 || dy > 1) g.drawImage(navy, pad + dx, pad + dy);
  const grd = g.createLinearGradient(0, pad, 0, pad + h);
  grd.addColorStop(0, top);
  grd.addColorStop(0.55, bottom);
  grd.addColorStop(0.56, '#e2ae1e');
  grd.addColorStop(1, '#c0700a');
  g.drawImage(tint(grd), pad, pad);
  const hi = tint('#fffbe0');
  g.save();
  g.beginPath();
  g.rect(0, pad, c.width, scale);
  g.clip();
  g.drawImage(hi, pad, pad);
  g.restore();
  return c;
}

/** Title art; the game draws its own live menu over the `menu = false` version. */
export function title(t = 0.3, menu = true, bare = false): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0e1a4a');
  sky.addColorStop(0.45, '#2b4fb3');
  sky.addColorStop(0.75, '#7cb8f0');
  sky.addColorStop(1, '#bfe3ff');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // dithered band edges for a pixel-art sky
  for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2; x < W; x += 4) if (((x * 7 + y * 13) % 17) < 2) {
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(x, y, 1, 1);
  }
  for (const [sx, sy] of [
    [30, 18],
    [64, 40],
    [120, 12],
    [300, 24],
    [350, 52],
    [250, 8],
    [180, 30],
  ])
    sparkle(g, sx, sy, '#dfe8ff');
  // clouds (soap suds)
  const cloud = (x: number, y: number, s: number) => {
    for (const [dx, dy, r] of [
      [0, 0, 10],
      [12, -5, 12],
      [26, 0, 9],
      [14, 4, 10],
    ]) {
      g.fillStyle = '#9fc0ea';
      g.beginPath();
      g.arc(x + dx * s, y + dy * s + 2, r * s, 0, Math.PI * 2);
      g.fill();
    }
    for (const [dx, dy, r] of [
      [0, 0, 10],
      [12, -5, 12],
      [26, 0, 9],
      [14, 4, 10],
    ]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x + dx * s, y + dy * s, r * s - 1, 0, Math.PI * 2);
      g.fill();
    }
  };
  cloud(26, 168, 1);
  cloud(300, 150, 1.2);
  // hills
  const hill = (base: number, amp: number, f: number, col: string, ph: number) => {
    g.fillStyle = col;
    for (let x = 0; x < W; x++) {
      const y = Math.round(base - Math.sin(x * f + ph) * amp - Math.sin(x * f * 2.3 + ph) * amp * 0.3);
      g.fillRect(x, y, 1, H - y);
    }
  };
  hill(236, 14, 0.018, '#3f8f6a', 1);
  hill(256, 10, 0.026, '#2f7634', 3);
  // distant village rooftops
  const roofs: [number, number, string][] = [
    [40, 226, '#1c3488'],
    [70, 230, '#be2730'],
    [292, 226, '#be2730'],
    [326, 232, '#1c3488'],
  ];
  for (const [x, y, col] of roofs) {
    g.fillStyle = '#d9c2a8';
    g.fillRect(x, y, 22, 14);
    g.fillStyle = col;
    for (let i = 0; i < 9; i++) g.fillRect(x - 2 + i, y - i, 26 - i * 2, 1);
    g.fillStyle = '#2a4478';
    g.fillRect(x + 4, y + 4, 5, 5);
    g.fillRect(x + 13, y + 4, 5, 5);
  }
  hill(276, 8, 0.03, '#3f9440', 5);
  g.fillStyle = '#235a2a';
  g.fillRect(0, 290, W, H - 290);
  // clothesline across the scene
  const line = clothesline(12);
  g.drawImage(line, 12, 236);
  g.drawImage(clothesline(4), 276, 240);
  if (bare) return c;

  const L1 = logo('CAPTAIN', 16, 2, '#fff6c2', '#f9d23a');
  const L2 = logo('LAUNDRY', 16, 2, '#fff6c2', '#f9d23a');
  g.drawImage(L1, Math.round(W / 2 - L1.width / 2), 20);
  g.drawImage(L2, Math.round(W / 2 - L2.width / 2), 60);
  // QUEST ribbon
  const rx = W / 2 - 60,
    ry = 106;
  g.fillStyle = INK;
  g.fillRect(rx - 13, ry + 3, 146, 24);
  g.fillStyle = '#6c1320';
  g.fillRect(rx - 12, ry + 4, 14, 22);
  g.fillRect(rx + 118, ry + 4, 14, 22);
  g.fillStyle = INK;
  g.fillRect(rx - 1, ry - 1, 122, 26);
  const rg = g.createLinearGradient(0, ry, 0, ry + 24);
  rg.addColorStop(0, '#f06b55');
  rg.addColorStop(0.5, '#be2730');
  rg.addColorStop(1, '#981c29');
  g.fillStyle = rg;
  g.fillRect(rx, ry, 120, 24);
  g.fillStyle = '#ffd0c4';
  g.fillRect(rx, ry + 2, 120, 1);
  drawText(g, 'QUEST', W / 2, ry + 4, '#ffffff', 16, 'center');
  drawText(g, 'THE SPIN CYCLE SAGA', W / 2, ry + 32, '#dfe8ff', 8, 'center');

  // hero, big, mid-stride with blade raised
  const hero = buildHero();
  const big = scaled(hero.victory, 3);
  const blade = scaled(plungerBlade().up, 3);
  shadow(g, W / 2, 289, 30);
  g.drawImage(blade, 197, 146);
  g.drawImage(big, Math.round(W / 2 - big.width / 2), 290 - big.height);
  for (const [sx, sy] of [
    [W / 2 + 30, 170],
    [W / 2 + 44, 186],
    [W / 2 - 40, 210],
  ])
    sparkle(g, sx, sy);

  // monsters lurking at the sides
  const m = buildMonsters();
  stand(g, scaled(m.lobber[0], 2), 70, 296);
  stand(g, scaled(m.bruteL[0], 2), 318, 296);
  g.drawImage(scaled(m.moth[0], 2), 286, 150);

  if (menu) {
    const menuY = 160;
    frame(g, 16, menuY - 6, 104, 48, 'rgba(10,15,40,0.85)');
    drawText(g, 'NEW GAME', 36, menuY + 6, '#ffffff');
    drawText(g, 'CONTINUE', 36, menuY + 22, '#9aa3c8');
    if (Math.floor(t * 2) % 2 === 0) drawText(g, '>', 24, menuY + 6, '#ffe066');
    drawText(g, 'PRESS START', 68, menuY + 50, Math.floor(t * 2) % 2 ? '#ffffff' : '#ffe066', 8, 'center');
  }
  drawText(g, 'CURBSIDE LAUNDRIES PRESENTS', W / 2, H - 11, '#cfe0ff', 8, 'center');
  return c;
}

// ---------------------------------------------------------------------------
// Overworld village
// ---------------------------------------------------------------------------
const VILLAGE = [
  'TTTTTTTT,,TTTTTT',
  'T.......,,.....T',
  'T.......,,.....T',
  'T.......,,.....T',
  'T....,.cccc....T',
  ',,,,,,,cccc,,,,,',
  'T.F....cccc..F.T',
  'T......cccc....T',
  'T.F.....,,..~~~T',
  'T...F...,,..~~~T',
  'TTTTTTTT,,TTTTTT',
];

function village(): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const oy = HUD_H;
  g.drawImage(paintGround(VILLAGE, 3), 0, oy);
  const trees = [tree(1), tree(2), tree(3)];
  const draws: { y: number; f: () => void }[] = [];
  VILLAGE.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      if (row[tx] !== 'T') continue;
      const im = trees[(tx * 7 + ty * 3) % 3];
      draws.push({ y: oy + ty * T + T, f: () => g.drawImage(im, tx * T + T / 2 - 17, oy + ty * T + T - 34) });
    }
  });
  draws.sort((a, b) => a.y - b.y).forEach((d) => d.f());

  g.drawImage(laundromat(), 6, oy + 4);
  g.drawImage(shop(), 262, oy + 14);
  g.drawImage(fountain(), 180, oy + 108);
  g.drawImage(clothesline(9), 34, oy + 178);
  stand(g, signPost(), 20, oy + 144, 0.2);
  stand(g, bush(4), 336, oy + 120);
  stand(g, bush(8), 132, oy + 238);
  stand(g, boulder(2), 252, oy + 238);
  stand(g, bush(5), 230, oy + 98);

  const m = buildMonsters();
  const hero = buildHero();
  const icons = buildIcons();
  stand(g, m.granny, 98, oy + 120);
  // speech bubble hint over granny
  frame(g, 80, oy + 68, 36, 16, '#ffffff', '#1c3488');
  drawText(g, '!!', 98, oy + 72, '#be2730', 8, 'center', null);

  stand(g, hero.walk.right[0], 170, oy + 150);
  stand(g, m.lobber[1], 300, oy + 150);
  g.drawImage(m.lintWad, 262, oy + 132);
  g.drawImage(m.lintWad, 240, oy + 133);
  stand(g, m.bruteL[0], 352, oy + 168);
  g.drawImage(m.pin, 326, oy + 150);
  g.drawImage(m.moth[0], 300, oy + 196);
  const q = quarter('lg');
  g.drawImage(q, 140, oy + 196);
  g.drawImage(q, 150, oy + 204);
  g.drawImage(heart(2), 214, oy + 216);
  drawHud(g, 0, 0, W, hudBase({}), icons);
  return c;
}

// ---------------------------------------------------------------------------
// Dungeon room
// ---------------------------------------------------------------------------
function dungeon(): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const oy = HUD_H;
  const th = LINT_LAIR;
  g.drawImage(dungeonFrame(th, { n: 'locked', s: 'open', w: 'open', e: 'shut' }), 0, oy);
  const at = (tx: number, ty: number) => [tx * T, oy + ty * T] as const;
  g.drawImage(brazier(0.2), 96 - 10, oy + 8);
  g.drawImage(brazier(0.9), 288 - 10, oy + 8);
  const block = pushBlock(th);
  for (const [tx, ty] of [
    [6, 4],
    [8, 4],
    [9, 4],
  ]) {
    const [x, y] = at(tx, ty);
    g.drawImage(block, x, y);
  }
  {
    const [x, y] = at(7, 4);
    g.drawImage(block, x, y + 9);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x, y, T, 9);
  }
  const st = statue(th);
  for (const [tx, ty] of [
    [2, 2],
    [13, 2],
    [2, 8],
    [13, 8],
  ]) {
    const [x, y] = at(tx, ty);
    g.drawImage(st, x, y + T - 30);
  }
  {
    const [x, y] = at(10, 6);
    g.drawImage(floorSwitch(false), x, y);
  }
  for (const [x, y, s] of [
    [120, 100, 1],
    [250, 210, 2],
    [300, 120, 3],
  ])
    g.drawImage(lintPile(s), x, oy + y - 48 + 48);
  {
    const [x, y] = at(12, 5);
    g.drawImage(chest(false), x, y);
  }
  const m = buildMonsters();
  const hero = buildHero();
  const blade = plungerBlade();
  const icons = buildIcons();
  stand(g, m.skeleton[0], 214, oy + 178);
  stand(g, m.skeleton[1], 112, oy + 214);
  g.drawImage(m.moth[1], 260, oy + 76);
  stand(g, m.wizard[1], 300, oy + 210);
  // hero swinging right at the skeleton
  const hx = 176,
    hy = oy + 178;
  stand(g, hero.attack.right, hx, hy);
  g.drawImage(blade.right, hx + 8, hy - 18);
  g.strokeStyle = 'rgba(220,240,255,0.85)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(hx + 6, hy - 12, 22, -1.2, 0.5);
  g.stroke();
  g.strokeStyle = 'rgba(160,210,255,0.5)';
  g.beginPath();
  g.arc(hx + 6, hy - 12, 18, -1.0, 0.4);
  g.stroke();
  for (const [sx, sy] of [
    [204, oy + 146],
    [210, oy + 160],
  ])
    sparkle(g, sx, sy);
  const k = smallKey();
  g.drawImage(k, 78, oy + 140);
  drawHud(
    g,
    0,
    0,
    W,
    hudBase({ area: 'LEVEL-1', hp: 7, keys: 0, map: { cols: 4, rows: 3, x: 2, y: 1, seen: (x, y) => !(x === 0 && y === 0) && !(x === 3 && y === 2) } }),
    icons,
  );
  return c;
}

// ---------------------------------------------------------------------------
// Item screen
// ---------------------------------------------------------------------------
function items(): HTMLCanvasElement {
  const c = canvas(W, H);
  const g = ctx(c);
  const icons = buildIcons();
  g.fillStyle = '#070a1a';
  g.fillRect(0, 0, W, H);
  // NES-style: the item screen pushes the HUD to the bottom
  const top = 0;
  drawText(g, 'INVENTORY', W / 2, top + 8, '#ffe066', 8, 'center');

  // selected item
  frame(g, 12, top + 24, 110, 92);
  drawText(g, 'USE ON B', 67, top + 32, '#9fc2ff', 8, 'center');
  frame(g, 47, top + 46, 40, 40, '#0d1330', '#3d66d1');
  g.drawImage(scaled(icons.frisbee, 2), 51, top + 50);
  drawText(g, 'FRISBEE', 67, top + 92, '#ffffff', 8, 'center');
  drawText(g, 'SHEET', 67, top + 102, '#ffffff', 8, 'center');

  // inventory grid
  frame(g, 130, top + 24, 242, 92);
  const inv: (ItemId | null)[] = ['frisbee', 'pod', 'spray', 'line', 'softener', null, null, null];
  inv.forEach((id, i) => {
    const x = 146 + (i % 4) * 56,
      y = top + 34 + Math.floor(i / 4) * 38;
    g.fillStyle = '#1a2450';
    g.fillRect(x, y, 30, 30);
    g.fillStyle = '#0d1330';
    g.fillRect(x + 1, y + 1, 28, 28);
    if (id) g.drawImage(icons[id], x + 7, y + 7);
    if (id === 'pod') drawText(g, '6', x + 30, y + 22, '#ffffff', 8, 'right');
    if (i === 0) {
      g.strokeStyle = '#ffe066';
      g.lineWidth = 2;
      g.strokeRect(x - 2, y - 2, 34, 34);
      g.fillStyle = '#ffe066';
      for (const [cx, cy] of [
        [x - 3, y - 3],
        [x + 31, y - 3],
        [x - 3, y + 31],
        [x + 31, y + 31],
      ])
        g.fillRect(cx, cy, 4, 4);
    }
  });

  // equipment + quest
  frame(g, 12, top + 124, 176, 76);
  drawText(g, 'EQUIPMENT', 100, top + 132, '#9fc2ff', 8, 'center');
  const eq: [ItemId, string, boolean][] = [
    ['blade', 'BLADE', true],
    ['shield', 'BOARD', true],
    ['wand', 'WAND', false],
  ];
  eq.forEach(([id, name, have], i) => {
    const x = 28 + i * 54;
    g.fillStyle = '#0d1330';
    g.fillRect(x, top + 146, 30, 30);
    g.globalAlpha = have ? 1 : 0.25;
    g.drawImage(icons[id], x + 7, top + 153);
    g.globalAlpha = 1;
    drawText(g, have ? name : '???', x + 15, top + 182, have ? '#ffffff' : '#5d6b9a', 8, 'center');
  });
  frame(g, 196, top + 124, 176, 76);
  drawText(g, 'FRESH CRYSTALS', 284, top + 132, '#9fc2ff', 8, 'center');
  for (let i = 0; i < 2; i++) {
    const x = 236 + i * 64;
    g.fillStyle = '#0d1330';
    g.fillRect(x, top + 146, 32, 32);
    if (i === 0) g.drawImage(scaled(icons.crystal, 2), x, top + 146);
    else drawText(g, '?', x + 16, top + 158, '#5d6b9a', 8, 'center');
  }
  drawText(g, '1 / 2', 284, top + 184, '#ffffff', 8, 'center');

  frame(g, 12, top + 206, 360, 50, '#121a3a');
  drawText(g, 'Toss it like a frisbee. It stuns', 24, top + 216, '#dfe8ff');
  drawText(g, 'foes and fetches far-off loot.', 24, top + 230, '#dfe8ff');
  drawText(g, 'PAUSED', 360, top + 244, '#ffe066', 8, 'right');
  drawHud(g, 0, RH, W, hudBase({ hp: 10, maxHearts: 7 }), icons);
  return c;
}

// ---------------------------------------------------------------------------
// Dev sheets
// ---------------------------------------------------------------------------
function sheet(): HTMLCanvasElement {
  const hero = buildHero();
  const blade = plungerBlade();
  const c = canvas(W + 40, 236);
  const g = ctx(c);
  g.fillStyle = '#d9dde6';
  g.fillRect(0, 0, c.width, c.height);
  const row = (label: string, imgs: HTMLCanvasElement[], y: number) => {
    drawText(g, label, 6, y + 12, '#1c3488', 8, 'left', null);
    imgs.forEach((im, i) => g.drawImage(im, 70 + i * 36, y));
  };
  row('DOWN', [...hero.walk.down, hero.idle.down[0], hero.attack.down], 4);
  row('UP', [...hero.walk.up, hero.idle.up[0], hero.attack.up], 40);
  row('RIGHT', [...hero.walk.right, hero.idle.right[0], hero.attack.right], 76);
  row('LEFT', [...hero.walk.left, hero.idle.left[0], hero.attack.left], 112);
  row('FX', [hero.hit, hero.victory], 148);
  g.drawImage(blade.up, 160, 152);
  g.drawImage(blade.right, 180, 160);
  const m = buildMonsters();
  [m.lobber[0], m.lobber[1], m.brute[0], m.brute[1], m.moth[0], m.moth[1], m.skeleton[0], m.wizard[1], m.mimic[0], m.mimic[1], m.granny, m.lintWad, m.pin].reduce((x, im) => {
    g.drawImage(im, x, 200);
    return x + im.width + 3;
  }, 4);
  return c;
}

/** Character sheet in the same layout as the reference art, for review. */
function heroSheet(): HTMLCanvasElement {
  const hero = buildHero();
  const blade = plungerBlade();
  const icons = buildIcons();
  const c = canvas(W, H);
  const g = ctx(c);
  g.fillStyle = '#e4e7ee';
  g.fillRect(0, 0, W, H);
  drawText(g, 'CAPTAIN LAUNDRY', W / 2, 6, '#1c3488', 16, 'center', null);
  const sec = (label: string, y: number) => {
    drawText(g, label, W / 2, y, '#1c3488', 8, 'center', null);
    g.fillStyle = '#9aa6c8';
    g.fillRect(12, y + 4, W / 2 - textImg(label, '#000', 8, null).width / 2 - 20, 1);
    g.fillRect(W / 2 + textImg(label, '#000', 8, null).width / 2 + 8, y + 4, W / 2 - textImg(label, '#000', 8, null).width / 2 - 20, 1);
  };
  const big = scaled(hero.idle.down[0], 3);
  shadow(g, 52, 130, 26);
  g.drawImage(big, 52 - big.width / 2, 132 - big.height);
  drawText(g, 'IDLE x3', 52, 138, '#1c3488', 8, 'center', null);
  const bigSide = scaled(hero.idle.right[0], 3);
  shadow(g, 140, 130, 22);
  g.drawImage(bigSide, 140 - bigSide.width / 2, 132 - bigSide.height);
  drawText(g, 'SIDE x3', 140, 138, '#1c3488', 8, 'center', null);
  const bigBack = scaled(hero.idle.up[0], 3);
  shadow(g, 228, 130, 26);
  g.drawImage(bigBack, 228 - bigBack.width / 2, 132 - bigBack.height);
  drawText(g, 'BACK x3', 228, 138, '#1c3488', 8, 'center', null);
  const bigV = scaled(hero.victory, 3);
  shadow(g, 320, 130, 26);
  g.drawImage(bigV, 320 - bigV.width / 2, 132 - bigV.height);
  drawText(g, 'VICTORY', 320, 138, '#1c3488', 8, 'center', null);
  sec('4-FRAME WALK, 32x32 IN-GAME', 154);
  const dirs = ['down', 'up', 'right', 'left'] as const;
  dirs.forEach((d, di) => {
    hero.walk[d].forEach((im, i) => {
      const x = 14 + di * 92 + i * 22,
        y = 168 + (i % 2) * 0;
      g.drawImage(im, x - 5, y);
    });
  });
  sec('ATTACK, HIT AND VICTORY', 210);
  const fx: [HTMLCanvasElement, number, number][] = [
    [hero.attack.down, 30, 236],
    [hero.attack.up, 80, 236],
    [hero.attack.right, 130, 236],
    [hero.attack.left, 184, 236],
    [hero.hit, 254, 236],
    [hero.victory, 310, 236],
  ];
  for (const [im, x, y] of fx) g.drawImage(im, x, y);
  g.drawImage(blade.down, 30 + 18, 236 + 22);
  g.drawImage(blade.up, 80 + 19, 236 - 15);
  g.drawImage(blade.right, 130 + 24, 236 + 13);
  g.drawImage(blade.left, 184 - 16, 236 + 13);
  for (const [sx, sy] of [
    [252, 242],
    [290, 246],
    [284, 236],
  ])
    sparkle(g, sx, sy, '#7cc4ff');
  for (const [sx, sy] of [
    [312, 238],
    [344, 240],
    [338, 262],
  ])
    sparkle(g, sx, sy, '#f2c230');
  drawText(g, 'PLUNGER BLADE + IRONING BOARD', W / 2 - 16, 296, '#1c3488', 8, 'center', null);
  g.drawImage(icons.blade, W - 52, 290);
  g.drawImage(icons.shield, W - 30, 290);
  return c;
}

function mobileControls() {
  const el = document.getElementById('touch')!;
  el.innerHTML = `
    <div class="sys l"><div class="pill">MENU</div></div>
    <div class="sys r"><div class="pill">MAP</div></div>
    <div class="pad"><div class="arm h"></div><div class="arm v"></div><div class="hub"></div>
      <div class="tri t-up"></div><div class="tri t-down"></div><div class="tri t-left"></div><div class="tri t-right"></div></div>
    <div class="btns"><div class="btn b">B<small>ITEM</small></div><div class="btn a">A<small>BLADE</small></div></div>`;
}

export function renderMock(cv: HTMLCanvasElement, name: string) {
  let src: HTMLCanvasElement;
  switch (name) {
    case 'village':
      src = village();
      break;
    case 'dungeon':
      src = dungeon();
      break;
    case 'items':
      src = items();
      break;
    case 'sheet':
      src = sheet();
      break;
    case 'hero':
      src = heroSheet();
      break;
    default:
      src = title();
  }
  const mobile = new URLSearchParams(location.search).has('mobile');
  const layout = () => {
    if (!mobile) return present(cv, src);
    mobileControls();
    const vw = window.innerWidth,
      vh = window.innerHeight;
    if (vw > vh) present(cv, src, { x: 190, y: 0, w: vw - 380, h: vh });
    else present(cv, src, { x: 0, y: 0, w: vw, h: vh * 0.55 });
  };
  layout();
  window.addEventListener('resize', layout);
}

