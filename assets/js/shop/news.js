// Plaketten „neu“ und „billiger“ an Items, Events und Wetter (aus data/changes.json, Preise aus dem Spiel).
// Bewusst kein eigener Abschnitt: Neues steht im vorhandenen Angebot vorne, sonst bleibt alles wie immer (Nutzerwunsch).
import { esc, fmt } from '../core/html.js';

const DAY = 86400000;
const TOGETHER = 14 * DAY;   // mehrere Uploads kurz hintereinander zählen als einer
const FRESH = 21 * DAY;      // danach ist nichts mehr „neu“
const KINDS = { items: 'item', events: 'event', weather: 'weather' };
const LABEL = { new: 'neu', down: 'billiger' };

/** Änderungen je Eintrag: { map: 'item:Steel' -> { type: 'new' | 'down', old } } oder null, wenn der letzte Upload zu lange her ist. */
export function newsOf(changes, now = Date.now()) {
  const last = Date.parse(changes[0]?.at);
  if (!last || now - last > FRESH) return null;
  const net = new Map();
  for (const up of changes) {   // neueste zuerst: ältester alter Preis gegen neuesten neuen Preis
    if (last - Date.parse(up.at) > TOGETHER) break;
    for (const [group, kind] of Object.entries(KINDS)) for (const [def, pair] of Object.entries(up[group] || {})) {
      if (!Array.isArray(pair)) continue;
      const [old, price] = pair;
      const key = `${kind}:${def}`;
      net.set(key, { old, now: net.has(key) ? net.get(key).now : price });
    }
  }
  const map = new Map();   // teurer Gewordenes und Weggefallenes bekommt keine Plakette
  for (const [key, { old, now: price }] of net) if (price !== null && (old === null || price < old)) map.set(key, { old, type: old === null ? 'new' : 'down' });
  return map.size ? { map } : null;
}

/** Kleine Plakette „neu“/„billiger“; sonst leer. */
export function newsBadge(news, key) {
  const c = news?.map.get(key);
  if (!c) return '';
  return `<span class="nb nb-${c.type}"${c.old === null ? '' : ` title="Vorher ${esc(fmt(c.old))} Münzen"`}>${LABEL[c.type]}</span>`;
}

/** Bis zu `max` neue oder billigere Einträge, Neues zuerst, dann nach Preis (für den Streifen „Im Angebot“). */
export function fresh(news, kind, pool, max) {
  if (!news || max <= 0) return [];
  const typeOf = (x) => news.map.get(`${kind}:${x.defName}`)?.type;
  return pool.filter((x) => x.available !== false && ['new', 'down'].includes(typeOf(x)))
    .sort((a, b) => (typeOf(a) === 'new' ? 0 : 1) - (typeOf(b) === 'new' ? 0 : 1) || (a.price ?? a.cost) - (b.price ?? b.cost)).slice(0, max);
}
