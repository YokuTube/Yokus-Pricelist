// Spiel › Forschung: laufendes Projekt, Anschieben per Knopf, je Reiter eine aufklappbare Projektliste.
import { fmt } from '../../core/html.js';
import { clock } from '../../ui/symbols.js';
import * as live from '../api.js';
import { esc, clamp } from '../ui.js';
import { actBtn } from '../actions.js';

function ringHtml(pct, text, big = false) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return `<span class="pring${big ? ' big' : ''}" role="img" aria-label="${esc(text)}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="pring-bg" cx="18" cy="18" r="15.9155"/><circle class="pring-fg" cx="18" cy="18" r="15.9155" stroke-dasharray="${p.toFixed(1)} ${(100 - p).toFixed(1)}" transform="rotate(-90 18 18)"/></svg><b class="pring-t">${esc(text)}</b></span>`;
}
const PROJ_NAME = { 0: 'gesperrt', 1: 'erforschbar', 2: 'läuft', 3: 'fertig' };
function projDots(projects) {
  const order = { 3: 0, 2: 1, 1: 2, 0: 3 };
  const all = [...(projects || [])].sort((a, b) => order[a.state] - order[b.state]);
  return `<span class="rs-dots" aria-hidden="true">${all.map((x) => `<i class="pdot s${x.state in PROJ_NAME ? x.state : 0}"></i>`).join('')}</span>`;
}
const projLegend = () => `<div class="rs-legend small muted" aria-hidden="true">${[3, 2, 1, 0].map((s) => `<span><i class="pdot s${s}"></i>${PROJ_NAME[s]}</span>`).join('')}</div>`;

// Forschung: aktuelles Projekt, je Reiter eine aufklappbare Zeile mit Projektliste
const openRTabs = new Set(), shownLocked = new Set();
let openProj = null;
const PROJ = { 0: ['🔒', 'gesperrt'], 1: ['○', 'erforschbar'], 2: ['▶', 'läuft'], 3: ['✓', 'fertig'] };
const PROJ_ORDER = { 2: 0, 1: 1, 3: 2, 0: 3 };

// Forschung anschieben (RICS Extras !forschung): +X % aufs laufende Projekt, Pause je Zuschauer
function boostHtml(g) {
  const rb = g?.researchBoost;
  if (!rb || !live.isAllowed('forschung')) return '';
  const what = `+${fmt(rb.percent)} % für ${fmt(rb.price)} 🪙`;
  const rules = `${rb.maxPerDay > 0 ? `max. ${fmt(rb.maxPerDay)}× pro Tag für alle · ` : ''}${clock(`${fmt(rb.viewerCooldownHours)} h`, 'Pause je Zuschauer (Spielstunden)')} je Zuschauer`;
  let ctl;
  if (!live.isLinked()) ctl = `<p class="small muted" style="margin:0">Verbinde dich oben, um die Forschung per Knopf anzuschieben – oder schreib <code>${esc(live.prefix())}forschung</code> in den Chat.</p>`;
  else {
    const wait = Number(live.getMe()?.researchWaitHours);
    ctl = wait > 0
      ? `<button type="button" class="act-btn" disabled>⏱ ${fmt(Math.ceil(wait))} h</button>`
      : actBtn('forschung', '', `🔬 Anschieben · ${what}`, { confirm: true, cls: 'primary rs-push', armedLabel: `${fmt(rb.price)} Münzen – sicher?`, title: `Laufende Forschung um ${fmt(rb.percent)} % anschieben` });
  }
  return `<div class="rs-boost"><div class="small"><b>Forschung anschieben:</b> ${esc(what)} · ${rules}</div>${ctl}</div>`;
}

export function researchHtml(res, g) {
  const cur = res ? res.current : g.research;
  let html = cur
    ? `<div class="rs-cur2">${ringHtml(cur.pct, `${Math.round(clamp(cur.pct))} %`, true)}<div class="rs-cur2-t"><span class="small muted">Läuft gerade</span><b>${esc(cur.label)}</b></div></div>`
    : '<p class="muted small" style="margin:0">Keine laufende Forschung.</p>';
  if (cur) html += boostHtml(g);
  if (!res?.tabs?.length) return html;
  html += '<div class="rs-tabs">' + res.tabs.map((t) => {
    const open = openRTabs.has(t.label);
    const pct = t.total > 0 ? (t.done / t.total) * 100 : 0;
    let body = '';
    if (open) {
      const all = [...(t.projects || [])].sort((a, b) => PROJ_ORDER[a.state] - PROJ_ORDER[b.state]);
      const locked = all.filter((x) => x.state === 0);
      const showL = shownLocked.has(t.label);
      const vis = showL ? all : all.filter((x) => x.state !== 0);
      body = `<ul class="rs-list">${vis.map((x) => {
        const key = t.label + '|' + x.label;
        const name = (PROJ[x.state] || PROJ[0])[1];
        const o = openProj === key;
        return `<li><button type="button" class="rs-proj st-${x.state in PROJ ? x.state : 0}" data-rproj="${esc(key)}" aria-expanded="${o}" title="${esc(name)}">
          <span class="rs-ico" aria-hidden="true"><i class="pdot s${x.state in PROJ ? x.state : 0}"></i></span><span class="rs-pl">${esc(x.label)}</span>${x.state === 2 ? `<span class="rs-pct">${Math.round(clamp(x.pct))} %</span>` : ''}<span class="sr-only">${esc(name)}</span></button>
          ${o && x.desc ? `<p class="trait-desc">${esc(x.desc)}</p>` : ''}</li>`;
      }).join('')}</ul>${locked.length ? `<button type="button" class="linklike rs-locked" data-rlocked="${esc(t.label)}">${showL ? 'Gesperrte ausblenden' : `+${locked.length} gesperrt`}</button>` : ''}`;
    }
    return `<div class="rs-tab-wrap"><button type="button" class="rs-tab" data-rtab="${esc(t.label)}" aria-expanded="${open}">
      ${ringHtml(pct, `${fmt(t.done)}/${fmt(t.total)}`)}<span class="rs-main"><span class="rs-name">${esc(t.label)}</span>${projDots(t.projects)}</span><span class="rs-chev" aria-hidden="true">${open ? '▾' : '▸'}</span></button>${body}</div>`;
  }).join('') + '</div>' + projLegend();
  return html;
}

/** Klick in der Forschung (Reiter/Projekt/gesperrte aufklappen). true = behandelt. */
export function researchClick(e, redraw) {
  const t = e.target.closest('[data-rtab]'), pj = e.target.closest('[data-rproj]'), lk = e.target.closest('[data-rlocked]');
  if (!t && !pj && !lk) return false;
  const flip = (set, k) => { if (set.has(k)) set.delete(k); else set.add(k); };
  if (t) flip(openRTabs, t.dataset.rtab);
  else if (lk) flip(shownLocked, lk.dataset.rlocked);
  else openProj = openProj === pj.dataset.rproj ? null : pj.dataset.rproj;
  redraw();
  return true;
}
