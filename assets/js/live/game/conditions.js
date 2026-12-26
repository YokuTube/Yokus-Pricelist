// Tageszeit, Jahreszeit, Wetter und laufende Zustände (Hitzewelle …) als Symbole.
import { fmt } from '../../core/html.js';
import { esc, bar } from '../ui.js';

export const todIcon = (hour) => { const h = Math.floor(Number(hour) || 0); return h >= 5 && h < 7 ? '🌅' : h >= 7 && h < 17 ? '☀️' : h >= 17 && h < 20 ? '🌇' : '🌙'; };
const SEASONS = { Spring: ['🌱', 'Frühling'], Summer: ['☀️', 'Sommer'], Fall: ['🍂', 'Herbst'], Winter: ['❄️', 'Winter'], PermanentSummer: ['🌴', 'Dauersommer'], PermanentWinter: ['🧊', 'Dauerwinter'] };
export function seasonOf(g) {
  const k = SEASONS[g?.seasonKey];
  if (k) return k;
  const t = String(g?.season || '').toLowerCase();
  if (/fr[üu]hl|spring/.test(t)) return SEASONS.Spring;
  if (/sommer|summer/.test(t)) return SEASONS.Summer;
  if (/herbst|fall|autumn/.test(t)) return SEASONS.Fall;
  if (/winter/.test(t)) return SEASONS.Winter;
  return ['🗓', g?.season || 'Jahreszeit'];
}
export function weatherIcon(g) {
  const d = String(g?.weatherDef || '').toLowerCase();
  const t = String(g?.weather || '').toLowerCase();
  const night = (Number(g?.hour) || 0) >= 20 || (Number(g?.hour) || 0) < 5;
  const any = (re) => re.test(d) || re.test(t);
  if (any(/thunder|gewitter/)) return '⛈';
  if (any(/snow|schnee/)) return /hard|heavy|stark|sturm/.test(d + t) ? '🌨' : '❄️';
  if (any(/hail|hagel/)) return '🌨';
  if (any(/fog|nebel|dunst/)) return /rain|regen/.test(d + t) ? '🌧' : '🌫';
  if (any(/rain|regen/)) return /light|leicht|nieseln/.test(d + t) ? '🌦' : '🌧';
  if (any(/sand|dust|staub/)) return '🌪';
  if (any(/wind|storm|sturm/)) return '💨';
  if (any(/clear|klar|sonn/)) return night ? '🌙' : '☀️';
  return '☁️';
}

// ---------- Zustände ----------
const COND_ICONS = [[/heat/, '🔥'], [/cold|frost/, '🥶'], [/toxic|noxious|fallout|haze/, '☣️'], [/aurora/, '🌌'], [/eclipse/, '🌑'], [/solar|flare/, '⚡'],
  [/volcan/, '🌋'], [/flash/, '⛈'], [/soothe/, '💜'], [/drone|psychic|wave/, '🧠'], [/quiet|calm|ruhig/, '🕊'], [/infest/, '🐛'], [/fog/, '🌫'], [/dust|sand/, '🌪']];
const condTone = (c) => (c?.good === true ? 'good' : c?.good === false ? 'bad' : 'neutral');
function condIcon(c) {
  const k = String(c?.kind || c?.label || '').toLowerCase();
  const hit = COND_ICONS.find(([re]) => re.test(k));
  return hit ? hit[1] : c?.good === true ? '✨' : c?.good === false ? '⚠️' : 'ℹ️';
}
const hoursOf = (left) => {
  const m = /([\d]+(?:[.,]\d+)?)\s*(Jahr|Quadrum|Tag|Stunde|Std|Minute)/i.exec(String(left || ''));
  if (!m) return null;
  const v = parseFloat(m[1].replace(',', '.'));
  const u = m[2].toLowerCase();
  return u.startsWith('jahr') ? v * 1440 : u.startsWith('quadrum') ? v * 360 : u.startsWith('tag') ? v * 24 : u.startsWith('minute') ? v / 60 : v;
};
const maxSeen = new Map();   // Zustand -> längste gesehene Restdauer (Stunden): der Balken „leert“ sich von dort
const isPerm = (c) => c.left == null || c.left === '';
const openCond = new Set();

