import { Art } from './art';
import { AutoPlayer } from './auto';
import { sound } from './audio';
import { Input } from './input';
import { LEVELS } from './levels';
import { Cat, Controls, EMPTY, Sim } from './sim';

export const VIEW_W = 1920;
export const VIEW_H = 1080;
const SAVE_KEY = 'clps-save';

type Mode = 'title' | 'select' | 'play' | 'pause' | 'clear' | 'outro';

interface Save {
  unlocked: number;
  stars: number[];
}

function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as Save | null;
    if (raw && raw.unlocked >= 1) return { unlocked: raw.unlocked, stars: raw.stars ?? [] };
  } catch {
    /* fresh save */
  }
  return { unlocked: 1, stars: [0, 0, 0, 0, 0, 0, 0] };
}

function storeSave(save: Save) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

export class Game {
  mode: Mode = 'title';
  sim: Sim | null = null;
  level = 1;
  save = loadSave();
  auto = false;
  touchUi = false;
  private bot: AutoPlayer | null = null;
  private acc = 0;
  private camX = 0;
  private camY = 0;
  private clearStars = 0;
  private menu = 0;

  constructor(
    private art: Art,
    private input: Input,
    private canvas: HTMLCanvasElement,
  ) {}

  tapCanvas(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    const ox = (rect.width - VIEW_W * scale) / 2;
    const oy = (rect.height - VIEW_H * scale) / 2;
    const x = (clientX - rect.left - ox) / scale;
    const y = (clientY - rect.top - oy) / scale;
    if (this.mode === 'title') {
      this.mode = 'select';
      sound.play('select');
      return;
    }
    if (this.mode === 'select') {
      const row = Math.floor((y - 194) / 78);
      if (row >= 0 && row < LEVELS.length) {
        this.menu = row;
        if (row + 1 <= this.save.unlocked) {
          sound.play('select');
          this.startLevel(row + 1);
        }
      }
      return;
    }
    if (this.mode === 'clear') {
      if (this.level >= 7) this.mode = 'outro';
      else this.startLevel(this.level + 1);
      return;
    }
    if (this.mode === 'outro') this.mode = 'title';
    void x;
  }

  startLevel(id: number) {
    this.level = id;
    this.sim = new Sim(id);
    this.bot = this.auto ? new AutoPlayer(id) : null;
    this.mode = 'play';
    this.acc = 0;
    this.camX = 0;
    this.camY = 0;
    sound.startMusic(id === 7 ? 'boss' : 'sneak');
  }

  update(dt: number) {
    if (this.mode === 'title') {
      if (this.input.tap('Enter', 'Space', 'jump')) {
        sound.play('select');
        this.mode = 'select';
      }
      this.input.endFrame();
      return;
    }
    if (this.mode === 'select') {
      if (this.input.tap('ArrowRight', 'KeyD', 'right')) this.menu = Math.min(LEVELS.length - 1, this.menu + 1);
      if (this.input.tap('ArrowLeft', 'KeyA', 'left')) this.menu = Math.max(0, this.menu - 1);
      if (this.input.tap('Enter', 'Space', 'jump') && this.menu + 1 <= this.save.unlocked) {
        sound.play('select');
        this.startLevel(this.menu + 1);
      }
      if (this.input.tap('Escape', 'KeyP')) this.mode = 'title';
      this.input.endFrame();
      return;
    }
    if (this.mode === 'pause') {
      if (this.input.tap('Escape', 'KeyP', 'Enter')) this.mode = 'play';
      if (this.input.tap('KeyR')) this.startLevel(this.level);
      this.input.endFrame();
      return;
    }
    if (this.mode === 'clear') {
      if (this.input.tap('Enter', 'Space', 'jump')) {
        if (this.level >= 7) {
          this.mode = 'outro';
          sound.startMusic('title');
        } else this.startLevel(this.level + 1);
      }
      this.input.endFrame();
      return;
    }
    if (this.mode === 'outro') {
      if (this.input.tap('Enter', 'Space', 'Escape')) this.mode = 'title';
      this.input.endFrame();
      return;
    }

    const sim = this.sim;
    if (!sim) return;
    if (this.input.tap('Escape', 'KeyP') && !this.auto) {
      this.mode = 'pause';
      sound.play('pause');
      this.input.endFrame();
      return;
    }

    this.acc += Math.min(dt, 0.05);
    while (this.acc >= 1 / 60) {
      const controls = this.auto && this.bot ? this.bot.think(sim, 1 / 60) : this.input.consume();
      sim.update(1 / 60, controls);
      this.hear(sim);
      this.acc -= 1 / 60;
      if (sim.won) {
        this.onWin(sim);
        break;
      }
    }
    this.follow(sim);
  }

