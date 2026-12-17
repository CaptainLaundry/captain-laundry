import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { runPixel } from '../../src/pixelfit';
import { buildArt } from './art';
import { sound } from './audio';
import { Game, H, W } from './game';
import { Input } from './input';
import { STAGES } from './stages';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

function boot() {
  const input = new Input();
  const game = new Game(buildArt(), input, q.has('debug'));
  (window as unknown as { __squad: Game }).__squad = game;
  if (q.has('auto')) game.auto = true;
  if (q.has('stage')) game.newGame(Math.max(1, Math.min(STAGES.length, Number(q.get('stage')) || 1)));

  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  game.touch = touchOn;
  input.buildTouch(touchRoot);
  input.setMuteLabel(touchRoot, sound.muted);
  input.onAny = () => sound.unlock();
  input.onMute = () => {
    sound.toggleMute();
    input.setMuteLabel(touchRoot, sound.muted);
  };
  window.addEventListener('touchstart', () => {
    if (!touchOn) {
      touchOn = true;
      game.touch = true;
      app.relayout();
    }
  });

  const app = runPixel(
    {
      buf: game.buf,
      update: (dt) => game.update(dt),
      draw: () => {
        game.draw();
        input.setRolls(touchRoot, game.rolls, game.flying);
      },
      hidden: () => {
        game.hidden();
        sound.suspend();
      },
    },
    cv,
    {
      area: (vw, vh) => {
        touchRoot.style.display = touchOn ? 'block' : 'none';
        touchRoot.classList.toggle('portrait', vh > vw);
        if (!touchOn) return { x: 0, y: 0, w: vw, h: vh };
        if (vw > vh) {
          const side = Math.min(170, Math.max(110, vw * 0.18));
          return { x: side, y: 0, w: vw - side * 2, h: vh };
        }
        const top = 50;
        return { x: 0, y: top, w: vw, h: Math.min((vw * H) / W, vh - top - 150) };
      },
    },
  );

  // Touch drags move Captain Laundry relative to the finger (anywhere on screen, so the finger never
  // covers the hero); a held mouse button pulls it toward the cursor. Short taps go to menus.
  const toBuf = (x: number, y: number) => {
    const r = app.rect();
    return { x: ((x - r.x) / r.w) * W, y: ((y - r.y) / r.h) * H };
  };
  let dragId: number | null = null;
  let last = { x: 0, y: 0 };
  let start = { x: 0, y: 0, t: 0 };
  let moved = 0;
  window.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if ((e.target as Element | null)?.closest?.('[data-b],[data-mute]')) return;
    if (e.pointerType === 'mouse' && e.button === 2) {
      game.requestRoll();
      return;
    }
    if ((e.pointerType === 'mouse' && e.button !== 0) || dragId !== null) return;
    dragId = e.pointerId;
    last = { x: e.clientX, y: e.clientY };
    start = { x: e.clientX, y: e.clientY, t: performance.now() };
    moved = 0;
    if (e.pointerType === 'mouse') game.mouse = game.mode === 'play' ? toBuf(e.clientX, e.clientY) : null;
    else game.touchHeld = true;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const dx = e.clientX - last.x,
      dy = e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };
    moved += Math.abs(dx) + Math.abs(dy);
    if (e.pointerType === 'mouse') {
      if (game.mode === 'play') game.mouse = toBuf(e.clientX, e.clientY);
    } else {
      const k = (W / app.rect().w) * 1.25;
      game.dragBy(dx * k, dy * k);
    }
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== dragId) return;
    dragId = null;
    game.mouse = null;
    game.touchHeld = false;
    if (moved < 12 && performance.now() - start.t < 600) game.taps.push(toBuf(start.x, start.y));
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sound.resume();
  });
}

document.fonts.load('8px "Press Start 2P"').finally(boot);
