// RICS Live: Verbindung zur Live-Schnittstelle der Mod (siehe RICS-Live/docs/API.md). Einziger Zugang für alle anderen Dateien.
// Benutzen mit: import * as live from '…/live/api.js'
// Läuft still im Hintergrund: Ist die Mod nicht erreichbar, passiert nichts Sichtbares.
// Ereignisse (on/onWhile): 'change' (live/offline, verknüpft/abgemeldet), 'me' (neue Daten zu mir), 'notice' (Hinweistext).
import { S, on, emit, request, stripTags } from './http.js';
import { poll, stopAll } from './poll.js';
import { local } from '../core/storage.js';

export { on, onWhile, stripTags } from './http.js';
export { poll } from './poll.js';

const TOKEN_KEY = 'ys-live-token';
// Die Mod schreibt ihre Adresse in live.json auf dem Branch `live`. Die GitHub-API ist sofort aktuell, erlaubt aber nur
// 60 Abrufe je Stunde und Internet-Adresse (im Mobilfunk teilen sich die viele Leute) -> sonst die Rohdatei (bis 5 min alt).
const REPO = 'YokuTube/Yokus-Pricelist';
const LIVE_JSON = `https://api.github.com/repos/${REPO}/contents/live.json?ref=live`;
const LIVE_JSON_RAW = `https://raw.githubusercontent.com/${REPO}/live/live.json`;
const RETRY_FAILED_MS = 60000;   // Adresse war da, ist aber ausgefallen: höchstens jede Minute neu suchen
const RETRY_ABSENT_MS = 120000;  // Es gibt gar keine Live-Adresse: seltener nachsehen (GitHub-Abruflimit)
const FAILS_TO_OFFLINE = 2;      // so viele Fehler in Folge, bevor die Seite „offline“ annimmt

let rediscoverTimer = null;
let rediscoverPending = false;
let discovering = false;
let settled = false;   // erste Suche abgeschlossen (egal ob gefunden)
let stopMe = null;

S.token = local.get(TOKEN_KEY) || null;

// ---------- Zustand lesen ----------
export const isLive = () => S.live;
export const streamAllowed = () => S.streamAllowed;
export const isSettled = () => settled;
export const isLinked = () => S.live && !!S.token;
export const getStatus = () => S.status;
export const getMe = () => S.me;
export const prefix = () => S.status?.prefix || '!';
// Nie per Knopf – wer Kolonist wird, entscheidet der Streamer (gleiche Sperre steckt auch in der Mod)
const NEVER = ['pawn', 'leave'];
export const isAllowed = (cmd) => { const c = String(cmd).toLowerCase(); return !NEVER.includes(c) && !!S.status?.allowed?.includes(c); };
export const portraitUrl = (user, v) => `${S.base}/api/portrait/${encodeURIComponent(user)}?v=${encodeURIComponent(v ?? 0)}`;
/** Gemaltes Porträt (Mod Portraits of the Rim), nur wenn PawnDetail.art > 0 */
export const artUrl = (id, v) => `${S.base}/api/art/${encodeURIComponent(id)}?v=${encodeURIComponent(v ?? 0)}`;
/** Bild der Mod zu einem Bildschlüssel (/api/img/<key>); leer, solange die Mod nicht erreichbar ist. */
export const imgUrl = (key) => (S.live && key ? `${S.base}/api/img/${encodeURIComponent(key)}` : '');
/** Tierbild, Fraktionswappen, Gen- und Vorratssymbole (/api/animalimg/<key>). */
export const animalImgUrl = (key) => `${S.base}/api/animalimg/${encodeURIComponent(key)}`;

// ---------- Verbindung weg? ----------
let fails = 0, lastFail = 0;
on('ok', () => { fails = 0; });
on('expired', () => dropToken(true));
on('fail', (e) => {
  if (e.detail < lastFail) return;   // lief schon beim letzten Fehler: derselbe Aussetzer zählt nur einmal
  lastFail = Date.now();
  if (++fails >= FAILS_TO_OFFLINE) goOffline();
});

function goOffline() {
  if (!S.live) return;
  S.live = false; S.me = null; S.status = null; fails = 0;
  stopAll();
  stopMe = null;
  emit('change');
  scheduleRediscover(RETRY_FAILED_MS);
}

