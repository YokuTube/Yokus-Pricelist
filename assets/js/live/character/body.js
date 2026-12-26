// Körperbau (Rimbody) – Teil von „Gesundheit“: Figur vorne/hinten nach Ermüdung gefärbt, Körperfett und Muskelmasse.
import { fmt } from '../../core/html.js';
import { esc, clamp, barRow, section } from '../ui.js';
import { psy } from './psyche-data.js';

const BODY_SHAPES = {
  front: [['shoulder', 'M38 50 q-12 2 -14 14 l10 4 q2 -10 8 -12z M82 50 q12 2 14 14 l-10 4 q-2 -10 -8 -12z'],
    ['chest', 'M44 52 h32 q2 14 -4 20 h-24 q-6 -6 -4 -20z'],
    ['biceps', 'M24 68 l10 4 l-3 22 l-9 -2z M96 68 l-10 4 l3 22 l9 -2z'],
    ['core', 'M48 74 h24 l-2 34 h-20z'],
    ['quads', 'M47 114 h12 l-2 44 h-10z M61 114 h12 l0 44 h-10z']],
  back: [['shoulder', 'M38 50 q-12 2 -14 14 l10 4 q2 -10 8 -12z M82 50 q12 2 14 14 l-10 4 q-2 -10 -8 -12z'],
    ['back', 'M44 52 h32 l-4 50 h-24z'],
    ['triceps', 'M24 68 l10 4 l-3 22 l-9 -2z M96 68 l-10 4 l3 22 l9 -2z'],
    ['glutes', 'M47 104 h26 l2 14 h-30z'],
    ['hams', 'M47 120 h12 l-2 40 h-10z M61 120 h12 l0 40 h-10z']],
};
const BODY_OUTLINE = 'M60 18 a12 12 0 1 1 -0.1 0z M38 48 h44 q16 2 18 18 l-6 34 l-10 -2 l2 -26 l-4 -2 l-2 40 l4 6 l-2 44 l-14 0 l-6 -40 l-6 40 l-14 0 l-2 -44 l4 -6 l-2 -40 l-4 2 l2 26 l-10 2 l-6 -34 q2 -16 18 -18z';

function fatigueColor(v) {
  const t = clamp(Number(v) || 0) / 100;
  return `hsl(${Math.round(120 - 120 * t)} 65% 45%)`;
}

function bodyFigure(b, side) {
  if (!Array.isArray(psy.defs?.body?.parts)) return '';
  const parts = psy.defs.body.parts.map((x) => x.id);
  const val = (id) => (Array.isArray(b.fatigue) ? b.fatigue[parts.indexOf(id)] : null);
  const label = (id) => psy.defs.body.parts.find((x) => x.id === id)?.label || id;
  const shapes = BODY_SHAPES[side].map(([id, d]) => {
    const v = val(id);
    return `<path d="${d}" fill="${v == null ? 'var(--surface-2)' : fatigueColor(v)}"><title>${esc(label(id))}: ${v == null ? '–' : Math.round(v) + ' % ermüdet'}</title></path>`;
  }).join('');
  return `<figure class="bfig"><svg viewBox="0 0 120 170" role="img" aria-label="Muskelgruppen ${side === 'front' ? 'vorne' : 'hinten'}"><path class="bf-out" d="${BODY_OUTLINE}"/>${shapes}</svg><figcaption class="small muted">${side === 'front' ? 'vorne' : 'hinten'}</figcaption></figure>`;
}

function scaleHtml(label, v, goal, lo, hi, max, loL, hiL) {
  const P = (x) => clamp((Number(x) / max) * 100);
  return `<div class="bscale"><div class="bs-top"><span>${esc(label)}</span><b>${fmt(Math.round(v))}</b></div>
    <div class="bs-track"><i class="bs-zone lo" style="width:${P(lo).toFixed(1)}%"></i><i class="bs-zone hi" style="left:${P(hi).toFixed(1)}%;width:${(100 - P(hi)).toFixed(1)}%"></i>
      ${goal != null ? `<i class="bs-goal" style="left:${P(goal).toFixed(1)}%" title="Ziel: ${fmt(Math.round(goal))}"></i>` : ''}<i class="bs-dot" style="left:${P(v).toFixed(1)}%"></i></div>
    <div class="bs-leg small muted"><span>${esc(loL)}</span><span>${esc(hiL)}</span></div></div>`;
}

export function bodyHtml(p) {
  const b = p.psyche?.body;
  if (!b) return '';
  if (!psy.defs?.body) return '';
  const B = psy.defs.body;
  const scales = scaleHtml('Körperfett', b.fat, b.fatGoal, B.fatThin, B.fatFat, B.max, 'schlank', 'füllig')
    + scaleHtml('Muskelmasse', b.muscle, b.muscleGoal, B.muscleThin, B.muscleHulk, B.max, 'schmächtig', 'muskulös');
  const ex = b.exhaustion != null && b.exhaustion > 0 ? barRow('Erschöpfung', clamp(b.exhaustion), `${Math.round(b.exhaustion)} %`, b.exhaustion > 60 ? 'low' : 'acc', 'wide') : '';
  const figs = Array.isArray(b.fatigue) && b.fatigue.length
    ? `<div class="bfigs">${bodyFigure(b, 'front')}${bodyFigure(b, 'back')}</div>`
    : '';
  const leg = figs ? `<p class="small muted bf-leg"><i class="bf-sw" style="background:${fatigueColor(0)}"></i>frisch <i class="bf-sw" style="background:${fatigueColor(100)}"></i>ermüdet (nach Training)</p>` : '';
  return section('Körperbau', `<div class="body-wrap">${figs ? `<div>${figs}${leg}</div>` : ''}<div class="bscales">${scales}${ex}</div></div>`);
}
