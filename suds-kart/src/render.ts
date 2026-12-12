// Pseudo-3D road renderer. Segments are projected near to far (curves bend the road by
// accumulating an x offset, hills come from each segment's height), then painted far to
// near with their sprites, so hill crests hide whatever is behind them.
import { canvas, ctx, silhouette } from '../../quest/src/gfx';
import type { Art } from './art';
import { BG_W } from './art';
import { Kart, Race, ROAD_W } from './race';
import { RACERS, SOX, SOY, SPIN_N, SW } from './racers';
import { Feat, SEG, Seg, Theme } from './tracks';

export const W = 480,
  H = 270;
export const CAM_D = 1 / Math.tan((50 * Math.PI) / 180);
/** Road half width on screen at the player's kart, in buffer pixels. */
const ROAD_AT_PLAYER = 150;
export const PLAYER_Z = (CAM_D * ROAD_W * (W / 2)) / ROAD_AT_PLAYER;
const CAM_H = 1060;
const HZ = 96;
const DRAW = 210;
/** World units per sprite pixel, so a kart beside the camera's target is drawn at 1:1. */
export const SPR = 2 / ((CAM_D / PLAYER_Z) * W);
const HW = W / 2;

const mod = (a: number, n: number) => ((a % n) + n) % n;

const PART_COL: Record<string, string[]> = {
  spark0: ['#ffffff', '#dfe8ff'],
  spark: ['#5cf4ff', '#3d8bff', '#ffffff'],
  spark2: ['#ffa431', '#ffe066', '#ff6b2c'],
  bubble: ['#d6f1ff', '#8acdf2', '#ffffff'],
  steam: ['#ffffff', '#e2e9f5', '#c2cee2'],
  dust: ['#d3ad74', '#b58a55', '#ead19c'],
  foam: ['#ffffff', '#e7f6ff', '#c4e8ff'],
  splash: ['#8acdf2', '#d6f1ff', '#4ea4e0'],
  lint: ['#bbb7cd', '#948fab', '#dfdcea'],
  suds: ['#ffffff', '#b4f2b8', '#d6f1ff'],
  splat: ['#c22f5c', '#e25a82', '#9c1c44'],
  sparkle: ['#b27ff0', '#4fdae6', '#ffffff'],
  zap: ['#fff27a', '#ffffff', '#5cf4ff'],
  bit: ['#5cf4ff', '#ffffff', '#ff8ad8', '#ffe066'],
  rainbow: ['#ff3fb4', '#ffa431', '#ffe066', '#7dff8a', '#2ef2ff', '#8e4fd2'],
  smoke: ['#dfe8f4', '#c4ccd8'],
};
const RAINBOW = ['#ff3fb4', '#ffa431', '#ffe066', '#7dff8a', '#2ef2ff', '#8e4fd2'];
const SPARK_COLS = [
  ['#ffffff', '#dfe8ff', '#b9c6e8'],
  ['#5cf4ff', '#3d8bff', '#ffffff', '#a8f4f8'],
  ['#ffa431', '#ffe066', '#ff6b2c', '#ffffff'],
];

export class Renderer {
  bgX = 0;
  roll = 0;
  shake = 0;
  private X1 = new Float32Array(DRAW);
  private Y1 = new Float32Array(DRAW);
  private S1 = new Float32Array(DRAW);
  private X2 = new Float32Array(DRAW);
  private Y2 = new Float32Array(DRAW);
  private S2 = new Float32Array(DRAW);
  private vis = new Uint8Array(DRAW);
  private tint = canvas(SW, 60);
  private tg = ctx(this.tint);
  private boxSegs = new Map<number, number[]>();
  private boxTrack: unknown = null;
  private whites = new Map<HTMLCanvasElement, HTMLCanvasElement>();

  constructor(public art: Art) {}

  /** Advance parallax and camera roll from the followed kart. */
  step(race: Race, dt: number) {
    const k = race.focus;
    const s = race.segAt(k.prog);
    const sp = k.speed / 12000;
    this.bgX += s.curve * sp * dt * 46;
    const want = -s.curve * sp * 0.007;
    this.roll += (want - this.roll) * Math.min(1, dt * 3);
    this.shake = Math.max(0, this.shake - dt * 18);
  }

