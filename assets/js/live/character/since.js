// „Seit du weg warst“: vergleicht den eigenen Kolonisten mit dem Stand vom letzten Besuch (nur in diesem Browser gespeichert).
import { fmt, plural } from '../../core/html.js';
import { local } from '../../core/storage.js';
import { HIDDEN_TRAITS } from '../../shop/trait-tone.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { logCache, keyOf } from './state.js';

const KEY = 'ys-zuletzt';                  // { last: Stand, base: Stand beim letzten Besuch | null, seen: Hinweis war zu sehen }
const AWAY = 60 * 60000;                   // ab so langer Pause gilt man als „weg“
const SAVE_EVERY = 20000, STORY_MAX = 4;
let box = local.getJson(KEY, {}) || {};

const labels = (list) => (list || []).map((x) => x?.label).filter(Boolean);

function snapshot(p, old) {
  const log = logCache.get(keyOf(p));
  const story = Array.isArray(log?.story) ? log.story : null;
  const day = story ? Math.max(0, ...story.map((e) => Number(e.day) || 0)) : 0;
  return {
    at: Date.now(), id: keyOf(p), name: p.name, days: Number(p.daysInColony) || 0, kills: Number(p.kills) || 0,
    lvl: Number(p.isekaiLevel ?? p.isekai?.level) || 0,
    skills: Object.fromEntries((p.skills || []).filter((s) => !s.disabled).map((s) => [s.label, s.level])),
    traits: labels((p.traits || []).filter((t) => !HIDDEN_TRAITS.has(t.def))), quirks: labels(p.quirks),
    // Beziehungen und Erinnerungen sind erst da, wenn die Seite „Ich“ sie geladen hat – bis dahin gilt der alte Stand
    rel: log ? Object.fromEntries((log.relations || []).filter((r) => !r.animal && r.relations?.length).map((r) => [r.name, r.relations])) : old?.rel ?? null,
    story: story ? { day, texts: story.filter((e) => Number(e.day) === day).map((e) => e.text) } : old?.story ?? null,
  };
}

/** Derselbe Kolonist im selben Spielverlauf? (Neuer Kolonist oder älterer Spielstand: nichts vergleichen.) */
const comparable = (s, p) => !!s && s.id === keyOf(p) && s.name === p.name && s.days <= (Number(p.daysInColony) || 0);

function record() {
  const p = live.getMe()?.pawn;
  if (!p || document.hidden) return;
  const now = Date.now();
  let { last } = box;
  if (!comparable(last, p)) { last = null; box = {}; }
  const back = last && now - last.at >= AWAY;
  if (back && (!box.base || box.seen)) { box.base = last; box.seen = false; }   // ungesehenes bleibt stehen, bis man es gesehen hat
  if (last && !back && now - last.at < SAVE_EVERY) return;
  box.last = snapshot(p, last);
  local.setJson(KEY, box);
}

function changes(old, p) {
  const now = snapshot(p, null), chips = [];
  const add = (tone, text) => chips.push(`<li class="sw-chip ${tone}">${esc(text)}</li>`);
  const skills = Object.entries(now.skills).filter(([k, v]) => k in old.skills && old.skills[k] !== v)
    .sort(([a, x], [b, y]) => (y - old.skills[b]) - (x - old.skills[a]));
  for (const [k, v] of skills) add(v > old.skills[k] ? 'good' : 'bad', `${k} ${old.skills[k]} → ${v}`);
  if (now.kills > old.kills) add('good', `${plural(now.kills - old.kills, 'Gegner', 'Gegner')} besiegt`);
  if (now.lvl > old.lvl) add('good', `Isekai-Stufe ${fmt(old.lvl)} → ${fmt(now.lvl)}`);
  for (const t of now.traits) if (!old.traits.includes(t)) add('', `Neu: ${t}`);
  for (const t of old.traits) if (!now.traits.includes(t)) add('', `Weg: ${t}`);
  for (const q of now.quirks) if (!old.quirks.includes(q)) add('', `Neu: ${q}`);
  if (old.rel && now.rel) {
    for (const [name, rels] of Object.entries(now.rel)) for (const r of rels) if (!old.rel[name]?.includes(r)) add('accent', `${name}: ${r}`);
  }
  const log = logCache.get(keyOf(p));
  const story = old.story ? (log?.story || []).filter((e) => Number(e.day) > old.story.day || (Number(e.day) === old.story.day && !old.story.texts.includes(e.text))) : [];
  return { chips, story };
}

function agoText(ms) {
  const h = Math.round(ms / 3600000), d = Math.round(ms / 86400000);
  return h < 24 ? `vor ${plural(Math.max(1, h), 'Stunde', 'Stunden')}` : d <= 1 ? 'seit gestern' : `vor ${fmt(d)} Tagen`;
}

/** Karte für die Seite „Ich“; leer, wenn man nicht weg war oder nichts passiert ist. */
export function sinceHtml(p) {
  const { base } = box;
  if (!p || !comparable(base, p)) return '';
  const { chips, story } = changes(base, p);
  if (!chips.length && !story.length) return '';
  if (!box.seen) { box.seen = true; local.setJson(KEY, box); }
  const lines = story.slice(0, STORY_MAX).map((e) => `<li><span class="muted">Tag ${fmt(e.day)}</span> ${esc(live.stripTags(e.text))}</li>`).join('');
  return `<section class="card since" data-key="since" aria-label="Seit du weg warst">
    <div class="sw-head"><h2>Seit du weg warst</h2><span class="small muted">${agoText(Date.now() - base.at)}</span><button type="button" class="sw-x" data-since-close aria-label="Ausblenden">✕</button></div>
    ${chips.length ? `<ul class="sw-chips">${chips.join('')}</ul>` : ''}${lines ? `<ul class="sw-story small">${lines}</ul>` : ''}</section>`;
}

export function closeSince() {
  box.base = null;
  local.setJson(KEY, box);
}

export function initSince() {
  live.on('me', record);
}
