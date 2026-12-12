// On-screen controls for phones and tablets: a thumb-reach tower tray, NEXT WAVE / 2x,
// two round Captain ability buttons, PAUSE and SOUND. Every target is at least 48 CSS px.
import { scaled } from '../../quest/src/gfx';
import type { Art } from './art';
import { TOWERS } from './data';
import type { Game } from './game';

export class TouchUI {
  private slots: HTMLButtonElement[] = [];
  private costs: HTMLElement[] = [];
  private next!: HTMLButtonElement;
  private ab: Record<'splash' | 'pod', HTMLButtonElement> = {} as Record<'splash' | 'pod', HTMLButtonElement>;
  private mute!: HTMLButtonElement;
  private last = '';

  constructor(
    private root: HTMLElement,
    private art: Art,
    private game: Game,
  ) {
    this.build();
  }

  private build() {
    const r = this.root;
    r.innerHTML = '';
    const el = (tag: string, cls: string, html = '') => {
      const e = document.createElement(tag);
      e.className = cls;
      e.innerHTML = html;
      return e;
    };
    const press = (e: HTMLElement, fn: () => void) =>
      e.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        fn();
      });
    const sysL = el('div', 'sys l');
    const pause = el('button', 'pill', 'PAUSE') as HTMLButtonElement;
    pause.setAttribute('aria-label', 'Pause');
    press(pause, () => this.game.pause());
    sysL.append(pause);
    const sysR = el('div', 'sys r');
    this.mute = el('button', 'pill', 'SOUND') as HTMLButtonElement;
    this.mute.setAttribute('aria-label', 'Sound');
    press(this.mute, () => this.game.toggleMute());
    sysR.append(this.mute);
    const tray = el('div', 'tray');
    TOWERS.forEach((t, i) => {
      const b = el('button', 'slot') as HTMLButtonElement;
      b.setAttribute('aria-label', t.name);
      const img = document.createElement('img');
      img.src = scaled(this.art.icons[t.t1], 2).toDataURL();
      img.alt = '';
      const cost = el('span', 'cost', '');
      const lock = el('span', 'lock', '');
      lock.append(Object.assign(document.createElement('img'), { src: scaled(this.art.lock, 2).toDataURL(), alt: '' }));
      b.append(img, cost, lock);
      press(b, () => this.game.trayPick(i));
      tray.append(b);
      this.slots.push(b);
      this.costs.push(cost);
    });
    this.next = el('button', 'next', 'NEXT<br>WAVE') as HTMLButtonElement;
    press(this.next, () => this.game.nextOrSpeed());
    const mk = (a: 'splash' | 'pod', label: string) => {
      const b = el('button', `ab ${a}`) as HTMLButtonElement;
      b.setAttribute('aria-label', label);
      const img = document.createElement('img');
      img.src = scaled(this.art.ability[a], 2).toDataURL();
      img.alt = '';
      b.append(img, el('span', 'cdt', ''));
      press(b, () => this.game.ability(a));
      this.ab[a] = b;
      return b;
    };
    const abs = el('div', 'abs');
    abs.append(mk('pod', 'Detergent Pod Bomb'), mk('splash', 'Spin-Cycle Splash'));
    const rot = el('div', 'rot', 'TURN YOUR PHONE SIDEWAYS FOR A BIGGER BOARD');
    r.append(sysL, sysR, tray, this.next, abs, rot);
  }

  setMuted(m: boolean) {
    this.mute.textContent = m ? 'MUTED' : 'SOUND';
  }

  sync() {
    const s = this.game.ui();
    const key = JSON.stringify([s.suds, s.open, s.build, Math.ceil(s.cd.splash * 40), Math.ceil(s.cd.pod * 40), s.aiming, s.inWave, s.speed, s.done]);
    if (key === this.last) return;
    this.last = key;
    this.slots.forEach((b, i) => {
      b.classList.toggle('locked', !s.open[i]);
      b.classList.toggle('poor', s.open[i] && s.suds < s.cost[i]);
      b.classList.toggle('sel', s.build === i);
      this.costs[i].textContent = s.open[i] ? String(s.cost[i]) : '';
    });
    this.next.innerHTML = !s.inWave ? (s.done ? 'DONE' : 'NEXT<br>WAVE') : s.speed > 1 ? 'SPEED<br>2X' : 'SPEED<br>1X';
    this.next.classList.toggle('go', !s.inWave && !s.done);
    for (const a of ['splash', 'pod'] as const) {
      const b = this.ab[a];
      b.style.setProperty('--cd', String(s.cd[a]));
      b.classList.toggle('cooling', s.cd[a] > 0);
      b.classList.toggle('aim', s.aiming === a);
    }
  }
}