  draw(g: CanvasRenderingContext2D, race: Race, t: number) {
    const tr = race.track;
    const th = tr.theme;
    const segs = tr.segs;
    const N = segs.length;
    const L = race.L;
    const focus = race.focus;
    if (this.boxTrack !== tr) {
      this.boxTrack = tr;
      this.boxSegs.clear();
      tr.boxes.forEach((b, i) => {
        const a = this.boxSegs.get(b.seg) ?? [];
        a.push(i);
        this.boxSegs.set(b.seg, a);
      });
    }
    const camZ = mod(focus.prog - PLAYER_Z, L);
    const camX = this.camX(focus);
    const camY = race.heightAt(focus.prog) + CAM_H;
    const baseI = Math.floor(camZ / SEG);
    const basePct = (camZ % SEG) / SEG;

    g.save();
    const sx = this.shake > 0 ? Math.round((Math.random() - 0.5) * this.shake) : 0,
      sy = this.shake > 0 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    g.translate(W / 2 + sx, H * 0.8 + sy);
    g.rotate(this.roll);
    g.translate(-W / 2, -H * 0.8);
    this.sky(g, th);

    // ---- project, near to far
    let x = 0,
      dx = -(segs[baseI].curve * basePct);
    let maxy = H + 40;
    for (let n = 0; n < DRAW; n++) {
      const s = segs[(baseI + n) % N];
      const zOff = baseI + n >= N ? L : 0;
      const z1 = s.i * SEG + zOff - camZ,
        z2 = z1 + SEG;
      this.vis[n] = 0;
      if (z1 <= 1) {
        x += dx;
        dx += s.curve;
        continue;
      }
      const s1 = CAM_D / z1,
        s2 = CAM_D / z2;
      this.S1[n] = s1;
      this.S2[n] = s2;
      this.X1[n] = HW + s1 * (x - camX) * HW;
      this.X2[n] = HW + s2 * (x + dx - camX) * HW;
      this.Y1[n] = HZ - s1 * (s.y1 - camY) * HW;
      this.Y2[n] = HZ - s2 * (s.y2 - camY) * HW;
      x += dx;
      dx += s.curve;
      if (this.Y2[n] >= this.Y1[n] || this.Y2[n] >= maxy) continue;
      this.vis[n] = 1;
      maxy = this.Y2[n];
    }

    // ---- bucket moving things by segment
    const buckets = new Map<number, { pct: number; f: () => void }[]>();
    const put = (prog: number, f: (n: number, pct: number) => void) => {
      const z = mod(prog, L);
      const n = mod(Math.floor(z / SEG) - baseI, N);
      if (n >= DRAW) return;
      const pct = (z % SEG) / SEG;
      const a = buckets.get(n) ?? [];
      a.push({ pct, f: () => f(n, pct) });
      buckets.set(n, a);
    };
    for (const k of race.karts) put(k.prog, (n, pct) => this.kart(g, race, k, n, pct, camX, t));
    for (const h of race.hazards) put(h.prog, (n, pct) => this.thing(g, this.art.slick, n, pct, h.x, 0, 1.1));
    for (const s of race.shots)
      put(s.prog, (n, pct) => {
        this.shadowAt(g, n, pct, s.x, 0.5);
        this.thing(g, this.art.items[s.kind], n, pct, s.x, 60 + Math.abs(Math.sin(t * 14)) * 30, 0.9);
      });
    for (const p of race.parts) put(p.prog, (n, pct) => this.particle(g, p.kind, p.size, p.t / p.life, n, pct, p.x, p.y));

    // ---- paint, far to near
    for (let n = DRAW - 1; n >= 0; n--) {
      const s = segs[(baseI + n) % N];
      if (this.vis[n]) this.segment(g, th, s, n, t);
      if (this.S1[n] <= 0) continue;
      if (s.props.length || s.gate) this.props(g, s, n, t, th);
      const bx = this.boxSegs.get(s.i);
      if (bx && race.mode !== 'trial')
        for (const bi of bx) {
          const b = tr.boxes[bi];
          if (b.t > 0) continue;
          this.shadowAt(g, n, 0.5, b.x, 0.8);
          this.thing(g, this.art.box[Math.floor(t * 8 + bi) % 4], n, 0.5, b.x, 110 + Math.sin(t * 4 + bi) * 18, 1.25);
        }
      const bk = buckets.get(n);
      if (bk) {
        bk.sort((a, b) => b.pct - a.pct);
        for (const e of bk) e.f();
      }
    }
    // horizon haze
    const grd = g.createLinearGradient(0, HZ - 14, 0, HZ + 26);
    grd.addColorStop(0, th.fog + '00');
    grd.addColorStop(0.45, th.fog + (th.night ? '88' : 'aa'));
    grd.addColorStop(1, th.fog + '00');
    g.fillStyle = grd;
    g.fillRect(-60, HZ - 14, W + 120, 40);
    if (focus.boostT > 0.15 && race.mode !== 'attract') this.speedLines(g, t);
    g.restore();
  }

