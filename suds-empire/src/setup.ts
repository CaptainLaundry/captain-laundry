// The pre-game setup screen: 2-4 seats, each Human or AI, with a name and a token.

import { icon, tokenBadge } from './art';
import { SEAT_COLORS, SEAT_NAMES, TOKENS, TOKEN_BY_ID, TokenId, normalizeToken } from './data';
import { button, esc, h } from './dom';
import type { GameState, SeatSetup } from './engine';

export type Speed = 'normal' | 'fast' | 'turbo';

interface SeatDraft {
  name: string;
  ai: boolean;
  token: TokenId;
  named: boolean;
}

const SETUP_KEY = 'suds-empire-setup';

const DEFAULT: SeatDraft[] = [
  { name: 'Player 1', ai: false, token: 'captain', named: false },
  { name: 'Ironing Girl', ai: true, token: 'ironing', named: false },
  { name: 'The Fold Father', ai: true, token: 'van', named: false },
  { name: 'Stain Slayer Suzy', ai: true, token: 'washer', named: false },
];

export function loadDraft(): { count: number; seats: SeatDraft[] } {
  try {
    const raw = localStorage.getItem(SETUP_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.seats) && d.seats.length === 4 && d.count >= 2 && d.count <= 4) {
        const used: TokenId[] = [];
        for (const s of d.seats as SeatDraft[]) {
          s.token = normalizeToken(String(s.token), used);
          used.push(s.token);
        }
        return d;
      }
    }
  } catch {
    /* ignore */
  }
  return { count: 4, seats: DEFAULT.map((s) => ({ ...s })) };
}

function saveDraft(d: { count: number; seats: SeatDraft[] }) {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(d));
  } catch {
    /* storage blocked */
  }
}

export function draftToSeats(d: { count: number; seats: SeatDraft[] }): SeatSetup[] {
  return d.seats.slice(0, d.count).map((s, i) => ({
    name: s.name.trim() || (s.ai ? TOKEN_BY_ID[s.token].name : `Player ${i + 1}`),
    token: s.token,
    ai: s.ai,
    color: SEAT_COLORS[i],
  }));
}

export interface SetupOptions {
  saved: GameState | null;
  speed: Speed;
  onSpeed: (s: Speed) => void;
  onStart: (seats: SeatSetup[]) => void;
  onResume: () => void;
}

