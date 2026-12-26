// Bereich „Geschichte“: Erinnerungen des Kolonisten als Zeitleiste.
import { fmt } from '../../core/html.js';
import { morph } from '../../core/dom.js';
import { esc, agoDe, agoShort } from '../ui.js';
import { linkText } from '../xref.js';
import { historyKind, timelineItemHtml } from '../timeline.js';
import { logCache, keyOf } from './state.js';
import { pollLog } from './load.js';

function storyHtml(list, skip) {
  if (!Array.isArray(list) || !list.length) return '<div class="empty">Noch keine Erinnerungen erfasst.</div>';
  // Zeitleiste mit Farbpunkt + Symbol je Art (Schlüsselwörter), Text einzeilig, Rest antippbar
  let lastDay = null;
  return `<div class="tlb-list">${list.map((e) => {
    const h = historyKind(e.text);
    const day = e.day !== lastDay ? `<div class="tlb-day">Tag ${fmt(e.day)}</div>` : '';
    lastDay = e.day;
    return day + timelineItemHtml({ okey: 'st:' + e.day + '|' + String(e.text).slice(0, 120), emo: h.emo, tone: h.tone,
      textHtml: linkText(e.text, { skip, span: true }), fullHtml: linkText(e.text, { skip }) + (e.ago ? ` <span class="small muted">· vor ${esc(agoDe(e.ago))}</span>` : ''),
      meta: e.ago ? `<i aria-hidden="true">⏱</i> ${esc(agoShort(e.ago))}` : '' });
  }).join('')}</div>`;
}

function html(p) {
  const key = keyOf(p);
  const cached = logCache.get(key);
  return `<div class="story-host" data-key="${esc(key)}" data-morph-keep data-logfor="${esc(key)}">${cached ? storyHtml(cached.story, key) : '<div class="empty">Lade …</div>'}</div>
    <p class="small muted">Die Erinnerungen dieses Kolonisten, neueste zuerst.</p>`;
}

function start({ host }) {
  const el = host.querySelector('.story-host');
  pollLog(el, (d) => morph(el, storyHtml(d.story, el.dataset.logfor)), () => morph(el, '<div class="empty">Noch keine Einträge – kommt gleich.</div>'));
}

export const panel = { id: 'story', label: 'Geschichte', ico: '📖', html, start };