  private hear(sim: Sim) {
    for (const e of sim.events) {
      if (e.kind === 'jump') sound.play('jump');
      else if (e.kind === 'zoom') sound.play('zoom');
      else if (e.kind === 'shove' || e.kind === 'knock') sound.play('shove');
      else if (e.kind === 'swap') sound.play('swap');
      else if (e.kind === 'pickup' || e.kind === 'sock' || e.kind === 'treat' || e.kind === 'lint') sound.play('pickup');
      else if (e.kind === 'gate' || e.kind === 'door' || e.kind === 'jam') sound.play('gate');
      else if (e.kind === 'spot') sound.play('spot');
      else if (e.kind === 'bolt') sound.play('bolt');
    }
  }

  private onWin(sim: Sim) {
    this.clearStars = sim.stars();
    this.save.stars[this.level - 1] = Math.max(this.save.stars[this.level - 1] ?? 0, this.clearStars);
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(7, this.level + 1));
    storeSave(this.save);
    this.mode = 'clear';
    sound.play('win');
    if (this.auto && this.level < 7) this.startLevel(this.level + 1);
    else if (this.auto && this.level >= 7) this.mode = 'outro';
  }

  private follow(sim: Sim) {
    const cat = sim.cat();
    const tx = cat.x + cat.w / 2 - VIEW_W / 2;
    const ty = cat.y + cat.h / 2 - VIEW_H / 2;
    this.camX += (Math.max(0, Math.min(sim.level.w - VIEW_W, tx)) - this.camX) * 0.12;
    this.camY += (Math.max(0, Math.min(Math.max(0, sim.level.h - VIEW_H), ty)) - this.camY) * 0.12;
  }

  draw() {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const cssW = this.canvas.clientWidth || window.innerWidth;
    const cssH = this.canvas.clientHeight || window.innerHeight;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070b16';
    ctx.fillRect(0, 0, pw, ph);
    const scale = Math.min(pw / VIEW_W, ph / VIEW_H);
    const ox = (pw - VIEW_W * scale) / 2;
    const oy = (ph - VIEW_H * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (this.mode === 'title' || this.mode === 'select') this.drawTitle(ctx);
    else if (this.mode === 'outro') this.drawOutro(ctx);
    else this.drawPlay(ctx);

    const touch = document.getElementById('touch');
    if (touch) touch.hidden = !(this.touchUi && this.mode === 'play');
    if (this.mode === 'pause') this.banner(ctx, 'Paused', 'Esc to resume · R to restart');
    if (this.mode === 'clear') this.banner(ctx, 'Level clear!', `${'★'.repeat(this.clearStars)}${'☆'.repeat(3 - this.clearStars)}   Enter for the next room`);
  }

  private drawTitle(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(this.art.title, 0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(7, 11, 22, 0.28)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (this.mode === 'title') {
      this.text(ctx, this.touchUi ? 'Tap to start' : 'Press Enter to start', VIEW_W / 2, 980, 42, '#fff8ee');
      this.text(ctx, 'Percy shoves and zooms. Schmoe jumps high and gets scared.', VIEW_W / 2, 1030, 28, '#f2c14e');
      return;
    }
    ctx.fillStyle = '#070b16';
    ctx.fillRect(80, 36, 1760, 1008);
    this.text(ctx, this.touchUi ? 'Tap a room' : 'Choose a room', VIEW_W / 2, 150, 54, '#fff8ee');
    LEVELS.forEach((level, i) => {
      const y = 230 + i * 78;
      const locked = i + 1 > this.save.unlocked;
      const active = i === this.menu;
      ctx.fillStyle = active ? 'rgba(242, 193, 78, 0.22)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(280, y - 36, 1360, 64);
      this.text(ctx, `${level.id}. ${level.name}${locked ? '  · locked' : ''}`, 340, y, 34, locked ? '#8b93a7' : '#fff8ee', 'left');
      const stars = this.save.stars[i] ?? 0;
      this.text(ctx, locked ? '' : '★'.repeat(stars) + '☆'.repeat(3 - stars), 1560, y, 30, '#f2c14e', 'right');
    });
  }

  private drawOutro(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(this.art.outro, 0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(7, 11, 22, 0.45)';
    ctx.fillRect(0, 860, VIEW_W, 220);
    this.text(ctx, 'Ironing Girl pulls up. Captain Laundry is free!', VIEW_W / 2, 940, 42, '#fff8ee');
    this.text(ctx, 'Percy and Schmoe ride home in the getaway car.', VIEW_W / 2, 1000, 30, '#f2c14e');
  }

  private drawPlay(ctx: CanvasRenderingContext2D) {
    const sim = this.sim;
    if (!sim) return;
    const bg = this.art.bg[sim.level.bg];
    const span = Math.max(1, sim.level.w - VIEW_W);
    const pan = (this.camX / span) * VIEW_W * 0.18;
    ctx.drawImage(bg, -pan, -this.camY * 0.08, VIEW_W * 1.18, VIEW_H * 1.08);

    ctx.save();
    ctx.translate(-this.camX, -this.camY);
    this.drawWorld(ctx, sim);
    ctx.restore();
    this.drawHud(ctx, sim);
  }

  private drawWorld(ctx: CanvasRenderingContext2D, sim: Sim) {
    for (const p of sim.platforms) {
      const y = sim.platformY(p);
      if (p.kind === 'ground') {
        ctx.fillStyle = 'rgba(18, 22, 34, 0.55)';
        ctx.fillRect(p.x, y, p.w, p.h);
        ctx.fillStyle = '#3a4158';
        ctx.fillRect(p.x, y, p.w, 10);
      } else if (p.kind === 'car') {
        ctx.fillStyle = '#1d2c4a';
        roundRect(ctx, p.x, y, p.w, 70, 16);
        ctx.fill();
        ctx.fillStyle = '#8fd0ff';
        ctx.fillRect(p.x + 40, y + 12, 90, 28);
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(p.x + 70, y + 68, 16, 0, Math.PI * 2);
        ctx.arc(p.x + p.w - 70, y + 68, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'washer' || p.kind === 'dryer') {
        const bodyH = Math.max(72, p.h);
        ctx.fillStyle = '#c5cedb';
        roundRect(ctx, p.x, y, p.w, bodyH, 14);
        ctx.fill();
        ctx.fillStyle = '#8e99ad';
        ctx.fillRect(p.x + 10, y + 10, p.w - 20, 12);
        const doors = Math.max(1, Math.round(p.w / 160));
        for (let i = 0; i < doors; i++) {
          const cx = p.x + ((i + 0.5) * p.w) / doors;
          if (sim.level.boss && cx > 1620 && cx < 1920) continue;
          ctx.fillStyle = '#1b2438';
          ctx.beginPath();
          ctx.arc(cx, y + bodyH * 0.58, Math.min(28, bodyH * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f2c14e';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = p.kind === 'duct' ? '#8b95a8' : '#6a4a32';
        roundRect(ctx, p.x, y, p.w, Math.max(18, p.oneWay ? 22 : Math.min(p.h, 36)), 8);
        ctx.fill();
      }
    }
    for (const h of sim.level.hazards) {
      if (h.kind === 'light' || h.kind === 'flash') {
        const on = h.kind === 'light' ? !sim.lightBlocked() : sim.hazardActive(h);
        if (!on) continue;
        ctx.fillStyle = 'rgba(255, 214, 90, 0.22)';
        ctx.fillRect(h.x, h.y, h.w, h.h);
      } else if (h.kind === 'hanger') {
        ctx.fillStyle = '#c9d0de';
        ctx.fillRect(sim.hangerX(h), h.y, h.w, h.h);
      } else if (sim.hazardActive(h)) {
        ctx.fillStyle = h.kind === 'steam' ? 'rgba(220, 230, 255, 0.35)' : 'rgba(255, 120, 90, 0.28)';
        ctx.fillRect(h.x, h.y, h.w, h.h);
      }
    }
    for (const g of sim.gates) {
      const closed = (g.h - g.gap) * g.shut;
      ctx.fillStyle = '#8d97ad';
      ctx.fillRect(g.x, g.y, g.w, Math.max(8, closed));
    }
    if (sim.level.boss) {
      const open = sim.doorOpen > 0 || sim.jammed >= 3;
      ctx.fillStyle = '#9aa6b8';
      roundRect(ctx, 1648, 1048, 96, 232, 12);
      ctx.fill();
      ctx.fillStyle = open ? '#1d6b4a' : '#243044';
      ctx.beginPath();
      ctx.arc(1696, 1168, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = open ? '#7dffa8' : '#f2c14e';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.drawImage(this.art.captain, 1760, 1280 - 220, 120, 220);
    }
    for (const b of sim.pushables) {
      if (b.kind === 'cart') {
        ctx.fillStyle = '#cfd6e2';
        roundRect(ctx, b.x, b.y + 18, b.w, b.h - 28, 8);
        ctx.fill();
        ctx.strokeStyle = '#8b95a8';
        ctx.lineWidth = 5;
        ctx.strokeRect(b.x + 8, b.y, b.w - 16, 28);
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(b.x + 28, b.y + b.h - 8, 12, 0, Math.PI * 2);
        ctx.arc(b.x + b.w - 28, b.y + b.h - 8, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'drum') {
        ctx.fillStyle = '#2f5f96';
        roundRect(ctx, b.x, b.y, b.w, b.h, 16);
        ctx.fill();
        ctx.fillStyle = '#d9e6f5';
        ctx.fillRect(b.x + 10, b.y + 16, b.w - 20, 10);
      } else {
        ctx.fillStyle = '#c9843a';
        roundRect(ctx, b.x, b.y + 16, b.w, b.h - 16, 10);
        ctx.fill();
        ctx.strokeStyle = '#f0d2a0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, b.y + 18, 22, Math.PI, 0);
        ctx.stroke();
      }
    }
    for (const item of sim.level.collectibles) {
      if (sim.taken.has(item.id)) continue;
      if (item.kind === 'sock') {
        ctx.fillStyle = '#f7f3ea';
        roundRect(ctx, item.x - 10, item.y - 18, 16, 28, 6);
        ctx.fill();
        ctx.fillRect(item.x - 10, item.y + 4, 26, 12);
      } else if (item.kind === 'treat') {
        ctx.fillStyle = '#e0a23a';
        ctx.beginPath();
        ctx.ellipse(item.x, item.y, 14, 10, 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#d7c8ff';
        ctx.beginPath();
        ctx.arc(item.x, item.y, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const p of sim.level.pickups) {
      if (sim.flags[p.id]) continue;
      ctx.fillStyle = '#1b2438';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(18, p.r), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.id.startsWith('btn') ? '#ff6b6b' : '#7ee0ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(12, p.r * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    const exit = sim.level.exit;
    ctx.fillStyle = 'rgba(20, 28, 44, 0.72)';
    ctx.fillRect(exit.x + 24, exit.y + 20, exit.w - 48, exit.h - 20);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 8;
    ctx.strokeRect(exit.x + 24, exit.y + 20, exit.w - 48, exit.h - 20);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(exit.x + exit.w - 48, exit.y + exit.h * 0.55, 7, 0, Math.PI * 2);
    ctx.fill();

    this.drawCat(ctx, sim, sim.cats.percy);
    if (sim.level.solo !== 'percy') this.drawCat(ctx, sim, sim.cats.schmoe);
  }

  private drawCat(ctx: CanvasRenderingContext2D, sim: Sim, cat: Cat) {
    const scared = cat.id === 'schmoe' && (sim.fear > 45 || cat.bolted > 0);
    const img =
      cat.id === 'percy'
        ? cat.zoomT > 0
          ? this.art.percyDash
          : this.art.percyStand
        : scared
          ? this.art.schmoeScared
          : this.art.schmoeStand;
    const drawH = cat.id === 'percy' ? (cat.zoomT > 0 ? 120 : 168) : scared ? 150 : 156;
    const drawW = (img.width / img.height) * drawH;
    const bob = cat.onGround ? Math.sin(cat.anim) * 3 : 0;
    let drawX = cat.x + cat.w / 2;
    if (!sim.level.solo && cat.id !== sim.active) {
      const lead = sim.cats[sim.active];
      const leadX = lead.x + lead.w / 2;
      const gap = drawX - leadX;
      const minGap = 168;
      if (Math.abs(gap) < minGap) drawX = leadX + (gap === 0 ? -1 : Math.sign(gap)) * minGap;
    }
    ctx.save();
    ctx.translate(drawX, cat.y + cat.h + bob);
    ctx.scale(cat.face, 1);
    ctx.globalAlpha = cat.id === sim.active ? 1 : 0.92;
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
    if (cat.id === sim.active) {
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(cat.x + cat.w / 2, cat.y - 18);
      ctx.lineTo(cat.x + cat.w / 2 - 12, cat.y - 36);
      ctx.lineTo(cat.x + cat.w / 2 + 12, cat.y - 36);
      ctx.fill();
    }
  }

  private drawHud(ctx: CanvasRenderingContext2D, sim: Sim) {
    ctx.fillStyle = 'rgba(7, 11, 22, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, 92);
    ctx.drawImage(this.art.percyPortrait, 24, 10, 72, 72);
    ctx.drawImage(this.art.schmoePortrait, 108, 10, 72, 72);
    ctx.strokeStyle = sim.active === 'percy' ? '#f2c14e' : 'transparent';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 10, 72, 72);
    ctx.strokeStyle = sim.active === 'schmoe' ? '#f2c14e' : 'transparent';
    ctx.strokeRect(108, 10, 72, 72);
    this.text(ctx, sim.level.name, 210, 40, 32, '#fff8ee', 'left');
    this.text(ctx, sim.message || sim.level.blurb, 210, 74, 24, '#f2c14e', 'left');
    this.text(ctx, `Socks ${sim.taken.size}/${sim.level.collectibles.length}`, 1280, 36, 28, '#fff8ee', 'left');
    if (sim.level.solo !== 'percy') {
      this.text(ctx, 'Schmoe fear', 1280, 70, 20, '#fff8ee', 'left');
      ctx.fillStyle = '#2a3148';
      ctx.fillRect(1420, 62, 240, 16);
      ctx.fillStyle = sim.fear > 70 ? '#ff6b6b' : '#7ee0ff';
      ctx.fillRect(1420, 62, 240 * (sim.fear / 100), 16);
    }
    this.text(ctx, sound.muted ? 'Muted' : 'Sound on', 1860, 36, 22, '#fff8ee', 'right');
  }

  private banner(ctx: CanvasRenderingContext2D, title: string, sub: string) {
    ctx.fillStyle = 'rgba(7, 11, 22, 0.72)';
    ctx.fillRect(360, 400, 1200, 240);
    this.text(ctx, title, VIEW_W / 2, 490, 64, '#fff8ee');
    this.text(ctx, sub, VIEW_W / 2, 560, 32, '#f2c14e');
  }

  private text(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    align: CanvasTextAlign = 'center',
  ) {
    ctx.font = `700 ${size}px Fredoka, Trebuchet MS, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function idleControls(): Controls {
  return { ...EMPTY };
}
