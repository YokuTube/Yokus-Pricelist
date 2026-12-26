// Daten nachladen für einzelne Bereiche: einmalig (loadStatic) oder laufend aus /api/log/<id> (pollLog).
import * as live from '../api.js';
import { logCache } from './state.js';

/**
 * Einmaliger Abruf statischer Daten (Glaube, Psycasts, Psyche, Expertise). Ein Fehler darf NIE sofort zu einer neuen Anfrage führen
 * (Fehler -> Neuzeichnen -> Abruf -> Fehler …): nach Fehlern frühestens in 15 s wieder, bei 404 in dieser Sitzung nie wieder.
 * st = { loading, retryAt, gone, at, has }; set(daten) legt die Antwort ab; refreshMs > 0 = nach so langer Zeit erneut laden; done() zeichnet neu.
 */
export const newLoad = () => ({ loading: false, retryAt: 0, gone: false, at: 0, has: false });
export function loadStatic(st, path, set, done, refreshMs = 0) {
  if (st.loading || st.gone || Date.now() < st.retryAt) return;
  if (st.has && !(refreshMs > 0 && Date.now() - st.at >= refreshMs)) return;
  st.loading = true;
  live.getJson(path).then((r) => {
    if (r?.status === 200 && r.data) { set(r.data); st.has = true; st.at = Date.now(); }
    else if (r?.status === 404) st.gone = true;
    else st.retryAt = Date.now() + 15000;
  }).catch(() => { st.retryAt = Date.now() + 15000; })
    .finally(() => { st.loading = false; done(); });
}

/**
 * /api/log/<id> alle 10 s abfragen, solange `el` (mit data-logfor) auf der Seite ist – je Element nur einmal.
 * draw(daten) nur bei Änderung; missing() bei 404 (noch keine Einträge).
 */
export function pollLog(el, draw, missing) {
  if (!el || el._polling) return;
  el._polling = true;
  const key = el.dataset.logfor;
  live.poll({
    path: '/api/log/' + encodeURIComponent(key), every: 10000, alive: () => el.isConnected,
    onResult: (r) => {
      if (r.status === 404) { missing?.(); return; }
      if (r.status !== 200 || !r.data) return;
      logCache.set(key, r.data);
      if ((!r.unchanged || !el.dataset.filled) && draw(r.data) !== false) el.dataset.filled = '1';
    },
  });
}
