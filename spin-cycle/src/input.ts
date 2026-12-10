// Keyboard + pointer-lock mouse, gamepad and on-screen touch controls, merged into one
// per-frame snapshot the game reads.

export interface Frame {
  fwd: number;
  strafe: number;
  /** Keyboard / stick turn rate, -1..1. */
  turn: number;
  /** Mouse / touch look this frame, radians. */
  look: number;
  fire: boolean;
  /** Space is fire, or use when something usable is in reach. */
  space: boolean;
  spacePressed: boolean;
  use: boolean;
  weapon: number;
  cycle: number;
  map: boolean;
  pause: boolean;
  walk: boolean;
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  ok: boolean;
  back: boolean;
}

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'ControlLeft', 'ControlRight']);

export class Input {
  private keys = new Set<string>();
  private hit = new Set<string>();
  private mouseDown = false;
  private mouseHit = false;
  private wheel = 0;
  private lookAcc = 0;
  private padPrev = new Set<number>();
  private padStickPrev = { up: false, down: false, left: false, right: false };
  // touch
  private stick = { x: 0, y: 0 };
  private touchFire = false;
  private touchHit = new Set<string>();
  touchUsed = false;
  locked = false;
  sens = 5;
  onMute: (() => void) | null = null;
  f: Frame = this.blank();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        if (!e.repeat) this.onMute?.();
        return;
      }
      if (MOVE_KEYS.has(e.code) || e.code.startsWith('Digit')) e.preventDefault();
      if (!e.repeat) this.hit.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.release());
    window.addEventListener('mousemove', (e) => {
      if (this.locked) this.lookAcc += e.movementX * 0.0022 * (this.sens / 5);
    });
    window.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 0) {
        this.mouseDown = true;
        this.mouseHit = true;
      } else if (e.button === 2) this.touchHit.add('use');
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.locked) this.wheel += Math.sign(e.deltaY);
      },
      { passive: true },
    );
  }

  private blank(): Frame {
    return { fwd: 0, strafe: 0, turn: 0, look: 0, fire: false, space: false, spacePressed: false, use: false, weapon: 0, cycle: 0, map: false, pause: false, walk: false, up: false, down: false, left: false, right: false, ok: false, back: false };
  }

  release() {
    this.keys.clear();
    this.mouseDown = false;
    this.touchFire = false;
    this.stick.x = this.stick.y = 0;
  }

  poll(): Frame {
    const k = (c: string) => this.keys.has(c);
    const h = (c: string) => this.hit.has(c);
    const f = this.blank();
    f.fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    f.strafe = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0);
    f.turn = (k('ArrowRight') ? 1 : 0) - (k('ArrowLeft') ? 1 : 0);
    if (k('AltLeft') || k('AltRight')) {
      f.strafe += f.turn;
      f.turn = 0;
    }
    f.look = this.lookAcc;
    this.lookAcc = 0;
    f.space = k('Space');
    f.spacePressed = h('Space');
    f.fire = this.mouseDown || this.mouseHit || k('ControlLeft') || k('ControlRight') || k('KeyF');
    f.use = h('KeyE') || h('Enter');
    for (let i = 1; i <= 5; i++) if (h('Digit' + i) || h('Numpad' + i)) f.weapon = i;
    f.cycle = (h('KeyQ') ? 1 : 0) + this.wheel;
    this.wheel = 0;
    f.map = h('Tab');
    f.pause = h('Escape') || h('KeyP');
    f.walk = k('ShiftLeft') || k('ShiftRight');
    f.up = h('ArrowUp') || h('KeyW');
    f.down = h('ArrowDown') || h('KeyS');
    f.left = h('ArrowLeft') || h('KeyA');
    f.right = h('ArrowRight') || h('KeyD');
    f.ok = h('Enter') || h('Space');
    f.back = h('Escape') || h('Backspace');
    this.mouseHit = false;
    this.hit.clear();

    // gamepad
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const now = new Set<number>();
    let sx = 0,
      sy = 0;
    for (const gp of gps) {
      if (!gp) continue;
      const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
      const lx = dz(gp.axes[0] ?? 0),
        ly = dz(gp.axes[1] ?? 0),
        rx = dz(gp.axes[2] ?? 0);
      f.fwd -= ly;
      f.strafe += lx;
      f.turn += rx * Math.abs(rx);
      sx += gp.axes[0] ?? 0;
      sy += gp.axes[1] ?? 0;
      gp.buttons.forEach((b, i) => b.pressed && now.add(i));
      if (gp.buttons[12]?.pressed) f.fwd += 1;
      if (gp.buttons[13]?.pressed) f.fwd -= 1;
      if (gp.buttons[14]?.pressed) f.turn -= 1;
      if (gp.buttons[15]?.pressed) f.turn += 1;
      if ((gp.buttons[7]?.value ?? 0) > 0.3 || gp.buttons[5]?.pressed || gp.buttons[2]?.pressed) f.fire = true;
    }
    const ph = (i: number) => now.has(i) && !this.padPrev.has(i);
    if (ph(0)) {
      f.use = true;
      f.ok = true;
    }
    if (ph(1)) f.back = true;
    if (ph(3)) f.cycle += 1;
    if (ph(4)) f.cycle -= 1;
    if (ph(8)) f.map = true;
    if (ph(9)) f.pause = true;
    if (ph(12)) f.up = true;
    if (ph(13)) f.down = true;
    if (ph(14)) f.left = true;
    if (ph(15)) f.right = true;
    const st = { up: sy < -0.6, down: sy > 0.6, left: sx < -0.6, right: sx > 0.6 };
    if (st.up && !this.padStickPrev.up) f.up = true;
    if (st.down && !this.padStickPrev.down) f.down = true;
    if (st.left && !this.padStickPrev.left) f.left = true;
    if (st.right && !this.padStickPrev.right) f.right = true;
    this.padStickPrev = st;
    this.padPrev = now;

    // touch
    f.fwd -= this.stick.y;
    f.strafe += this.stick.x;
    if (this.touchFire) f.fire = true;
    const t = (c: string) => this.touchHit.has(c);
    if (t('use')) f.use = true;
    if (t('swap')) f.cycle += 1;
    if (t('map')) f.map = true;
    if (t('pause')) f.pause = true;
    this.touchHit.clear();

    f.fwd = Math.max(-1, Math.min(1, f.fwd));
    f.strafe = Math.max(-1, Math.min(1, f.strafe));
    f.turn = Math.max(-1, Math.min(1, f.turn));
    this.f = f;
    return f;
  }

  // ------------------------------------------------------------------ touch UI
  buildTouch(root: HTMLElement) {
    root.innerHTML = `
      <div class="zone zl"></div><div class="zone zr"></div>
      <div class="stick"><div class="knob"></div></div>
      <button class="tb fire" aria-label="Fire">FIRE</button>
      <button class="tb use" aria-label="Use">USE</button>
      <button class="tb swap" aria-label="Next weapon">WPN</button>
      <div class="sys l"><button class="pill" data-t="pause" aria-label="Pause">PAUSE</button><button class="pill" data-t="map" aria-label="Automap">MAP</button></div>
      <div class="sys r"><button class="pill" data-mute aria-label="Sound">SOUND</button></div>`;
    const zl = root.querySelector('.zl') as HTMLElement;
    const zr = root.querySelector('.zr') as HTMLElement;
    const stick = root.querySelector('.stick') as HTMLElement;
    const knob = root.querySelector('.knob') as HTMLElement;
    const R = 46;
    let stickId: number | null = null;
    let cx = 0,
      cy = 0;
    const setStick = (e: PointerEvent) => {
      let dx = e.clientX - cx,
        dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        dx = (dx / d) * R;
        dy = (dy / d) * R;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / R,
        ny = dy / R;
      const m = Math.hypot(nx, ny);
      const k = m < 0.15 ? 0 : Math.min(1, (m - 0.15) / 0.7) / (m || 1);
      this.stick.x = nx * k;
      this.stick.y = ny * k;
    };
    zl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (stickId !== null) return;
      stickId = e.pointerId;
      zl.setPointerCapture(e.pointerId);
      this.touchUsed = true;
      const rr = root.getBoundingClientRect();
      cx = e.clientX;
      cy = e.clientY;
      stick.style.left = cx - rr.left + 'px';
      stick.style.top = cy - rr.top + 'px';
      stick.classList.add('on');
      setStick(e);
    });
    zl.addEventListener('pointermove', (e) => e.pointerId === stickId && setStick(e));
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      this.stick.x = this.stick.y = 0;
      knob.style.transform = '';
      stick.classList.remove('on');
    };
    zl.addEventListener('pointerup', endStick);
    zl.addEventListener('pointercancel', endStick);

    // Drag to turn: anywhere on the right, and also while holding FIRE.
    const turners = new Map<number, number>();
    const turnScale = () => (0.011 * (this.sens / 5) * 390) / Math.max(320, Math.min(window.innerWidth, window.innerHeight * 2));
    const startTurn = (el: HTMLElement, e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      turners.set(e.pointerId, e.clientX);
      this.touchUsed = true;
    };
    const moveTurn = (e: PointerEvent) => {
      const last = turners.get(e.pointerId);
      if (last === undefined) return;
      this.lookAcc += (e.clientX - last) * turnScale() * 2.2;
      turners.set(e.pointerId, e.clientX);
    };
    const endTurn = (e: PointerEvent) => turners.delete(e.pointerId);
    zr.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      startTurn(zr, e);
    });
    zr.addEventListener('pointermove', moveTurn);
    zr.addEventListener('pointerup', endTurn);
    zr.addEventListener('pointercancel', endTurn);

    const fire = root.querySelector('.fire') as HTMLElement;
    fire.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      startTurn(fire, e);
      this.touchFire = true;
      fire.classList.add('down');
    });
    fire.addEventListener('pointermove', moveTurn);
    const endFire = (e: PointerEvent) => {
      endTurn(e);
      this.touchFire = false;
      fire.classList.remove('down');
    };
    fire.addEventListener('pointerup', endFire);
    fire.addEventListener('pointercancel', endFire);
    fire.addEventListener('lostpointercapture', endFire);

    const tap = (sel: string, code: string) => {
      const el = root.querySelector(sel) as HTMLElement;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touchHit.add(code);
        this.touchUsed = true;
        el.classList.add('down');
      });
      const up = () => el.classList.remove('down');
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };
    tap('.use', 'use');
    tap('.swap', 'swap');
    tap('[data-t="pause"]', 'pause');
    tap('[data-t="map"]', 'map');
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
