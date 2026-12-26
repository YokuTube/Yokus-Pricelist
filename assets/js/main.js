// Einstieg: startet alle Teile und zeichnet die Ansicht zur Adresse (#/items, #/befehle/duel, #/kolonie/<id> …).
import { copyText, scrollPageTo, scrollTopNow } from './core/dom.js';
import { loadAll } from './shop/data.js';
import { newsOf } from './shop/news.js';
import { initFavorites } from './shop/favorites.js';
import { setIcons, fillAll as fillPics } from './ui/pics.js';
import { setEventIndex } from './ui/event-pics.js';
import * as live from './live/api.js';
import { initLiveUi } from './live/init.js';
import { setPriceData } from './live/buy.js';
import { initCooldowns, setCooldownData } from './live/cooldowns.js';
import { syncStreamDock, openStreamBar } from './stream/bar.js';
import { initTabs, renderTabs, currentTab, wantedTab, isLiveTab } from './tabs.js';
import { initTheme } from './theme.js';
import { initChat, renderSlot, offerSend, handleSlotClick } from './chat.js';
import { initFeedback } from './feedback.js';
import { initInstall } from './install.js';

let DATA = null;
let shownTab = null;
let shownHash = null;     // Adresse der zuletzt gezeichneten Ansicht
let leaveView = null;     // Aufräumfunktion der offenen Ansicht

const view = () => document.getElementById('view');

function showMessage(text) {
  leaveView?.(); leaveView = null;
  const box = document.createElement('div');
  box.className = 'empty';
  box.textContent = text;
  view().replaceChildren(box);
}

function renderView() {
  if (wantedTab() === 'stream') {   // alte Adresse des früheren Stream-Reiters
    history.replaceState(null, '', '#/start');
    openStreamBar();
  }
  renderTabs();
  // Live-Status noch unbekannt: gewünschte Ansicht abwarten statt auf Start umzubiegen
  if (isLiveTab(wantedTab()) && !live.isLive() && !live.isSettled()) { showMessage('Lade …'); return; }
  const tab = currentTab();
  shownTab = tab.id;
  document.body.classList.toggle('show-pawns', tab.id === 'ich' || (tab.id === 'kolonie' && !!location.hash.split('/')[2]));   // Porträts zum Wechseln (live/strip.js)
  syncStreamDock();
  if (!DATA) { showMessage('Lade Daten …'); return; }

  // Jede Ansicht bekommt ein eigenes, frisches Element: Ihre Klick-Handler verschwinden mit ihr
  const root = document.createElement('div');
  root.dataset.viewRoot = tab.id;
  leaveView?.(); leaveView = null;
  view().replaceChildren(root);
  try {
    const v = tab.view(DATA);
    root.innerHTML = v.html;
    leaveView = v.bind(root) || null;
    fillPics(root);
  } catch (err) {
    console.warn('Ansicht', tab.id, err);
    showMessage('Diese Ansicht ist gerade nicht verfügbar.');
  }
  document.title = tab.id === 'start' ? 'Yokus Store' : `${tab.label} – Yokus Store`;
  if (shownHash !== location.hash) document.getElementById('view-status').textContent = `Bereich ${tab.label}`;
  // Nur bei echtem Wechsel der Adresse nach oben; ein Neuzeichnen derselben Ansicht (z. B. Live an/aus) behält die Scrollposition
  if (shownHash !== location.hash && !location.hash.split('/')[2]) scrollPageTo({ top: 0 });
  shownHash = location.hash;
}

function showUpdated() {
  const d = new Date(DATA.meta?.updatedAt || NaN);
  if (isNaN(d)) return;
  document.getElementById('updated').textContent = `Preise vom ${d.toLocaleDateString('de-DE')} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
}

/** Befehl-Knöpfe [data-copy]: kopieren – oder senden, falls der Zuschauer sich mit Twitch verbunden hat. */
function initCopyButtons() {
  document.addEventListener('click', (e) => {
    if (handleSlotClick(e)) return;
    const text = e.target.closest('[data-copy]')?.dataset.copy;
    if (text && !offerSend(text)) copyText(text);
  });
}

function initShortcuts() {
  const top = document.getElementById('to-top');
  top.addEventListener('click', () => scrollPageTo({ top: 0, behavior: 'smooth' }));
  document.addEventListener('scroll', () => top.classList.toggle('show', scrollTopNow() > 700), { passive: true, capture: true });
  document.addEventListener('keydown', (e) => {   // „/“ springt in die Suche
    if (e.key !== '/' || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    const s = document.querySelector('#view input.search');
    if (s) { e.preventDefault(); s.focus(); }
  });
}

async function loadChatConfig() {
  let config = null;
  try { const r = await fetch('data/site-config.json', { cache: 'no-cache' }); if (r.ok) config = await r.json(); } catch { /* optional */ }
  const slot = document.getElementById('chat-slot');
  await initChat(config, () => renderSlot(slot));
  renderSlot(slot);
}

async function boot() {
  initTheme();
  initCopyButtons();
  initFavorites();
  initShortcuts();
  initTabs();
  renderView();
  window.addEventListener('hashchange', renderView);

  // Live-Mod: im Hintergrund suchen, die Seite wartet nicht darauf
  initLiveUi();
  initCooldowns();
  initFeedback();
  initInstall();
  live.on('change', () => {
    // Nur neu zeichnen, wenn eine Live-Ansicht betroffen ist – sonst gingen z. B. Sucheingaben verloren
    if (isLiveTab(wantedTab()) || isLiveTab(shownTab)) renderView(); else { renderTabs(); syncStreamDock(); }
  });
  live.initLive();

  [DATA] = await Promise.all([loadAll(), loadChatConfig()]);
  DATA.news = newsOf(DATA.changes);
  setIcons(DATA.icons);
  setEventIndex(DATA.events, DATA.weather);
  setPriceData(DATA);
  setCooldownData(DATA);
  showUpdated();
  renderView();
  window.ysReady = true;   // siehe early.js
}

boot().catch((err) => {
  console.error(err);
  showMessage('Die Preisliste konnte nicht geladen werden. Bitte lade die Seite neu.');
});
