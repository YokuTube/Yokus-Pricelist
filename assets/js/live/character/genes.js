// Bereich „Gene“ (Biotech + alle Mods mit Genen). Daten: PawnDetail.genes (RICS-Live/docs/API.md).
// Antippen nutzt den Aufklapp-Mechanismus der Charakter-Ansicht ([data-trait], ui.open).
import { esc, section } from '../ui.js';
import { geneIcon } from '../images.js';
import { ui } from './state.js';

const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
const sgn = (n) => (n > 0 ? '+' + n : String(n));
const KEY = 'ge:';

function all(g) {
  const mk = (list, kind) => (Array.isArray(list) ? list : []).map((x) => ({ ...x, kind }));
  return [...mk(g.endo, 'e'), ...mk(g.xeno, 'x')];
}

/** Stoffwechsel als Balken von der Mitte aus (links = kostet Nahrung/Abzug, rechts = Gewinn) */
function metabolism(list) {
  const act = list.filter((x) => x.active !== false);
  const met = act.reduce((s, x) => s + num(x.met), 0);
  const cpx = act.reduce((s, x) => s + num(x.cpx), 0);
  const arc = act.reduce((s, x) => s + num(x.arc), 0);
  const RANGE = 10, pct = Math.min(Math.abs(met), RANGE) / RANGE * 50;
  const side = met >= 0 ? `left:50%;width:${pct}%` : `left:${50 - pct}%;width:${pct}%`;
  const tn = met >= 0 ? 'pos' : met >= -5 ? 'neg' : 'neg2';
  return `<div class="gn-met">
    <div class="gn-met-row"><span class="gn-met-l">Stoffwechsel</span>
      <span class="gn-met-bar ${tn}" role="meter" aria-valuemin="-${RANGE}" aria-valuemax="${RANGE}" aria-valuenow="${met}" aria-label="Stoffwechsel gesamt ${sgn(met)}"><i class="gn-zero"></i><i class="gn-fill" style="${side}"></i></span>
      <b class="gn-met-v">${sgn(met)}</b></div>
    <div class="gn-sums small muted"><span title="Komplexität aller aktiven Gene">Komplexität ${cpx}</span>${arc ? `<span title="Archit-Kapseln, die diese Gene brauchen">Archit-Kapseln ${arc}</span>` : ''}<span>${act.length} aktiv${list.length - act.length ? ` · ${list.length - act.length} überschrieben` : ''}</span></div>
  </div>`;
}

function detail(x) {
  const who = x.kind === 'x' ? 'Xenogen' : 'Endogen';
  const tags = [who, x.cat, x.mod && x.mod !== 'Biotech' ? x.mod : null].filter(Boolean).map((t) => `<span class="gn-tag">${esc(t)}</span>`).join('');
  const stats = `<span title="Stoffwechsel">Stoffwechsel <b>${sgn(num(x.met))}</b></span><span title="Komplexität">Komplexität <b>${num(x.cpx)}</b></span>${num(x.arc) ? `<span title="Archit-Kapseln">Archit <b>${num(x.arc)}</b></span>` : ''}`;
  const desc = String(x.desc || '').split(/\n{2,}/).filter(Boolean).map((t) => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('');
  return `<div class="gn-detail" role="region" aria-label="${esc(x.label)}">
    <div class="gn-d-head">${geneIcon(x.icon, x.label)}<div><b>${esc(x.label)}</b><div class="gn-tags">${tags}</div></div></div>
    <div class="gn-d-stats small">${stats}</div>
    ${x.active === false ? '<p class="gn-off small">Überschrieben – ein anderes Gen ersetzt dieses, es wirkt gerade nicht.</p>' : ''}
    ${desc || '<p class="muted small">Keine Beschreibung.</p>'}
  </div>`;
}

function tile(x, open) {
  const key = `${KEY}${x.kind}:${x.label}`;
  const mod = x.mod && x.mod !== 'Biotech' ? `<span class="gn-mod" title="Aus der Mod: ${esc(x.mod)}">${esc(x.mod)}</span>` : '';
  const state = `${x.kind === 'x' ? 'Xenogen' : 'Endogen'}${x.active === false ? ', überschrieben' : ''}`;
  return `<button type="button" class="gn-tile k-${x.kind}${x.active === false ? ' off' : ''}" data-trait="${esc(key)}" aria-expanded="${open === key}" aria-label="${esc(x.label)} (${state})">
    ${geneIcon(x.icon, x.label)}<span class="gn-name">${esc(x.label)}</span>${mod}${x.kind === 'x' ? '<i class="gn-x" aria-hidden="true">X</i>' : ''}</button>`;
}

function html(p) {
  const g = p.genes;
  const list = all(g);
  const xt = g.xenotype || {};
  const xkey = KEY + 'xt';
  const head = `<button type="button" class="gn-head" data-trait="${xkey}" aria-expanded="${ui.open === xkey}">
      ${geneIcon(xt.icon, xt.label, 'lg')}<span class="gn-h-t"><small>Xenotyp</small><b>${esc(xt.label || 'Unbekannt')}</b></span><span class="gn-chev" aria-hidden="true">${ui.open === xkey ? '▾' : '▸'}</span></button>
    ${ui.open === xkey && xt.desc ? `<p class="trait-desc">${esc(xt.desc)}</p>` : ''}`;
  if (!list.length) return section('Xenotyp', head) + '<div class="empty">Keine Gene.</div>';

  const open = ui.open;
  const sel = typeof open === 'string' && open.startsWith(KEY) && open !== xkey ? list.find((x) => `${KEY}${x.kind}:${x.label}` === open) : null;
  const cats = [];
  for (const x of list) {
    const c = x.cat || 'Weitere';
    let grp = cats.find((k) => k.cat === c);
    if (!grp) cats.push(grp = { cat: c, items: [] });
    grp.items.push(x);
  }
  const groups = cats.map((grp) => `<section class="ch-sec gn-grp"><h4>${esc(grp.cat)} <span class="gn-cnt">${grp.items.length}</span></h4>
    <div class="gn-grid">${grp.items.map((x) => tile(x, open)).join('')}</div>
    ${sel && grp.items.includes(sel) ? detail(sel) : ''}</section>`).join('');
  const legend = `<div class="gn-legend small muted" aria-hidden="true"><span><i class="gn-sw k-e"></i>Endogen (angeboren)</span><span><i class="gn-sw k-x"></i>Xenogen (eingesetzt)</span><span><i class="gn-sw off"></i>überschrieben</span></div>`;
  return section('Xenotyp', head) + metabolism(list) + legend + groups;
}

export const panel = { id: 'genes', label: 'Gene', ico: '🧬', visible: (p) => p.genes != null && typeof p.genes === 'object', html };
