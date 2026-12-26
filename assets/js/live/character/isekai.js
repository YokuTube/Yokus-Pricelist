// Bereich „Isekai“: Stufe, Stats, Skilltree (SVG) mit Knoten-Info und Lernen.
import { fmt } from '../../core/html.js';
import * as live from '../api.js';
import { esc, barRow, section } from '../ui.js';
import { actBtn, isMine } from '../actions.js';

let trees;                                  // undefined = noch nicht geladen, null = nicht vorhanden, sonst Antwort von /api/isekai
let treesLoading = false, treesRetryAt = 0;
let selTree = null, selNode = null, showAllTrees = false;
const NODE_TYPE = { start: 'Start', minor: 'Klein', notable: 'Bemerkenswert', keystone: 'Schlüsselknoten' };
const NODE_R = { start: 15, minor: 9, notable: 13, keystone: 17 };
const STATS = [['str', 'STR', 'Stärke'], ['dex', 'DEX', 'Geschicklichkeit'], ['vit', 'VIT', 'Vitalität'], ['int', 'INT', 'Intelligenz'], ['wis', 'WIS', 'Weisheit'], ['cha', 'CHA', 'Charisma']];

function start({ repaint }) {
  if (trees !== undefined || treesLoading || Date.now() < treesRetryAt) return;
  treesLoading = true;
  live.getJson('/api/isekai').then((r) => {
    if (r.status === 200 && Array.isArray(r.data?.trees)) trees = r.data;
    else if (r.status === 404) trees = null;
    else treesRetryAt = Date.now() + 15000;
  }).catch(() => { treesRetryAt = Date.now() + 15000; })
    .finally(() => { treesLoading = false; repaint(); });
}

const findTree = (s) => (trees?.trees || []).find((t) => t.id === s || t.className === s) || null;

/** Wie weit ist ein Knoten per Kette erreichbar? Liefert { n, cost } (Knoten bis dahin, Gesamtkosten) oder null. */
function chainTo(tree, k, node) {
  const unl = new Set(k.unlocked || []), lrn = new Set(k.learnable || []);
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); };
  for (const [a, b] of tree.links || []) {
    if (!byId.has(a) || !byId.has(b)) continue;
    link(a, b); link(b, a);
  }
  const dist = new Map();
  const q = [];
  for (const id of byId.keys()) if (unl.has(id)) { dist.set(id, { n: 0, cost: 0 }); q.push(id); }
  for (const id of byId.keys()) if (!unl.has(id) && lrn.has(id)) { dist.set(id, { n: 1, cost: Number(byId.get(id).cost) || 0 }); q.push(id); }
  while (q.length) {
    const id = q.shift(), d = dist.get(id);
    for (const nb of adj.get(id) || []) {
      if (dist.has(nb)) continue;
      dist.set(nb, { n: d.n + 1, cost: d.cost + (Number(byId.get(nb).cost) || 0) });
      q.push(nb);
    }
  }
  return dist.get(node.id) || null;
}

