// Reiter: welche es gibt, welcher offen ist, Reiterleiste zeichnen.
import { esc } from './core/html.js';
import { icon } from './ui/icons.js';
import * as live from './live/api.js';
import { startView } from './shop/start.js';
import { commandsView } from './shop/commands.js';
import { itemsView } from './shop/items.js';
import { eventsView, weatherView } from './shop/events.js';
import { traitsView } from './shop/traits.js';
import { racesView } from './shop/races.js';
import { modsView } from './shop/mods.js';
import { guideView } from './shop/guide.js';
import { moreView } from './shop/more.js';
import { ichView } from './live/views/me.js';
import { kolonieView } from './live/views/colony.js';
import { spielView } from './live/views/game.js';
import { ereignisseView } from './live/views/events.js';
import { gedenkenView } from './live/views/memorial.js';
import { bingoView } from './live/views/bingo.js';
import { karteView } from './map/view.js';

// Eine Ansicht liefert { html, bind(root) }; bind darf eine Aufräumfunktion zurückgeben (läuft beim Verlassen).
// live: nur solange die Live-Mod erreichbar ist · in: steckt in einem anderen Reiter und hat keinen eigenen
const TABS = [
  { id: 'start', label: 'Start', view: startView },
  { id: 'ich', label: 'Ich', view: ichView, live: true },
  { id: 'items', label: 'Items', view: itemsView },
  { id: 'events', label: 'Events', view: eventsView },
  { id: 'wetter', label: 'Wetter', view: weatherView, in: 'events' },
  { id: 'kolonie', label: 'Kolonie', view: kolonieView, live: true },
  { id: 'karte', label: 'Karte', view: karteView, live: true },
  { id: 'befehle', label: 'Befehle', view: commandsView, in: 'mehr', ownOffline: true },   // ohne Live-Mod tippt man Befehle, dann eigener Reiter
  { id: 'spiel', label: 'Spiel', view: spielView, live: true, in: 'mehr' },
  { id: 'bingo', label: 'Bingo', view: bingoView, live: true, in: 'mehr' },
  { id: 'ereignisse', label: 'Ereignisse', view: ereignisseView, live: true, in: 'mehr' },
  { id: 'gedenken', label: 'Gedenken', view: gedenkenView, live: true, in: 'mehr' },
  { id: 'traits', label: 'Traits', view: traitsView, in: 'mehr' },
  { id: 'rassen', label: 'Rassen', view: racesView, in: 'mehr' },
  { id: 'mods', label: 'Mods', view: modsView, in: 'mehr' },
  { id: 'anleitung', label: 'Anleitung', view: guideView, in: 'mehr' },
  { id: 'mehr', label: 'Mehr', view: () => moreView(available().filter((t) => parentOf(t) === 'mehr')) },
];
const START = TABS[0];

const available = () => TABS.filter((t) => !t.live || live.isLive());
const parentOf = (t) => (t.ownOffline && !live.isLive() ? undefined : t.in);
export const isLiveTab = (id) => TABS.some((t) => t.live && t.id === id);

/** Erster Teil der Adresse: #/items -> 'items'. */
export const wantedTab = () => (location.hash.replace(/^#\/?/, '').split('/')[0] || 'start').toLowerCase();
/** Offene Ansicht; unbekannte (oder gerade nicht verfügbare) Adressen zeigen „Start“. */
export const currentTab = () => available().find((t) => t.id === wantedTab()) || START;

const bar = () => document.getElementById('tabs');

export function renderTabs() {
  const cur = currentTab(), lit = parentOf(cur) || cur.id;
  bar().innerHTML = available().filter((t) => !parentOf(t)).map((t) =>
    `<a class="tab" href="#/${t.id}"${t.id === lit ? ` aria-current="${t === cur ? 'page' : 'true'}"` : ''}>${icon(t.id)}<span>${esc(t.label)}</span></a>`).join('');
  measure();
}

/** Höhe der klebenden Reiterleiste merken (--tabs-h), damit die Stream-Leiste direkt darunter kleben kann. */
function measure() {
  document.documentElement.style.setProperty('--tabs-h', `${document.querySelector('.tabs-bar').offsetHeight}px`);
}

export function initTabs() {
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.querySelector('.tabs-bar'));
  window.addEventListener('resize', measure);
  window.addEventListener('ys-layout', measure);
  measure();
}
