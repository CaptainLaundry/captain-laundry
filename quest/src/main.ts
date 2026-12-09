import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { buildArt } from './art';
import { sound } from './audio';
import { Game, H, W } from './game';
import { Input } from './input';
import { renderMock } from './mock';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

function boot() {
  const input = new Input();
  const art = buildArt();
  const game = new Game(art, input);
  (window as unknown as { __quest: Game }).__quest = game;

  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  input.buildTouch(touchRoot);
  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  input.onMute = () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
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
    const vw = window.innerWidth,
      vh = window.innerHeight;
    let a = { x: 0, y: 0, w: vw, h: vh };
    if (touchOn) {
      if (vw > vh) {
        const side = Math.min(190, Math.max(150, vw * 0.2));
        a = { x: side, y: 0, w: vw - side * 2, h: vh };
      } else a = { x: 0, y: 0, w: vw, h: Math.max(vh * 0.56, vh - 300) };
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
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 120));

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    game.taps.push({ x: ((e.clientX - rect.x) / rect.w) * W, y: ((e.clientY - rect.y) / rect.h) * H });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.release();
      if (game.mode === 'play') game.mode = 'menu';
      sound.suspend();
    } else sound.resume();
  });

  const out = cv.getContext('2d')!;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.draw();
    out.imageSmoothingEnabled = false;
    out.drawImage(game.buf, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.fonts.load('8px "Press Start 2P"').finally(() => {
  if (q.has('mock')) renderMock(cv, q.get('mock') || 'title');
  else boot();
});
