import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { runPixel } from '../../src/pixelfit';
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
  (window as unknown as { __stack: Game }).__stack = game;
  if (q.has('auto')) game.auto = true;
  if (q.has('level')) game.newGame(Math.max(1, Number(q.get('level')) || 1));

  let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  input.buildTouch(touchRoot);
  input.setMuteLabel(touchRoot, sound.muted);
  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  input.onAny = unlock;
  input.onMute = () => {
    sound.toggleMute();
    input.setMuteLabel(touchRoot, sound.muted);
  };
  window.addEventListener('touchstart', () => {
    if (!touchOn) {
      touchOn = true;
      app.relayout();
    }
  });

  const app = runPixel(
    {
      buf: game.buf,
      update: (dt) => game.update(dt),
      draw: () => game.draw(),
      hidden: () => {
        game.hidden();
        sound.suspend();
      },
      pointer: (kind, x, y, id) => game.pointer(kind, x, y, id),
    },
    cv,
    {
      area: (vw, vh) => {
        touchRoot.style.display = touchOn ? 'block' : 'none';
        touchRoot.classList.toggle('portrait', vh > vw);
        if (!touchOn) return { x: 0, y: 0, w: vw, h: vh };
        if (vw > vh) {
          const side = Math.min(190, Math.max(150, vw * 0.22));
          return { x: side, y: 0, w: vw - side * 2, h: vh };
        }
        const top = 46;
        return { x: 0, y: top, w: vw, h: Math.min((vw * H) / W, vh - top - 200) };
      },
    },
  );
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sound.resume();
  });
}

document.fonts.load('8px "Press Start 2P"').finally(boot);
