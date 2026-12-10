// Keyboard, gamepad and on-screen touch controls all feed the same buttons.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'jump' | 'start' | 'pause';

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
  KeyJ: 'jump',
  KeyK: 'jump',
  KeyX: 'jump',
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
  onMute: (() => void) | null = null;
  touchUsed = false;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        this.onMute?.();
        return;
      }
      const b = KEYS[e.code];
      if (!b) return;
      e.preventDefault();
      this.keys.add(b);
      this.latch.add(b);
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
      if (ax < -0.4 || b(14)) this.pad.add('left');
      if (ax > 0.4 || b(15)) this.pad.add('right');
      if (ay < -0.5 || b(12)) this.pad.add('up');
      if (ay > 0.5 || b(13)) this.pad.add('down');
      if (b(0) || b(1) || b(2) || b(3)) this.pad.add('jump');
      if (b(9)) this.pad.add('pause');
      if (b(8)) this.pad.add('start');
    }
    this.prev = this.cur;
    this.cur = new Set([...this.keys, ...this.touch, ...this.pad, ...this.latch]);
    this.latch.clear();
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
  /** Horizontal intent: -1, 0 or 1. */
  dx() {
    return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
  }
  dy() {
    return (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
  }

  // ------------------------------------------------------------------ touch UI
  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <div class="sys l"><button class="pill" data-b="pause" aria-label="Pause">PAUSE</button></div>
      <div class="sys r"><button class="pill" data-mute aria-label="Sound">SOUND</button></div>
      <div class="pad" aria-label="Direction pad"><div class="arm h"></div><div class="arm v"></div><div class="hub"></div>
        <div class="tri t-up"></div><div class="tri t-down"></div><div class="tri t-left"></div><div class="tri t-right"></div></div>
      <div class="btns"><div class="btn jump" data-b="jump">JUMP</div></div>`;
    const pad = root.querySelector('.pad') as HTMLElement;
    const padDirs = new Set<Btn>();
    let padId: number | null = null;
    const setPad = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2),
        dy = e.clientY - (r.top + r.height / 2);
      padDirs.forEach((d) => this.touch.delete(d));
      padDirs.clear();
      const dead = r.width * 0.12;
      if (Math.hypot(dx, dy) > dead) {
        // Wide horizontal sectors so walking never drifts onto a ladder by accident;
        // up/down only win when the thumb is clearly above or below the hub.
        const a = Math.atan2(dy, dx);
        const deg = (a * 180) / Math.PI;
        if (deg > -30 && deg < 30) padDirs.add('right');
        else if (deg > 150 || deg < -150) padDirs.add('left');
        else if (deg >= 30 && deg <= 150) {
          padDirs.add('down');
          if (deg < 55) padDirs.add('right');
          if (deg > 125) padDirs.add('left');
        } else {
          padDirs.add('up');
          if (deg > -55) padDirs.add('right');
          if (deg < -125) padDirs.add('left');
        }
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
    root.querySelectorAll<HTMLElement>('[data-b]').forEach((el) => {
      const b = el.dataset.b as Btn;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        this.touch.add(b);
        this.latch.add(b);
        el.classList.add('down');
        this.touchUsed = true;
      });
      const up = () => {
        this.touch.delete(b);
        el.classList.remove('down');
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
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
