import '@fontsource/fredoka/latin-700.css';
import './style.css';
import { loadArt } from './art';
import { sound } from './audio';
import { Game } from './game';
import { Input } from './input';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const touch = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);

async function boot() {
  const art = await loadArt();
  const input = new Input();
  const game = new Game(art, input, canvas);
  (window as unknown as { __percy: Game }).__percy = game;
  game.auto = q.has('auto');
  game.touchUi = q.has('touch') || matchMedia('(pointer: coarse)').matches;
  if (q.has('level')) game.startLevel(Math.max(1, Math.min(7, Number(q.get('level')) || 1)));
  else if (game.auto) game.startLevel(1);

  if (game.touchUi) input.buildTouch(touch);
  canvas.addEventListener('pointerdown', (e) => {
    unlock();
    game.tapCanvas(e.clientX, e.clientY);
  });

  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  input.onAny = unlock;
  input.onMute = () => sound.toggleMute();
  sound.startMusic('title');

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error(err);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff';
    ctx.fillText('Could not load Percy & Schmoe.', 24, 40);
  }
});
