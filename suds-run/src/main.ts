import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { layoutSize, lockZoom } from '../../src/viewport';
import { buildArt } from './art';
import { sound } from './audio';
import { Game, H, WMAX, WMIN } from './game';
import { Input } from './input';
import { LEVELS } from './levels';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

function boot() {
  const input = new Input();
  const debug = q.has('debug');
  const game = new Game(buildArt(), input, debug);
  (window as unknown as { __run: Game }).__run = game;
  game.bot = q.has('auto');
  const lvl = LEVELS.findIndex((l) => l.id === q.get('level'));
  if (lvl >= 0) {
    game.newRun();
    game.startLevel(lvl);
  }

  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  input.buildTouch(touchRoot);
  input.setMuteLabel(touchRoot, sound.muted);
  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  const toggleMute = () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    input.setMuteLabel(touchRoot, sound.muted);
  };
  input.onMute = toggleMute;
  game.onMuteChange = () => input.setMuteLabel(touchRoot, sound.muted);
  window.addEventListener('touchstart', () => {
    if (!touchOn) {
      touchOn = true;
      layout();
    }
  });
  if (debug) window.addEventListener('keydown', (e) => game.debugAction(e.code));

  let rect = { x: 0, y: 0, w: 1, h: 1 };
  function layout() {
    touchRoot.style.display = touchOn ? 'block' : 'none';
    game.touch = touchOn;
    const { w: vw, h: vh } = layoutSize();
    const a = { x: 0, y: 0, w: vw, h: vh };
    // Phones in portrait get a strip below the game for the controls; in landscape
    // the controls float over the bottom corners of the game.
    if (touchOn && vh > vw) a.h = Math.max(vh * 0.5, vh - 236);
    const dpr = window.devicePixelRatio || 1;
    let s = a.h / H;
    if (a.w / s < WMIN) s = a.w / WMIN;
    const exact = s * dpr;
    const snapped = Math.floor(exact);
    const dev = snapped >= 1 && snapped >= exact * 0.88 ? snapped : exact;
    s = dev / dpr;
    const gw = Math.max(WMIN, Math.min(WMAX, Math.floor(a.w / s)));
    game.resize(gw);
    const cw = game.W * s,
      ch = H * s;
    const left = Math.round(a.x + (a.w - cw) / 2),
      top = Math.round(a.y + (a.h - ch) / 2);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.style.left = left + 'px';
    cv.style.top = top + 'px';
    cv.width = Math.round(game.W * dev);
    cv.height = Math.round(H * dev);
    rect = { x: left, y: top, w: cw, h: ch };
  }
  layout();
  lockZoom(layout);

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    game.taps.push({ x: ((e.clientX - rect.x) / rect.w) * game.W, y: ((e.clientY - rect.y) / rect.h) * H });
  });

  const autoPause = () => {
    input.release();
    game.pauseNow();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      autoPause();
      sound.suspend();
    } else sound.resume();
  });
  window.addEventListener('blur', autoPause);

  const out = cv.getContext('2d')!;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    input.poll();
    // Fixed sub-steps keep jumps identical at any refresh rate.
    let left = dt;
    let first = true;
    while (left > 1e-6) {
      const step = Math.min(1 / 120, left);
      game.update(step);
      if (first) {
        input.settle();
        game.taps = [];
        first = false;
      }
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
