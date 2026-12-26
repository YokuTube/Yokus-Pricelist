// Startet alles, was zum Live-Teil gehört und auf jedem Reiter läuft (einmal beim Laden der Seite, aus main.js).
import { toast } from '../core/dom.js';
import * as live from './api.js';
import { initImageFallbacks } from './images.js';
import { initXref } from './xref.js';
import { initStrip } from './strip.js';
import { initBuy } from './buy.js';
import { initVote } from './vote.js';
import { initDuelStrip } from './duel-strip.js';
import { initNotices } from './notices.js';
import { initSince } from './character/since.js';
import { initBingo } from './bingo/game.js';
import { openLinkDialog } from './link-dialog.js';
import { showAnimals } from './views/colony.js';

export function initLiveUi() {
  initXref(showAnimals);
  initImageFallbacks();
  initStrip();
  initBuy();
  initVote();
  initDuelStrip();
  initNotices();
  initSince();
  initBingo();
  // [data-live="connect"] / [data-live="logout"] funktionieren überall auf der Seite
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-live]');
    if (!b) return;
    if (b.dataset.live === 'connect') openLinkDialog();
    else if (b.dataset.live === 'logout') { await live.logout(); toast('Abgemeldet'); }
  });
}
