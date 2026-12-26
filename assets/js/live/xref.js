// Querverweise: Namen von Kolonisten (und Tieren) im Text werden zu Links auf ihre Seite.
import { esc as escRaw } from '../core/html.js';
import { stripTags } from './api.js';
import { esc } from './ui.js';

// Querverweis: Name eines Kolonisten als Link auf seine Seite (ohne id nur Text)
export const pawnLink = (name, id) => (id ? `<a class="xref" data-xgo="${esc(id)}" href="#/kolonie/${encodeURIComponent(id)}">${esc(name)}</a>` : `<b>${esc(name)}</b>`);

// Zuordnung Name -> Seite aus der zuletzt geladenen Kolonie-Liste (Rufname, volle Namen aus Detail/Beziehungen, Zuschauername).
// Mehrdeutige Namen (zwei Kolonisten gleichen Namens) werden nie verlinkt. Immer: erst Rohtext zerlegen, Teile einzeln escapen.
const px = { list: [], full: new Map(), animals: [], byName: new Map(), byUser: new Map(), animalNames: new Set(), re: null, sig: '', ver: 0 };
const pxEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pxRegex = (names) => {
  const arr = [...names].sort((a, b) => b.length - a.length || a.localeCompare(b));
  if (!arr.length) return null;
  try { return new RegExp(`(?<![\\p{L}\\p{N}_])(${arr.map(pxEsc).join('|')})(?=s?(?![\\p{L}\\p{N}_]))`, 'gu'); } catch { return null; }   // ältere Browser ohne Lookbehind: keine Links
};
function pxBuild() {
  const key = JSON.stringify([px.list.map((q) => [q.id, q.name, q.user]), [...px.full], px.animals]);
  if (key === px.sig) return;
  px.sig = key; px.ver++;
  px.byName = new Map(); px.byUser = new Map(); px.animalNames = new Set();
  const add = (name, id) => {
    name = String(name || '').trim();
    if (name.length < 3 || !id) return;
    const cur = px.byName.get(name);
    if (cur === undefined) px.byName.set(name, id); else if (cur !== id) px.byName.set(name, null);   // null = mehrdeutig
  };
  const alive = new Set();
  for (const q of px.list) {
    const id = q.id || q.user;
    if (!id) continue;
    alive.add(id);
    add(q.name, id);
    if (q.user) px.byUser.set(String(q.user).toLowerCase(), id);
  }
  for (const [id, full] of px.full) if (alive.has(id)) add(full, id);
  for (const n of px.animals) { const t = String(n || '').trim(); if (t.length >= 3 && !px.byName.has(t)) px.animalNames.add(t); }
  px.re = pxRegex([...[...px.byName].filter(([, v]) => v).map(([k]) => k), ...px.animalNames]);
}
/** Kolonie-Liste (PawnSummary[]) merken. */
export function noteColony(list) { if (Array.isArray(list)) px.list = list.map((q) => ({ id: q.id, name: q.name, user: q.user, portrait: q.portrait })); }
/** Tiernamen aus GameInfo.animalList merken. */
export function noteAnimals(list) { px.animals = (Array.isArray(list) ? list : []).map((a) => a?.name).filter(Boolean); }
/** Porträt-Version eines Kolonisten aus der zuletzt geladenen Liste. */
export const portraitVer = (id) => px.list.find((x) => x.id === id)?.portrait;
/** Ändert sich, sobald andere Namen verlinkt werden (für „neu zeichnen?“-Vergleiche). */
export const xrefVersion = () => { pxBuild(); return px.ver; };
/** Voller Name zu einer id (aus Detail/Beziehungen). */
export function noteFullName(id, full) { if (id && full && px.full.get(id) !== full) px.full.set(id, full); }
export const userPawnId = (user) => { pxBuild(); return px.byUser.get(String(user ?? '').replace(/^@/, '').trim().toLowerCase()) || null; };

export const xrefHtml = (name, id, span) => (span
  ? `<span class="xref" role="link" data-xgo="${esc(id)}">${esc(name)}</span>`
  : `<a class="xref" data-xgo="${esc(id)}" href="#/kolonie/${encodeURIComponent(id)}">${esc(name)}</a>`);
export const animalXref = (name, span) => (span
  ? `<span class="xref" role="link" data-xanimal="1">${esc(name)}</span>`
  : `<a class="xref" data-xanimal="1" href="#/kolonie">${esc(name)}</a>`);

/**
 * Text -> HTML mit Links auf Kolonisten (Tiere: auf Kolonie > Tiere). o.span: Link als <span> (innerhalb von Knöpfen),
 * o.skip: id, die nicht verlinkt wird (die Seite, auf der man schon ist), o.pawns: [{id, name}] aus der Mod (genauer als die Namenssuche).
 */
export function linkText(text, o = {}) {
  const raw = stripTags(text == null ? '' : String(text));
  pxBuild();
  const local = new Map();
  for (const q of o.pawns || []) if (q && q.id && String(q.name || '').trim().length >= 2) local.set(String(q.name).trim(), String(q.id));
  let re = px.re;
  if (local.size) {
    const names = new Set([...px.byName].filter(([, v]) => v).map(([k]) => k));
    for (const n of px.animalNames) names.add(n);
    for (const n of local.keys()) names.add(n);
    re = pxRegex(names);
  }
  if (!re) return escRaw(raw);
  let out = '', last = 0, m;
  re.lastIndex = 0;
  while ((m = re.exec(raw))) {
    const nm = m[1];
    const id = local.get(nm) ?? px.byName.get(nm);
    out += escRaw(raw.slice(last, m.index));
    last = m.index + nm.length;
    if (id && id !== o.skip) out += xrefHtml(nm, id, o.span);
    else if (!id && px.animalNames.has(nm) && px.byName.get(nm) === undefined) out += animalXref(nm, o.span);
    else out += escRaw(nm);
  }
  return out + escRaw(raw.slice(last));
}

/** Klick auf einen Querverweis (auch in Knöpfen): zum Kolonisten bzw. zu den Tieren, ohne dass der Eltern-Knopf aufklappt. */
function xrefClick(e, showAnimals) {
  const x = e.target.closest?.('[data-xgo],[data-xanimal]');
  if (!x || e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); e.stopPropagation();
  if (x.dataset.xgo) { location.hash = '#/kolonie/' + encodeURIComponent(x.dataset.xgo); return; }
  showAnimals();
}
/** showAnimals: öffnet Kolonie > Tiere. */
export const initXref = (showAnimals) => document.addEventListener('click', (e) => xrefClick(e, showAnimals), true);
