// Stream-Leiste: Kanal und gemerkte Einstellungen (localStorage „ys-stream“).
import { local } from '../core/storage.js';

export const CHANNEL = 'dasyoku';
const KEY = 'ys-stream';
export const CHAT_POPOUT = `https://www.twitch.tv/popout/${CHANNEL}/chat`;

// ---- Position: Oben (Leiste über der Seite) | Unten (feste Leiste am unteren Rand, auch Handy)
//      | Links | Rechts (feste Spalte neben der Seite, nur breite Fenster) ----
const POS = ['top', 'bottom', 'left', 'right'];

export function getStreamPrefs() {
  const p = local.getJson(KEY);
  return {
    player: p?.player !== false, chat: p?.chat !== false,
    // Handy (< 700 px), noch keine eigene Wahl: Stream & Chat zunächst eingeklappt
    collapsed: typeof p?.collapsed === 'boolean' ? p.collapsed : window.innerWidth < 700 || window.innerHeight < 500,   // Handy, auch quer: zugeklappt starten
    pos: POS.includes(p?.pos) ? p.pos : null,                 // null = Zuschauer hat nie gewählt → Automatik
    w: Number.isFinite(p?.w) ? p.w : null,
    h: Number.isFinite(p?.h) ? p.h : null,                     // Höhe der Leiste in Lage „Unten“
    chatSide: ['below', 'above', 'left', 'right'].includes(p?.chatSide) ? p.chatSide : 'below',
    vh: Number.isFinite(p?.vh) ? p.vh : null,                   // Videohöhe, wenn Chat über/unter dem Video steht (ziehbar)
    cw: Number.isFinite(p?.cw) ? p.cw : null,                   // Chat-Breite, wenn er neben dem Video steht
  };
}
export const setStreamPrefs = (p) => local.setJson(KEY, p);
/** Einzelne Werte ändern und merken. */
export const patchStreamPrefs = (patch) => setStreamPrefs({ ...getStreamPrefs(), ...patch });
