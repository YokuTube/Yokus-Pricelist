// Infokarte zur ausgewählten Figur bzw. zum Gebäude.
import { BLD_NAME, REL } from './constants.js';
import { el } from './dom.js';

const QUAL = ['Schrott', 'Schlecht', 'Normal', 'Gut', 'Hervorragend', 'Meisterhaft', 'Legendär'];
const NEAR = 8;   // Felder

const bar = (label, v) => (v == null ? null : el('div', { class: 'mp-need' }, el('span', {}, label), el('span', { class: 'mp-bar' }, el('i', { style: `width:${Math.max(2, Math.min(100, v))}%` })), el('span', { class: 'muted small' }, v + ' %')));
const xref = (id, name) => (id ? el('a', { class: 'mp-link', href: '#/kolonie/' + encodeURIComponent(id) }, name || 'Kolonist') : el('span', {}, name || '?'));

/** Schmale Leiste, wenn das Fenster zu ist, die Karte der Figur aber weiter folgt. */
export const miniCard = (e, kind, { onOpen, onStop }) => [
  el('span', { class: 'mp-mini-n' }, '◉ Folge ' + (e.name || e.label || (kind === 'a' ? 'Tier' : 'Figur'))),
  el('button', { type: 'button', class: 'mp-link', onclick: onOpen }, 'Infos'),
  el('button', { type: 'button', class: 'mp-link', onclick: onStop }, 'Folgen aus'),
];

/** Inhalt der Infokarte. kind wie in der Auswahl (p/a/s/b), thing = Gebäude-Einzelheiten { id, info, state }. */
export function cardContent(e, kind, m, { thing, follow, onClose, onFollow, onPick }) {
  const close = el('button', { type: 'button', class: 'mp-x', 'aria-label': follow ? 'Fenster schließen, weiter folgen' : 'Schließen', onclick: onClose }, '✕');
  const followBtn = kind === 'b' ? null : el('button', { type: 'button', class: 'mp-link mp-follow', 'aria-pressed': follow, onclick: onFollow }, follow ? '◉ Folge ich – aus' : '○ Folgen');
  const pos = el('div', { class: 'small' }, 'Ort: ' + m.name + ' (' + e.x + ' / ' + e.z + ')');
  if (kind === 'p') {
    const near = m.pawns.filter((q) => q.id !== e.id && Math.hypot(q.x - e.x, q.z - e.z) < NEAR);
    return [el('div', { class: 'mp-card-h' }, el('b', {}, e.name), close), followBtn,
      el('div', { class: 'small muted' }, (e.job || '') + (e.sleeping ? ' · schläft' : '')),
      bar('Gesundheit', e.health), bar('Hunger', e.food), bar('Durst', e.thirst), bar('Schlaf', e.rest), bar('Stimmung', e.mood), pos,
      el('div', { class: 'small' }, 'In der Nähe: ', near.length ? near.map((q, i) => [i ? ', ' : '', el('button', { type: 'button', class: 'mp-link', onclick: () => onPick(q.id) }, q.name)]) : 'niemand')];
  }
  if (kind === 'a') {
    return [el('div', { class: 'mp-card-h' }, el('b', {}, '🐾 ' + (e.name || e.label || 'Tier')), close),
      el('div', { class: 'small muted' }, (e.name && e.label ? e.label + ' · ' : '') + (e.job || '') + (e.sleeping ? ' · schläft' : '')), followBtn,
      bar('Gesundheit', e.health), bar('Hunger', e.food),
      e.bondId || e.bondName ? el('div', { class: 'small' }, 'Gebunden an: ', xref(e.bondId, e.bondName)) : null,
      e.masterId ? el('div', { class: 'small' }, 'Meister: ', xref(e.masterId, m.pawns.find((q) => q.id === e.masterId)?.name)) : null, pos,
      el('div', { class: 'small' }, el('a', { class: 'mp-link', href: '#/kolonie' }, 'Kolonie › Tiere'))];
  }
  if (kind === 's') {
    const [rel, col] = REL[e.rel] || REL.other;
    return [el('div', { class: 'mp-card-h' }, el('b', {}, e.name || e.label || 'Fremde/r'), close),
      el('div', { class: 'small' }, el('span', { class: 'mp-rel', style: 'background:' + col }, rel), ' ' + (e.name && e.label ? e.label : '')), followBtn,
      e.faction ? el('div', { class: 'small' }, 'Gruppe: ' + e.faction) : null,
      e.job ? el('div', { class: 'small muted' }, e.job) : null, pos];
  }
  const t = thing && thing.id === e.id ? thing : null, i = t?.info;
  const q = i?.quality;
  return [el('div', { class: 'mp-card-h' }, el('b', {}, (i?.label || e.label || BLD_NAME[e.k] || 'Gebäude')), close),
    el('div', { class: 'small muted' }, BLD_NAME[e.k] || 'Gebäude'),
    !t || t.state === 'loading' ? el('div', { class: 'small muted' }, 'lädt …') : null,
    t?.state === 'none' ? el('div', { class: 'small muted' }, 'Keine Einzelheiten verfügbar.') : null,
    i?.hp != null && i.hpMax ? bar('Zustand', Math.round((i.hp / i.hpMax) * 100)) : null,
    q != null ? el('div', { class: 'small' }, 'Qualität: ' + (typeof q === 'number' ? (QUAL[q] || q) : q)) : null,
    i?.stuff ? el('div', { class: 'small' }, 'Material: ' + i.stuff) : null,
    i?.power ? el('div', { class: 'small' }, 'Strom: ' + i.power) : null,
    bar('Brennstoff', i?.fuel),
    i?.bills?.length ? el('div', { class: 'small' }, 'Aufträge:', el('ul', { class: 'mp-bills' }, i.bills.slice(0, 5).map((b) => el('li', {}, String(b))))) : null,
    i?.user ? el('div', { class: 'small' }, 'Gerade dran: ', xref(i.user.id, i.user.name)) : null, pos];
}
