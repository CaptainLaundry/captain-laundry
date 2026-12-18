// Property Deed cards and space info cards, rendered as crisp HTML + inline SVG.

import { icon, tokenBadge } from './art';
import { GROUPS, PLANT_LEVEL, ROUTE_RENT, SPACES, mortgageValue, unmortgageCost } from './data';
import { esc, money } from './dom';
import type { Engine } from './engine';

function levelIcons(level: number): string {
  if (level === PLANT_LEVEL) return `<span class="lvl">${icon('plant', 'ico-plant')}</span>`;
  return `<span class="lvl">${Array.from({ length: level }, () => icon('laundromat', 'ico-lm')).join('')}</span>`;
}

export function deedCard(g: Engine, i: number): string {
  const sp = SPACES[i];
  const st = g.s.props[i];
  const owner = st && st.owner >= 0 ? g.s.players[st.owner] : null;
  const ownerLine = owner
    ? `<div class="deed-owner">${tokenBadge(owner.token, owner.color, 'tok tiny')}<span>Owned by <b>${esc(owner.name)}</b></span>${st!.mortgaged ? '<em class="tag bad">Mortgaged</em>' : ''}</div>`
    : `<div class="deed-owner bank">For sale by the Bank &middot; ${money(sp.price ?? 0)}</div>`;
  if (sp.kind === 'property') {
    const grp = GROUPS[sp.group!];
    const r = sp.rent!;
    const lvl = st!.level;
    const full = owner && g.ownsGroup(owner.id, i);
    const row = (label: string, v: number, on: boolean) => `<tr class="${on ? 'on' : ''}"><td>${label}</td><td>${money(v)}</td></tr>`;
    return `<div class="deed" style="--band:${grp.color};--deep:${grp.deep}">
      <div class="deed-head"><small>TITLE DEED</small><h3>${esc(sp.name)}</h3></div>
      <table class="deed-rent">
        ${row(`Rent`, r[0], !!owner && lvl === 0 && !full)}
        ${row(`Rent with full colour set`, r[0] * 2, !!owner && lvl === 0 && !!full)}
        ${row(`With 1 Laundromat`, r[1], lvl === 1)}
        ${row(`With 2 Laundromats`, r[2], lvl === 2)}
        ${row(`With 3 Laundromats`, r[3], lvl === 3)}
        ${row(`With 4 Laundromats`, r[4], lvl === 4)}
        ${row(`With Commercial Laundry Plant`, r[5], lvl === 5)}
      </table>
      <div class="deed-costs">
        <div><span>${icon('laundromat', 'ico-lm')} Laundromat cost</span><b>${money(grp.buildCost)} each</b></div>
        <div><span>${icon('plant', 'ico-plant')} Commercial Laundry Plant</span><b>${money(grp.buildCost)} + 4 Laundromats</b></div>
        <div><span>Mortgage value</span><b>${money(mortgageValue(i))}</b></div>
      </div>
      ${lvl > 0 ? `<div class="deed-built">${levelIcons(lvl)}<span>${lvl === PLANT_LEVEL ? 'Commercial Laundry Plant' : `${lvl} Laundromat${lvl > 1 ? 's' : ''}`}</span></div>` : ''}
      ${ownerLine}
    </div>`;
  }
  if (sp.kind === 'route') {
    return `<div class="deed route" style="--band:#2a3c4f;--deep:#121a24">
      <div class="deed-head">${icon('fig-van', 'deed-ico')}<h3>${esc(sp.name)}</h3></div>
      <table class="deed-rent">
        ${[1, 2, 3, 4].map((n) => `<tr><td>Rent with ${n} route${n > 1 ? 's' : ''} owned</td><td>${money(ROUTE_RENT[n])}</td></tr>`).join('')}
      </table>
      <div class="deed-costs"><div><span>Mortgage value</span><b>${money(mortgageValue(i))}</b></div></div>
      ${ownerLine}
    </div>`;
  }
  if (sp.kind === 'utility') {
    return `<div class="deed util" style="--band:#4b4f5b;--deep:#1e2029">
      <div class="deed-head"><small>UTILITY</small><h3>${esc(sp.name)}</h3></div>
      <p class="deed-text">If one Utility is owned, rent is <b>4&times;</b> the dice roll.</p>
      <p class="deed-text">If both Utilities are owned, rent is <b>10&times;</b> the dice roll.</p>
      <div class="deed-costs"><div><span>Mortgage value</span><b>${money(mortgageValue(i))}</b></div></div>
      ${ownerLine}
    </div>`;
  }
  return spaceInfo(i);
}

export function spaceInfo(i: number): string {
  const sp = SPACES[i];
  const text: Record<string, string> = {
    go: 'Collect $200 every time you pass or land on GO / Wash Day.',
    jail: 'Just Folding: visitors are safe here. Players in the Lint Trap pay $50, use a Captain\u2019s Rescue card, or roll doubles to get out. After 3 failed rolls you pay $50 and move.',
    free: 'Free Folding: take a breather. Nothing happens here.',
    gotojail: 'Go directly to the Lint Trap. Do not pass GO, do not collect $200.',
    tax: `Pay ${money(sp.tax ?? 0)} to the Bank.`,
    spin: 'Draw a Spin Cycle card and follow its instructions.',
    chest: 'Draw a Wash Day Chest card and follow its instructions.',
  };
  return `<div class="deed info" style="--band:#1f4fbf;--deep:#0c2266"><div class="deed-head"><h3>${esc(sp.name)}</h3></div><p class="deed-text">${text[sp.kind] ?? ''}</p></div>`;
}

export function unmortgageLabel(i: number): string {
  return `Unmortgage ${money(unmortgageCost(i))}`;
}
