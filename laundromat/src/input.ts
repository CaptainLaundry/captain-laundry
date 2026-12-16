// Keyboard and gamepad presses for the Laundromat. Mouse and touch go straight to the game as taps.

export type Btn = 'up' | 'down' | 'left' | 'right' | 'act' | 'pause';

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
  Enter: 'act',
  KeyZ: 'act',
  KeyX: 'act',
  Escape: 'pause',
  KeyP: 'pause',
};

export class Input {
  private queue: Btn[] = [];
  private prevPad = new Set<Btn>();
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
      if (!e.repeat || b !== 'act') this.queue.push(b);
    });
  }

  push(b: Btn) {
    this.queue.push(b);
  }

  poll() {
    const pad = new Set<Btn>();
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp) continue;
      const ax = gp.axes[0] ?? 0,
        ay = gp.axes[1] ?? 0;
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      if (ax < -0.5 || b(14)) pad.add('left');
      if (ax > 0.5 || b(15)) pad.add('right');
      if (ay < -0.5 || b(12)) pad.add('up');
      if (ay > 0.5 || b(13)) pad.add('down');
      if (b(0) || b(1)) pad.add('act');
      if (b(9)) pad.add('pause');
    }
    for (const b of pad) if (!this.prevPad.has(b)) this.queue.push(b);
    this.prevPad = pad;
    this.events = this.queue;
    this.queue = [];
  }

  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <div class="sys l"><button class="pill" data-pause aria-label="Pause">PAUSE</button></div>
      <div class="sys r"><button class="pill" data-mute aria-label="Sound">SOUND</button></div>
      <div class="hint">Tap a customer, machine or table to send Captain Laundry there. Turn your phone sideways for a bigger view.</div>`;
    root.querySelector<HTMLElement>('[data-pause]')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.queue.push('pause');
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