export function showSetup(root: HTMLElement, opts: SetupOptions) {
  const draft = loadDraft();
  root.innerHTML = '';
  root.classList.add('show');
  const screen = h('div', 'setup-card');
  root.append(screen);

  const render = () => {
    screen.innerHTML = '';
    const head = h(
      'div',
      'setup-head',
      `<div class="setup-hero left">${icon('fig-captain', 'hero')}</div>
       <div class="setup-title"><small>CAPTAIN LAUNDRY:</small><h1>SUDS EMPIRE</h1><p>Buy laundromats, build Commercial Laundry Plants and wash your rivals out of business.</p></div>
       <div class="setup-hero right">${icon('fig-ironing', 'hero')}</div>`,
    );
    screen.append(head);

    if (opts.saved && opts.saved.phase !== 'gameover') {
      const s = opts.saved;
      const names = s.players.map((p) => `${esc(p.name)}${p.bankrupt ? ' (out)' : ''}`).join(', ');
      const resume = h('div', 'resume', `<div><b>Game in progress</b><span>Round ${s.round} &middot; ${names}</span></div>`);
      resume.append(button('Resume Game', 'primary', opts.onResume));
      screen.append(resume);
    }

    const countRow = h('div', 'setup-row', '<label>Players</label>');
    const seg = h('div', 'seg');
    for (const n of [2, 3, 4]) {
      seg.append(
        button(`${n} players`, draft.count === n ? 'on' : '', () => {
          draft.count = n;
          fixTokens();
          render();
        }),
      );
    }
    countRow.append(seg);
    screen.append(countRow);

    const seats = h('div', 'seats');
    draft.seats.forEach((s, i) => {
      const on = i < draft.count;
      const card = h('div', `seat ${on ? '' : 'off'}`);
      card.style.setProperty('--seat', SEAT_COLORS[i]);
      card.innerHTML = `<div class="seat-top"><span>Player ${i + 1}</span><em>${SEAT_NAMES[i]}</em></div>
        <div class="seat-tok">${tokenBadge(s.token, SEAT_COLORS[i], 'tok big')}<div class="seat-tokname">${esc(TOKEN_BY_ID[s.token].name)}<small>${esc(TOKEN_BY_ID[s.token].blurb)}</small></div></div>`;
      if (!on) {
        card.append(button('Add player', '', () => {
          draft.count = i + 1;
          fixTokens();
          render();
        }));
        seats.append(card);
        return;
      }
      const name = h('input', 'seat-name') as HTMLInputElement;
      name.value = s.name;
      name.maxLength = 18;
      name.placeholder = `Player ${i + 1}`;
      name.setAttribute('aria-label', `Player ${i + 1} name`);
      name.addEventListener('input', () => {
        s.name = name.value;
        s.named = true;
        saveDraft(draft);
      });
      card.append(name);
      const kind = h('div', 'seg small');
      kind.append(
        button('Human', s.ai ? '' : 'on', () => {
          s.ai = false;
          if (!s.named) {
            s.name = `Player ${i + 1}`;
            s.named = true;
          }
          render();
        }),
        button('AI', s.ai ? 'on' : '', () => {
          s.ai = true;
          if (!s.named || /^Player \d$/.test(s.name)) {
            s.name = TOKEN_BY_ID[s.token].name;
            s.named = false;
          }
          render();
        }),
      );
      card.append(kind);
      const picker = h('div', 'tok-pick');
      const taken = new Set(draft.seats.slice(0, draft.count).filter((_, j) => j !== i).map((x) => x.token));
      for (const t of TOKENS) {
        const b = button(tokenBadge(t.id, SEAT_COLORS[i], 'tok'), t.id === s.token ? 'on' : '', () => {
          s.token = t.id;
          if (!s.named && s.ai) s.name = t.name;
          render();
        }, { disabled: taken.has(t.id), title: taken.has(t.id) ? `${t.name} (taken)` : t.name });
        b.setAttribute('aria-label', t.name);
        picker.append(b);
      }
      card.append(picker);
      seats.append(card);
    });
    screen.append(seats);

    const speedRow = h('div', 'setup-row', '<label>AI speed</label>');
    const sseg = h('div', 'seg');
    for (const sp of ['normal', 'fast', 'turbo'] as Speed[]) {
      sseg.append(
        button(sp[0].toUpperCase() + sp.slice(1), opts.speed === sp ? 'on' : '', () => {
          opts.speed = sp;
          opts.onSpeed(sp);
          render();
        }),
      );
    }
    speedRow.append(sseg);
    screen.append(speedRow);

    const humans = draft.seats.slice(0, draft.count).filter((s) => !s.ai).length;
    const mode = humans === 0 ? 'Watch the AIs battle it out' : humans === 1 ? `Solo vs ${draft.count - 1} AI` : draft.count === humans ? `${humans}-player pass-and-play` : `${humans} humans + ${draft.count - humans} AI, pass-and-play`;
    const foot = h('div', 'setup-foot', `<span class="mode">${mode}</span>`);
    foot.append(
      button(opts.saved && opts.saved.phase !== 'gameover' ? 'Start New Game' : 'Start Game', 'primary big', () => {
        saveDraft(draft);
        opts.onStart(draftToSeats(draft));
      }),
    );
    screen.append(foot);
    saveDraft(draft);
  };

  const fixTokens = () => {
    const used = new Set<TokenId>();
    draft.seats.forEach((s, i) => {
      if (i >= draft.count) return;
      if (used.has(s.token)) {
        const free = TOKENS.find((t) => !used.has(t.id))!;
        s.token = free.id;
        if (!s.named) s.name = free.name;
      }
      used.add(s.token);
    });
  };

  fixTokens();
  render();
}

export function hideSetup(root: HTMLElement) {
  root.classList.remove('show');
  root.innerHTML = '';
}
