// Bereich „Psyche“ (RimPsyche): Persönlichkeit als Regler zwischen zwei Polen, Interessen als Balken, Liebe.
// Nur Werte aus dem Spiel; Beschreibungen erst beim Antippen. Körperbau (Rimbody) steht bei „Gesundheit“ (body.js).
import { local } from '../../core/storage.js';
import { esc, clamp, barRow } from '../ui.js';
import { ui } from './state.js';
import { psy, loadPsyche } from './psyche-data.js';

const VIEW_KEY = 'ys-psyche-view';
let psyView = local.get(VIEW_KEY) || 'pers';
let psyAllP = false;
function persHtml(ps) {
  const defs = psy.defs.personalities || [];
  const rows = defs.filter((d) => ps.personality[d.id] != null)
    .map((d) => ({ d, v: Number(ps.personality[d.id]) }))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  if (!rows.length) return '<div class="empty">Keine Persönlichkeitswerte.</div>';
  const shown = psyAllP ? rows : rows.slice(0, 8);
  const sliders = shown.map(({ d, v }) => {
    const key = 'pp:' + d.id, open = ui.open === key;
    const pos = clamp((v + 1) * 50);
    const hi = v >= 0;
    const strong = Math.abs(v) >= 0.6 ? ' strong' : Math.abs(v) < 0.2 ? ' weak' : '';
    const desc = hi ? d.highDesc : d.lowDesc;
    const fill = hi ? `left:50%;width:${(pos - 50).toFixed(1)}%` : `left:${pos.toFixed(1)}%;width:${(50 - pos).toFixed(1)}%`;
    return `<button type="button" class="pslider${strong}" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(desc)}">
      <span class="ps-lo${hi ? '' : ' on'}">${esc(d.low)}</span>
      <span class="ps-track"><i class="ps-mid"></i><i class="ps-fill" style="${fill}"></i><i class="ps-dot" style="left:${pos.toFixed(1)}%"></i></span>
      <span class="ps-hi${hi ? ' on' : ''}">${esc(d.high)}</span></button>
      ${open && desc ? `<div class="trait-desc">${esc(desc)}</div>` : ''}`;
  }).join('');
  const more = rows.length > 8 ? `<button type="button" class="linklike" data-psyallp>${psyAllP ? 'Nur die stärksten zeigen' : `Alle ${rows.length} anzeigen`}</button>` : '';
  return `<div class="ps-list">${sliders}</div>${more}<p class="small muted trait-hint">Je weiter der Punkt außen, desto ausgeprägter. Antippen erklärt es.</p>`;
}

function interestsHtml(ps) {
  const defs = new Map((psy.defs.interests || []).map((i) => [i.id, i]));
  const rows = Object.entries(ps.interests || {}).map(([id, v]) => ({ i: defs.get(id) || { id, label: id }, v: Number(v) }))
    .sort((a, b) => b.v - a.v);
  if (!rows.length) return '<div class="empty">Keine Interessen erfasst.</div>';
  const one = (x) => {
    const key = 'pi:' + x.i.id, open = ui.open === key;
    return `<button type="button" class="pint" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(x.i.desc || '')}">
      <span class="pi-l">${esc(x.i.label)}</span><span class="pi-bar"><i style="width:${clamp(x.v).toFixed(0)}%"></i></span></button>
      ${open && x.i.desc ? `<div class="trait-desc">${esc(x.i.desc)}</div>` : ''}`;
  };
  const top = rows.slice(0, 5), low = rows.length > 5 ? rows.slice(-3).reverse() : [];
  return `<div class="pi-cols"><div><h5 class="sub-h">Mag am liebsten</h5>${top.map(one).join('')}</div>
    ${low.length ? `<div><h5 class="sub-h">Interessiert sich kaum für</h5>${low.map(one).join('')}</div>` : ''}</div>`;
}

function loveHtml(ps) {
  const sx = ps.sexuality;
  if (!sx) return '<div class="empty">Zur Liebe zeigt das Spiel hier nichts an.</div>';
  const k = sx.kinsey;
  const kin = k == null ? '' : `<div class="kinsey" title="Kinsey-Skala: 0 = nur anderes Geschlecht, 6 = nur gleiches Geschlecht">
    ${[0, 1, 2, 3, 4, 5, 6].map((n) => `<i class="${n === k ? 'on' : ''}">${n}</i>`).join('')}</div>
    <div class="kinsey-legend small muted"><span>anderes Geschlecht</span><span>gleiches Geschlecht</span></div>`;
  const meter = (label, v) => (v == null ? '' : barRow(label, clamp(Number(v) * 100), `${Math.round(Number(v) * 100)} %`, 'acc', 'wide'));
  const key = 'lv:o', open = ui.open === key;
  return `<button type="button" class="love-head" data-trait="${esc(key)}" aria-expanded="${open}"><span class="love-ico" aria-hidden="true">♥</span><b>${esc(sx.orientation || 'Orientierung')}</b></button>
    ${open && sx.orientationDesc ? `<div class="trait-desc">${esc(sx.orientationDesc)}</div>` : ''}
    ${kin}<div class="bgrid love-meters">${meter('Libido', sx.drive)}${meter('Anziehung', sx.attraction)}</div>`;
}

function html(p) {
  const ps = p.psyche;
  if (!ps) return '<div class="empty">Keine Psyche-Daten.</div>';
  if (!psy.defs) return `<div class="empty">${psy.load.gone ? 'Zur Psyche gibt es hier keine Angaben.' : 'Lade …'}</div>`;
  const views = [['pers', 'Persönlichkeit', !!ps.personality], ['int', 'Interessen', !!ps.interests], ['love', 'Liebe', !!ps.sexuality]].filter((v) => v[2]);
  if (!views.length) return '<div class="empty">Keine Psyche-Daten.</div>';
  if (!views.some((v) => v[0] === psyView)) psyView = views[0][0];
  const sw = views.length > 1 ? `<div class="log-switch page-subs">${views.map(([k, l]) => `<button type="button" class="seg${psyView === k ? ' on' : ''}" data-psyv="${k}" aria-pressed="${psyView === k}">${l}</button>`).join('')}</div>` : '';
  const body = psyView === 'int' ? interestsHtml(ps) : psyView === 'love' ? loveHtml(ps) : persHtml(ps);
  return `<div class="psyche">${sw}${body}</div>`;
}

function click(e, { repaint }) {
  const pv = e.target.closest('[data-psyv]');
  if (pv) { psyView = pv.dataset.psyv; local.set(VIEW_KEY, psyView); ui.open = null; }
  else if (e.target.closest('[data-psyallp]')) psyAllP = !psyAllP;
  else return false;
  repaint();
  return true;
}

export const panel = {
  id: 'psyche', label: 'Psyche', ico: '🧠', visible: (p) => !!(p.psyche && (p.psyche.personality || p.psyche.interests || p.psyche.sexuality)), html, click,
  start: ({ repaint }) => loadPsyche(repaint),
};
