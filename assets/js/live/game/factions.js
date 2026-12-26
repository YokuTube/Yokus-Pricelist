// Spiel › Fraktionen & Besucher.
import { fmt } from '../../core/html.js';
import { esc, relTone, relSign } from '../ui.js';
import { iconImg } from '../images.js';

/** Fraktionen: Wappen, Beziehungsbalken von der Mitte (rot links = feindlich, grün rechts = verbündet). */
const FAC_REL = { ally: ['Verbündet', 'good', '🤝'], neutral: ['Neutral', 'neutral', '😐'], hostile: ['Feindlich', 'doom', '⚔'] };
export function factionsHtml(list) {
  const order = { ally: 0, neutral: 1, hostile: 2 };
  const arr = (Array.isArray(list) ? list : []).slice().sort((a, b) => ((order[a.relation] ?? 1) - (order[b.relation] ?? 1)) || (Number(b.goodwill) || 0) - (Number(a.goodwill) || 0));
  if (!arr.length) return '<p class="muted small" style="margin:0">Keine Fraktionen bekannt.</p>';
  return `<ul class="fac-list2">${arr.map((f) => {
    const [label, tn, sym] = FAC_REL[f.relation] || FAC_REL.neutral;
    const gw = Math.max(-100, Math.min(100, Number(f.goodwill) || 0));
    const bal = f.hasGoodwill
      ? `<span class="fbal" role="meter" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="${Math.round(gw)}" aria-label="Wohlwollen ${Math.round(gw)}"><i class="fb-mid"></i>${gw < 0 ? `<i class="fb-neg" style="width:${(-gw / 2).toFixed(1)}%"></i>` : `<i class="fb-pos" style="width:${(gw / 2).toFixed(1)}%"></i>`}</span><b class="fac-num ${relTone(gw)}">${relSign(gw)}</b>`
      : '<span class="fbal unk" aria-hidden="true"><i class="fb-mid"></i></span><b class="fac-num neutral" title="Wohlwollen unbekannt">?</b>';
    return `<li class="fac2 f-${tn}"><span class="fac-crest">${iconImg(f.img, '🛡', 'fc-img', 44)}</span>
      <div class="fac2-main"><div class="fac2-top"><b class="fac2-name">${esc(f.name)}</b><span class="fac2-rel" title="${label}" aria-label="${label}">${sym}</span></div>
        ${f.kind ? `<div class="small muted fac2-kind">${esc(f.kind)}</div>` : ''}
        <div class="fac2-bal">${bal}</div></div></li>`;
  }).join('')}</ul>`;
}

/** Besucher & Händler: Gruppen und Handelsschiffe. Ohne beides gar keine Karte (Abschnitt entfällt). */
export function visitorsHtml(v, factions) {
  const groups = Array.isArray(v?.groups) ? v.groups : [];
  const ships = Array.isArray(v?.ships) ? v.ships : [];
  if (!groups.length && !ships.length) return '';
  const crest = (name) => (Array.isArray(factions) ? factions.find((f) => f.name === name)?.img : null) || null;
  const gl = groups.map((x) => `<li class="vg" title="${esc(x.faction)}${x.trader ? ' – Händler: ' + esc(x.trader) : ''}">${iconImg(crest(x.faction), '🧳', 'vg-img', 40)}<span class="vg-main"><b class="vg-name">${esc(x.faction)}</b>${x.trader ? `<span class="vg-trader"><span aria-hidden="true">🛒</span> ${esc(x.trader)}</span>` : ''}</span>${x.count != null ? `<b class="vg-n">×${fmt(x.count)}</b>` : ''}</li>`).join('');
  const sl = ships.map((s) => `<li class="vg"><span class="vg-img vi-ph" aria-hidden="true">🚀</span><span class="vg-main"><b class="vg-name">${esc(s)}</b></span></li>`).join('');
  return `<section class="card ch-sec"><h4>Besucher & Händler</h4><ul class="vg-list">${gl}${sl}</ul></section>`;
}