// ---------- Adresse finden ----------
function devBase() {
  // Nur auf dem eigenen Rechner: sonst könnte ein präparierter Link den Anmelde-Token an fremde Server schicken.
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return null;
  const v = new URLSearchParams(location.search).get('live');
  return v && /^https?:\/\//i.test(v) ? v.replace(/\/+$/, '') : null;
}

function b64utf8(b64) {
  const bin = atob(String(b64).replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function scheduleRediscover(ms) {
  clearTimeout(rediscoverTimer);
  rediscoverTimer = setTimeout(() => { if (document.hidden) rediscoverPending = true; else discover(); }, ms);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && rediscoverPending) { rediscoverPending = false; discover(); }
});

async function getUrl(url, headers) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try { return await fetch(url, { headers, signal: ctl.signal }); } catch { return null; } finally { clearTimeout(t); }
}

/** Inhalt von live.json; null = gibt es nicht, undefined = gerade nicht abrufbar. */
async function readLiveJson() {
  try {
    const res = await getUrl(LIVE_JSON, { Accept: 'application/vnd.github+json' });
    if (res?.status === 404) return null;
    if (res?.ok) return JSON.parse(b64utf8((await res.json()).content));
    const raw = await getUrl(LIVE_JSON_RAW);
    if (raw?.status === 404) return null;
    return raw?.ok ? await raw.json() : undefined;
  } catch { return undefined; }
}

