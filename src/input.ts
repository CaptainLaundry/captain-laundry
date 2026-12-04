// Keyboard + floating virtual joystick (touch or mouse drag anywhere on the canvas).

export class Input {
  keys = new Set<string>();
  stickActive = false;
  stickId = -1;
  baseX = 0;
  baseY = 0;
  knobX = 0;
  knobY = 0;
  stickRadius = 56;
  usedTouch = false;
  onAnyInput: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;

  constructor(el: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.onAnyInput?.();
      this.onKey?.(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.release();
    });

    el.addEventListener('pointerdown', (e) => {
      this.onAnyInput?.();
      if (this.stickActive) return;
      if (e.pointerType === 'touch') this.usedTouch = true;
      this.stickActive = true;
      this.stickId = e.pointerId;
      this.baseX = this.knobX = e.clientX;
      this.baseY = this.knobY = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.stickActive || e.pointerId !== this.stickId) return;
      this.knobX = e.clientX;
      this.knobY = e.clientY;
      const dx = this.knobX - this.baseX,
        dy = this.knobY - this.baseY;
      const d = Math.hypot(dx, dy);
      // let the base trail the finger so direction changes stay responsive
      if (d > this.stickRadius) {
        this.baseX = this.knobX - (dx / d) * this.stickRadius;
        this.baseY = this.knobY - (dy / d) * this.stickRadius;
      }
      e.preventDefault();
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.stickId) this.release();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  release() {
    this.stickActive = false;
    this.stickId = -1;
  }

  /** Movement vector with magnitude 0..1 */
  move(): { x: number; y: number } {
    let x = 0,
      y = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    if (x || y) {
      const d = Math.hypot(x, y);
      return { x: x / d, y: y / d };
    }
    if (this.stickActive) {
      const dx = this.knobX - this.baseX,
        dy = this.knobY - this.baseY;
      const d = Math.hypot(dx, dy);
      if (d < 6) return { x: 0, y: 0 };
      const m = Math.min(1, d / (this.stickRadius * 0.7));
      return { x: (dx / d) * m, y: (dy / d) * m };
    }
    return { x: 0, y: 0 };
  }
}