function treeSvg(tree, k) {
  const U = 54, PAD = 28, PADX = 44;
  const ns = tree.nodes || [];
  if (!ns.length) return '<div class="empty">Dieser Baum hat keine Knoten.</div>';
  const xs = ns.map((n) => Number(n.x) || 0), ys = ns.map((n) => Number(n.y) || 0);
  const minx = Math.min(...xs), maxx = Math.max(...xs), maxy = Math.max(...ys), miny = Math.min(...ys);
  const innerW = (maxx - minx) * U + PADX * 2;
  const W = Math.max(150, innerW), H = Math.max(110, (maxy - miny) * U + PAD * 2 + 10);
  const pos = new Map(ns.map((n) => [n.id, [Math.round(((Number(n.x) || 0) - minx) * U + PADX + (W - innerW) / 2), Math.round((maxy - (Number(n.y) || 0)) * U + PAD)]]));
  const unl = new Set(k.unlocked || []), lrn = new Set(k.learnable || []);
  const stOf = (id) => (unl.has(id) ? 'learned' : lrn.has(id) ? 'learnable' : 'locked');
  const lines = (tree.links || []).filter(([a, b]) => pos.has(a) && pos.has(b)).map(([a, b]) => {
    const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b);
    const on = unl.has(a) && unl.has(b);
    const half = !on && ((unl.has(a) && lrn.has(b)) || (unl.has(b) && lrn.has(a)));
    return `<line class="it-link${on ? ' on' : half ? ' half' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');
  const nodes = ns.map((n) => {
    const [x, y] = pos.get(n.id);
    const r = NODE_R[n.type] || 9;
    const st = stOf(n.id);
    const shape = n.type === 'keystone'
      ? `<polygon class="it-shape" points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}"/>`
      : `<circle class="it-shape" cx="${x}" cy="${y}" r="${r}"/>`;
    const inner = n.type === 'start' ? `<circle class="it-core" cx="${x}" cy="${y}" r="${r - 6}"/>` : '';
    const ring = st === 'learnable' ? `<circle class="it-ring" cx="${x}" cy="${y}" r="${r + 5}"/>` : '';
    const sel = selNode === n.id ? `<circle class="it-sel" cx="${x}" cy="${y}" r="${r + 8}"/>` : '';
    const lbl = n.type !== 'minor' ? `<text class="it-lbl" x="${x}" y="${y + r + 12}" text-anchor="middle">${esc(String(n.label || '').slice(0, 16))}</text>` : '';
    const stLabel = st === 'learned' ? 'gelernt' : st === 'learnable' ? 'lernbar' : 'gesperrt';
    return `<g class="it-node s-${st} t-${esc(n.type)}" data-node="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(`${n.label} (${NODE_TYPE[n.type] || n.type}, ${stLabel})`)}">
      <circle class="it-hit" cx="${x}" cy="${y}" r="${Math.max(r + 6, 20)}"/>${sel}${ring}${shape}${inner}${lbl}</g>`;
  }).join('');
  return `<div class="isk-scroll"><svg class="it-svg" data-key="${esc(tree.id)}" viewBox="0 0 ${W} ${H}" style="--w:${W}px" role="group" aria-label="Skilltree ${esc(tree.className)}">${lines}${nodes}</svg></div>`;
}