async function findBase() {
  const dev = devBase();
  if (dev) return { base: dev };
  const info = await readLiveJson();
  if (info === undefined) return { error: true };
  if (!info) return { absent: true };
  // Stream-Leiste erlaubt? Gilt auch offline (Streamer kann sie im Spiel abschalten).
  const allowed = info.stream !== false;
  if (allowed !== S.streamAllowed) { S.streamAllowed = allowed; emit('change'); }
  if (info.online !== true || typeof info.url !== 'string' || !/^https:\/\//i.test(info.url)) return { absent: true };
  return { base: info.url.replace(/\/+$/, '') };
}
async function discover() {
  if (discovering || S.live) return;
  discovering = true;
  try {
    const f = await findBase();
    if (!f.base) { scheduleRediscover(f.absent ? RETRY_ABSENT_MS : RETRY_FAILED_MS); return; }
    S.base = f.base;
    let st;
    try { st = await request('/api/status'); } catch { scheduleRediscover(RETRY_FAILED_MS); return; }
    if (!st.ok || !st.data || st.data.live !== true) { scheduleRediscover(RETRY_FAILED_MS); return; }
    S.status = st.data; S.live = true; fails = 0;
    startPollers();
    emit('change');
  } finally {
    discovering = false;
    if (!settled) { settled = true; if (!S.live) emit('change'); }
  }
}

function startPollers() {
  poll({
    path: '/api/status', every: 30000,
    onResult: (r) => {
      if (r.status !== 200 || !r.data) return;
      if (r.data.live !== true) return goOffline();
      if (!r.unchanged) S.status = r.data;
    },
  });
  startMe();
}

function startMe() {
  if (stopMe) { stopMe(); stopMe = null; }
  if (!S.live || !S.token) return;
  stopMe = poll({
    path: '/api/me', every: 1000, auth: true,
    // Browser-Benachrichtigungen erlaubt: auch bei verstecktem Fenster weiter nachsehen, aber nur alle 15 s
    backgroundEvery: () => { try { return 'Notification' in window && Notification.permission === 'granted' ? 15000 : 0; } catch { return 0; } },
    onResult: (r) => {
      if (r.status !== 200 || !r.data || r.unchanged) return;
      S.me = r.data;
      emit('me', r.data);
    },
  });
}

/** Einmaliger Abruf (ohne Wiederholung), z. B. für statische Daten wie /api/isekai. Gibt { status, data } zurück; wirft bei Netzfehler. */
export async function getJson(path) {
  if (!S.live) throw Object.assign(new Error('offline'), { net: true });
  const r = await request(path, { auth: false });
  return { status: r.status, data: r.data };
}

/** Sofort neu laden (z. B. nach einem Kauf). */
async function refreshMe() {
  if (!isLinked()) return;
  try {
    const r = await request('/api/me', { auth: true });
    if (r.status === 401) return dropToken(true);
    if (r.ok && r.data) { S.me = r.data; emit('me', r.data); }
  } catch { /* der nächste Takt versucht es wieder */ }
}

// ---------- Verknüpfen ----------
function setToken(t) {
  S.token = t;
  if (t) local.set(TOKEN_KEY, t); else local.remove(TOKEN_KEY);
}

function dropToken(expired) {
  const had = !!S.token;
  setToken(null); S.me = null;
  if (stopMe) { stopMe(); stopMe = null; }
  if (had) { emit('change'); if (expired) emit('notice', 'Die Verknüpfung ist abgelaufen. Bitte neu verbinden.'); }
}

export async function startLink() {
  const r = await request('/api/link/start', { method: 'POST', body: {} });
  if (!r.ok || !r.data?.code) throw new Error(r.data?.error || 'Der Verbindungs-Code konnte nicht angefordert werden.');
  return r.data;   // { pendingId, code, expiresInSec }
}

/** Fragt einmal ab. Bei 'done' ist die Verknüpfung fertig. */
export async function pollLink(pendingId) {
  const r = await request('/api/link/poll?id=' + encodeURIComponent(pendingId));
  if (!r.ok || !r.data) throw new Error('net');
  if (r.data.state === 'done' && r.data.token) {
    setToken(r.data.token);
    startMe();
    emit('change');
  }
  return r.data;
}

export async function logout() {
  try { await request('/api/logout', { method: 'POST', auth: true, body: {} }); } catch { /* Token wird lokal trotzdem verworfen */ }
  dropToken(false);
}

// ---------- Aktionen ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Löst einen Befehl aus. Liefert die Chat-Antworten (kann leer sein); wirft Error mit deutschem Text. */
export async function act(command, args) {
  if (NEVER.includes(String(command).toLowerCase())) throw new Error('Das geht nur über den Streamer.');
  let r;
  try { r = await request('/api/action', { method: 'POST', auth: true, body: { command, args } }); }
  catch { throw new Error('Keine Verbindung zum Spiel. Versuch es gleich noch einmal.'); }
  if (r.status === 401) { dropToken(true); throw new Error('Die Verknüpfung ist abgelaufen. Bitte neu verbinden.'); }
  if (r.status === 400) throw new Error(r.data?.error || 'Das lässt sich nicht per Knopf auslösen. Kopiere den Befehl und schreib ihn in den Chat.');
  if (r.status === 429) throw new Error(r.data?.error || 'Nicht so schnell – warte einen Moment und versuch es dann noch einmal.');
  if (r.status === 409) throw new Error(r.data?.error || 'Gerade ist kein Spiel geladen.');
  if (r.status !== 202 && r.status !== 200) throw new Error(r.data?.error || 'Das hat nicht geklappt (Fehler ' + r.status + ').');
  const id = r.data?.id;
  if (!id) return [];
  const until = Date.now() + 10000;
  while (Date.now() < until) {
    await wait(700);
    try {
      const s = await request('/api/action/' + encodeURIComponent(id), { auth: true });
      if (s.status === 401) { dropToken(true); throw new Error('Die Verknüpfung ist abgelaufen. Bitte neu verbinden.'); }
      if (s.ok && s.data?.state === 'done') { refreshMe(); return Array.isArray(s.data.messages) ? s.data.messages.map(stripTags) : []; }
    } catch (e) {
      if (!e.net) throw e;       // Netzfehler beim Abfragen: weiter versuchen, bis die Zeit um ist
    }
  }
  refreshMe();
  return [];
}

/** Feedback an den Streamer (anonym oder mit Verknüpfung). Wirft Error mit deutschem Text. */
export async function sendFeedback(cat, text, page) {
  if (!S.live) throw new Error('Feedback geht, solange der Stream mit Spiel läuft.');
  let r;
  try { r = await request('/api/feedback', { method: 'POST', auth: true, body: { cat, text, page } }); }
  catch { throw new Error('Keine Verbindung zum Spiel. Versuch es gleich noch einmal.'); }
  if (r.ok) return;
  if (r.status === 503) throw new Error('Feedback geht, solange der Stream mit Spiel läuft.');
  throw new Error(r.data?.error || 'Das hat nicht geklappt (Fehler ' + r.status + ').');
}

/** Beim Laden der Seite einmal aufrufen (main.js). */
export const initLive = () => { discover(); };
