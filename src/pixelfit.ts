// Boot helper for the canvas arcade games: scales a low-res buffer crisply into the screen (whole
// device-pixel multiples when that wastes little room), runs a fixed-step loop and maps pointer
// events into buffer coordinates.
import { layoutSize, lockZoom } from './viewport';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PointerKind = 'down' | 'move' | 'up';

export interface PixelApp {
  buf: HTMLCanvasElement;
  update(dt: number): void;
  draw(): void;
  pointer?(kind: PointerKind, x: number, y: number, id: number, e: PointerEvent): void;
  /** Called when the tab is hidden, so the game can pause. */
  hidden?(): void;
  /** Called before each layout with the viewport size, so a game can resize its buffer. */
  fit?(vw: number, vh: number): void;
}

export interface RunOpts {
  /** The part of the viewport the canvas may use (default: all of it). */
  area?: (vw: number, vh: number) => Rect;
  /** Fixed simulation step in seconds. */
  step?: number;
  onLayout?: (canvasRect: Rect, vw: number, vh: number) => void;
}

export function runPixel(app: PixelApp, cv: HTMLCanvasElement, opts: RunOpts = {}) {
  let rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  const out = cv.getContext('2d')!;

  function layout() {
    const { w: vw, h: vh } = layoutSize();
    app.fit?.(vw, vh);
    const W = app.buf.width,
      H = app.buf.height;
    const a = opts.area ? opts.area(vw, vh) : { x: 0, y: 0, w: vw, h: vh };
    const dpr = window.devicePixelRatio || 1;
    const exact = Math.min(a.w / W, a.h / H) * dpr;
    const snapped = Math.floor(exact);
    const dev = snapped >= 1 && snapped >= exact * 0.88 ? snapped : exact;
    const cw = (W * dev) / dpr,
      ch = (H * dev) / dpr;
    const left = Math.round(a.x + (a.w - cw) / 2),
      top = Math.round(a.y + (a.h - ch) / 2);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.style.left = left + 'px';
    cv.style.top = top + 'px';
    cv.width = Math.max(1, Math.round(W * dev));
    cv.height = Math.max(1, Math.round(H * dev));
    rect = { x: left, y: top, w: cw, h: ch };
    opts.onLayout?.(rect, vw, vh);
  }
  layout();
  lockZoom(layout);

  const toBuf = (e: PointerEvent): [number, number] => [((e.clientX - rect.x) / rect.w) * app.buf.width, ((e.clientY - rect.y) / rect.h) * app.buf.height];
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events */
    }
    const [x, y] = toBuf(e);
    app.pointer?.('down', x, y, e.pointerId, e);
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = toBuf(e);
    app.pointer?.('move', x, y, e.pointerId, e);
  });
  const up = (e: PointerEvent) => {
    const [x, y] = toBuf(e);
    app.pointer?.('up', x, y, e.pointerId, e);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) app.hidden?.();
  });

  const step = opts.step ?? 1 / 120;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let left = dt;
    while (left > 1e-6) {
      const s = Math.min(step, left);
      app.update(s);
      left -= s;
    }
    app.draw();
    out.imageSmoothingEnabled = false;
    out.drawImage(app.buf, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { relayout: layout, rect: () => rect };
}
