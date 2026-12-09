// Unified input: keyboard, gamepad and on-screen touch controls all feed the same buttons.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start';

const KEYS: Record<string, Btn> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyZ: 'a',
  KeyJ: 'a',
  Space: 'a',
  KeyX: 'b',
  KeyK: 'b',
  Enter: 'start',
  Escape: 'start',
  KeyP: 'start',
  KeyI: 'start',
};

export class Input {
  private keys = new Set<Btn>();
  private touch = new Set<Btn>();
  private pad = new Set<Btn>();
  /** Presses shorter than a frame still register once. */
  private latch = new Set<Btn>();
  private prev = new Set<Btn>();
  private cur = new Set<Btn>();
  /** Most recently pressed direction wins when several are held (keyboard). */
  private dirOrder: Btn[] = [];
  onAny: (() => void) | null = null;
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
      if (!this.keys.has(b) && ['up', 'down', 'left', 'right'].includes(b)) this.dirOrder = [b, ...this.dirOrder.filter((d) => d !== b)];
      this.keys.add(b);
      this.latch.add(b);
      this.onAny?.();
    });
    window.addEventListener('keyup', (e) => {
      const b = KEYS[e.code];
      if (!b) return;
      this.keys.delete(b);
      this.dirOrder = this.dirOrder.filter((d) => d !== b || this.keys.has(d));
    });
    window.addEventListener('blur', () => this.release());
  }

  release() {
    this.keys.clear();
    this.touch.clear();
    this.dirOrder = [];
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
      if (ay < -0.4 || b(12)) this.pad.add('up');
      if (ay > 0.4 || b(13)) this.pad.add('down');
      if (b(0) || b(2)) this.pad.add('a');
      if (b(1) || b(3)) this.pad.add('b');
      if (b(9) || b(8)) this.pad.add('start');
    }
    this.prev = this.cur;
    this.cur = new Set([...this.keys, ...this.touch, ...this.pad, ...this.latch]);
    this.latch.clear();
    if (this.pad.size) this.onAny?.();
  }

  held(b: Btn) {
    return this.cur.has(b);
  }
  pressed(b: Btn) {
    return this.cur.has(b) && !this.prev.has(b);
  }
  /** Menu-style edge for any of the confirm buttons. */
  confirm() {
    return this.pressed('a') || this.pressed('start');
  }

  /** Movement vector (8-way). */
  move(): [number, number] {
    let x = 0,
      y = 0;
    if (this.held('left')) x -= 1;
    if (this.held('right')) x += 1;
    if (this.held('up')) y -= 1;
    if (this.held('down')) y += 1;
    return [x, y];
  }

  /** The direction to face when several are held. */
  primaryDir(): Btn | null {
    for (const d of this.dirOrder) if (this.cur.has(d)) return d;
    for (const d of ['up', 'down', 'left', 'right'] as Btn[]) if (this.cur.has(d)) return d;
    return null;
  }

  // ------------------------------------------------------------------ touch UI
  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <button class="sys l pill" data-b="start" aria-label="Menu">MENU</button>
      <div class="pad" aria-label="Direction pad"><div class="arm h"></div><div class="arm v"></div><div class="hub"></div>
        <div class="tri t-up"></div><div class="tri t-down"></div><div class="tri t-left"></div><div class="tri t-right"></div></div>
      <div class="btns"><div class="btn b" data-b="b">B<small>ITEM</small></div><div class="btn a" data-b="a">A<small>BLADE</small></div></div>`;
    const pad = root.querySelector('.pad') as HTMLElement;
    const padDirs = new Set<Btn>();
    let padId: number | null = null;
    const setPad = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2),
        dy = e.clientY - (r.top + r.height / 2);
      padDirs.forEach((d) => this.touch.delete(d));
      padDirs.clear();
      const dead = r.width * 0.1;
      if (Math.hypot(dx, dy) > dead) {
        const a = Math.atan2(dy, dx);
        const oct = Math.round(a / (Math.PI / 4));
        const map: Record<number, Btn[]> = {
          0: ['right'],
          1: ['right', 'down'],
          2: ['down'],
          3: ['down', 'left'],
          4: ['left'],
          [-4]: ['left'],
          [-3]: ['left', 'up'],
          [-2]: ['up'],
          [-1]: ['up', 'right'],
        };
        for (const d of map[oct] ?? []) padDirs.add(d);
      }
      padDirs.forEach((d) => this.touch.add(d));
      this.dirOrder = [...padDirs];
      pad.dataset.dir = [...padDirs].join(' ');
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      padId = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      this.touchUsed = true;
      this.onAny?.();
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
        this.onAny?.();
      });
      const up = () => {
        this.touch.delete(b);
        el.classList.remove('down');
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    });
  }
}
