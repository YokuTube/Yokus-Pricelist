// Bereich „Herkunft“: Kindheit, Erwachsenenleben, Aufenthalt.
import { fmt } from '../../core/html.js';
import { esc, section } from '../ui.js';
import { ui } from './state.js';

function html(p) {
  const row = (k, v) => `<div class="orow"><dt>${esc(k)}</dt><dd>${v == null || v === '' ? '<span class="muted">–</span>' : esc(v)}</dd></div>`;
  // Backstory: antippen (oder am PC drüberfahren) zeigt den Text aus dem Spiel
  const story = (k, title, desc) => {
    if (!title) return row(k, null);
    if (!desc) return row(k, title);
    const key = 'b:' + k;
    const open = ui.open === key;
    return `<div class="orow"><dt>${esc(k)}</dt><dd><button type="button" class="trait story" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(desc)}">${esc(title)}</button>
      ${open ? `<p class="trait-desc">${esc(desc)}</p>` : ''}</dd></div>`;
  };
  const hint = p.childhoodDesc || p.adulthoodDesc ? '<p class="small muted trait-hint">Tippe auf Kindheit oder Erwachsenenleben, um die Geschichte zu lesen.</p>' : '';
  return section('Herkunft', `<dl class="origin">${story('Kindheit', p.childhood, p.childhoodDesc)}${story('Erwachsenenleben', p.adulthood, p.adulthoodDesc)}${row('Aufenthalt', p.location)}${row('Besiegte Gegner', p.kills != null ? fmt(p.kills) : null)}</dl>${hint}`);
}

export const panel = { id: 'origin', label: 'Herkunft', ico: '🏡', html };
