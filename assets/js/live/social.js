// Gespräche unter Kolonisten als Zeile „Porträt – Symbol – Porträt“ (Erlebnisse und Ereignisse).
import { esc, agoDe, agoShort } from './ui.js';
import { portraitHtml, symHtml } from './images.js';
import { linkText, xrefHtml, portraitVer } from './xref.js';
import { openKeys } from './open-keys.js';

const SOCIAL_KINDS = [
  [/marriage|proposal|antrag|heirat/i, '💍', 'Heiratsantrag'],
  [/breakup|trenn/i, '💔', 'Trennung'],
  [/romance|flirt|kiss|lovin/i, '💘', 'Flirt'],
  [/deeptalk|deep/i, '🧠', 'Tiefes Gespräch'],
  [/gift|geschenk/i, '💝', 'Geschenk'],
  [/rapport|annäher|annaeher/i, '🤝', 'Annäherung'],
  [/reassure|tröst|troest|beruhig/i, '🫂', 'Trösten'],
  [/insult|slight|beleid/i, '😠', 'Beleidigung'],
  [/animal|tame|train|zähm/i, '🐾', 'Tiere'],
  [/kind|nett/i, '😊', 'Nette Worte'],
  [/chitchat|plaud/i, '💬', 'Plaudern'],
];
function socialKind(kind, good) {
  const k = String(kind || '');
  for (const [re, emo, label] of SOCIAL_KINDS) if (re.test(k)) return { emo, label };
  return good === true ? { emo: '💬', label: 'Gespräch' } : good === false ? { emo: '💢', label: 'Streit' } : { emo: '💭', label: 'Gespräch' };
}
const socialTone = (e) => (e.good === true ? 'good' : e.good === false ? 'bad' : 'neutral');
const hasSocialKind = (e) => !!(e && (e.kind || e.good != null));

/**
 * Gespräch als Zeile „Porträt A – Symbol – Porträt B“, Farbe nach good. Der volle Satz klappt beim Antippen auf.
 * ctx: { avatar(q) -> HTML, link(q) -> HTML (Name), text(str) -> HTML (verlinkter Satz) }
 */
function socialRowHtml(e, ctx) {
  const tone = socialTone(e), k = socialKind(e.kind, e.good);
  const ps = Array.isArray(e.pawns) ? e.pawns.filter((q) => q && (q.id || q.name)) : [];
  // „ago“ ändert sich ständig -> Schlüssel nur über den Text
  const okey = 'so:' + String(e.text || '').slice(0, 120);
  const open = openKeys.has(okey);
  const sym = e.icon ? symHtml(e.icon, k.emo, 'so-sym') : `<span class="sym-emo so-sym" aria-hidden="true">${k.emo}</span>`;
  const av = (q) => (q ? ctx.avatar(q) : '<span class="so-av ph" aria-hidden="true">?</span>');
  const pair = ps.length ? `${av(ps[0])}<span class="so-mid">${sym}</span>${ps[1] ? av(ps[1]) : ''}` : `<span class="so-mid">${sym}</span>`;
  const names = ps.length ? ps.slice(0, 2).map((q) => ctx.link(q)).join(` <span class="so-arrow" aria-hidden="true">${e.good === false ? '⚡' : '↔'}</span> `) : '';
  return `<details class="so-ev tone-${tone}" data-okey="${esc(okey)}"${open ? ' open' : ''}>
    <summary title="${esc(k.label)} – antippen für den ganzen Satz"><span class="so-pair">${pair}</span>
      <span class="so-meta"><span class="so-names">${names || ctx.text(e.text)}</span><span class="so-ago"><i aria-hidden="true">⏱</i> ${esc(agoShort(e.ago))}</span></span></summary>
    <p class="so-full"><b class="so-kind">${esc(k.label)}.</b> ${ctx.text(e.text)}</p></details>`;
}

/** Liste von Gesprächen; ohne kind/good (alte Mod-Version) der Satz wie bisher. skip = id, die nicht verlinkt wird. */
export function socialListHtml(list, skip) {
  if (!list.some(hasSocialKind)) {
    return `<ol class="logl">${list.map((e) => `<li><span class="log-text">${linkText(e.text, { pawns: e.pawns, skip })}</span><span class="log-ago">vor ${esc(agoDe(e.ago))}</span></li>`).join('')}</ol>`;
  }
  const avatar = (q) => {
    const pic = portraitHtml({ name: q.name, id: q.id, portrait: portraitVer(q.id) || 1 }, 'so-av');
    return q.id ? `<a class="so-av-link" data-xgo="${esc(q.id)}" href="#/kolonie/${encodeURIComponent(q.id)}" title="${esc(q.name)}">${pic}</a>` : pic;
  };
  const link = (q) => (q.id && q.id !== skip ? xrefHtml(q.name, q.id, false) : `<b>${esc(q.name)}</b>`);
  return `<div class="so-list">${list.map((e) => (hasSocialKind(e)
    ? socialRowHtml(e, { avatar, link, text: (t) => linkText(t, { pawns: e.pawns, skip }) })
    : `<div class="so-old"><span class="log-text">${linkText(e.text, { pawns: e.pawns, skip })}</span><span class="log-ago">vor ${esc(agoDe(e.ago))}</span></div>`)).join('')}</div>`;
}
