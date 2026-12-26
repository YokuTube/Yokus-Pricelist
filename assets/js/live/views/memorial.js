// Ansicht „Gedenken“: Gedenkwand aus /api/game (memorials), alle 5 s, nur solange offen.
import { fmt } from '../../core/html.js';
import { morph } from '../../core/dom.js';
import * as live from '../api.js';
import { esc, agoDe } from '../ui.js';
import { iconImg } from '../images.js';

const CAUSE = { shot: ['🔫', 'Erschossen'], cut: ['🗡', 'Hieb/Schnitt'], bleed: ['🩸', 'Verblutet'], burn: ['🔥', 'Verbrannt'], starve: ['🍽', 'Verhungert'], disease: ['🦠', 'Krankheit'], other: ['✝', ''] };
function memorialCard(m, today) {
  const [ci, cl] = CAUSE[m.causeKind] || CAUSE.other;
  const j = Number(m.joinedDay), d = Number(m.diedDay);
  const hasDays = Number.isFinite(j) && Number.isFinite(d);
  const max = Math.max(Number(today) || 0, hasDays ? d : 0, 1);
  const life = hasDays
    ? `<div class="mm-life" title="Tag ${fmt(j)} bis Tag ${fmt(d)}"><span class="mm-d">Tag ${fmt(j)}</span>
      <span class="mm-track"><i class="mm-seg" style="left:${((j / max) * 100).toFixed(1)}%;width:${(Math.max(0.8, ((d - j) / max) * 100)).toFixed(1)}%"></i><b class="mm-x" style="left:${((d / max) * 100).toFixed(1)}%" aria-hidden="true">✝</b></span>
      <span class="mm-d">Tag ${fmt(d)}</span></div>` : '';
  const chips = [
    m.age != null ? `<span class="mm-chip" title="Alter"><span aria-hidden="true">🎂</span> ${fmt(m.age)} J.</span>` : '',
    m.kills != null ? `<span class="mm-chip" title="Besiegte Gegner"><span aria-hidden="true">⚔</span> ${fmt(m.kills)}</span>` : '',
    hasDays ? `<span class="mm-chip" title="Tage in der Kolonie"><span aria-hidden="true">⌛</span> ${fmt(Math.max(0, d - j))} Tage</span>` : '',
  ].join('');
  const full = m.fullName && m.fullName !== m.name ? `<div class="small muted">${esc(m.fullName)}</div>` : '';
  const who = m.user ? `<div class="small muted">@${esc(m.user)}</div>` : '';
  return `<article class="card memo memo2">
    <div class="mm-head">${iconImg(m.portrait, '✝', 'mm-pic', 72)}
      <div class="mm-id"><h3 class="memo-name">${esc(m.name || '?')}</h3>${full}${who}</div><span class="memo-cross" aria-hidden="true">✝</span></div>
    ${life}
    <div class="mm-cause"><span class="mm-ci" aria-hidden="true">${ci}</span><span class="small">${esc(m.cause || cl || 'Unbekannt')}</span></div>
    <div class="mm-chips">${chips}</div>
    ${m.ago ? `<p class="small muted memo-ago">Verstorben vor ${esc(agoDe(m.ago))}</p>` : ''}
  </article>`;
}

function memorialsHtml(list, today) {
  if (!list.length) return '<div class="empty">Noch niemand gestorben.</div>';
  return `<div class="memo-grid">${list.map((m) => memorialCard(m, today)).join('')}</div>`;
}

export function gedenkenView() {
  const html = `<div class="live-page"><h2 class="section-title" style="margin:0 0 6px">Gedenken</h2>
    <p class="small muted" style="margin:0 0 14px">Die Kolonisten, die gefallen sind, bleiben hier in Erinnerung.</p>
    <div id="memo-host"><div class="empty">Lade …</div></div></div>`;
  function bind(root) {
    const host = root.querySelector('#memo-host');
    let last = null;
    live.poll({
      path: '/api/game', every: 5000, alive: () => host.isConnected,
      onResult: (r) => {
        if (r.unchanged || r.status !== 200 || !r.data) return;
        const list = Array.isArray(r.data.memorials) ? r.data.memorials : [];
        const key = JSON.stringify([list, r.data.day]);
        if (key === last) return;
        last = key;
        morph(host, memorialsHtml(list, r.data.day));
      },
    });
  }
  return { html, bind };
}
