// Bereich „Ausrüstung“: Waffe, Kleidung, Inventar (mit „Benutzen“ beim eigenen Kolonisten).
import { fmt } from '../../core/html.js';
import * as live from '../api.js';
import { esc, section } from '../ui.js';
import { symHtml } from '../images.js';
import { actBtn, isMine } from '../actions.js';

const QUALITY_CLS = ['q0', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6'];
const qualityCls = (q) => (q == null || !Number.isFinite(Number(q)) ? 'qn' : QUALITY_CLS[Math.max(0, Math.min(6, Number(q)))]);
function gearTileHtml(it, slotLabel = '') {
  if (!it) return '';
  const hp = it.hpPct == null ? null : Math.max(0, Math.min(100, Number(it.hpPct) || 0));
  const hpCls = hp == null ? '' : hp >= 66 ? 'ok' : hp >= 33 ? 'mid' : 'low';
  return `<div class="gear-tile ${qualityCls(it.quality)}" title="${esc(it.label)}${it.qualityLabel ? ` (${esc(it.qualityLabel)})` : ''}${hp != null ? ` – Haltbarkeit ${Math.round(hp)} %` : ''}">
    ${symHtml(it.icon, slotLabel === 'weapon' ? '🔫' : '👕', 'gear-ico')}
    <span class="gear-name">${esc(it.label)}</span>
    ${it.qualityLabel ? `<span class="gear-q">${esc(it.qualityLabel)}</span>` : ''}
    ${hp != null ? `<span class="gear-hp ${hpCls}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(hp)}" aria-label="Haltbarkeit"><i style="width:${hp}%"></i></span>` : ''}
  </div>`;
}

// Inventar mit Knopf „Benutzen“ (nur eigener Kolonist, nur wenn !benutzen freigegeben/in RICS an) → !benutzen #t<id>
const USE_VERB = { food: 'Essen', drug: 'Nehmen', apparel: 'Anziehen', weapon: 'Ausrüsten' };
const USE_EMO = { food: '🍽', drug: '💊', apparel: '👕', weapon: '🔫', other: '🎒' };
function inventoryHtml(p, g) {
  const items = g.inventoryItems;
  if (!Array.isArray(items)) return '';
  if (!items.length) return '<p class="muted small" style="margin:0">nichts</p>';
  const can = isMine(p) && live.isAllowed('benutzen');
  const wait = Number(live.getMe()?.useWaitHours);
  const waiting = can && wait > 0;
  const rows = items.map((it) => {
    const verb = USE_VERB[it.kind];
    const img = symHtml(it.icon, USE_EMO[it.kind] || '🎒', 'gear-ico');
    const btn = can && verb && !waiting
      ? actBtn('benutzen', it.id, verb, { confirm: it.kind === 'drug', armedLabel: 'Wirklich?', title: it.kind === 'drug' ? 'Kann süchtig machen' : `${verb}: ${it.label}` })
      : '';
    return `<li class="inv-row gear-tile qn" title="${esc(it.label)}">${img}<span class="gear-name">${esc(it.label)}${it.count > 1 ? ` <span class="muted">×${fmt(it.count)}</span>` : ''}</span>${btn}</li>`;
  }).join('');
  const note = waiting ? `<p class="muted small" style="margin:6px 0 0">⏱ Wieder benutzbar in ${wait < 1 ? '< 1' : Math.ceil(wait)} h (Spielzeit).</p>` : '';
  return `<ul class="plain inv-list gear-grid">${rows}</ul>${note}`;
}

function html(p) {
  const g = p.gear || {};
  const list = (arr) => (arr && arr.length ? `<ul class="plain">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted small" style="margin:0">nichts</p>');
  // Mit weaponItem/apparelItems Spielsymbole, Qualitätsrand und Haltbarkeitsbalken; sonst die Textliste wie bisher
  const rich = g.weaponItem !== undefined || Array.isArray(g.apparelItems);
  if (!rich) {
    return section('Waffe', g.weapon ? `<p style="margin:0">${esc(g.weapon)}</p>` : '<p class="muted small" style="margin:0">unbewaffnet</p>')
      + section('Kleidung', list(g.apparel)) + section('Inventar', inventoryHtml(p, g) || list(g.inventory));
  }
  const weapon = g.weaponItem ? `<div class="gear-grid">${gearTileHtml(g.weaponItem, 'weapon')}</div>` : '<p class="muted small" style="margin:0">unbewaffnet</p>';
  const worn = (g.apparelItems || []).length ? `<div class="gear-grid">${g.apparelItems.map((it) => gearTileHtml(it)).join('')}</div>` : '<p class="muted small" style="margin:0">nichts</p>';
  const legend = '<p class="gear-leg small muted" aria-hidden="true"><i class="q0"></i>schrecklich <i class="q1"></i>schlecht <i class="q2"></i>normal <i class="q3"></i>gut <i class="q4"></i>exzellent <i class="q5"></i>meisterhaft <i class="q6"></i>legendär</p>';
  return section('Waffe', weapon) + section('Kleidung', worn) + section('Inventar', inventoryHtml(p, g) || list(g.inventory)) + legend;
}

export const panel = { id: 'gear', label: 'Ausrüstung', ico: '🎒', html };
