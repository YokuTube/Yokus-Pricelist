// Bereich „Aussehen“: Frisur/Bart aus Listen (RICS Addon: !sethair/!setbeard mit DefName), Haar-/Lieblingsfarbe per Farbwähler.
import { fmt } from '../../core/html.js';
import { morph } from '../../core/dom.js';
import * as live from '../api.js';
import { esc, section } from '../ui.js';
import { actBtn, isMine } from '../actions.js';
import { logCache, keyOf } from './state.js';
import { pollLog } from './load.js';

// Daten aus /api/log/<id>.style (10 s). Ändern nur für den eigenen Kolonisten.
let styleFilter = '';

function styleListHtml(p, kind, cur, options) {
  if (!Array.isArray(options)) return '';
  const q = styleFilter.trim().toLowerCase();
  const list = options.filter(([id, label]) => !q || label.toLowerCase().includes(q) || id.toLowerCase().includes(q));
  const mine = isMine(p) && live.isAllowed(kind);
  const chips = list.slice(0, 60).map(([id, label]) => id === cur
    ? `<span class="sty-chip on" title="Aktuell">${esc(label)}</span>`
    : mine ? actBtn(kind, id, label, { confirm: true, armedLabel: `${label}?`, cls: 'sty-chip', title: `Zu „${label}“ wechseln` })
      : `<span class="sty-chip">${esc(label)}</span>`).join('');
  const more = list.length > 60 ? `<p class="small muted">… und ${fmt(list.length - 60)} weitere – oben suchen.</p>` : '';
  return `<div class="sty-chips">${chips || '<span class="small muted">Nichts gefunden.</span>'}</div>${more}`;
}

const pickedColor = {};   // gewählte, noch nicht übernommene Farbe je Art (dyehair/setfavoritecolor) - übersteht das Neuzeichnen
function colorRow(p, kind, label, value) {
  const mine = isMine(p) && live.isAllowed(kind);
  let v = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#888888';
  if (pickedColor[kind] && pickedColor[kind].toLowerCase() === v.toLowerCase()) delete pickedColor[kind];   // Server hat sie übernommen
  else if (pickedColor[kind] && mine) v = pickedColor[kind];
  return `<div class="sty-color"><span class="sty-swatch" style="background:${esc(v)}"></span><b>${esc(label)}</b>
    ${mine ? `<input type="color" value="${esc(v)}" data-style-color="${kind}" aria-label="${esc(label)} wählen">${actBtn(kind, v, 'Übernehmen', { cls: 'sty-apply', title: `${label} setzen` })}` : ''}</div>`;
}

function styleHtml(p, st) {
  if (!st) return '<div class="empty">Lade …</div>';
  const search = `<input class="search sty-search" type="search" placeholder="Frisur oder Bart suchen …" value="${esc(styleFilter)}" data-style-search>`;
  const hair = section(`Frisur: ${st.hairLabel || '–'}`, styleListHtml(p, 'sethair', st.hair, st.hairOptions));
  const beard = st.beardOptions ? section(`Bart: ${st.beardLabel || 'keiner'}`, styleListHtml(p, 'setbeard', st.beard, st.beardOptions)) : '';
  const colors = section('Farben', `${colorRow(p, 'dyehair', 'Haarfarbe', st.hairColor)}${colorRow(p, 'setfavoritecolor', 'Lieblingsfarbe', st.favColor)}`);
  const hint = isMine(p) ? '<p class="small muted">Antippen, dann zum Bestätigen noch einmal. RICS prüft Preis und ob es zu Genen/Rasse passt.</p>' : '<p class="small muted">Nur ansehen.</p>';
  return `${hint}${search}${hair}${beard}${colors}`;
}

function html(p) {
  const key = keyOf(p);
  const cached = logCache.get(key);
  return `<div class="sty-host" data-key="${esc(key)}:style" data-morph-keep data-logfor="${esc(key)}">${styleHtml(p, cached?.style)}</div>`;
}

// Der Bereich zeichnet sich selbst (data-morph-keep), damit Suche und Farbwähler beim Aktualisieren stehen bleiben
function draw(host) {
  const el = host.querySelector('.sty-host');
  if (el && host._pawn) morph(el, styleHtml(host._pawn, logCache.get(el.dataset.logfor)?.style));
}

function start({ host }) {
  const el = host.querySelector('.sty-host');
  if (!el || el._polling) return;
  el.addEventListener('input', (e) => {
    if (e.target.matches('[data-style-search]')) {
      styleFilter = e.target.value;
      const pos = e.target.selectionStart;
      draw(host);
      const inp = el.querySelector('[data-style-search]');
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch { /* egal */ } }
    } else if (e.target.matches('[data-style-color]')) {
      const row = e.target.closest('.sty-color');
      const kind = e.target.dataset.styleColor;
      if (kind && /^#[0-9a-f]{6}$/i.test(e.target.value)) pickedColor[kind] = e.target.value;
      const btn = row?.querySelector('.sty-apply');
      if (btn) btn.dataset.args = e.target.value;
      const sw = row?.querySelector('.sty-swatch');
      if (sw) sw.style.background = e.target.value;
    }
  });
  pollLog(el, () => {
    if (el.contains(document.activeElement) && document.activeElement.matches('[data-style-search], [data-style-color]')) return false;   // nicht beim Tippen/Wählen
    draw(host);
    return true;
  });
}

export const panel = {
  id: 'style', label: 'Aussehen', ico: '✂️', html, start,
  beforeRepaint: ({ host }) => draw(host),                      // zeichnet auch den Bestätigungs-/Lade-Zustand der Knöpfe
  afterAct: (cmd, ok) => { if (ok) delete pickedColor[cmd]; },   // Farbe ist angewandt: ab dann gilt wieder der Serverwert
};
