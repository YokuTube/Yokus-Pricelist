// Stream-Leiste: Lage und Größe. Ändert nur Klassen und CSS-Variablen – die iframes bleiben unberührt (sonst laden sie neu).
//   Oben (Leiste über der Seite) | Unten (feste Leiste am unteren Rand, auch Handy) | Links/Rechts (feste Spalte, nur breite Fenster)
import { getStreamPrefs } from './prefs.js';

const root = document.documentElement;
const SIDE_MIN_VIEW = 1200;                                       // darunter gibt es kein Links/Rechts
const SIDE_MIN_W = 320, CHAT_MIN_W = 260, BOTTOM_MIN_H = 160;
const VIDEO_MIN_H = 90;
export const SIDE_DEFAULT_W = 440, CHAT_DEFAULT_W = 340;          // Chat-Spalte, wenn der Chat neben dem Video steht
export const bottomDefaultH = () => window.innerHeight * (window.innerWidth < 700 ? 0.6 : 0.38);   // Handy: Video + Chat übereinander brauchen mehr Höhe

const cssPx = (name, fallback) => parseInt(getComputedStyle(root).getPropertyValue(name), 10) || fallback;
const setPx = (name, v) => root.style.setProperty(name, `${v}px`);
export const hasBodyClass = (c) => document.body.classList.contains(c);

export const sideWidth = () => cssPx('--side-w', SIDE_DEFAULT_W);
export const chatWidth = () => cssPx('--chat-w', CHAT_DEFAULT_W);
export const bottomHeight = () => cssPx('--bot-h', 300);
const chatBeside = () => hasBodyClass('stream-beside');
/** Breite, die der Chat neben dem Video von der Spalte wegnimmt. */
const besideWidth = () => (chatBeside() ? chatWidth() : 0);

const clampBottom = (h) => Math.min(Math.floor(window.innerHeight * 0.75), Math.max(BOTTOM_MIN_H, Math.round(h)));
const clampChat = (w) => Math.min(Math.max(CHAT_MIN_W, Math.floor(window.innerWidth * 0.4)), Math.max(CHAT_MIN_W, Math.round(w)));
const sideMax = () => Math.max(SIDE_MIN_W, Math.floor(window.innerWidth * (chatBeside() ? 0.62 : 0.5)) - besideWidth());
const clampSide = (w) => Math.min(sideMax(), Math.max(SIDE_MIN_W, Math.round(w)));

// Setzen begrenzt auf erlaubte Werte und gibt den tatsächlichen Wert zurück
export const setSideWidth = (w) => { const v = clampSide(w); setPx('--side-w', v); return v; };
export const setBottomHeight = (h) => { const v = clampBottom(h); setPx('--bot-h', v); return v; };
export const setVideoHeight = (h, max) => { const v = Math.min(max, Math.max(VIDEO_MIN_H, Math.round(h))); setPx('--vid-h', v); return v; };
/** Chat neben dem Video: Gesamtbreite `total` der Spalte bleibt gleich (Chat breiter = Video schmaler). */
export const splitSide = (chat, total) => {
  const cw = Math.min(total - SIDE_MIN_W, clampChat(chat)), w = total - cw;
  setPx('--chat-w', cw); setPx('--side-w', w);
  return { cw, w };
};

function effectivePos(p) {
  if (p.pos === 'bottom') return 'bottom';
  if (window.innerWidth < SIDE_MIN_VIEW) return 'top';
  if (p.pos) return p.pos;
  return window.innerWidth >= 1400 && window.innerWidth / window.innerHeight > 1.34 ? 'right' : 'top';
}

const markPressed = (group, attr, current) => group.querySelectorAll(`[${attr}]`).forEach((btn) => {
  const on = btn.getAttribute(attr) === current;
  btn.setAttribute('aria-pressed', String(on));
  btn.classList.toggle('active', on);
});

export function applyLayout() {
  const wrap = document.getElementById('stream-wrap');
  if (!wrap) return;
  const p = getStreamPrefs(), pos = effectivePos(p), both = p.player && p.chat;
  const shown = !wrap.hidden && (p.player || p.chat) && !p.collapsed;
  const side = shown && (pos === 'left' || pos === 'right');
  const bottom = shown && pos === 'bottom';
  // Chat neben dem Video (volle Höhe): Video kann wachsen, ohne dass der Chat schrumpft
  const beside = side && both && (p.chatSide === 'left' || p.chatSide === 'right');
  // Übereinander (Seitenlage mit Chat oben/unten, Handy): Grenze Video|Chat ziehbar -> Video kleiner, Chat größer
  const phoneStack = window.innerWidth < 700 && (pos === 'top' || pos === 'bottom') && shown;
  const stacked = both && ((side && !beside) || phoneStack);

  const cls = (name, on) => document.body.classList.toggle(name, on);
  cls('stream-bottom', bottom);
  cls('stream-side', side);
  cls('stream-side-left', side && pos === 'left');
  cls('stream-side-right', side && pos === 'right');
  cls('stream-stacked', stacked);
  cls('stream-chat-above', stacked && p.chatSide === 'above');
  cls('stream-beside', beside);
  cls('stream-chat-left', beside && p.chatSide === 'left');
  cls('stream-chat-right', beside && p.chatSide === 'right');
  root.classList.toggle('stream-side-scroll', side && window.innerWidth >= SIDE_MIN_VIEW);
  wrap.classList.toggle('bottom-nochat', bottom && !p.chat);
  wrap.classList.toggle('side-nochat', side && !p.chat);

  setBottomHeight(p.h ?? bottomDefaultH());
  if (p.vh) setPx('--vid-h', Math.max(VIDEO_MIN_H, p.vh)); else root.style.removeProperty('--vid-h');
  setPx('--chat-w', clampChat(p.cw ?? CHAT_DEFAULT_W));
  setSideWidth(p.w ?? SIDE_DEFAULT_W);

  document.getElementById('stream-chat-resizer').hidden = !beside;
  document.getElementById('stream-resizer').hidden = !(side || bottom);
  const chatSide = document.getElementById('stream-chatside');
  chatSide.hidden = !(side && both);
  markPressed(chatSide, 'data-stream-chatside', p.chatSide);
  const posBar = document.getElementById('stream-pos');
  posBar.hidden = false;
  posBar.querySelectorAll('[data-stream-pos="left"], [data-stream-pos="right"]').forEach((btn) => { btn.hidden = window.innerWidth < SIDE_MIN_VIEW; });
  markPressed(posBar, 'data-stream-pos', pos);
  // Klebt die Leiste oben, muss beim Springen zu einem Element so viel Platz frei bleiben (scroll-padding in base.css)
  setPx('--dock-h', getComputedStyle(wrap).position === 'sticky' ? wrap.offsetHeight : 0);
  // Reiterleiste neu messen (--tabs-h), falls sich die Breite des Inhalts geändert hat
  window.dispatchEvent(new Event('ys-layout'));
}