  camX(k: Kart) {
    return k.x * ROAD_W * 0.92;
  }

  /** Screen position of the followed kart, for HUD effects. */
  focusScreen() {
    return { x: W / 2, y: HZ + (CAM_D / PLAYER_Z) * CAM_H * HW };
  }

  private sky(g: CanvasRenderingContext2D, th: Theme) {
    const grd = g.createLinearGradient(0, -40, 0, HZ + 10);
    grd.addColorStop(0, th.sky[0]);
    grd.addColorStop(0.6, th.sky[1]);
    grd.addColorStop(1, th.sky[2]);
    g.fillStyle = grd;
    g.fillRect(-60, -60, W + 120, HZ + 70);
    g.fillStyle = th.grass[1];
    g.fillRect(-60, HZ, W + 120, H - HZ + 60);
    const sk = this.art.skies[th.id];
    const far = sk.far,
      near = sk.near;
    const fx = -mod(this.bgX * 0.35, BG_W),
      nx = -mod(this.bgX * 0.7, BG_W);
    for (let k = -1; k < 2; k++) g.drawImage(far, Math.round(fx + k * BG_W), HZ - far.height + 4);
    for (let k = -1; k < 2; k++) g.drawImage(near, Math.round(nx + k * BG_W), HZ - near.height + 2);
  }

