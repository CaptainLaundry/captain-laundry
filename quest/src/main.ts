import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { renderMock } from './mock';

const cv = document.getElementById('game') as HTMLCanvasElement;
const q = new URLSearchParams(location.search);

document.fonts.load('8px "Press Start 2P"').finally(() => {
  renderMock(cv, q.get('mock') || 'title');
});
