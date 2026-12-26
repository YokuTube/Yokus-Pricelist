// Stream-Leiste: die drei Ziehgriffe (Spaltenbreite bzw. Leistenhöhe, Grenze Video|Chat waagerecht und senkrecht).
import { patchStreamPrefs } from './prefs.js';
import {
  applyLayout, hasBodyClass, sideWidth, chatWidth, bottomHeight, setSideWidth, setBottomHeight, setVideoHeight, splitSide,
  SIDE_DEFAULT_W, CHAT_DEFAULT_W, bottomDefaultH,
} from './layout.js';

const $ = (id) => document.getElementById(id);

/**
 * Griff `el`. grab() merkt sich die Größe beim Anfassen und liefert (dx, dy, fertig) => neue Größe setzen – so springt nichts,
 * egal wo man den Griff anfasst. reset() bei Doppelklick, key(taste) -> ungleich 0, wenn verwendet.
 */
function dragHandle(el, { grab, reset, key, bodyClass }) {
  if (!el || el.dataset.bound) return;
  el.dataset.bound = '1';
  const classes = ['stream-dragging', bodyClass].filter(Boolean);   // währenddessen schlucken die iframes keine Mausbewegung
  let from = null, size = null, moved = false;
  const stop = () => { from = null; document.body.classList.remove(...classes); };
  el.addEventListener('pointerdown', (e) => {
    from = [e.clientX, e.clientY]; size = grab(); moved = false;
    try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
    document.body.classList.add(...classes);
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    moved ||= Math.abs(dx) + Math.abs(dy) > 2;   // bloßes Antippen verändert nichts
    if (moved) size(dx, dy, false);
  });
  el.addEventListener('pointerup', (e) => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    stop();
    if (moved) { size(dx, dy, true); applyLayout(); }
  });
  el.addEventListener('pointercancel', () => { stop(); applyLayout(); });
  el.addEventListener('dblclick', () => { reset(); applyLayout(); });
  el.addEventListener('keydown', (e) => { if (key(e.key)) { applyLayout(); e.preventDefault(); } });
}

const STEP = 20;   // Pixel je Pfeiltaste
/** +1/-1/0, je nachdem ob die Taste größer oder kleiner bedeutet. */
const direction = (key, grow, shrink) => (key === grow ? 1 : key === shrink ? -1 : 0);

// Innenrand der Spalte (Links/Rechts) bzw. Oberkante der Leiste (Unten)
function initEdge() {
  const height = (h, save) => { const v = setBottomHeight(h); if (save) patchStreamPrefs({ h: v }); };
  const width = (w, save) => { const v = setSideWidth(w); if (save) patchStreamPrefs({ w: v }); };
  const isBottom = () => hasBodyClass('stream-bottom');
  const isLeft = () => hasBodyClass('stream-side-left');
  dragHandle($('stream-resizer'), {
    grab: () => {
      const h = bottomHeight(), w = sideWidth(), sign = isLeft() ? 1 : -1;
      return isBottom() ? (dx, dy, save) => height(h - dy, save) : (dx, dy, save) => width(w + sign * dx, save);
    },
    reset: () => (isBottom() ? height(bottomDefaultH(), true) : width(SIDE_DEFAULT_W, true)),
    key: (k) => {
      const d = isBottom() ? direction(k, 'ArrowUp', 'ArrowDown') : isLeft() ? direction(k, 'ArrowRight', 'ArrowLeft') : direction(k, 'ArrowLeft', 'ArrowRight');
      if (d && isBottom()) height(bottomHeight() + d * STEP, true); else if (d) width(sideWidth() + d * STEP, true);
      return d;
    },
  });
}

// Senkrechte Grenze Video|Chat (Chat neben dem Video): nur die Chat-Breite ändern, die Spalte bleibt gleich breit
function initChatEdge() {
  const isLeft = () => hasBodyClass('stream-chat-left');
  let total = 0;
  const chat = (w, save) => {
    total ||= sideWidth() + chatWidth();
    const next = splitSide(w, total);
    if (save) { patchStreamPrefs(next); total = 0; }
  };
  dragHandle($('stream-chat-resizer'), {
    grab: () => { const w = chatWidth(), sign = isLeft() ? 1 : -1; return (dx, dy, save) => chat(w + sign * dx, save); },
    reset: () => chat(CHAT_DEFAULT_W, true),
    key: (k) => { const d = isLeft() ? direction(k, 'ArrowRight', 'ArrowLeft') : direction(k, 'ArrowLeft', 'ArrowRight'); if (d) chat(chatWidth() + d * STEP, true); return d; },
  });
}

// Waagerechte Grenze Video|Chat (übereinander): Videohöhe ziehen, der Chat füllt den Rest
function initSplit() {
  const player = () => document.querySelector('.stream-player'), above = () => hasBodyClass('stream-chat-above');
  const videoH = () => player()?.getBoundingClientRect().height || 200;
  const maxH = () => Math.round((player()?.parentElement?.getBoundingClientRect().width || 400) * 9 / 16);
  const video = (h, save) => { const max = maxH(), v = setVideoHeight(h, max); if (save) patchStreamPrefs({ vh: v >= max - 2 ? null : v }); };
  dragHandle($('stream-split'), {
    bodyClass: 'stream-dragging-v',
    grab: () => { const h = videoH(), sign = above() ? -1 : 1; return (dx, dy, save) => video(h + sign * dy, save); },
    reset: () => patchStreamPrefs({ vh: null }),
    key: (k) => { const d = above() ? direction(k, 'ArrowUp', 'ArrowDown') : direction(k, 'ArrowDown', 'ArrowUp'); if (d) video(videoH() + d * STEP, true); return d; },
  });
}

let resizeBound = false;
/** Mehrfach aufrufbar: verdrahtet nur neue Griffe (die Grenze Video|Chat entsteht mit dem Dock neu). */
export function initHandles() {
  initEdge(); initChatEdge(); initSplit();
  if (resizeBound) return;
  resizeBound = true;
  let t = 0;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(applyLayout, 60); });
}
