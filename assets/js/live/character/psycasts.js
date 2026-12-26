// Bereich „Psycasts“ (Vanilla Psycasts Expanded): Pfade ("Stile") mit ihren Psycasts je Stufe; gelernt / lernbar / gesperrt.
import { fmt } from '../../core/html.js';
import { esc, barRow, section } from '../ui.js';
import { ui } from './state.js';
import { newLoad, loadStatic } from './load.js';

let psyData = null, psySel = null, psyAll = false;
const psyLd = newLoad();

function html(p) {
  const k = p.psycasts;
  if (!k) return '<div class="empty">Kein Psycaster.</div>';
  const xpPct = k.xpNext > 0 ? (k.xp / k.xpNext) * 100 : 100;
  const head = `<div class="psy-head"><span class="tag">Psylink Stufe ${fmt(k.level)}</span><span class="tag">${fmt(k.points)} Punkt${k.points === 1 ? '' : 'e'} frei</span></div>
    <div class="bgrid">${barRow('Erfahrung', xpPct, `${fmt(k.xp)} / ${fmt(k.xpNext)}`)}</div>`;
  const paths = psyData?.paths;
  if (!Array.isArray(paths)) return head + `<div class="empty">${psyLd.gone ? 'Die Psycast-Pfade sind nicht vorhanden.' : 'Lade die Psycast-Pfade …'}</div>`;
  const kPaths = Array.isArray(k.paths) ? k.paths : [], kLearned = Array.isArray(k.learned) ? k.learned : [], kLearnable = Array.isArray(k.learnable) ? k.learnable : [], kLearnPaths = Array.isArray(k.learnablePaths) ? k.learnablePaths : [];
  const mine = paths.filter((x) => kPaths.includes(x.id));
  const shown = psyAll || !mine.length ? paths : mine;
  if (!psySel || !shown.some((x) => x.id === psySel)) psySel = (mine[0] || paths[0])?.id;
  const chips = shown.map((x) => {
    const own = kPaths.includes(x.id), can = kLearnPaths.includes(x.id);
    return `<button type="button" class="seg psy-path${x.id === psySel ? ' on' : ''}${own ? ' own' : ''}" data-psypath="${esc(x.id)}">${own ? '★ ' : ''}${esc(x.label)}${can ? ' <span class="small">· freischaltbar</span>' : ''}</button>`;
  }).join('');
  const toggle = mine.length ? `<button type="button" class="linklike small" data-psyall>${psyAll ? 'Nur eigene Pfade' : `Alle ${paths.length} Pfade ansehen`}</button>` : '';
  const path = paths.find((x) => x.id === psySel);
  let body = '';
  if (path) {
    const own = kPaths.includes(path.id);
    const byLevel = new Map();
    const abilities = Array.isArray(path.abilities) ? path.abilities : [];
    for (const a of abilities) { if (!byLevel.has(a.level)) byLevel.set(a.level, []); byLevel.get(a.level).push(a); }
    const names = new Map(abilities.map((a) => [a.id, a.label]));
    const rows = [...byLevel.entries()].sort((a, b) => a[0] - b[0]).map(([lvl, list]) => `<div class="psy-row"><span class="psy-lvl">Stufe ${fmt(lvl)}</span><div class="psy-abs">${list.map((a) => {
      const st = kLearned.includes(a.id) ? 'learned' : kLearnable.includes(a.id) ? 'learnable' : 'locked';
      const key = 'pa:' + a.id, open = ui.open === key;
      return `<button type="button" class="psy-ab st-${st}" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(a.desc)}">${esc(a.label)}</button>`;
    }).join('')}</div></div>`).join('');
    const sel = abilities.find((a) => ui.open === 'pa:' + a.id);
    const info = sel ? `<div class="isk-info"><b>${esc(sel.label)}</b> <span class="small muted">Stufe ${fmt(sel.level)}</span>
      ${(sel.prereqs || []).length ? `<div class="small muted">Braucht: ${esc(sel.prereqs.map((x) => names.get(x) || x).join(', '))}</div>` : ''}
      <p class="isk-desc">${esc(sel.desc)}</p></div>` : '<p class="small muted trait-hint">Tippe auf einen Psycast für die Beschreibung.</p>';
    body = `<p class="ideo-desc">${esc(path.desc)}</p>${!own && path.locked ? `<p class="small muted">🔒 ${esc(path.locked)}</p>` : ''}
      <div class="psy-grid">${rows}</div>
      <p class="small muted isk-legend"><i class="lg learned"></i>gelernt <i class="lg learnable"></i>lernbar <i class="lg locked"></i>gesperrt</p>${info}`;
  }
  return head + section('Pfade', `<div class="log-switch psy-paths">${chips}</div>${toggle}`) + body;
}

function click(e, { repaint }) {
  const pp = e.target.closest('[data-psypath]');
  if (pp) { psySel = pp.dataset.psypath; ui.open = null; }
  else if (e.target.closest('[data-psyall]')) psyAll = !psyAll;
  else return false;
  repaint();
  return true;
}

export const panel = {
  id: 'psy', label: 'Psycasts', ico: '✨', visible: (p) => !!p.psycasts, html, click,
  start: ({ repaint }) => loadStatic(psyLd, '/api/psycasts', (d) => { psyData = d; }, repaint),
};
