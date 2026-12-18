// Small DOM helpers shared by the Suds Empire screens: element builders, modals and toasts.

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
}

export function button(label: string, cls: string, onClick: () => void, opts: { disabled?: boolean; title?: string } = {}): HTMLButtonElement {
  const b = h('button', `btn ${cls}`.trim(), label);
  b.type = 'button';
  if (opts.disabled) b.disabled = true;
  if (opts.title) b.title = opts.title;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!b.disabled) onClick();
  });
  return b;
}

let modalRoot: HTMLElement;
let toastRoot: HTMLElement;

export function initDom(modals: HTMLElement, toasts: HTMLElement) {
  modalRoot = modals;
  toastRoot = toasts;
}

export interface Modal {
  el: HTMLElement;
  box: HTMLElement;
  close: () => void;
  kind: string;
}

const open: Modal[] = [];

/** Open a modal. `kind` lets callers find and replace an existing modal of the same type. */
export function openModal(kind: string, content: HTMLElement | string, opts: { cls?: string; dismissable?: boolean; onClose?: () => void } = {}): Modal {
  closeModal(kind);
  const el = h('div', `modal ${opts.cls ?? ''}`);
  const box = h('div', 'modal-box');
  if (typeof content === 'string') box.innerHTML = content;
  else box.append(content);
  el.append(box);
  const m: Modal = {
    el,
    box,
    kind,
    close: () => {
      const i = open.indexOf(m);
      if (i >= 0) open.splice(i, 1);
      el.classList.add('closing');
      setTimeout(() => el.remove(), 160);
      opts.onClose?.();
    },
  };
  if (opts.dismissable !== false) {
    el.addEventListener('pointerdown', (e) => {
      if (e.target === el) m.close();
    });
    const x = button('&times;', 'modal-x', () => m.close(), { title: 'Close' });
    x.setAttribute('aria-label', 'Close');
    box.prepend(x);
  }
  modalRoot.append(el);
  open.push(m);
  return m;
}

export function closeModal(kind: string) {
  for (const m of open.slice()) if (m.kind === kind) m.close();
}

export function findModal(kind: string): Modal | undefined {
  return open.find((m) => m.kind === kind);
}

export function topModal(): Modal | undefined {
  return open[open.length - 1];
}

export function closeAll() {
  for (const m of open.slice()) m.close();
}

export type ToastKind = 'info' | 'money' | 'bad' | 'build' | 'jail' | 'card' | 'win' | 'buy';

export function toast(html: string, kind: ToastKind = 'info', ms = 3400) {
  const t = h('div', `toast ${kind}`, html);
  toastRoot.prepend(t);
  while (toastRoot.children.length > 3) toastRoot.lastElementChild!.remove();
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => {
    t.classList.remove('in');
    setTimeout(() => t.remove(), 300);
  }, ms);
}

export function confirmBox(title: string, text: string, yes: string, no = 'Cancel'): Promise<boolean> {
  return new Promise((resolve) => {
    const body = h('div', 'confirm');
    body.innerHTML = `<h2>${title}</h2><p>${text}</p>`;
    const row = h('div', 'row');
    let done = false;
    const finish = (v: boolean) => {
      if (done) return;
      done = true;
      m.close();
      resolve(v);
    };
    row.append(button(no, '', () => finish(false)), button(yes, 'primary', () => finish(true)));
    body.append(row);
    const m = openModal('confirm', body, { cls: 'small', onClose: () => finish(false) });
  });
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
