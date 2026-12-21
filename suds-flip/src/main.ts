import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './style.css';
import { App } from './app';
import { installArt } from './art';

installArt();
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const app = new App({
  board: $('board'),
  frame: $('frame'),
  notice: $('notice'),
  status: $('status'),
  overlay: $('overlay'),
  p1: $('p1'),
  p2: $('p2'),
  modeTag: $('mode-tag'),
  undo: $('undo'),
  restart: $('restart'),
  hints: $('hints'),
  mute: $('mute'),
  menu: $('menu'),
});
(window as unknown as { __flip: App }).__flip = app;

app.boot({ auto: new URLSearchParams(location.search).has('auto') });
