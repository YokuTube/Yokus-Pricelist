// Als App auf dem Startbildschirm: Angebot des Browsers merken (Knopf unter „Mehr“) und nach langer Pause frisch laden.
import { isLive } from './live/api.js';

const STALE = 3 * 3600000;      // so lange im Hintergrund -> beim Zurückkommen neu laden (in der App gibt es keinen Neuladen-Knopf)
let offer = null, hiddenAt = 0;

export const isApp = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/** Installieren anbieten. false = dieser Browser kann es nur über sein eigenes Menü (z. B. iPhone). */
export function install() {
  if (!offer) return false;
  offer.prompt();
  offer = null;
  return true;
}

export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    const typing = [...document.querySelectorAll('textarea')].some((t) => t.value);
    if (hiddenAt && Date.now() - hiddenAt > STALE && !typing && !(isLive() && document.querySelector('.stream-frame iframe'))) location.reload();
  });
}
