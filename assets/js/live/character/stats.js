// Bereich „Alle Werte“ wie in der Infokarte des Spiels (/api/stats, nur solange offen; die Mod rechnet nur auf Anfrage).
import { morph } from '../../core/dom.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { keyOf } from './state.js';

const statsCache = new Map();
let statsOpenCat = null, statsFilter = '';

function statsBody(key) {
  const d = statsCache.get(key);
  if (!d) return '<div class="empty">Werte werden berechnet …</div>';
  const q = statsFilter.trim().toLowerCase();
  const cats = (d.categories || []).map((c) => {
    const rows = (c.stats || []).filter((x) => !q || x.label.toLowerCase().includes(q));
    if (!rows.length) return '';
    const open = q || statsOpenCat === c.label;
    return `<div class="st-cat"><button type="button" class="st-head" data-statcat="${esc(c.label)}" aria-expanded="${!!open}"><b>${esc(c.label)}</b><span class="small muted">${rows.length}</span><span aria-hidden="true">${open ? '▾' : '▸'}</span></button>
      ${open ? `<dl class="st-list">${rows.map((x) => `<div class="st-row" title="${esc(x.desc)}"><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl>` : ''}</div>`;
  }).join('');
  return cats || '<div class="empty">Nichts gefunden.</div>';
}

function html(p) {
  const key = keyOf(p);
  return `<div class="st-host" data-key="${esc(key)}" data-morph-keep data-statsfor="${esc(key)}">
    <input type="search" class="input st-search" placeholder="Wert suchen, z. B. Fruchtbarkeit" value="${esc(statsFilter)}" aria-label="Wert suchen">
    <div class="st-body">${statsBody(key)}</div>
    <p class="small muted trait-hint">Alle Werte wie in der Infokarte im Spiel. Antippen/Hover zeigt die Erklärung.</p></div>`;
}

function start({ host }) {
  const el = host.querySelector('.st-host');
  if (!el || el._polling) return;
  el._polling = true;
  const key = el.dataset.statsfor;
  const body = el.querySelector('.st-body');
  const draw = () => morph(body, statsBody(key));
  el.addEventListener('click', (e) => {
    const h = e.target.closest('[data-statcat]');
    if (!h) return;
    statsOpenCat = statsOpenCat === h.dataset.statcat ? null : h.dataset.statcat;
    draw();
  });
  el.querySelector('.st-search').addEventListener('input', (e) => { statsFilter = e.target.value; draw(); });
  // erster Abruf liefert 202 (Mod rechnet erst), dann alle 3 s – nur solange der Bereich offen ist
  live.poll({
    path: '/api/stats/' + encodeURIComponent(key), every: 3000, alive: () => el.isConnected,
    onResult: (r) => {
      if (r.status === 200 && r.data && !r.unchanged) { statsCache.set(key, r.data); draw(); }
    },
  });
}

export const panel = { id: 'stats', label: 'Alle Werte', ico: '📊', html, start };
