// Spiel › Übersicht: Symbolreihe, letzte Ereignisse, Gemeinschaftsziele; Spiel › Vorräte.
import { fmt } from '../../core/html.js';
import { esc, bar } from '../ui.js';
import { iconImg, portraitHtml } from '../images.js';
import { userPawnId } from '../xref.js';
import { todIcon, seasonOf, weatherIcon } from './conditions.js';

const num1 = (n) => (Math.round(Number(n) * 10) / 10).toLocaleString('de-DE');

export function overviewHtml(g) {
  const hh = String(Math.floor(Number(g.hour) || 0)).padStart(2, '0');
  const [si, sl] = seasonOf(g);
  const tile = (ico, val, label, title) => `<div class="ov-tile" title="${esc(title || label)}"><span class="ov-ico" aria-hidden="true">${ico}</span><b class="ov-val">${val}</b><span class="ov-lab">${esc(label)}</span></div>`;
  const silver = iconImg('t_Silver', '🪙', 'ov-img', 28);
  return `<div class="ov-row">
    ${tile('📅', 'Tag ' + fmt(g.day), g.date || 'Datum')}
    ${tile(todIcon(g.hour), `${hh}:00`, 'Uhrzeit')}
    ${tile(si, esc(sl), 'Jahreszeit')}
    ${tile(weatherIcon(g), esc(g.temperature || '–'), g.weather || 'Wetter', 'Wetter: ' + (g.weather || '–'))}
    ${tile(silver, fmt(g.wealth), 'Koloniewert', 'Koloniewert in Silber')}
    ${tile('👤', fmt(g.colonists), 'Kolonisten')}
    ${tile('⛓', fmt(g.prisoners), 'Gefangene')}
    ${tile('🐾', fmt(g.animals), 'Tiere')}
    ${tile('📺', fmt(g.viewerPawns), 'Zuschauer')}
  </div>`;
}

/** Art eines Ereignisses -> Symbol. */
export const EV_SYM = { threat: ['⚠', 'Gefahr'], bad: ['✖', 'Schlecht'], good: ['✔', 'Gut'], neutral: ['•', 'Neutral'] };
const evSym = (kind) => { const [s, l] = EV_SYM[kind] || EV_SYM.neutral; return `<span class="ev-sym k-${EV_SYM[kind] ? esc(kind) : 'neutral'}" title="${l}" aria-label="${l}">${s}</span>`; };
export function recentEventsHtml(list) {
  if (!list.length) return '<p class="muted small" style="margin:0">Noch nichts passiert.</p>';
  return `<ul class="gevents ev-list">${list.map((x) => `<li>${evSym(x.kind)}<span class="gl">${esc(x.label)}</span><span class="small muted ga">${esc(x.ago)}</span></li>`).join('')}</ul>`;
}

// ---------- Gemeinschaftsziele ----------
export function goalsHtml(goals) {
  if (!Array.isArray(goals) || !goals.length) return '<p class="muted small" style="margin:0">Gerade keine Gemeinschaftsziele.</p>';
  const val = (v) => (typeof v === 'number' ? fmt(v) : esc(v ?? ''));
  return `<ul class="gc-list2">${goals.map((g) => {
    const cur = Number(g.current) || 0, tgt = Number(g.target) || 0;
    const pct = tgt > 0 ? (cur / tgt) * 100 : 0;
    const top = (g.top || []).slice(0, 3).map((t, i) => {
      const id = userPawnId(t.user);
      const pic = id ? portraitHtml({ name: t.user, id, portrait: 1 }, 'gc-pic') : `<span class="portrait ph gc-pic" aria-hidden="true">${esc(String(t.user || '?').charAt(0).toUpperCase())}</span>`;
      const inner = `<span class="gc-medal" aria-hidden="true">${['🥇', '🥈', '🥉'][i]}</span>${pic}<b class="gc-amt">${val(t.amount)}</b>`;
      return id ? `<li><a class="gc-t" data-xgo="${esc(id)}" href="#/kolonie/${encodeURIComponent(id)}" title="${esc(t.user)}">${inner}</a></li>` : `<li><span class="gc-t" title="${esc(t.user)}">${inner}</span></li>`;
    }).join('');
    return `<li class="gc2${g.done ? ' done' : ''}">
      <div class="gc2-top"><b class="gc2-title">${esc(g.title)}</b>${g.done ? '<span class="badge good">✔ Geschafft</span>' : `<span class="gc2-pct">${Math.round(Math.min(100, pct))} %</span>`}</div>
      ${g.what ? `<div class="small muted">${esc(g.what)}</div>` : ''}
      <div class="gc2-bar">${bar(pct, g.done ? 'good' : 'acc', g.title)}<span class="gc-num">${fmt(cur)} / ${fmt(tgt)}</span></div>
      <div class="gc2-foot">${g.reward != null && g.reward !== '' ? `<span class="gc2-reward" title="Belohnung"><span aria-hidden="true">🎁</span> ${val(g.reward)}</span>` : '<span></span>'}
        ${top ? `<ol class="gc-top3" aria-label="Beste Beiträge">${top}</ol>` : ''}</div>
    </li>`;
  }).join('')}</ul>`;
}

// ---------- Vorräte ----------
export function stockHtml(s) {
  if (!s) return '<p class="muted small" style="margin:0">Keine Angaben zu den Vorräten.</p>';
  const left = Number(s.foodDays) || 0;
  const tn = left >= 10 ? 'good' : left >= 4 ? 'mid' : 'low';
  const warn = tn === 'low' ? '<span class="sf-warn" aria-hidden="true">⚠</span>' : '';
  const food = `<div class="stock-food2 ${tn}"><span class="sf-ico" aria-hidden="true">🍲</span>
    <div class="sf-main"><div class="sf-top"><b>${num1(left)} ${left === 1 ? 'Tag' : 'Tage'}</b><span class="small muted">Essen · Nährwert ${fmt(s.foodNutrition)}</span>${warn}</div>
    ${bar(Math.min(100, (left / 15) * 100), tn, 'Essensvorrat')}</div></div>`;
  const tiles = (s.items || []).map((i) => `<div class="stk" title="${esc(i.label)}: ${fmt(i.count)}">${iconImg(i.img, '📦', 'stk-img', 44)}<b class="stk-n">${fmt(i.count)}</b><span class="stk-l">${esc(i.label)}</span></div>`).join('');
  return `${food}${tiles ? `<div class="stk-grid">${tiles}</div>` : '<p class="muted small" style="margin:8px 0 0">Keine Vorräte erfasst.</p>'}`;
}
