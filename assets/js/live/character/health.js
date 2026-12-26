// Bereich „Gesundheit“: Verletzungen, Krankheiten, Implantate, Körperfähigkeiten, Körperbau.
import { esc, clamp, tone, barRow, section } from '../ui.js';
import { loadPsyche } from './psyche-data.js';
import { bodyHtml } from './body.js';

const R_IMPLANT = /implantat|prothese|bioni|holzbein|holzhand|haken|ersatz|augmetic|archotech|archit|nano|cyber|synthet|kunst(?:bein|arm|auge|hand)|sensor|transplant|exoskel|pegbein|metallbein|steinglied|neuro|bionic|prosthe|\bimplant/i;
const R_DISEASE = /grippe|pest\b|malaria|infekt|seuche|schlafkrankheit|blutvergiftung|sepsis|pilz|lungenentz|krankheit|fieber|vergift|toxi|sucht|entzug|parasit|krebs|demenz|katarakt|blind|asthma|arthritis|rückenschäden|müdigkeit|erkältung|immun|darm|muskelparasit|fibrös|nahrungsmittelver|gehirn|alzheimer|bleich|sensorik|allergi|schwäche/i;
function condGroup(c) {
  if (c.bleeding) return 'injury';
  if (R_IMPLANT.test(c.label || '') && !c.bad) return 'implant';
  if (c.bad && R_DISEASE.test(c.label || '') && !c.part) return 'disease';
  if (c.bad) return 'injury';
  if (R_DISEASE.test(c.label || '') && /immun/i.test(c.label || '')) return 'good';
  if (R_IMPLANT.test(c.label || '')) return 'implant';
  return 'good';
}
const COND_META = {
  injury: { emo: '✚', title: 'Verletzt', cls: 'bad' },
  disease: { emo: '🦠', title: 'Krank', cls: 'bad' },
  implant: { emo: '🔧', title: 'Implantate & Prothesen', cls: 'impl' },
  good: { emo: '✓', title: 'Geheilt / gut', cls: 'good' },
};

function html(p) {
  let out = '';
  if (p.bleeding) out += '<div class="ch-alert">🩸 Blutet! Ohne Verband wird es gefährlich.</div>';
  const conds = [...(p.conditions || [])];
  if (!conds.length) out += '<div class="ch-ok">✓ Kerngesund – keine Verletzungen oder Krankheiten.</div>';
  else {
    // Gruppen: Verletzt / Krank / Implantate / Geheilt – Farbe + Symbol (Blutung 🩸)
    const groups = { injury: [], disease: [], implant: [], good: [] };
    for (const c of conds) groups[condGroup(c)].push(c);
    groups.injury.sort((a, b) => (b.bleeding - a.bleeding));
    out += Object.entries(groups).filter(([, l]) => l.length).map(([g, l]) => {
      const m = COND_META[g];
      return `<section class="ch-sec cg cg-${m.cls}"><h4><span class="cg-ico" aria-hidden="true">${m.emo}</span> ${esc(m.title)} <span class="cg-n">${l.length}</span></h4>
        <ul class="conds">${l.map((c) => `<li class="${c.bleeding ? 'bleed' : g}"><span class="cs" aria-hidden="true">${c.bleeding ? '🩸' : m.emo}</span>
          <span class="cl">${esc(c.label)}${c.part ? ` <span class="muted">· ${esc(c.part)}</span>` : ''}</span>${c.bleeding ? '<span class="tag bleed">blutet</span>' : ''}</li>`).join('')}</ul></section>`;
    }).join('');
  }
  const pain = Number(p.pain) || 0;
  if (pain > 0) out += section('Schmerz', barRow('Schmerz', pain, `${Math.round(clamp(pain))} %`, tone(100 - clamp(pain))));
  // Körperfähigkeiten nur, wenn eingeschränkt (unter 100 %)
  const caps = p.capacities || [];
  const weak = caps.filter((c) => Number(c.pct) < 99.5);
  if (weak.length) out += section('Eingeschränkt', `<div class="bgrid">${weak.map((c) => barRow(c.label, c.pct)).join('')}</div>`);
  else if (caps.length && !p.bleeding && !conds.some((c) => c.bad)) out += '<div class="ch-ok">✓ Alles in Ordnung – alle Körperfähigkeiten bei 100 %.</div>';
  else if (caps.length) out += '<p class="small muted ch-allok">✓ Alle Körperfähigkeiten bei 100 %.</p>';
  out += bodyHtml(p);
  return out;
}

export const panel = {
  id: 'health', label: 'Gesundheit', ico: '🩺', html,
  start: ({ pawn, repaint }) => { if (pawn.psyche?.body) loadPsyche(repaint); },
};
