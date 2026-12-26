// Stream-Leiste: die drei Ziehgriffe (Spaltenbreite bzw. Leistenhöhe, Grenze Video|Chat waagerecht und senkrecht).
import { patchStreamPrefs } from './prefs.js';
import {
  applyLayout, hasBodyClass, besideWidth, sideWidth, chatWidth, bottomHeight, setSideWidth, setBottomHeight, setVideoHeight, splitSide,
  SIDE_DEFAULT_W, CHAT_DEFAULT_W, bottomDefaultH,
} from './layout.js';

const $ = (id) => document.getElementById(id);

/** Griff `el`: move(ereignis, fertig) beim Ziehen, reset() bei Doppelklick, key(taste) -> true, wenn verwendet. */
function dragHandle(el, { move, reset, key, bodyClass }) {
  if (!el || el.dataset.bound) return;
  el.dataset.bound = '1';
  const classes = ['stream-dragging', bodyClass].filter(Boolean);   // währenddessen schlucken die iframes keine Mausbewegung
  let dragging = false;
  const stop = () => { dragging = false; document.body.classList.remove(...classes); };
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon wieder weg */ }
    document.body.classList.add(...classes);
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => { if (dragging) move(e, false); });
  el.addEventListener('pointerup', (e) => { if (!dragging) return; stop(); move(e, true); applyLayout(); });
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
    move: (e, save) => (isBottom() ? height(window.innerHeight - e.clientY, save) : width((isLeft() ? e.clientX : window.innerWidth - e.clientX) - besideWidth(), save)),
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
  const wrap = $('stream-wrap'), isLeft = () => hasBodyClass('stream-chat-left');
  let total = 0;
  const chat = (w, save) => {
    total ||= sideWidth() + chatWidth();
    const next = splitSide(w, total);
    if (save) { patchStreamPrefs(next); total = 0; }
  };
  dragHandle($('stream-chat-resizer'), {
    move: (e, save) => { const b = wrap.getBoundingClientRect(); chat(isLeft() ? e.clientX - b.left - 8 : b.right - e.clientX - 8, save); },
    reset: () => chat(CHAT_DEFAULT_W, true),
    key: (k) => { const d = isLeft() ? direction(k, 'ArrowRight', 'ArrowLeft') : direction(k, 'ArrowLeft', 'ArrowRight'); if (d) chat(chatWidth() + d * STEP, true); return d; },
  });
}

// Waagerechte Grenze Video|Chat (übereinander): Videohöhe ziehen, der Chat füllt den Rest
function initSplit() {
  const player = () => document.querySelector('.stream-player'), above = () => hasBodyClass('stream-chat-above');
  const maxH = () => Math.round((player()?.parentElement?.getBoundingClientRect().width || 400) * 9 / 16);
  const video = (h, save) => { const max = maxH(), v = setVideoHeight(h, max); if (save) patchStreamPrefs({ vh: v >= max - 2 ? null : v }); };
  dragHandle($('stream-split'), {
    bodyClass: 'stream-dragging-v',
    move: (e, save) => { const r = player().getBoundingClientRect(); video(above() ? r.bottom - e.clientY : e.clientY - r.top, save); },
    reset: () => patchStreamPrefs({ vh: null }),
    key: (k) => { const d = above() ? direction(k, 'ArrowUp', 'ArrowDown') : direction(k, 'ArrowDown', 'ArrowUp'); if (d) video((player()?.getBoundingClientRect().height || 200) + d * STEP, true); return d; },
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
