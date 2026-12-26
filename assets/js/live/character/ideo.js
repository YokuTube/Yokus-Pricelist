// Bereich „Glaube“ (Ideology): Meme, Gebote, Rollen, Rituale aus /api/ideos.
import { fmt } from '../../core/html.js';
import { esc, barRow, section } from '../ui.js';
import { linkText, xrefHtml } from '../xref.js';
import { ui, keyOf } from './state.js';
import { newLoad, loadStatic } from './load.js';

let ideosData = null;
const ideosLd = newLoad();

function ideoItem(key, label, desc, extra = '') {
  const open = ui.open === key; // gleicher Aufklapp-Mechanismus wie Eigenschaften
  return `<button type="button" class="trait ideo-item" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(desc || '')}">${label}${extra}</button>${open && desc ? `<p class="trait-desc">${esc(desc)}</p>` : ''}`;
}

function html(p) {
  if (!p.ideo) return '<div class="empty">Kein Glaube.</div>';
  const i = (ideosData?.ideos || []).find((x) => x.id === p.ideo.id);
  const head = `<div class="bgrid">${barRow('Überzeugung', p.ideo.certainty)}</div>`;
  if (!i) return head + `<div class="empty">${ideosLd.gone ? 'Zu dieser Glaubensrichtung gibt es keine Angaben.' : 'Lade die Glaubensrichtung …'}</div>`;
  const memes = section('Meme', `<div class="traits">${(i.memes || []).map((m, n) => ideoItem('im:' + n, `${m.structure ? '✦ ' : ''}${esc(m.label)}`, m.desc)).join('')}</div>`);
  const precepts = i.precepts?.length ? section('Gebote', `<div class="ideo-precepts">${i.precepts.map((x, n) =>
    `<div class="ideo-pre imp-${esc(x.impact)}">${ideoItem('ip:' + n, `<span class="small muted">${esc(x.issue)}:</span> ${esc(x.label)}`, x.desc)}</div>`).join('')}</div>`) : '';
  const roles = i.roles?.length ? section('Rollen', i.roles.map((r, n) =>
    `<div class="ideo-role">${ideoItem('ir:' + n, esc(r.label), r.desc, r.holders?.length ? ` <span class="small muted">· ${r.holders.map((h, k) => { const id = r.holderIds?.[k] || null; return id && id !== (keyOf(p)) ? xrefHtml(h, id, true) : linkText(h, { span: true, skip: keyOf(p) }); }).join(', ')}</span>` : ' <span class="small muted">· unbesetzt</span>')}</div>`).join('')) : '';
  const rituals = i.rituals?.length ? section('Rituale', `<div class="traits">${i.rituals.map((r, n) => ideoItem('it:' + n, esc(r.label), r.desc)).join('')}</div>`) : '';
  const about = `<p class="small muted" style="margin:6px 0 0">${esc(i.name)}${i.culture ? ` · Kultur: ${esc(i.culture)}` : ''} · ${fmt(i.followers)} Anhänger in der Kolonie${i.primary ? ' · Hauptglaube der Kolonie' : ''}</p>`;
  return head + about + (i.desc ? `<p class="ideo-desc">${esc(i.desc)}</p>` : '') + memes + precepts + roles + rituals
    + '<p class="small muted trait-hint">Tippe auf einen Eintrag für die Beschreibung.</p>';
}

export const panel = {
  id: 'ideo', label: 'Glaube', ico: '☯️', visible: (p) => !!p.ideo, html,
  start: ({ repaint }) => loadStatic(ideosLd, '/api/ideos', (d) => { ideosData = d; }, repaint, 60000),   // selten geändert: alle 60 s auffrischen
};
