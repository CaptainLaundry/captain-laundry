import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './style.css';
import { App } from './app';
import { installArt } from './art';
import { initDom } from './dom';

installArt();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
initDom($('modals'), $('toasts'));

const app = new App({
  app: $('app'),
  setup: $('setup'),
  stage: $('stage'),
  boardWrap: $('board-wrap'),
  boardHost: $('board'),
  panel: $('panel'),
  side: $('side'),
  players: $('players'),
  log: $('log'),
  round: $('round'),
  speedBtn: $('speed'),
  muteBtn: $('mute'),
  banner: $('banner'),
});
$('rules').addEventListener('click', () => app.showRules());
$('newgame').addEventListener('click', () => app.newGame());
(window as unknown as { __empire: App }).__empire = app;

const q = new URLSearchParams(location.search);
const start = () => app.boot({ auto: q.has('auto'), seed: q.has('seed') ? Number(q.get('seed')) : undefined });
// Load the board fonts first so SVG labels are drawn with the final typeface from the start.
if (document.fonts && document.fonts.load) {
  const fonts = ['500 16px Fredoka', '700 16px Fredoka', '600 16px "Barlow Condensed"', '700 16px "Barlow Condensed"'].map((f) => document.fonts.load(f));
  Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 2000))]).then(start, start);
} else {
  start();
}
