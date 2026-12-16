// Keyboard, gamepad and on-screen buttons for Suds Squadron. Dragging (touch and mouse) is
// handled in main.ts and fed straight to the game.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'fire' | 'roll' | 'start' | 'pause';

const KEYS: Record<string, Btn> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'fire',
  KeyZ: 'fire',
  KeyJ: 'fire',
  KeyX: 'roll',
  KeyK: 'roll',
  KeyC: 'roll',
  ShiftLeft: 'roll',
  ShiftRight: 'roll',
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
  /** Analog stick, -1..1 on each axis. */
  stick = { x: 0, y: 0 };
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

  /** Inject a one-frame press (autoplayer, right mouse button). */
  tap(b: Btn) {
    this.latch.add(b);
  }

  poll() {
    this.pad.clear();
    this.stick.x = this.stick.y = 0;
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp) continue;
      const ax = gp.axes[0] ?? 0,
        ay = gp.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > 0.2) {
        this.stick.x = ax;
        this.stick.y = ay;
      }
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      if (ax < -0.5 || b(14)) this.pad.add('left');
      if (ax > 0.5 || b(15)) this.pad.add('right');
      if (ay < -0.5 || b(12)) this.pad.add('up');
      if (ay > 0.5 || b(13)) this.pad.add('down');
      if (b(0) || b(3) || b(7)) this.pad.add('fire');
      if (b(1) || b(2) || b(4) || b(5) || b(6)) this.pad.add('roll');
      if (b(9)) this.pad.add('pause');
    }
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
    return this.pressed('fire') || this.pressed('start');
  }

  /** Movement from keys, d-pad or stick, -1..1 on each axis. */
  axis(): { x: number; y: number } {
    if (this.stick.x || this.stick.y) return { x: this.stick.x, y: this.stick.y };
    let x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    let y = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
    if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <div class="sys l"><button class="pill" data-b="pause" aria-label="Pause">PAUSE</button></div>
      <div class="sys r"><button class="pill" data-mute aria-label="Sound">SOUND</button></div>
      <div class="roll" data-b="roll" aria-label="Spin Cycle Roll"><span>ROLL</span><b data-rolls>x3</b></div>
      <div class="hint">DRAG ANYWHERE TO FLY<br>AUTO-FIRE IS ON</div>`;
    root.querySelectorAll<HTMLElement>('[data-b]').forEach((el) => {
      const b = el.dataset.b as Btn;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onAny?.();
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* synthetic */
        }
        this.touch.add(b);
        this.latch.add(b);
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
      e.stopPropagation();
      this.onMute?.();
    });
  }

  setMuteLabel(root: HTMLElement, muted: boolean) {
    const m = root.querySelector<HTMLElement>('[data-mute]');
    if (m) m.textContent = muted ? 'MUTED' : 'SOUND';
  }

  private rollKey = '';

  setRolls(root: HTMLElement, n: number, show: boolean) {
    const key = `${n}${show}`;
    if (key === this.rollKey) return;
    this.rollKey = key;
    const r = root.querySelector<HTMLElement>('[data-rolls]');
    if (r) r.textContent = 'x' + n;
    root.classList.toggle('flying', show);
  }
}
