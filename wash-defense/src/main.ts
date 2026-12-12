import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { layoutSize, lockZoom } from '../../src/viewport';
import { buildArt } from './art';
import { sound } from './audio';
import { Game, W } from './game';
import { MAPS } from './maps';
import { TouchUI } from './touch';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

function boot() {
  const art = buildArt();
  const game = new Game(art, q.has('debug'));
  (window as unknown as { __wash: Game }).__wash = game;
  const ui = new TouchUI(touchRoot, art, game);
  ui.setMuted(sound.muted);
  game.onMuteChange = () => ui.setMuted(sound.muted);
  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  game.resize(touchOn);
  if (q.has('map')) {
    const i = Math.max(0, Math.min(MAPS.length - 1, (Number(q.get('map')) || 1) - 1));
    game.startMap(i, q.has('endless'));
  }
  if (q.has('auto')) {
    game.auto = true;
    if (game.world) game.world.god = true;
  }

  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', (e) => {
    unlock();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat && e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
    game.key(e.code);
  });
  window.addEventListener('touchstart', () => {
    if (!touchOn) {
      touchOn = true;
      layout();
    }
  });

  let rect = { x: 0, y: 0, w: 1, h: 1 };
  function layout() {
    game.resize(touchOn);
    const H = game.H;
    const { w: vw, h: vh } = layoutSize();
    const controls = touchOn && game.mode === 'play';
    const portrait = controls && vh > vw;
    document.body.classList.toggle('portrait', portrait);
    document.body.classList.toggle('touch', touchOn);
    let a = { x: 0, y: 0, w: vw, h: vh };
    const tray = 76;
    if (controls) {
      if (!portrait) {
        const side = Math.round(Math.min(132, Math.max(88, vw * 0.12)));
        a = { x: side, y: 0, w: vw - side * 2, h: vh - tray };
      } else a = { x: 0, y: 60, w: vw, h: Math.max(120, vh - 60 - tray - 84) };
    }
    const dpr = window.devicePixelRatio || 1;
    const exact = Math.min(a.w / W, a.h / H) * dpr;
    const snapped = Math.floor(exact);
    const dev = snapped >= 1 && snapped >= exact * 0.9 ? snapped : exact;
    const cw = (W * dev) / dpr,
      ch = (H * dev) / dpr;
    const left = Math.round(a.x + (a.w - cw) / 2),
      top = Math.round(a.y + (a.h - ch) / 2);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.style.left = left + 'px';
    cv.style.top = top + 'px';
    cv.width = Math.round(W * dev);
    cv.height = Math.round(H * dev);
    rect = { x: left, y: top, w: cw, h: ch };
    game.cssScale = cw / W;
    touchRoot.style.setProperty('--tray', tray + 'px');
    touchRoot.style.setProperty('--side', Math.max(0, left) + 'px');
    touchRoot.style.setProperty('--below', Math.round(top + ch) + 'px');
  }
  layout();
  lockZoom(layout);

  const toBuf = (e: { clientX: number; clientY: number }) => ({ x: ((e.clientX - rect.x) / rect.w) * W, y: ((e.clientY - rect.y) / rect.h) * game.H });
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerType === 'touch' && !touchOn) {
      touchOn = true;
      layout();
    }
    const b = toBuf(e);
    game.hover(b.x, b.y);
    game.tap(b.x, b.y);
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      const b = toBuf(e);
      game.hover(b.x, b.y);
    }
  });
  cv.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    game.clearSel();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      game.autoPause();
      sound.suspend();
    } else sound.resume();
  });
  window.addEventListener('blur', () => game.autoPause());

  const out = cv.getContext('2d')!;
  let last = performance.now();
  let shown = false;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let left = dt;
    while (left > 1e-6) {
      const step = Math.min(1 / 60, left);
      game.update(step);
      left -= step;
    }
    const on = touchOn && game.mode === 'play';
    if (on !== shown) {
      shown = on;
      touchRoot.classList.toggle('on', on);
      layout();
    }
    if (on) ui.sync();
    game.draw();
    out.imageSmoothingEnabled = false;
    out.drawImage(game.buf, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.fonts.load('8px "Press Start 2P"').finally(boot);
