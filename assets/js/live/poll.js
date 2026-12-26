// Wiederkehrende Abfragen (live.poll): je Pfad nur eine Anfrage, auch wenn mehrere Ansichten dasselbe wollen.
// Fragen mehrere Ansichten denselben Pfad ab (z. B. /api/colony oder /api/game in Leiste und Ansicht),
// geht nur EINE Anfrage raus; der kürzeste gewünschte Takt gewinnt, alle Abnehmer bekommen jedes Ergebnis.
import { S, emit, request } from './http.js';

const pollers = new Set();
export const stopAll = () => pollers.forEach((p) => p.stop());
const hubs = new Map();

function hubGap(hub) {
  let g = Infinity;
  for (const s of hub.subs) {
    if (document.hidden) { const b = s.bg(); if (b) g = Math.min(g, Math.max(s.every, b)); }
    else g = Math.min(g, s.every);
  }
  return Number.isFinite(g) ? g : 60000;
}

function hubSchedule(hub) {
  clearTimeout(hub.timer);
  if (!hub.subs.size || hub.running || !S.live) return;
  hub.timer = setTimeout(() => hubTick(hub), Math.max(0, hub.lastAt + hubGap(hub) - Date.now()));
}

function hubKick(hub) { clearTimeout(hub.timer); hubTick(hub); }

function hubDeliver(hub, res, only) {
  for (const s of [...(only || hub.subs)]) {
    if (s.stopped) continue;
    const first = !s.served;                       // wer noch nichts bekommen hat, darf kein „unverändert“ sehen (sonst bliebe „Lade …“ stehen)
    if (res.status === 200) s.served = true;
    try { s.onResult(first && res.unchanged ? { ...res, unchanged: false } : res); } catch (e) { console.warn('[live] Fehler beim Zeichnen von', hub.path, e); }   // z. B. Fehler beim Zeichnen – sonst unsichtbar
  }
}

async function hubTick(hub) {
  if (hub.running) return;
  for (const s of [...hub.subs]) if (!S.live || (hub.auth && !S.token) || !s.alive()) s.entry.stop();
  if (!hub.subs.size) return;
  if (document.hidden && ![...hub.subs].some((s) => s.bg())) return;   // kommt beim Sichtbarwerden per kick() wieder
  hub.running = true;
  const startedAt = Date.now();
  try {
    const r = await request(hub.path, { auth: hub.auth, etag: hub.etag });
    if (!hub.subs.size) return;
    if (r.status === 401 && hub.auth) { emit('expired'); [...hub.subs].forEach((s) => s.entry.stop()); return; }
    // 503 mit anderem Text als „kein Spiel geladen“ (z. B. „Noch keine Daten“ bei der Karte) betrifft nur diesen Endpunkt, nicht die ganze Verbindung
    if (r.status >= 500 && !(r.status === 503 && r.data?.error && !/Spiel/i.test(r.data.error))) emit('fail', startedAt);
    else {
      emit('ok');
      if (r.status === 304) hubDeliver(hub, { status: 200, data: hub.cached, unchanged: true });
      else {
        if (r.ok) { hub.etag = r.etag; hub.cached = r.data; hub.has = true; } else { hub.etag = null; hub.cached = null; hub.has = false; }
        hubDeliver(hub, { status: r.status, data: r.data, unchanged: false });
      }
    }
  } catch (e) {
    if (!e?.net) console.warn('[live] Fehler bei', hub.path, e);
    if (hub.subs.size) emit('fail', startedAt);
  } finally {
    hub.running = false;
    hub.lastAt = Date.now();
    hubSchedule(hub);
  }
}

/**
 * Wiederkehrende Abfrage mit ETag. Hört auf, sobald alive() false liefert oder die Seite offline geht.
 * backgroundEvery: Funktion, die bei verstecktem Fenster den Takt (ms) liefert; 0/fehlt = dann pausieren.
 * onResult({ status, data, unchanged }) – die erste gelieferte Antwort ist nie `unchanged`. Rückgabe: Funktion zum Beenden.
 */
export function poll({ path, every, auth = false, alive = () => true, onResult, backgroundEvery = null }) {
  const key = (auth ? 'A ' : 'P ') + path;
  let hub = hubs.get(key);
  if (!hub) { hub = { key, path, auth, subs: new Set(), timer: null, etag: null, cached: null, has: false, running: false, lastAt: 0 }; hubs.set(key, hub); }
  const sub = { every, alive, onResult, stopped: false, served: false, entry: null,
    bg: () => (typeof backgroundEvery === 'function' ? Number(backgroundEvery()) || 0 : 0) };
  const stop = () => {
    if (sub.stopped) return;
    sub.stopped = true;
    hub.subs.delete(sub); pollers.delete(entry);
    if (!hub.subs.size) { clearTimeout(hub.timer); if (hubs.get(key) === hub) hubs.delete(key); }
  };
  const entry = { kick: () => hubKick(hub), stop };
  sub.entry = entry;
  hub.subs.add(sub);
  pollers.add(entry);
  if (hub.has && !hub.running) {
    // Es gibt schon frische Daten: sofort liefern; nur bei älteren Daten gleich neu fragen
    queueMicrotask(() => { if (!sub.stopped) hubDeliver(hub, { status: 200, data: hub.cached, unchanged: false }, [sub]); });
    if (Date.now() - hub.lastAt > 1500) hubKick(hub); else hubSchedule(hub);
  } else if (hub.running) {
    // läuft gerade: das Ergebnis geht auch an diesen Abnehmer
  } else hubKick(hub);
  return stop;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  pollers.forEach((p) => p.kick());
});
