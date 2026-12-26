// Bereich „Erlebnisse“: Unterhaltungen und Kampflog.
import { morph } from '../../core/dom.js';
import { local } from '../../core/storage.js';
import { esc, agoShort } from '../ui.js';
import { linkText } from '../xref.js';
import { socialListHtml } from '../social.js';
import { historyKind, timelineItemHtml } from '../timeline.js';
import { logCache, keyOf } from './state.js';
import { pollLog } from './load.js';

const KIND_KEY = 'ys-live-log';
let logKind = local.choice(KIND_KEY, ['social', 'combat'], 'social');
function logListHtml(data, skip) {
  const list = data?.[logKind] || [];
  if (!list.length) return `<div class="empty">${logKind === 'social' ? 'Noch keine Unterhaltungen aufgezeichnet.' : 'Noch keine Kämpfe aufgezeichnet.'}</div>`;
  if (logKind === 'social') return socialListHtml(list, skip);
  // Kampflog: Zeitleiste mit Symbol (⚔ u. a.) und einzeiligem Text
  return `<div class="tlb-list">${list.map((e) => { const h = historyKind(e.text); return timelineItemHtml({ okey: 'cb:' + String(e.text).slice(0, 120), emo: h.emo === '•' ? '⚔' : h.emo, tone: h.tone === 'neutral' ? 'bad' : h.tone, textHtml: linkText(e.text, { pawns: e.pawns, skip, span: true }), fullHtml: linkText(e.text, { pawns: e.pawns, skip }), meta: `<i aria-hidden="true">⏱</i> ${esc(agoShort(e.ago))}` }); }).join('')}</div>`;
}

function html(p) {
  const key = keyOf(p);
  const btn = (k, label) => `<button type="button" class="seg${logKind === k ? ' on' : ''}" data-logkind="${k}" aria-pressed="${logKind === k}">${label}</button>`;
  return `<div class="log-switch">${btn('social', 'Unterhaltungen')}${btn('combat', 'Kämpfe')}</div>
    <div class="log-host" data-key="${esc(key)}:${logKind}" data-morph-keep data-logfor="${esc(key)}">${logCache.has(key) ? logListHtml(logCache.get(key), key) : '<div class="empty">Lade …</div>'}</div>
    <p class="small muted">Die letzten Einträge aus dem Spiel-Log, neueste zuerst.</p>`;
}

function start({ host }) {
  const el = host.querySelector('.log-host');
  pollLog(el, (d) => morph(el, logListHtml(d, el.dataset.logfor)), () => { el.innerHTML = '<div class="empty">Noch keine Einträge – kommt gleich.</div>'; });
}

function click(e, { replace }) {
  const b = e.target.closest('[data-logkind]');
  if (!b) return false;
  logKind = b.dataset.logkind; local.set(KIND_KEY, logKind);
  replace();
  return true;
}

export const panel = { id: 'log', label: 'Erlebnisse', ico: '💬', html, start, click };
