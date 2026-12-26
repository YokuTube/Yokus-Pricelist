// Bereich „Arbeit“: Prioritäten wie im Spiel; Änderungen sammeln und mit einem Knopf übernehmen (!mypawn work …).
import { toast } from '../../core/dom.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { isMine } from '../actions.js';
import { keyOf } from './state.js';

// Arbeit: kompaktes Raster wie im Spiel. Zahl mit ▲ (wichtiger) / ▼ (unwichtiger); Änderungen werden gesammelt und
// mit EINEM Knopf übernommen (RICS nimmt nur alle 2 s einen Befehl an; mehrere Arbeiten passen in einen Befehl).
const workDraft = new Map(); // Pawn-Schlüssel -> Map(workId -> prio)
const prioUp = (n) => (n === 0 ? 4 : Math.max(1, n - 1));      // wichtiger
const prioDown = (n) => (n === 0 ? 0 : n >= 4 ? 0 : n + 1);     // unwichtiger, nach 4 kommt „aus“

function html(p) {
  const list = Array.isArray(p.work) ? p.work : [];
  if (!list.length) return '<div class="empty">Keine Arbeiten bekannt.</div>';
  const key = keyOf(p);
  const mine = isMine(p);
  const can = mine && p.workEditable === true && live.isAllowed('mypawn');
  const draft = workDraft.get(key) || new Map();
  const cells = list.map((w) => {
    const cur = Number(w.prio) || 0;
    const val = draft.has(w.id) ? draft.get(w.id) : cur;
    const changed = draft.has(w.id) && draft.get(w.id) !== cur;
    const num = w.disabled ? '✕' : val === 0 ? '–' : String(val);
    const ctl = can && !w.disabled
      ? `<button type="button" class="wk-arrow" data-wk="${esc(w.id)}" data-d="up" aria-label="${esc(w.label)} wichtiger">▲</button>
         <span class="wk-num p${val}">${num}</span>
         <button type="button" class="wk-arrow" data-wk="${esc(w.id)}" data-d="down" aria-label="${esc(w.label)} unwichtiger">▼</button>`
      : `<span class="wk-num p${w.disabled ? 'x' : val}">${num}</span>`;
    return `<div class="wk-cell${w.disabled ? ' off' : ''}${changed ? ' changed' : ''}" title="${esc(w.label)}${w.disabled ? ' – kann dieser Kolonist nicht' : ''}">
      <span class="wk-name">${esc(w.label)}</span><span class="wk-ctl">${ctl}</span></div>`;
  }).join('');
  const n = [...draft.entries()].filter(([id, v]) => (list.find((w) => w.id === id)?.prio ?? -1) !== v).length;
  const bar = can
    ? `<div class="wk-bar"><span class="small muted">1 = am wichtigsten, – = aus.</span>${n ? `<button type="button" class="btn primary" data-wk-apply>Übernehmen (${n})</button><button type="button" class="btn" data-wk-reset>Verwerfen</button>` : ''}</div>`
    : `<p class="small muted" style="margin:0 0 8px">${mine ? 'Ändern erlaubt der Streamer gerade nicht – nur ansehen.' : 'Nur ansehen.'}</p>`;
  return `${bar}<div class="wk-grid">${cells}</div>`;
}

async function applyWork({ host, pawn: p, repaint }) {
  const key = keyOf(p);
  const draft = workDraft.get(key);
  if (!draft) return;
  const changes = [...draft.entries()].filter(([id, v]) => (p.work || []).find((w) => w.id === id && w.prio !== v));
  // in Befehle aufteilen (max. 80 Zeichen Argumente)
  const chunks = [];
  let cur = 'work';
  for (const [id, v] of changes) {
    const part = ` ${id} ${v}`;
    if ((cur + part).length > 78 && cur !== 'work') { chunks.push(cur); cur = 'work'; }
    cur += part;
  }
  if (cur !== 'work') chunks.push(cur);
  const btn = host.querySelector('[data-wk-apply]');
  if (btn) { btn.disabled = true; btn.textContent = 'Wird übernommen …'; }
  try {
    for (let k = 0; k < chunks.length; k++) {
      if (k > 0) await new Promise((r) => setTimeout(r, 2200));
      const msgs = await live.act('mypawn', chunks[k]);
      toast(msgs.length ? msgs.join(' · ') : 'Arbeiten übernommen', 6000);
    }
    workDraft.delete(key);
  } catch (e) {
    toast(e.message, 5000);
  }
  repaint();
}

function click(e, ctx) {
  const { pawn, repaint } = ctx, key = keyOf(pawn);
  const wk = e.target.closest('[data-wk]');
  if (wk) {
    const w = (pawn.work || []).find((x) => x.id === wk.dataset.wk);
    if (!w) return true;
    const d = workDraft.get(key) || new Map();
    const cur = d.has(w.id) ? d.get(w.id) : Number(w.prio) || 0;
    d.set(w.id, wk.dataset.d === 'up' ? prioUp(cur) : prioDown(cur));
    workDraft.set(key, d);
    repaint();
    return true;
  }
  if (e.target.closest('[data-wk-apply]')) { applyWork(ctx); return true; }
  if (e.target.closest('[data-wk-reset]')) { workDraft.delete(key); repaint(); return true; }
  return false;
}

export const panel = { id: 'work', label: 'Arbeit', ico: '🔨', visible: (p) => Array.isArray(p.work), html, click };