function nodeInfoHtml(p, tree, k, skilling) {
  const n = (tree.nodes || []).find((x) => x.id === selNode);
  if (!n) return '<p class="small muted trait-hint">Tippe auf einen Knoten, um ihn zu lesen.</p>';
  const unl = (k.unlocked || []).includes(n.id), lrn = (k.learnable || []).includes(n.id);
  const st = unl ? 'Gelernt' : lrn ? 'Lernbar' : 'Gesperrt';
  const chain = !unl && !lrn ? chainTo(tree, k, n) : null;
  const can = isMine(p) && skilling && live.isAllowed('isekai') && !unl && (lrn || chain);
  const cost = Number(n.cost) || 0;
  const chainTxt = chain ? `<div class="small muted">Über ${chain.n} Knoten erreichbar (zusammen ${fmt(chain.cost)} Punkte).</div>` : '';
  return `<div class="isk-info">
    <div class="isk-info-h"><b>${esc(n.label)}</b><span class="tag">${esc(NODE_TYPE[n.type] || n.type)}</span><span class="isk-st st-${unl ? 'learned' : lrn ? 'learnable' : 'locked'}">${st}</span></div>
    <div class="small muted">Kosten: ${fmt(cost)} Skillpunkt${cost === 1 ? '' : 'e'}</div>
    ${(n.bonuses || []).length ? `<ul class="isk-bonus">${n.bonuses.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
    ${n.desc ? `<p class="isk-desc">${esc(n.desc)}</p>` : ''}${!n.desc && !(n.bonuses || []).length ? '<p class="small muted">Keine Beschreibung von der Mod.</p>' : ''}${chainTxt}
    ${can ? `<div class="isk-learn">${actBtn('isekai', `lernen ${n.id}`, 'Lernen', { cls: 'primary', title: 'Diesen Knoten lernen' })}</div>` : ''}
  </div>`;
}

function html(p) {
  const k = p.isekai;
  if (!k) return '<div class="empty">Kein Isekai-Charakter.</div>';
  const mine = isMine(p);
  const skilling = k.canSkill ?? !!trees?.skilling; // je Kolonist freigegeben (Haken im Spiel) oder global
  const xpPct = k.xpNext > 0 ? (k.xp / k.xpNext) * 100 : 100;
  const tiles = STATS.map(([id, ab, name]) => {
    const plus = mine && k.statPoints > 0 && skilling && live.isAllowed('isekai') ? actBtn('isekai', `stat ${id} 1`, '+', { cls: 'plus', title: `${name} um 1 erhöhen` }) : '';
    return `<div class="isk-stat" title="${esc(name)}"><span class="k">${ab}</span><b>${fmt(k.stats?.[id])}</b>${plus}</div>`;
  }).join('');
  const head = `<div class="isk-head">
      <span class="isk-lv">Stufe <b>${fmt(k.level)}</b></span>
      ${k.rank ? `<span class="chip">${esc(k.rank)}</span>` : ''}${k.className ? `<span class="chip accent">${esc(k.className)}</span>` : ''}
    </div>
    ${barRow('EP', xpPct, `${fmt(k.xp)} / ${fmt(k.xpNext)}`, 'acc', 'wide')}
    <div class="isk-pts"><span>Skillpunkte <b>${fmt(k.points)}</b></span><span>Stat-Punkte <b>${fmt(k.statPoints)}</b></span></div>
    <div class="isk-stats">${tiles}</div>`;
  let tree = '';
  if (trees === undefined) tree = '<p class="muted small">Skilltree wird geladen …</p>';
  else if (trees === null) tree = '<p class="muted small">Der Skilltree ist gerade nicht verfügbar.</p>';
  else {
    const all = trees.trees || [];
    const own = [...new Set([k.tree, ...(k.entered || [])].filter(Boolean))].map(findTree).filter(Boolean);
    const list = showAllTrees || !own.length ? all : own;
    const cur = list.find((t) => t.id === selTree) || (own.length ? own[0] : null);
    const chips = list.map((t) => `<button type="button" class="chip-btn" data-tree="${esc(t.id)}" aria-pressed="${cur?.id === t.id}">${esc(t.className)}</button>`).join('')
      + (own.length ? `<button type="button" class="chip-btn ghost" data-alltrees="1" aria-pressed="${showAllTrees}">${showAllTrees ? 'Nur meine' : 'Alle Klassen'}</button>` : '');
    tree = `<div class="isk-chips">${chips}</div>`
      + (cur
        ? `${cur.desc ? `<p class="small muted isk-tdesc">${esc(cur.desc)}${cur.gimmick ? ` <b>${esc(cur.gimmick)}</b>${cur.gimmickDesc ? ': ' + esc(cur.gimmickDesc) : ''}` : ''}</p>` : ''}${treeSvg(cur, k)}
          <p class="small muted isk-legend"><i class="lg learned"></i>gelernt <i class="lg learnable"></i>lernbar <i class="lg locked"></i>gesperrt</p>${nodeInfoHtml(p, cur, k, skilling)}`
        : '<p class="small muted trait-hint">Wähle eine Klasse, um ihren Baum anzusehen.</p>');
  }
  return section('Isekai', head) + section('Skilltree', tree);
}

const pickNode = (id) => { selNode = selNode === id ? null : id; };

function click(e, { repaint }) {
  const tc = e.target.closest('[data-tree]'), nd = e.target.closest('[data-node]');
  if (tc) { selTree = tc.dataset.tree; selNode = null; }
  else if (e.target.closest('[data-alltrees]')) showAllTrees = !showAllTrees;
  else if (nd) pickNode(nd.dataset.node);
  else return false;
  repaint();
  return true;
}

function keydown(e, { repaint }) {
  const nd = e.target.closest?.('[data-node]');
  if (!nd || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  pickNode(nd.dataset.node);
  repaint();
}

export const panel = { id: 'isekai', label: 'Isekai', ico: '⚔️', visible: (p) => p.isekai != null, html, start, click, keydown };
