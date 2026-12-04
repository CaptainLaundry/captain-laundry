import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { RUN_LENGTH, StageDef, STAGES } from './data';
import { Game } from './game';
import { Input } from './input';
import { sound } from './audio';
import { buildSprites } from './sprites';
import { UI } from './ui';

const cv = document.getElementById('game') as HTMLCanvasElement;
const lib = buildSprites();
const input = new Input(cv);

let state: 'menu' | 'play' | 'pause' | 'modal' = 'menu';
let current: StageDef = STAGES[0];

// eslint-disable-next-line prefer-const
let ui: UI;
const game = new Game(cv, lib, input, {
  levelUp(choices, title) {
    state = 'modal';
    input.release();
    ui.showLevelUp(choices, title, (id) => {
      state = 'play';
      game.choose(id);
    });
  },
  evolved(evo, icon) {
    state = 'modal';
    input.release();
    ui.showEvolved(evo, icon, () => {
      state = 'play';
      game.frozen = false;
      game.checkPending();
    });
  },
  over(r) {
    state = 'menu';
    ui.showOver(r);
    game.attract(r.stage);
  },
});

function startRun(s: StageDef) {
  current = s;
  sound.unlock();
  ui.close();
  ui.setHud(true);
  game.start(s);
  const q = new URLSearchParams(location.search);
  if (q.has('t')) game.time = Number(q.get('t')) || 0;
  state = 'play';
}

function pause() {
  if (state !== 'play') return;
  state = 'pause';
  game.frozen = true;
  input.release();
  ui.showPause();
}

function resume() {
  if (state !== 'pause') return;
  ui.close();
  state = 'play';
  game.frozen = false;
  game.checkPending();
}

ui = new UI(lib, game, {
  start: startRun,
  pause,
  resume,
  restart: () => startRun(current),
  quit: () => {
    state = 'menu';
    game.running = false;
    sound.startMusic('stage');
    ui.showTitle();
    game.attract(current);
  },
});

// ------------------------------------------------------------------ layout
const probe = document.getElementById('safe-probe')!;
function resize() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : window.innerWidth);
  const hh = Math.round(vv ? vv.height : window.innerHeight);
  cv.style.width = w + 'px';
  cv.style.height = hh + 'px';
  const cs = getComputedStyle(probe);
  game.safe = {
    t: parseFloat(cs.paddingTop) || 0,
    r: parseFloat(cs.paddingRight) || 0,
    b: parseFloat(cs.paddingBottom) || 0,
    l: parseFloat(cs.paddingLeft) || 0,
  };
  game.resize(w, hh, Math.min(window.devicePixelRatio || 1, 2));
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

// ------------------------------------------------------------------ input glue
const unlock = () => {
  sound.unlock();
  if (state === 'menu' && !sound.track) sound.startMusic('stage');
};
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

const debug = new URLSearchParams(location.search).has('debug');
input.onKey = (code) => {
  if (ui.keyHandler && ui.keyHandler(code)) return;
  if (state === 'play' && (code === 'Escape' || code === 'KeyP')) pause();
  if (debug && state === 'play') {
    if (code === 'BracketRight') game.time += 60;
    if (code === 'KeyB') game.time = RUN_LENGTH - 2;
    if (code === 'KeyL') game.gainXp(game.xpNext);
    if (code === 'KeyG') game.god = !game.god;
  }
};
if (debug) (window as unknown as { cl: unknown }).cl = { game, ui, startRun };

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    sound.suspend();
  } else sound.resume();
});
window.addEventListener('blur', () => pause());

// ------------------------------------------------------------------ loop
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}

document.fonts.load('10px "Press Start 2P"').finally(() => {
  game.attract(STAGES[0]);
  ui.showTitle();
  requestAnimationFrame(frame);
});
