// Gemeinsame Bausteine der Preislisten-Seiten: Filterleiste, Auswahllisten, seitenweises Zeichnen.
import { esc, plain, fmt } from '../core/html.js';
import { session } from '../core/storage.js';
import { fillAll as fillPics } from '../ui/pics.js';
import { markCosts } from './budget.js';

export const norm = (s) => plain(s).toLowerCase();

const QUERY_KEY = 'ys-q';
/** Suchbegriff merken, den die nächste Ansicht übernehmen soll. */
export const passQuery = (q) => session.set(QUERY_KEY, q);
/** Suchbegriff von der Startseiten-Suche übernehmen (einmalig). */
export function takeQuery(input) {
  const q = session.get(QUERY_KEY) || '';
  session.remove(QUERY_KEY);
  if (q && input) input.value = q;
}

/** Auf dem Handy sind Filter eingeklappt, am Rechner offen. */
export const filterPanel = (inner, label = 'Filter & Sortierung') =>
  `<details class="filter-panel" data-auto-open><summary>${label}</summary><div class="fp-body">${inner}</div></details>`;
export const openPanels = (root) => root.querySelectorAll('[data-auto-open]').forEach((d) => { d.open = window.innerWidth > 640; });
export const uniqSorted = (arr) => [...new Set(arr)].sort((a, b) => a.localeCompare(b, 'de'));
export const countBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());

export function options(values, counts, allLabel) {
  const opts = [`<option value="">${esc(allLabel)}</option>`];
  values.forEach((v) => opts.push(`<option value="${esc(v)}">${esc(v)}${counts ? ` (${counts.get(v) || 0})` : ''}</option>`));
  return opts.join('');
}

/**
 * Liste, die ihre Einträge seitenweise in `host` zeichnet („Mehr anzeigen“); `first` = so viele zuerst, danach je 48.
 * countEl (Trefferzahl) darf fehlen. Rückgabe: show(einträge) – ersetzt den Inhalt.
 */
export function pagedList(host, countEl, renderOne, emptyText, first = 48) {
  let list = [], shown = 0;
  const drawNext = () => {
    const next = list.slice(shown, shown + (shown ? 48 : first));
    shown += next.length;
    host.querySelector('.more-wrap')?.remove();
    host.insertAdjacentHTML('beforeend', next.map(renderOne).join('') + (shown < list.length
      ? `<div class="more-wrap" style="grid-column:1/-1"><button type="button" class="btn" data-more>Mehr anzeigen (${list.length - shown} weitere)</button></div>` : ''));
    fillPics(host);
    markCosts(host);
  };
  host.addEventListener('click', (e) => { if (e.target.closest('[data-more]')) drawNext(); });
  return (entries) => {
    list = entries; shown = 0;
    host.innerHTML = list.length ? '' : `<div class="empty">${esc(emptyText)}</div>`;
    if (countEl) countEl.textContent = list.length ? `${fmt(list.length)} Treffer` : '';
    if (list.length) drawNext();
  };
}

/** Knopfgruppe, von der immer genau einer gewählt ist: `attr` = data-Attribut mit dem Wert; onPick(wert). */
export function choiceGroup(group, attr, onPick) {
  group.addEventListener('click', (e) => {
    const b = e.target.closest(`[data-${attr}]`);
    if (!b) return;
    group.querySelectorAll(`[data-${attr}]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onPick(b.dataset[attr]);
  });
}

/** Einzeln an-/ausschaltbare Knöpfe ([data-…]); liefert die Menge der gewählten Werte. */
export function toggleButtons(root, attr, onChange) {
  const on = new Set();
  root.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset[attr];
    if (on.has(v)) on.delete(v); else on.add(v);
    b.setAttribute('aria-pressed', String(on.has(v)));
    onChange();
  }));
  return on;
}
