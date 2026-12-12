// DOM touch controls for racing: a two-way steering pad, drift, item, brake and an optional
// gas pedal, plus pause and sound pills. Buttons are real elements so they stay at least
// 48 CSS px however small the canvas is scaled.
import type { Controls, TouchState } from './input';
import type { ItemId } from './race';

export interface TouchHost {
  controls: Controls;
  pause(): void;
  toggleMute(): void;
  touchItem(): { id: ItemId | null; count: number; rolling: boolean };
  itemIcon(id: ItemId): string;
}

const ARROW = (dir: number) =>
  `<svg viewBox="0 0 20 20" width="30" height="30" aria-hidden="true"><path d="${dir < 0 ? 'M14 3 L4 10 L14 17 Z' : 'M6 3 L16 10 L6 17 Z'}" fill="#e6ebff" stroke="#0b0f22" stroke-width="2" stroke-linejoin="round"/></svg>`;

export class TouchUI {
  private mute: HTMLButtonElement;
  private gas: HTMLButtonElement;
  private itemBtn: HTMLButtonElement;
  private itemImg: HTMLImageElement;
  private itemCount: HTMLSpanElement;
  private lastItem = '';
  private steerPtrs = new Map<number, 'left' | 'right'>();

  constructor(
    root: HTMLElement,
    private host: TouchHost,
  ) {
    root.innerHTML = `
      <div class="hint">HOLD DRIFT THROUGH A TURN,<br>LET GO FOR A MINI-TURBO!</div>
      <div class="sys"><button class="pill" data-a="pause">PAUSE</button><button class="pill" data-a="mute">SOUND</button></div>
      <div class="steer">
        <button class="tb arrow" data-side="left" aria-label="Steer left">${ARROW(-1)}</button>
        <button class="tb arrow" data-side="right" aria-label="Steer right">${ARROW(1)}</button>
      </div>
      <div class="acts">
        <div class="col">
          <button class="tb item" data-k="item" aria-label="Use item"><img alt=""><span class="cnt"></span><span class="lbl">ITEM</span></button>
          <button class="tb brake" data-k="brake">BRAKE</button>
        </div>
        <div class="col">
          <button class="tb gas" data-k="gas">GAS</button>
          <button class="tb drift" data-k="drift">DRIFT</button>
        </div>
      </div>`;
    this.mute = root.querySelector('[data-a=mute]')!;
    this.gas = root.querySelector('.gas')!;
    this.itemBtn = root.querySelector('.item')!;
    this.itemImg = this.itemBtn.querySelector('img')!;
    this.itemCount = this.itemBtn.querySelector('.cnt')!;
    const t = host.controls.touch;

    root.querySelector('[data-a=pause]')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      host.pause();
    });
    this.mute.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      host.toggleMute();
    });

    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-k]')) {
      const k = b.dataset.k as keyof TouchState;
      const on = (e: PointerEvent) => {
        e.preventDefault();
        b.setPointerCapture?.(e.pointerId);
        t[k] = true;
        b.classList.add('down');
      };
      const off = () => {
        t[k] = false;
        b.classList.remove('down');
      };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('lostpointercapture', off);
    }

    // Steering pad: a thumb can slide between left and right without lifting.
    const pad = root.querySelector<HTMLElement>('.steer')!;
    const btns = pad.querySelectorAll<HTMLButtonElement>('.arrow');
    const refresh = () => {
      const vals = [...this.steerPtrs.values()];
      t.left = vals.includes('left');
      t.right = vals.includes('right');
      btns[0].classList.toggle('down', t.left);
      btns[1].classList.toggle('down', t.right);
    };
    const side = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      return e.clientX < r.left + r.width / 2 ? 'left' : 'right';
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pad.setPointerCapture?.(e.pointerId);
      this.steerPtrs.set(e.pointerId, side(e));
      refresh();
    });
    pad.addEventListener('pointermove', (e) => {
      if (!this.steerPtrs.has(e.pointerId)) return;
      this.steerPtrs.set(e.pointerId, side(e));
      refresh();
    });
    const up = (e: PointerEvent) => {
      this.steerPtrs.delete(e.pointerId);
      refresh();
    };
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
    pad.addEventListener('lostpointercapture', up);
  }

  /** Drop every held button, e.g. when the race is paused or the controls hide. */
  release() {
    const t = this.host.controls.touch;
    for (const k of Object.keys(t) as (keyof TouchState)[]) t[k] = false;
    this.steerPtrs.clear();
    document.querySelectorAll('#touch .down').forEach((el) => el.classList.remove('down'));
  }

  setMuted(m: boolean) {
    this.mute.textContent = m ? 'MUTED' : 'SOUND';
    this.mute.classList.toggle('off', m);
  }

  sync() {
    this.gas.style.display = this.host.controls.autoGas ? 'none' : '';
    const it = this.host.touchItem();
    const key = it.rolling ? 'roll' : `${it.id}:${it.count}`;
    if (key === this.lastItem) return;
    this.lastItem = key;
    this.itemBtn.classList.toggle('has', !!it.id || it.rolling);
    this.itemBtn.classList.toggle('rolling', it.rolling);
    if (it.id && !it.rolling) {
      this.itemImg.src = this.host.itemIcon(it.id);
      this.itemImg.style.display = '';
    } else this.itemImg.style.display = 'none';
    this.itemCount.textContent = it.count > 1 && !it.rolling ? `x${it.count}` : '';
  }
}
