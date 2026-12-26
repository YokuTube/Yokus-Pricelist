// Unterbau der Live-Verbindung: gemeinsamer Zustand, Ereignisse und die eine Funktion für Anfragen an die Mod.
// Andere Teile der Seite nutzen NUR live/api.js – diese Datei ist deren Innenleben (zusammen mit poll.js).

/** live = Mod erreichbar, base = Adresse der Schnittstelle, token = Verknüpfung (Browser-Speicher), me/status = letzte Antworten. */
export const S = { live: false, base: '', status: null, token: null, me: null, streamAllowed: true };

// ---------- Ereignisse: 'change' | 'me' | 'notice' (siehe api.js); intern: 'fail' (Anfrage gescheitert), 'expired' (Token ungültig) ----------
const bus = new EventTarget();
export const on = (type, fn) => { bus.addEventListener(type, fn); return () => bus.removeEventListener(type, fn); };
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
/** Wie on(), meldet sich aber von selbst ab, sobald `el` nicht mehr auf der Seite ist (Ansicht gewechselt). */
export function onWhile(el, type, fn) {
  const off = on(type, (e) => { if (el.isConnected) fn(e); else off(); });
}

// ---------- Texte aus der Mod säubern ----------
/** Unity-Rich-Text (<color=#..>, </color>, <b>, <i>, <size=..> usw.) aus Texten der Mod entfernen. */
const RICH_TAG = /<\/?(?:color|b|i|u|s|size|material|sup|sub|mark|align|alpha|font|nobr|style|link|indent|line-height|lowercase|uppercase|smallcaps|space|voffset|width|pos|cspace|mspace|rotate|page|margin|gradient|noparse|sprite)(?:[=\s][^>]*)?>/gi;
export const stripTags = (s) => (s == null ? s : String(s).replace(RICH_TAG, ''));

// Manche Mods hängen ihren Namen an Beschreibungen an ("…\n\nCharacter Development", teils doppelt) – für
// Zuschauer bedeutungslos. Neue Mod-Versionen entfernen das schon; das hier fängt ältere ab: kurze Absätze
// ohne Satzzeichen am Ende einer Beschreibung weg.
function cleanDescs(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 12) return;
  for (const k in o) {
    let v = o[k];
    if (typeof v === 'string' && v.includes('<')) { v = stripTags(v); o[k] = v; }   // Unity-Rich-Text überall weg (auch Schlüssel zum Aufklappen bleiben so stimmig)
    if (k === 'desc' && typeof v === 'string' && v.includes('\n\n')) {
      const parts = v.split('\n\n');
      while (parts.length > 1 && /^[^.!?:;…]{1,40}$/.test(parts[parts.length - 1].trim())) parts.pop();
      o[k] = parts.join('\n\n').trim();
    } else if (v && typeof v === 'object') cleanDescs(v, depth + 1);
  }
}

// ---------- Anfrage ----------
/** Eine Anfrage an die Schnittstelle. Wirft bei Netzfehler/Zeitüberschreitung ein Objekt mit net:true. */
export async function request(path, { method = 'GET', body, auth = false, etag, timeout = 8000 } = {}) {
  const headers = {};
  if (auth && S.token) headers.Authorization = 'Bearer ' + S.token;
  if (etag) headers['If-None-Match'] = etag;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(S.base + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: ctl.signal });
    let data = null;
    if (res.status !== 304 && (res.headers.get('content-type') || '').includes('json')) { data = await res.json().catch(() => null); if (data) cleanDescs(data); }
    return { status: res.status, ok: res.ok, data, etag: res.headers.get('ETag') };
  } catch {
    throw Object.assign(new Error('net'), { net: true });
  } finally {
    clearTimeout(t);
  }
}
