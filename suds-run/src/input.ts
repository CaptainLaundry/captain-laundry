// Keyboard, gamepad and on-screen touch controls all feed the same buttons.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'jump' | 'run' | 'start' | 'pause';

const KEYS: Record<string, Btn> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  KeyZ: 'jump',
  KeyK: 'jump',
  KeyX: 'run',
  KeyJ: 'run',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Enter: 'start',
  Escape: 'pause',
  KeyP: 'pause',
};

export class Input {
  private keys = new Set<Btn>();
  private touch = new Set<Btn>();
  private pad = new Set<Btn>();
  /** Presses shorter than a frame still register once. */
  private latch = new Set<Btn>();
  private prev = new Set<Btn>();
  private cur = new Set<Btn>();
  /** Buttons injected by the debug autoplayer. */
  bot = new Set<Btn>();
  onMute: (() => void) | null = null;
  touchUsed = false;
  padUsed = false;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        if (!e.repeat) this.onMute?.();
        return;
      }
      const b = KEYS[e.code];
      if (!b) return;
      e.preventDefault();
      if (!e.repeat) this.latch.add(b);
      this.keys.add(b);
    });
    window.addEventListener('keyup', (e) => {
      const b = KEYS[e.code];
      if (b) this.keys.delete(b);
    });
    window.addEventListener('blur', () => this.release());
  }

  release() {
    this.keys.clear();
    this.touch.clear();
  }

  /** Call once per frame before reading. */
  poll() {
    this.pad.clear();
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp) continue;
      const ax = gp.axes[0] ?? 0,
        ay = gp.axes[1] ?? 0;
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      const before = this.pad.size;
      if (ax < -0.4 || b(14)) this.pad.add('left');
      if (ax > 0.4 || b(15)) this.pad.add('right');
      if (ay < -0.5 || b(12)) this.pad.add('up');
      if (ay > 0.5 || b(13)) this.pad.add('down');
      if (b(0) || b(3)) this.pad.add('jump');
      if (b(1) || b(2) || b(6) || b(7)) this.pad.add('run');
      if (b(9)) this.pad.add('pause');
      if (b(8)) this.pad.add('start');
      if (this.pad.size > before) this.padUsed = true;
    }
    this.prev = this.cur;
    this.cur = new Set([...this.keys, ...this.touch, ...this.pad, ...this.latch, ...this.bot]);
    this.latch.clear();
  }

  /** After the first fixed step of a frame, so a press is only seen once. */
  settle() {
    this.prev = this.cur;
  }

  held(b: Btn) {
    return this.cur.has(b);
  }
  pressed(b: Btn) {
    return this.cur.has(b) && !this.prev.has(b);
  }
  confirm() {
    return this.pressed('jump') || this.pressed('start');
  }
  back() {
    return this.pressed('run') || this.pressed('pause');
  }
  /** Horizontal intent: -1, 0 or 1. */
  dx() {
    return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
  }
  /** Menu navigation: a fresh press of a direction. */
  nav(): { x: number; y: number } {
    return {
      x: (this.pressed('right') ? 1 : 0) - (this.pressed('left') ? 1 : 0),
      y: (this.pressed('down') ? 1 : 0) - (this.pressed('up') ? 1 : 0),
    };
  }

  // ------------------------------------------------------------------ touch UI
  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <div class="sys"><button class="pill" data-b="pause" aria-label="Pause">PAUSE</button><button class="pill" data-mute aria-label="Sound">SOUND</button></div>
      <div class="pad" aria-label="Direction pad"><div class="arm h"></div><div class="arm v"></div><div class="hub"></div>
        <div class="tri t-up"></div><div class="tri t-down"></div><div class="tri t-left"></div><div class="tri t-right"></div></div>
      <div class="btns" aria-label="Action buttons"><div class="btn run" data-k="run"><span>B</span><small>RUN</small></div><div class="btn jump" data-k="jump"><span>A</span><small>JUMP</small></div></div>`;

    const pad = root.querySelector('.pad') as HTMLElement;
    const padDirs = new Set<Btn>();
    let padId: number | null = null;
    const setPad = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2),
        dy = e.clientY - (r.top + r.height / 2);
      padDirs.forEach((d) => this.touch.delete(d));
      padDirs.clear();
      if (Math.hypot(dx, dy) > r.width * 0.1) {
        // Wide left/right sectors so running never slips into a crouch; down only wins
        // when the thumb is clearly below the hub.
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (deg > -50 && deg < 50) padDirs.add('right');
        else if (deg > 130 || deg < -130) padDirs.add('left');
        else if (deg >= 50 && deg <= 130) padDirs.add('down');
        else padDirs.add('up');
      }
      padDirs.forEach((d) => {
        if (!this.touch.has(d)) this.latch.add(d);
        this.touch.add(d);
      });
      pad.dataset.dir = [...padDirs].join(' ');
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      padId = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      this.touchUsed = true;
      setPad(e);
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId === padId) setPad(e);
    });
    const endPad = (e: PointerEvent) => {
      if (e.pointerId !== padId) return;
      padId = null;
      padDirs.forEach((d) => this.touch.delete(d));
      padDirs.clear();
      pad.dataset.dir = '';
    };
    pad.addEventListener('pointerup', endPad);
    pad.addEventListener('pointercancel', endPad);

    // A thumb resting between B and A presses both, so you can run and jump with one thumb.
    const cluster = root.querySelector('.btns') as HTMLElement;
    const btnEls = [...cluster.querySelectorAll<HTMLElement>('[data-k]')];
    const ptrs = new Map<number, Set<Btn>>();
    const refresh = () => {
      const all = new Set<Btn>();
      ptrs.forEach((s) => s.forEach((b) => all.add(b)));
      for (const el of btnEls) {
        const b = el.dataset.k as Btn;
        if (all.has(b)) {
          if (!this.touch.has(b)) this.latch.add(b);
          this.touch.add(b);
          el.classList.add('down');
        } else {
          this.touch.delete(b);
          el.classList.remove('down');
        }
      }
    };
    const hit = (e: PointerEvent) => {
      const s = new Set<Btn>();
      const ds = btnEls.map((el) => {
        const r = el.getBoundingClientRect();
        const rad = r.width / 2;
        return { b: el.dataset.k as Btn, d: Math.hypot(e.clientX - (r.left + rad), e.clientY - (r.top + rad)) / rad };
      });
      for (const o of ds) if (o.d < 1) s.add(o.b);
      if (ds.every((o) => o.d < 1.5)) ds.forEach((o) => s.add(o.b));
      if (!s.size) {
        const best = ds.reduce((a, b) => (b.d < a.d ? b : a));
        if (best.d < 1.9) s.add(best.b);
      }
      return s;
    };
    cluster.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cluster.setPointerCapture(e.pointerId);
      this.touchUsed = true;
      ptrs.set(e.pointerId, hit(e));
      refresh();
    });
    cluster.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, hit(e));
      refresh();
    });
    const endBtn = (e: PointerEvent) => {
      ptrs.delete(e.pointerId);
      refresh();
    };
    cluster.addEventListener('pointerup', endBtn);
    cluster.addEventListener('pointercancel', endBtn);
    cluster.addEventListener('lostpointercapture', endBtn);

    const pause = root.querySelector<HTMLElement>('[data-b="pause"]')!;
    pause.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.latch.add('pause');
      this.touchUsed = true;
    });
    const mute = root.querySelector<HTMLElement>('[data-mute]')!;
    mute.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onMute?.();
    });
  }

  setMuteLabel(root: HTMLElement, muted: boolean) {
    const m = root.querySelector<HTMLElement>('[data-mute]');
    if (m) m.textContent = muted ? 'MUTED' : 'SOUND';
  }
}
