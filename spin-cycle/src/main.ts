import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { layoutSize, lockZoom } from '../../src/viewport';
import { buildArt } from './art';
import { sound } from './audio';
import { Game, H } from './game';
import { Input } from './input';
import { LEVELS } from './levels';
import { buildTextures } from './tex';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

function boot() {
  const input = new Input();
  const game = new Game(buildArt(), buildTextures(), input, q.has('debug'));
  (window as unknown as { __spin: Game }).__spin = game;
  if (q.has('level')) {
    const lv = Math.max(0, Math.min(LEVELS.length - 1, Number(q.get('level')) - 1));
    game.save.unlocked = Math.max(game.save.unlocked, lv + 1);
    game.startGame(lv, Math.max(0, Math.min(2, Number(q.get('diff') ?? 2) - 1)));
  }
  if (q.has('auto')) {
    game.auto = true;
    game.god = true;
  }

  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  input.buildTouch(touchRoot);
  const rot = document.createElement('div');
  rot.className = 'rot';
  rot.textContent = 'TURN YOUR PHONE SIDEWAYS FOR A BIGGER VIEW';
  touchRoot.append(rot);
  input.setMuteLabel(touchRoot, sound.muted);
  game.onMuteChange = () => input.setMuteLabel(touchRoot, sound.muted);
  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  input.onMute = () => game.toggleMute();
  window.addEventListener('touchstart', () => {
    if (!touchOn) {
      touchOn = true;
      layout();
    }
  });

  let rect = { x: 0, y: 0, w: 1, h: 1 };
  function layout() {
    game.touch = touchOn;
    const { w: vw, h: vh } = layoutSize();
    // Landscape fills the screen; portrait puts a 4:3 view on top with the controls below.
    let a = { x: 0, y: 0, w: vw, h: vh };
    let bw = Math.round((H * vw) / vh);
    if (bw < 320) {
      bw = 320;
      const ch = (vw * H) / 320;
      a = { x: 0, y: touchOn ? Math.max(0, Math.min(vh * 0.06, 40)) : (vh - ch) / 2, w: vw, h: ch };
    }
    bw = Math.min(560, bw);
    game.resize(bw);
    const scale = Math.min(a.w / bw, a.h / H);
    const cw = bw * scale,
      ch = H * scale;
    const left = Math.round(a.x + (a.w - cw) / 2),
      top = Math.round(a.y + (a.h - ch) / 2);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    cv.style.left = left + 'px';
    cv.style.top = top + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    rect = { x: left, y: top, w: cw, h: ch };
    const portrait = a.h < vh * 0.8;
    document.body.classList.toggle('portrait', portrait);
    // Landscape touch controls sit above the status bar instead of covering it.
    touchRoot.style.setProperty('--bar', portrait ? '0px' : Math.round(vh - top - ch + (ch * 32) / H) + 'px');
  }
  layout();
  lockZoom(layout);

  const toBuf = (e: { clientX: number; clientY: number }) => ({ x: ((e.clientX - rect.x) / rect.w) * game.W, y: ((e.clientY - rect.y) / rect.h) * H });
  const LOCK_MODES = ['play', 'intro', 'dead', 'tally'];
  const wantLock = () => !touchOn && LOCK_MODES.includes(game.mode) && !document.pointerLockElement;
  const requestLock = () => {
    try {
      const r = cv.requestPointerLock() as unknown as Promise<void> | undefined;
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch {
      /* pointer lock unavailable */
    }
  };
  const tapAt = (e: PointerEvent) => {
    e.preventDefault();
    if (e.pointerType === 'touch' && !touchOn) {
      touchOn = true;
      layout();
    }
    const b = toBuf(e);
    game.tap(b.x, b.y);
    if (wantLock()) requestLock();
  };
  cv.addEventListener('pointerdown', tapAt);
  // In menus the touch layer is hidden, so taps land on the canvas; during play it is shown.
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !document.pointerLockElement) {
      const b = toBuf(e);
      game.hover(b.x, b.y);
    }
  });
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === cv;
    input.locked = locked;
    game.locked = locked;
    if (!locked) game.autoPause();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.release();
      game.autoPause();
      sound.suspend();
    } else sound.resume();
  });
  window.addEventListener('blur', () => game.autoPause());

  if (q.has('debug')) window.addEventListener('keydown', (e) => game.debugKey(e.code));

  const out = cv.getContext('2d')!;
  let last = performance.now();
  let shown = '';
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let left = dt;
    while (left > 1e-6) {
      const step = Math.min(1 / 60, left);
      game.update(step);
      left -= step;
    }
    const playing = game.mode === 'play' && touchOn;
    const state = playing ? 'play' : 'menu';
    if (state !== shown) {
      shown = state;
      touchRoot.classList.toggle('on', playing);
    }
    if (!LOCK_MODES.includes(game.mode) && document.pointerLockElement) document.exitPointerLock();
    game.draw();
    out.imageSmoothingEnabled = false;
    out.drawImage(game.buf, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.fonts.load('8px "Press Start 2P"').finally(boot);
