// Bereich „Fähigkeiten“ samt Expertise (Vanilla Skills Expanded).
import { fmt } from '../../core/html.js';
import { esc, bar, section } from '../ui.js';
import { ui } from './state.js';
import { newLoad, loadStatic } from './load.js';

const flames = (n) => (n >= 2 ? '🔥🔥' : n === 1 ? '🔥' : '');

export function skillRow(s) {
  if (s.disabled) return `<div class="brow off"><span class="bl">${esc(s.label)}</span><span class="lbar"><i style="width:0"></i></span><span class="bv">nicht möglich</span></div>`;
  return `<div class="brow"><span class="bl">${esc(s.label)}</span>${bar(s.level * 5, 'acc', s.label)}<span class="bv">${esc(s.level)}<span class="flames" title="${s.passion >= 2 ? 'Brennende Leidenschaft' : s.passion === 1 ? 'Leidenschaft' : ''}">${flames(s.passion)}</span></span></div>`;
}

// ---------- Expertise: alle möglichen je Fertigkeit zum Nachlesen, eigene hervorgehoben (vergeben tut sie der Streamer) ----------
let expData = null;
const expLd = newLoad();

function expertiseHtml(p) {
  const ex = p.expertise;
  if (!ex) return '';
  if (!expData || !Array.isArray(expData.skills)) return '';
  const own = new Map((ex.owned || []).map((e) => [e.id, e.level]));
  const avail = new Set(ex.available || []);
  const groups = expData.skills.map((g) => {
    const items = (g.list || []).filter((e) => own.has(e.id) || avail.has(e.id));
    if (!items.length) return '';
    const chips = items.map((e) => {
      const key = 'ex:' + e.id, open = ui.open === key, has = own.has(e.id);
      return `<button type="button" class="trait exp-item${has ? ' own' : ''}" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(e.desc)}">${esc(e.label)}${has ? ` · Stufe ${fmt(own.get(e.id))}` : ' · möglich'}</button>`
        + (open ? `<div class="trait-desc">${esc(e.desc)}${(e.effects || []).length ? `<ul class="isk-bonus">${e.effects.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : '');
    }).join('');
    return `<div class="exp-group"><div class="small muted exp-skill">${esc(g.skill)}</div><div class="traits">${chips}</div></div>`;
  }).join('');
  if (!groups) return '';
  const hint = avail.size ? `<p class="small muted" style="margin:0 0 6px">„möglich“ = ${esc(p.name)} kann diese Expertise jetzt bekommen – vergeben wird sie vom Streamer.</p>` : '';
  return section('Expertise', hint + groups);
}

function html(p) {
  const list = p.skills || [];
  if (!list.length) return '<div class="empty">Keine Fähigkeiten bekannt.</div>';
  return section('Fähigkeiten (0–20)', `<div class="bgrid">${list.map(skillRow).join('')}</div>
    <p class="small muted" style="margin:10px 0 0">🔥 Leidenschaft · 🔥🔥 brennende Leidenschaft</p>`) + expertiseHtml(p);
}

export const panel = {
  id: 'skills', label: 'Fähigkeiten', ico: '🛠️', html,
  start: ({ pawn, repaint }) => { if (pawn.expertise) loadStatic(expLd, '/api/expertise', (d) => { expData = d; }, repaint); },
};
