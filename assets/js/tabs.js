// Reiter: welche es gibt, welcher offen ist, Reiterleiste zeichnen.
import { esc, fmt } from './core/html.js';
import { icon } from './ui/icons.js';
import * as live from './live/api.js';
import { startView } from './shop/start.js';
import { commandsView } from './shop/commands.js';
import { itemsView } from './shop/items.js';
import { eventsView, weatherView } from './shop/events.js';
import { traitsView } from './shop/traits.js';
import { racesView } from './shop/races.js';
import { modsView } from './shop/mods.js';
import { ichView } from './live/views/me.js';
import { kolonieView } from './live/views/colony.js';
import { spielView } from './live/views/game.js';
import { ereignisseView } from './live/views/events.js';
import { gedenkenView } from './live/views/memorial.js';
import { karteView } from './map/view.js';

// Eine Ansicht liefert { html, bind(root) }; bind darf eine Aufräumfunktion zurückgeben (läuft beim Verlassen).
const START = { id: 'start', label: 'Start', view: startView };
const SHOP_TABS = [
  { id: 'befehle', label: 'Befehle', view: commandsView, count: (d) => d.commands.list.filter((c) => c.enabled && c.group !== 'mod').length },
  { id: 'items', label: 'Items', view: itemsView, count: (d) => d.items.filter((i) => i.available).length },
  { id: 'events', label: 'Events', view: eventsView, count: (d) => d.events.length },
  { id: 'wetter', label: 'Wetter', view: weatherView, count: (d) => d.weather.length },
  { id: 'traits', label: 'Traits', view: traitsView, count: (d) => d.traits.length },
  { id: 'rassen', label: 'Rassen', view: racesView, count: (d) => d.races.length },
  { id: 'mods', label: 'Mods', view: modsView, count: (d) => d.mods.length },
];
// Nur sichtbar, solange die Live-Mod (RICS Live) erreichbar ist
const LIVE_TABS = [
  { id: 'ich', label: 'Ich', view: ichView },
  { id: 'kolonie', label: 'Kolonie', view: kolonieView },
  { id: 'spiel', label: 'Spiel', view: spielView },
  { id: 'karte', label: 'Karte', view: karteView },
  { id: 'ereignisse', label: 'Ereignisse', view: ereignisseView },
  { id: 'gedenken', label: 'Gedenken', view: gedenkenView },
];

const tabList = () => (live.isLive() ? [START, ...LIVE_TABS, ...SHOP_TABS] : [START, ...SHOP_TABS]);
export const isLiveTab = (id) => LIVE_TABS.some((t) => t.id === id);

/** Erster Teil der Adresse: #/items -> 'items'. */
export const wantedTab = () => (location.hash.replace(/^#\/?/, '').split('/')[0] || 'start').toLowerCase();
/** Offener Reiter; unbekannte (oder gerade nicht verfügbare) Adressen zeigen „Start“. */
export const currentTab = () => tabList().find((t) => t.id === wantedTab()) || START;

const bar = () => document.getElementById('tabs');

export function renderTabs(data) {
  const cur = currentTab(), nav = bar();
  nav.innerHTML = tabList().map((t) => {
    const n = data && t.count ? `<span class="count">${fmt(t.count(data))}</span>` : '';
    return `<a class="tab" role="tab" href="#/${t.id}" title="${esc(t.label)}" aria-selected="${t === cur}">${icon(t.id)}<span>${esc(t.label)}</span> ${n}</a>`;
  }).join('');
  // Handy: aktiven Reiter ins Bild holen und zeigen, ob links/rechts noch mehr kommt
  nav.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  updateFade();
  measure();
}

function updateFade() {
  const nav = bar();
  nav.classList.toggle('more-left', nav.scrollLeft > 4);
  nav.classList.toggle('more-right', nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4);
}

/** Höhe der klebenden Reiterleiste merken (--tabs-h), damit die Stream-Leiste direkt darunter kleben kann. */
function measure() {
  document.documentElement.style.setProperty('--tabs-h', `${document.querySelector('.tabs-bar').offsetHeight}px`);
}

export function initTabs() {
  bar().addEventListener('scroll', updateFade, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.querySelector('.tabs-bar'));
  window.addEventListener('resize', () => { measure(); updateFade(); });
  window.addEventListener('ys-layout', measure);
  measure();
}
