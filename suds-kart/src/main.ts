import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { drawText } from '../../quest/src/gfx';
import { layoutSize, lockZoom } from '../../src/viewport';
import { buildArt, buildRacers } from './art';
import { sound } from './audio';
import { Game, H, W } from './game';
import { RACERS } from './racers';
import { TRACKS } from './tracks';
import { TouchUI } from './touch';

const cv = document.getElementById('game') as HTMLCanvasElement;
const touchRoot = document.getElementById('touch') as HTMLElement;
const q = new URLSearchParams(location.search);
const out = cv.getContext('2d')!;
const rot = document.createElement('div');
rot.className = 'rot';
rot.textContent = 'TIP: TURN YOUR PHONE SIDEWAYS FOR THE BIGGEST VIEW';
document.body.appendChild(rot);

let rect = { x: 0, y: 0, w: 1, h: 1 };
let touchOn = q.has('touch') || matchMedia('(pointer: coarse)').matches;
let controlsShown = false;

function fit(controls: boolean) {
  const { w: vw, h: vh } = layoutSize();
  const portrait = controls && vh > vw;
  document.body.classList.toggle('portrait', portrait);
  document.body.classList.toggle('touch', touchOn);
  let a = { x: 0, y: 0, w: vw, h: vh };
  if (portrait) a = { x: 0, y: 64, w: vw, h: Math.max(140, vh - 64 - 190) };
  document.body.classList.toggle('menu-portrait', touchOn && !controls && vh > vw);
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
  document.documentElement.style.setProperty('--below', Math.round(top + ch) + 'px');
  return cw / W;
}

function loading(msg: string) {
  fit(false);
  const g = out;
  g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#070a1a';
  g.fillRect(0, 0, W, H);
  drawText(g, 'CAPTAIN LAUNDRY', W / 2, 100, '#ffe066', 8, 'center');
  drawText(g, 'SUDS KART', W / 2, 116, '#ffffff', 16, 'center');
  drawText(g, msg, W / 2, 150, '#8acdf2', 8, 'center');
  g.setTransform(1, 0, 0, 1, 0, 0);
}

function boot() {
  loading('WARMING UP THE DRYERS...');
  // Let the loading frame paint before the slow racer renders.
  setTimeout(start, 30);
}

function start() {
  const art = buildArt();
  buildRacers(art);
  const game = new Game(art, q.has('debug'));
  (window as unknown as { __kart: Game }).__kart = game;
  game.touch = touchOn;
  game.controls.touchOn = touchOn;
  const ui = new TouchUI(touchRoot, game);
  ui.setMuted(sound.muted);
  game.onMuteChange = () => ui.setMuted(sound.muted);

  const racerQ = q.get('racer');
  const racer = racerQ ? Math.max(0, RACERS.findIndex((r) => r.id === racerQ)) : game.racer;
  if (q.has('track') || q.has('mode')) {
    const track = Math.max(0, Math.min(TRACKS.length - 1, (Number(q.get('track')) || 1) - 1));
    const mode = q.get('mode');
    game.quickStart(mode === 'cup' ? 'cup' : mode === 'trial' ? 'trial' : 'single', track, racer);
  } else if (racerQ) game.racer = racer;
  if (q.has('auto')) {
    game.autoDrive = true;
    if (game.race?.player) game.race.player.auto = true;
  }

  const layout = () => {
    game.cssScale = fit(touchOn && game.racing);
  };
  game.onScreen = () => {
    if (!game.racing) ui.release();
  };

  const unlock = () => sound.unlock();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', (e) => {
    unlock();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
    game.controls.keys.add(e.code);
    if (e.repeat) return;
    game.key(e.code);
  });
  window.addEventListener('keyup', (e) => game.controls.keys.delete(e.code));
  const goTouch = () => {
    if (touchOn) return;
    touchOn = true;
    game.touch = true;
    game.controls.touchOn = true;
    layout();
  };
  window.addEventListener('touchstart', goTouch);
  layout();
  lockZoom(layout);

  const toBuf = (e: { clientX: number; clientY: number }) => ({ x: ((e.clientX - rect.x) / rect.w) * W, y: ((e.clientY - rect.y) / rect.h) * H });
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerType === 'touch') goTouch();
    const b = toBuf(e);
    game.hover(b.x, b.y);
    game.tap(b.x, b.y);
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = toBuf(e);
    game.hover(b.x, b.y);
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      game.autoPause();
      game.controls.keys.clear();
      sound.suspend();
    } else sound.resume();
  });
  window.addEventListener('blur', () => {
    game.autoPause();
    game.controls.keys.clear();
  });

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let left = dt;
    while (left > 1e-6) {
      const step = Math.min(1 / 60, left);
      game.update(step);
      left -= step;
    }
    const on = touchOn && game.racing;
    if (on !== controlsShown) {
      controlsShown = on;
      touchRoot.classList.toggle('on', on);
      if (!on) ui.release();
      layout();
    }
    if (on) ui.sync();
    game.draw();
    out.imageSmoothingEnabled = false;
    out.drawImage(game.buf, 0, 0, cv.width, cv.height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  (window as unknown as { done: boolean }).done = true;
}

document.fonts.load('8px "Press Start 2P"').finally(boot);
