// Keyboard, gamepad and on-screen buttons all feed the same logical buttons.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'act' | 'start' | 'pause';

const KEYS: Record<string, Btn> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'act',
  KeyZ: 'act',
  KeyJ: 'act',
  KeyX: 'act',
  Enter: 'start',
  Escape: 'pause',
  KeyP: 'pause',
};

export class Input {
  private keys = new Set<Btn>();
  private touch = new Set<Btn>();
  private pad = new Set<Btn>();
  private latch = new Set<Btn>();
  private prev = new Set<Btn>();
  private cur = new Set<Btn>();
  private prevPad = new Set<Btn>();
  private queue: Btn[] = [];
  /** Presses since the last poll, in the order they happened. */
  events: Btn[] = [];
  onMute: (() => void) | null = null;
  onAny: (() => void) | null = null;

  constructor() {
    window.addEventListener('keydown', (e) => {
      this.onAny?.();
      if (e.code === 'KeyM') {
        this.onMute?.();
        return;
      }
      const b = KEYS[e.code];
      if (!b) return;
      e.preventDefault();
      if (!e.repeat) {
        this.latch.add(b);
        this.queue.push(b);
      }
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

  /** Inject a one-frame press (swipes, autoplayer). */
  tap(b: Btn) {
    this.latch.add(b);
    this.queue.push(b);
  }

  poll() {
    this.pad.clear();
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp) continue;
      const ax = gp.axes[0] ?? 0,
        ay = gp.axes[1] ?? 0;
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      if (ax < -0.5 || b(14)) this.pad.add('left');
      if (ax > 0.5 || b(15)) this.pad.add('right');
      if (ay < -0.5 || b(12)) this.pad.add('up');
      if (ay > 0.5 || b(13)) this.pad.add('down');
      if (b(0) || b(1) || b(2) || b(3)) this.pad.add('act');
      if (b(9)) this.pad.add('pause');
    }
    for (const b of this.pad) if (!this.prevPad.has(b)) this.queue.push(b);
    this.prevPad = new Set(this.pad);
    this.events = this.queue;
    this.queue = [];
    this.prev = this.cur;
    this.cur = new Set([...this.keys, ...this.touch, ...this.pad]);
    for (const l of this.latch) if (this.prev.has(l)) this.prev.delete(l);
    for (const l of this.latch) this.cur.add(l);
    this.latch.clear();
  }

  held(b: Btn) {
    return this.cur.has(b);
  }
  pressed(b: Btn) {
    return this.cur.has(b) && !this.prev.has(b);
  }
  confirm() {
    return this.pressed('act') || this.pressed('start');
  }

  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <div class="sys l"><button class="pill" data-b="pause" aria-label="Pause">PAUSE</button></div>
      <div class="sys r"><button class="pill" data-mute aria-label="Sound">SOUND</button></div>
      <div class="arrows" aria-label="Arrows">
        <div class="ab up" data-b="up"></div><div class="ab left" data-b="left"></div>
        <div class="ab right" data-b="right"></div><div class="ab down" data-b="down"></div>
      </div>
      <div class="btns"><div class="btn toss" data-b="act">TOSS</div></div>
      <div class="hint">Turn your phone sideways for a bigger view</div>`;
    root.querySelectorAll<HTMLElement>('[data-b]').forEach((el) => {
      const b = el.dataset.b as Btn;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onAny?.();
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* synthetic */
        }
        this.touch.add(b);
        this.latch.add(b);
        this.queue.push(b);
        el.classList.add('on');
      });
      const up = () => {
        this.touch.delete(b);
        el.classList.remove('on');
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    });
    root.querySelector<HTMLElement>('[data-mute]')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onMute?.();
    });
  }

  setMuteLabel(root: HTMLElement, muted: boolean) {
    const m = root.querySelector<HTMLElement>('[data-mute]');
    if (m) m.textContent = muted ? 'MUTED' : 'SOUND';
  }
}
