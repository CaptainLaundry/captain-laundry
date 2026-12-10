import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { layoutSize, lockZoom } from '../../src/viewport';
import { buildArt } from './art';
import { sound } from './audio';
import { Game, H, W } from './game';
import { Input } from './input';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

function boot() {
  const input = new Input();
  const game = new Game(buildArt(), input, q.has('debug'));
  (window as unknown as { __tower: Game }).__tower = game;
  if (q.has('stage')) game.newGame(Math.max(0, Math.min(3, Number(q.get('stage')) - 1)), Math.max(1, Number(q.get('round')) || 1));

  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  input.buildTouch(touchRoot);
  input.setMuteLabel(touchRoot, sound.muted);
  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  input.onMute = () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    input.setMuteLabel(touchRoot, sound.muted);
  };
  window.addEventListener('touchstart', () => {
    if (!touchOn) {
      touchOn = true;
      layout();
    }
  });

  let rect = { x: 0, y: 0, w: 1, h: 1 };
  function layout() {
    touchRoot.style.display = touchOn ? 'block' : 'none';
    if (touchOn) input.touchUsed = true;
    const { w: vw, h: vh } = layoutSize();
    let a = { x: 0, y: 0, w: vw, h: vh };
    if (touchOn) {
      if (vw > vh) {
        const side = Math.min(200, Math.max(160, vw * 0.21));
        a = { x: side, y: 0, w: vw - side * 2, h: vh };
      } else a = { x: 0, y: 0, w: vw, h: Math.max(vh * 0.58, vh - 250) };
    }
    const dpr = window.devicePixelRatio || 1;
    const exact = Math.min(a.w / W, a.h / H) * dpr;
    const snapped = Math.floor(exact);
    const dev = snapped >= 1 && snapped >= exact * 0.88 ? snapped : exact;
    const cw = (W * dev) / dpr,
      ch = (H * dev) / dpr;
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    const left = Math.round(a.x + (a.w - cw) / 2),
      top = Math.round(a.y + (a.h - ch) / 2);
    cv.style.left = left + 'px';
    cv.style.top = top + 'px';
    cv.width = Math.round(W * dev);
    cv.height = Math.round(H * dev);
    rect = { x: left, y: top, w: cw, h: ch };
  }
  layout();
  lockZoom(layout);

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    game.taps.push({ x: ((e.clientX - rect.x) / rect.w) * W, y: ((e.clientY - rect.y) / rect.h) * H });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.release();
      if (game.mode === 'play') {
        game.mode = 'pause';
        game.menuIdx = 0;
        sound.stopMusic();
      }
      sound.suspend();
    } else sound.resume();
  });

  const out = cv.getContext('2d')!;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Fixed sub-steps keep jumps and landings identical at any refresh rate.
    let left = dt;
    while (left > 1e-6) {
      const step = Math.min(1 / 120, left);
      game.update(step);
      left -= step;
    }
    game.draw();
    out.imageSmoothingEnabled = false;
    out.drawImage(game.buf, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.fonts.load('8px "Press Start 2P"').finally(boot);
