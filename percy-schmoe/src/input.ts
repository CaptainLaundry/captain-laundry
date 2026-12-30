import type { Controls } from './sim';
import { EMPTY } from './sim';

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private touch = new Set<string>();
  onAny: (() => void) | null = null;
  onMute: (() => void) | null = null;

  constructor() {
    window.addEventListener('keydown', (e) => {
      this.onAny?.();
      if (e.code === 'KeyM') {
        this.onMute?.();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
  }

  buildTouch(root: HTMLElement) {
    root.hidden = false;
    const buttons: [string, string][] = [
      ['left', '◀'],
      ['right', '▶'],
      ['jump', 'Jump'],
      ['act', 'Shove'],
      ['zoom', 'Zoom'],
      ['swap', 'Swap'],
    ];
    for (const [id, label] of buttons) {
      const b = document.createElement('button');
      b.className = id;
      b.textContent = label;
      const hold = (on: boolean) => (e: Event) => {
        e.preventDefault();
        this.onAny?.();
        if (on) {
          this.touch.add(id);
          this.pressed.add(id);
        } else this.touch.delete(id);
      };
      b.addEventListener('pointerdown', hold(true));
      b.addEventListener('pointerup', hold(false));
      b.addEventListener('pointercancel', hold(false));
      b.addEventListener('pointerleave', hold(false));
      root.append(b);
    }
  }

  consume(): Controls {
    const held = (codes: string[], touchId: string) => codes.some((c) => this.down.has(c)) || this.touch.has(touchId);
    const hit = (codes: string[], touchId: string) => codes.some((c) => this.pressed.has(c)) || this.pressed.has(touchId);
    const controls: Controls = {
      ...EMPTY,
      left: held(['ArrowLeft', 'KeyA'], 'left'),
      right: held(['ArrowRight', 'KeyD'], 'right'),
      up: held(['ArrowUp', 'KeyW'], 'jump'),
      down: held(['ArrowDown', 'KeyS'], 'down'),
      jump: held(['Space', 'ArrowUp', 'KeyW', 'KeyK'], 'jump'),
      jumpPressed: hit(['Space', 'ArrowUp', 'KeyW', 'KeyK'], 'jump'),
      action: held(['KeyE', 'ShiftLeft', 'ShiftRight'], 'act'),
      actionPressed: hit(['KeyE', 'ShiftLeft', 'ShiftRight', 'KeyJ'], 'act'),
      zoomPressed: hit(['KeyZ', 'KeyX'], 'zoom'),
      swapPressed: hit(['Tab', 'KeyQ'], 'swap'),
      waitPressed: hit(['KeyC'], 'wait'),
    };
    this.pressed.clear();
    return controls;
  }

  tap(...codes: string[]) {
    return codes.some((c) => this.pressed.has(c));
  }

  endFrame() {
    this.pressed.clear();
  }
}
