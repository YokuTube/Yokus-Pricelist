// Bereich „Überblick“: Bedürfnisse, beste Fähigkeiten, Eigenschaften, gebundene Tiere.
import { HIDDEN_TRAITS } from '../../shop/trait-tone.js';
import { esc, barRow, section } from '../ui.js';
import { animalXref } from '../xref.js';
import { ui } from './state.js';
import { skillRow } from './skills.js';

// „Rex (Husky)“ -> Name verlinkt auf Kolonie > Tiere
const bondLink = (b) => { const m = /^(.+?)(\s*\(.*\))?$/.exec(String(b)); return m ? animalXref(m[1]) + esc(m[2] || '') : esc(b); };

function html(p) {
  const needs = (p.needs || []).length ? section('Bedürfnisse', `<div class="bgrid">${p.needs.map((n) => barRow(n.label, n.pct)).join('')}</div>`) : '';
  const top = (p.skills || []).filter((s) => !s.disabled).sort((a, b) => b.level - a.level || b.passion - a.passion).slice(0, 3);
  const skills = top.length ? section('Beste Fähigkeiten', `<div class="bgrid">${top.map(skillRow).join('')}</div>`) : '';
  let traits = '';
  const trs = (p.traits || []).filter((t) => !HIDDEN_TRAITS.has(t.def));
  if (trs.length) {
    const open = trs.find((t) => t.label === ui.open);
    traits = section('Eigenschaften', `<div class="traits">${trs.map((t) =>
      `<button type="button" class="trait" data-trait="${esc(t.label)}" aria-expanded="${t === open}" title="${esc(t.desc)}">${t.def ? `<span class="tr-sym" data-pickey="tr_${esc(t.def)}_${Number(t.degree) || 0}" data-pcls="tr-img sm" data-psize="28"></span>` : ''}${esc(t.label)}</button>`).join('')}</div>
      ${open ? `<p class="trait-desc"><b>${esc(open.label)}:</b> ${esc(open.desc)}</p>` : '<p class="small muted trait-hint">Tippe auf eine Eigenschaft, um sie zu lesen.</p>'}`);
  }
  const bonds = (p.bonds || []).length ? `<p class="bonds"><span class="heart" aria-hidden="true">♥</span> Gebunden an: <b>${p.bonds.map((b) => bondLink(b)).join(', ')}</b></p>` : '';
  return bonds + needs + skills + traits || '<div class="empty">Keine Angaben.</div>';
}

export const panel = { id: 'overview', label: 'Überblick', ico: '👤', html };