/** Zustände: laufende mit Restdauer als Balken, Dauerzustände ganz dezent. */
export function conditionsHtml(list) {
  const arr = Array.isArray(list) ? list : [];
  const act = arr.filter((c) => !isPerm(c)).sort((a, b) => (condTone(a) === 'bad' ? 0 : 1) - (condTone(b) === 'bad' ? 0 : 1));
  const perm = arr.filter(isPerm);
  const rows = act.map((c) => {
    const tn = condTone(c);
    const key = c.kind || c.label;
    const h = hoursOf(c.left);
    let pct = null;
    if (h != null) { maxSeen.set(key, Math.max(maxSeen.get(key) || 0, h)); pct = (h / maxSeen.get(key)) * 100; }
    const open = openCond.has(key);
    return `<li class="cd cd-${tn}"><button type="button" class="cd-btn" data-cond="${esc(key)}" aria-expanded="${open}">
      <span class="cd-ico" aria-hidden="true">${condIcon(c)}</span>
      <span class="cd-main"><span class="cd-name">${esc(c.label)}</span>${pct != null ? bar(pct, tn === 'good' ? 'good' : tn === 'bad' ? 'low' : 'acc', 'Restdauer') : ''}</span>
      <span class="cd-left">${esc(c.left)}</span>
      <span class="cd-tone" aria-hidden="true">${tn === 'good' ? '▲' : tn === 'bad' ? '▼' : ''}</span></button>
      ${open && c.desc ? `<p class="trait-desc">${esc(c.desc)}</p>` : ''}</li>`;
  }).join('');
  const chips = perm.length ? `<div class="cd-perm" aria-label="Dauerhafte Zustände">${perm.map((c) => `<span class="cd-chip" title="${esc(c.label)}${c.desc ? ' – ' + esc(c.desc) : ''}"><span aria-hidden="true">${condIcon(c)}</span> ${esc(c.label)}</span>`).join('')}</div>` : '';
  if (!act.length) return `<div class="ch-ok"><span aria-hidden="true">✔</span> Alles ruhig</div>${chips}`;
  return `<ul class="cd-list">${rows}</ul>${chips}`;
}
/** Klick auf einen Zustand (aufklappen). true = behandelt. */
export function condClick(ev, redraw) {
  const b = ev.target.closest?.('[data-cond]');
  if (!b) return false;
  const k = b.dataset.cond;
  if (openCond.has(k)) openCond.delete(k); else openCond.add(k);
  redraw();
  return true;
}

/** Kompakte Chips für die Live-Leiste: eine Zeile, nur Symbole für Zustände. */
export function stripChipsHtml(g) {
  if (!g) return '';
  const hh = String(Math.floor(Number(g.hour) || 0)).padStart(2, '0');
  const [si, sl] = seasonOf(g);
  const wt = [g.weather, g.temperature].filter(Boolean).join(' ');
  const act = (g.conditions || []).filter((c) => !isPerm(c)).sort((a, b) => (condTone(a) === 'bad' ? 0 : 1) - (condTone(b) === 'bad' ? 0 : 1));
  const shown = act.slice(0, 3).map((c) => `<span class="lg-alarm ${condTone(c)}" title="${esc(c.label)}${c.left ? ' · ' + esc(c.left) : ''}">${condIcon(c)}</span>`).join('');
  const more = act.length > 3 ? `<span class="lg-alarm neutral" title="${act.slice(3).map((c) => esc(c.label)).join(', ')}">+${act.length - 3}</span>` : '';
  return `<a class="live-game" href="#/spiel" title="Mehr zum Spiel">
    <span class="lg-chip">Tag ${fmt(g.day)}</span>
    <span class="lg-chip" title="${hh}:00 Uhr">${todIcon(g.hour)} ${hh}:00</span>
    <span class="lg-chip" title="${esc(sl)}">${si}</span>
    <span class="lg-chip" title="${esc(wt)}">${weatherIcon(g)}${g.temperature ? ' ' + esc(g.temperature) : ''}</span>${shown}${more}</a>`;
}