  private quad(g: CanvasRenderingContext2D, n: number, a: number, b: number, col: string) {
    const x1 = this.X1[n],
      x2 = this.X2[n];
    const w1 = this.S1[n] * ROAD_W * HW,
      w2 = this.S2[n] * ROAD_W * HW;
    const y1 = Math.round(this.Y1[n]),
      y2 = Math.round(this.Y2[n]);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x1 + a * w1, y1);
    g.lineTo(x1 + b * w1, y1);
    g.lineTo(x2 + b * w2, y2);
    g.lineTo(x2 + a * w2, y2);
    g.closePath();
    g.fill();
  }

  private segment(g: CanvasRenderingContext2D, th: Theme, s: Seg, n: number, t: number) {
    const y1 = Math.round(this.Y1[n]),
      y2 = Math.round(this.Y2[n]);
    if (y1 <= y2) return;
    const band = Math.floor(s.i / 3) % 2;
    g.fillStyle = th.grass[band];
    g.fillRect(-60, y2, W + 120, y1 - y2);
    const big = y1 - y2 >= 1;
    if (th.id === 'dome' && big && s.i % 6 === 0) {
      g.fillStyle = '#3a1a7a';
      g.fillRect(-60, y2, W + 120, 1);
    }
    const rw = 0.16;
    const rc = th.rumble[Math.floor(s.i / 2) % th.rumble.length];
    this.quad(g, n, -1 - rw, -1, rc);
    this.quad(g, n, 1, 1 + rw, rc);
    this.quad(g, n, -1, 1, th.road[band]);
    if (th.tile && big) {
      const row = Math.floor(s.i / 2) % 2;
      for (let c = 0; c < 6; c++) if ((c + row) % 2 === 0) this.quad(g, n, -1 + c / 3, -1 + (c + 1) / 3, th.tile[(c + row) % 4 === 0 ? 1 : 0]);
    }
    if (th.edgeLine && big) {
      this.quad(g, n, -0.98, -0.94, th.edgeLine);
      this.quad(g, n, 0.94, 0.98, th.edgeLine);
    }
    if (th.lane && big && Math.floor(s.i / 4) % 2 === 0) {
      if (th.id === 'warehouse') {
        this.quad(g, n, -0.35, -0.32, th.lane);
        this.quad(g, n, 0.32, 0.35, th.lane);
      } else this.quad(g, n, -0.02, 0.02, th.lane);
    }
    for (const f of s.feats) this.feat(g, f, s, n, t);
  }

  private feat(g: CanvasRenderingContext2D, f: Feat, s: Seg, n: number, t: number) {
    switch (f.kind) {
      case 'start': {
        const row = s.i % 2;
        for (let c = 0; c < 10; c++) this.quad(g, n, -1 + c / 5, -1 + (c + 1) / 5, (c + row) % 2 ? '#16131f' : '#ffffff');
        break;
      }
      case 'boost': {
        const on = mod(s.i - Math.floor(t * 16), 4) < 2;
        this.quad(g, n, f.x0, f.x1, on ? '#ffe066' : '#ffa431');
        const m = (f.x0 + f.x1) / 2,
          hw = (f.x1 - f.x0) * 0.32;
        this.quad(g, n, m - hw, m + hw, on ? '#ff6b2c' : '#fff6c2');
        break;
      }
      case 'rainbow':
        this.quad(g, n, f.x0, f.x1, RAINBOW[mod(s.i - Math.floor(t * 18), RAINBOW.length)]);
        break;
      case 'puddle': {
        const w = (f.x1 - f.x0) / 2,
          m = (f.x0 + f.x1) / 2;
        const k = Math.sin(((s.i % 22) / 22) * Math.PI) * 0.9 + 0.1;
        this.quad(g, n, m - w * k, m + w * k, s.i % 3 ? '#4ea4e0' : '#8acdf2');
        break;
      }
      case 'conveyor': {
        this.quad(g, n, f.x0, f.x1, '#33363f');
        if (mod(s.i - Math.floor(t * 22), 5) === 0) this.quad(g, n, f.x0 + 0.04, f.x1 - 0.04, '#f2c21a');
        this.quad(g, n, f.x0, f.x0 + 0.03, '#868c99');
        this.quad(g, n, f.x1 - 0.03, f.x1, '#868c99');
        break;
      }
      case 'jump':
        this.quad(g, n, f.x0, f.x1, s.i % 2 ? '#be2730' : '#ffffff');
        break;
      case 'foam':
        this.quad(g, n, f.x0, f.x1, '#e7f6ff');
        break;
    }
  }

  private props(g: CanvasRenderingContext2D, s: Seg, n: number, t: number, th: Theme) {
    const sc = this.S1[n];
    const X = this.X1[n],
      Y = this.Y1[n];
    for (const p of s.props) {
      let frames = this.art.props[p.k];
      if (p.k === 'crowd' && th.night) frames = this.art.nightCrowd;
      const img = frames[Math.floor(t * 3 + s.i) % frames.length];
      const k = SPR * p.s * sc * HW;
      const w = img.width * k,
        h = img.height * k;
      if (w < 0.6) continue;
      const cx = X + sc * p.x * ROAD_W * HW;
      if (cx + w / 2 < -40 || cx - w / 2 > W + 40) continue;
      g.drawImage(img, Math.round(cx - w / 2), Math.round(Y - h), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    }
    // Gates between the camera and the followed kart would cover the screen.
    if (s.gate && n > 6) {
      const frames = this.art.gates[s.gate];
      const img = frames[Math.floor(t * 3) % frames.length];
      const w = sc * ROAD_W * HW * 2 * 1.32;
      const h = (img.height / img.width) * w;
      if (w > 2) g.drawImage(img, Math.round(X - w / 2), Math.round(Y - h * 1.05), Math.round(w), Math.round(h));
    }
  }

  private at(n: number, pct: number, x: number, y: number) {
    const sc = this.S1[n] + (this.S2[n] - this.S1[n]) * pct;
    const X = this.X1[n] + (this.X2[n] - this.X1[n]) * pct + sc * x * ROAD_W * HW;
    const Y = this.Y1[n] + (this.Y2[n] - this.Y1[n]) * pct - y * sc * HW;
    return { sc, X, Y };
  }

  private thing(g: CanvasRenderingContext2D, img: HTMLCanvasElement, n: number, pct: number, x: number, y: number, s: number) {
    if (this.S1[n] <= 0) return;
    const p = this.at(n, pct, x, y);
    const k = SPR * s * p.sc * HW;
    const w = img.width * k,
      h = img.height * k;
    if (w < 0.6) return;
    g.drawImage(img, Math.round(p.X - w / 2), Math.round(p.Y - h), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }

  private shadowAt(g: CanvasRenderingContext2D, n: number, pct: number, x: number, s: number) {
    if (this.S1[n] <= 0) return;
    const p = this.at(n, pct, x, 0);
    const r = 16 * s * SPR * p.sc * HW;
    if (r < 1) return;
    g.fillStyle = 'rgba(10,10,30,0.3)';
    g.beginPath();
    g.ellipse(p.X, p.Y - r * 0.1, r, r * 0.32, 0, 0, Math.PI * 2);
    g.fill();
  }

  private particle(g: CanvasRenderingContext2D, kind: string, size: number, age: number, n: number, pct: number, x: number, y: number) {
    if (this.S1[n] <= 0) return;
    const p = this.at(n, pct, x, y);
    const cols = PART_COL[kind] ?? ['#ffffff'];
    const grow = kind === 'steam' || kind === 'smoke' || kind === 'bubble' || kind === 'lint' || kind === 'foam' ? 1 + age * 1.6 : 1 - age * 0.5;
    const sz = Math.max(1, Math.round(size * grow * SPR * p.sc * HW));
    g.globalAlpha = kind === 'smoke' || kind === 'steam' ? 0.75 * (1 - age) : 1;
    g.fillStyle = cols[Math.floor((age * 7 + x * 13) % cols.length + cols.length) % cols.length];
    if (kind === 'bubble' && sz >= 3) {
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(Math.round(p.X), Math.round(p.Y), sz / 2, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(p.X - sz / 4), Math.round(p.Y - sz / 4), 1, 1);
    } else g.fillRect(Math.round(p.X - sz / 2), Math.round(p.Y - sz / 2), sz, sz);
    g.globalAlpha = 1;
  }

  /** Pick the kart frame: steering/drift poses from behind, or a turntable angle. */
  frameFor(k: Kart, view = 0): HTMLCanvasElement {
    const a = this.art.racers[RACERS.indexOf(k.def)];
    if (k.spinT > 0 || Math.abs(view) > 0.22) {
      const yaw = k.yaw - view;
      return a.spin[mod(Math.round((yaw / (Math.PI * 2)) * SPIN_N), SPIN_N)];
    }
    if (k.drift) return a.drift[k.drift > 0 ? 1 : 0][k.phase];
    const i = Math.max(0, Math.min(4, Math.round(k.steerVis * 2) + 2));
    return a.drive[i][k.phase];
  }

  private kart(g: CanvasRenderingContext2D, race: Race, k: Kart, n: number, pct: number, camX: number, t: number) {
    if (this.S1[n] <= 0) return;
    const hop = k.hopT > 0 ? Math.sin(((0.24 - k.hopT) / 0.24) * Math.PI) * 70 : 0;
    const base = this.at(n, pct, k.x, 0);
    const p = this.at(n, pct, k.x, k.y + hop);
    const scale = SPR * base.sc * HW;
    if (scale * SW < 2) return;
    const zc = mod(k.prog - (race.focus.prog - PLAYER_Z), race.L);
    const view = Math.atan2(k.x * ROAD_W - camX, Math.max(200, zc)) * 0.9;
    const img = this.frameFor(k, view);
    // shadow
    const r = 15 * scale;
    g.fillStyle = 'rgba(10,10,30,0.32)';
    g.beginPath();
    g.ellipse(base.X, base.Y - 1, r * (k.y > 0 ? 0.8 : 1), r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    const dw = SW * scale,
      dh = img.height * scale;
    const dx = Math.round(p.X - SOX * scale),
      dy = Math.round(p.Y - SOY * scale);
    let src = img;
    if (k.starT > 0) src = this.tinted(img, RAINBOW[Math.floor(t * 14) % RAINBOW.length], 0.45);
    else if ((k.shockT > 0 || k.hitT > 0) && Math.floor(t * 20) % 2 === 0) src = this.white(img);
    g.drawImage(src, dx, dy, Math.round(dw), Math.round(dh));
    if (k.boostT > 0 && k.spinT <= 0) this.flames(g, k, p.X, p.Y, scale, t);
    if (k.drift && k.charge > 0.12) this.sparks(g, k, p.X, p.Y, scale);
    if (k.shieldT > 0) {
      const cx = p.X,
        cy = p.Y - 20 * scale;
      const rr = 24 * scale;
      g.fillStyle = 'rgba(196,232,255,0.16)';
      g.strokeStyle = k.shieldT < 2 && Math.floor(t * 10) % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(214,241,255,0.9)';
      g.lineWidth = Math.max(1, Math.round(scale * 1.5));
      g.beginPath();
      g.ellipse(cx, cy, rr, rr * 0.85, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(Math.round(cx - rr * 0.55), Math.round(cy - rr * 0.6), Math.max(1, Math.round(3 * scale)), Math.max(1, Math.round(2 * scale)));
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + (i * Math.PI * 2) / 3;
        g.fillStyle = i % 2 ? '#ffc4db' : '#eaf4ff';
        const bs = Math.max(2, Math.round(4 * scale));
        g.fillRect(Math.round(cx + Math.cos(a) * rr - bs / 2), Math.round(cy + Math.sin(a) * rr * 0.4 - bs / 2), bs, bs);
      }
    }
  }

  /** Mini-turbo sparks at both rear wheels: white while charging, then blue, then orange. */
  private sparks(g: CanvasRenderingContext2D, k: Kart, x: number, y: number, s: number) {
    const lvl = k.charge >= 2.1 ? 2 : k.charge >= 0.95 ? 1 : 0;
    const cols = SPARK_COLS[lvl];
    for (const side of [-1, 1]) {
      const wx = x + side * 12 * s,
        wy = y - 2 * s;
      if (lvl) {
        g.globalAlpha = 0.35;
        g.fillStyle = cols[0];
        g.beginPath();
        g.arc(wx, wy, (5 + lvl * 2) * s, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      }
      const n = 4 + lvl * 3;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.15 + Math.random() * 0.7);
        const r = (2 + Math.random() * (6 + lvl * 4)) * s;
        const px = wx + Math.cos(a) * r * -side * 0.9 - side * 2 * s,
          py = wy - Math.sin(a) * r * 0.8;
        const sz = Math.max(1, Math.round((Math.random() < 0.3 ? 2 : 1) * s));
        g.fillStyle = cols[i % cols.length];
        g.fillRect(Math.round(px), Math.round(py), sz, sz);
      }
      const c = Math.max(2, Math.round(3 * s));
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(wx - c / 2), Math.round(wy - c / 2), c, c);
    }
  }

  /** Exhaust flames during any boost, coloured by what caused it. */
  private flames(g: CanvasRenderingContext2D, k: Kart, x: number, y: number, s: number, t: number) {
    const cols = k.boostKind === 3 ? [RAINBOW[Math.floor(t * 20) % RAINBOW.length], '#ffffff'] : k.boostKind === 2 ? ['#ff6b2c', '#ffa431', '#fff6c2'] : ['#3d8bff', '#5cf4ff', '#ffffff'];
    const f = 0.75 + Math.random() * 0.5;
    for (const side of [-1, 1]) {
      const fx = x + side * 6 * s,
        fy = y - 9 * s;
      const len = 12 * s * f,
        wd = 5 * s;
      cols.forEach((c, i) => {
        const k2 = 1 - i * 0.32;
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(fx - wd * k2, fy);
        g.lineTo(fx, fy - wd * k2 * 0.8);
        g.lineTo(fx + wd * k2, fy);
        g.lineTo(fx + side * 2 * s, fy + len * k2);
        g.closePath();
        g.fill();
      });
    }
  }

  /** Streaks rushing past the screen edges while the followed kart is boosting. */
  private speedLines(g: CanvasRenderingContext2D, t: number) {
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1;
    const cx = W / 2,
      cy = HZ + 20;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.floor(t * 30) * 0.37;
      const r0 = 150 + Math.random() * 60,
        r1 = r0 + 40 + Math.random() * 60;
      const ca = Math.cos(a),
        sa = Math.sin(a) * 0.62;
      g.beginPath();
      g.moveTo(cx + ca * r0, cy + sa * r0);
      g.lineTo(cx + ca * r1, cy + sa * r1);
      g.stroke();
    }
  }

  private tinted(img: HTMLCanvasElement, col: string, a: number) {
    const g = this.tg;
    if (this.tint.height !== img.height) {
      this.tint.height = img.height;
    }
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, this.tint.width, this.tint.height);
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = a;
    g.fillStyle = col;
    g.fillRect(0, 0, this.tint.width, this.tint.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    return this.tint;
  }

  private white(img: HTMLCanvasElement) {
    let w = this.whites.get(img);
    if (!w) {
      w = silhouette(img, '#ffffff');
      this.whites.set(img, w);
    }
    return w;
  }
}
