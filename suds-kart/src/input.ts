// Held-key, gamepad and touch-button state, read once per frame for the player's kart.
import type { Input } from './race';

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const GAS = ['ArrowUp', 'KeyW'];
const BRAKE = ['ArrowDown', 'KeyS'];
const DRIFT = ['Space', 'ShiftLeft', 'ShiftRight'];
const ITEM = ['KeyE', 'KeyX', 'Enter', 'NumpadEnter'];

export interface TouchState {
  left: boolean;
  right: boolean;
  drift: boolean;
  item: boolean;
  brake: boolean;
  gas: boolean;
}

export class Controls {
  keys = new Set<string>();
  touch: TouchState = { left: false, right: false, drift: false, item: false, brake: false, gas: false };
  touchOn = false;
  autoGas = true;
  private padPrev: boolean[] = [];
  private padAxisPrev = { x: 0, y: 0 };

  private any(codes: string[]) {
    return codes.some((c) => this.keys.has(c));
  }

  read(): Input {
    let steer = (this.any(RIGHT) ? 1 : 0) - (this.any(LEFT) ? 1 : 0);
    let gas = this.any(GAS);
    let brake = this.any(BRAKE);
    let drift = this.any(DRIFT);
    let item = this.any(ITEM);
    const t = this.touch;
    if (this.touchOn) {
      steer += (t.right ? 1 : 0) - (t.left ? 1 : 0);
      gas = gas || t.gas || (this.autoGas && !t.brake);
      brake = brake || t.brake;
      drift = drift || t.drift;
      item = item || t.item;
    }
    const pad = this.pad();
    if (pad) {
      const ax = Math.abs(pad.axes[0] ?? 0) > 0.2 ? pad.axes[0] : 0;
      steer += ax + (this.btn(pad, 15) ? 1 : 0) - (this.btn(pad, 14) ? 1 : 0);
      gas = gas || this.btn(pad, 0);
      brake = brake || this.btn(pad, 1) || this.btn(pad, 6);
      drift = drift || this.btn(pad, 5) || this.btn(pad, 7);
      item = item || this.btn(pad, 2) || this.btn(pad, 3) || this.btn(pad, 4);
    }
    return { steer: Math.max(-1, Math.min(1, steer)), gas, brake, drift, item };
  }

  private pad(): Gamepad | null {
    if (!navigator.getGamepads) return null;
    for (const p of navigator.getGamepads()) if (p && p.connected) return p;
    return null;
  }

  private btn(p: Gamepad, i: number) {
    return !!p.buttons[i]?.pressed;
  }

  /** Gamepad presses as key codes, for menus and pause. */
  padKeys(): string[] {
    const p = this.pad();
    if (!p) return [];
    const out: string[] = [];
    const map: [number, string][] = [
      [0, 'Enter'],
      [1, 'Escape'],
      [9, 'KeyP'],
      [12, 'ArrowUp'],
      [13, 'ArrowDown'],
      [14, 'ArrowLeft'],
      [15, 'ArrowRight'],
    ];
    for (const [i, code] of map) {
      const now = this.btn(p, i);
      if (now && !this.padPrev[i]) out.push(code);
      this.padPrev[i] = now;
    }
    const x = Math.abs(p.axes[0] ?? 0) > 0.6 ? Math.sign(p.axes[0]) : 0,
      y = Math.abs(p.axes[1] ?? 0) > 0.6 ? Math.sign(p.axes[1]) : 0;
    if (x && x !== this.padAxisPrev.x) out.push(x > 0 ? 'ArrowRight' : 'ArrowLeft');
    if (y && y !== this.padAxisPrev.y) out.push(y > 0 ? 'ArrowDown' : 'ArrowUp');
    this.padAxisPrev = { x, y };
    return out;
  }
}
