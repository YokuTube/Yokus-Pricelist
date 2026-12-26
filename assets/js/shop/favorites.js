// Merkliste: Lieblings-Items, -Events und -Wetter (Stern), gemerkt im Browser, gezeigt auf der Startseite.
import { esc } from '../core/html.js';
import { toast } from '../core/dom.js';
import { local } from '../core/storage.js';

const KEY = 'ys-merkliste';   // [{ key: 'item:Steel' | 'event:Aurora' | 'weather:Rain', name }], zuletzt Gemerktes zuerst
const stored = local.getJson(KEY, []);
let list = Array.isArray(stored) ? stored.filter((x) => typeof x?.key === 'string') : [];

export const isFavorite = (key) => list.some((x) => x.key === key);

/** Stern-Knopf; key = 'item:<DefName>' | 'event:…' | 'weather:…'. */
export function starBtn(key, name) {
  const on = isFavorite(key), what = on ? 'von der Merkliste nehmen' : 'auf die Merkliste setzen';
  return `<button type="button" class="star" data-fav="${esc(key)}" data-name="${esc(name)}" aria-pressed="${on}" aria-label="${esc(name)} ${what}" title="${on ? 'Von der Merkliste nehmen' : 'Auf die Merkliste setzen'}">${on ? '★' : '☆'}</button>`;
}
/** Filterknopf „Merkliste“ für budgetBar(); versteckt, solange nichts gemerkt ist. */
export const favFlag = () => `<button type="button" class="chip-btn" data-flag="__fav" aria-pressed="false"${list.length ? '' : ' hidden'}>★ Merkliste</button>`;
/** Kleiner Stern auf Kacheln (nur Anzeige). */
export const starMark = (key) => `<i class="it-star" data-favmark="${esc(key)}" aria-hidden="true"${isFavorite(key) ? '' : ' hidden'}>★</i>`;

/** Gemerkte Einträge in der Reihenfolge der Liste: [{ key, name, kind, entry }]; entry fehlt, wenn es das gerade nicht zu kaufen gibt. */
export function favoritesOf(data) {
  const pool = { item: data.items, event: data.events, weather: data.weather };
  return list.map(({ key, name }) => { const [kind, def] = key.split(':'); return { key, name, kind, entry: pool[kind]?.find((x) => x.defName === def && x.available !== false) }; });
}

function toggle(btn) {
  const key = btn.dataset.fav, on = !isFavorite(key);
  list = on ? [{ key, name: btn.dataset.name }, ...list] : list.filter((x) => x.key !== key);
  local.setJson(KEY, list);
  document.querySelectorAll(`[data-fav="${CSS.escape(key)}"]`).forEach((b) => { b.outerHTML = starBtn(key, b.dataset.name); });
  document.querySelectorAll(`[data-favmark="${CSS.escape(key)}"]`).forEach((m) => { m.hidden = !on; });
  document.querySelectorAll('[data-flag="__fav"]').forEach((b) => { if (list.length || b.getAttribute('aria-pressed') === 'false') b.hidden = !list.length; });
  toast(on ? `${btn.dataset.name} gemerkt – steht jetzt auf der Startseite` : `${btn.dataset.name} von der Merkliste genommen`, 2600);
  document.querySelector(`[data-fav="${CSS.escape(key)}"]`)?.focus();
  window.dispatchEvent(new CustomEvent('ys-merkliste', { detail: { key, on } }));
}

/** Einmal beim Start (main.js): Sterne funktionieren überall. */
export function initFavorites() {
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-fav]'); if (b) toggle(b); });
}
