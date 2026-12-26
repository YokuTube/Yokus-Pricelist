// Kolonie › Tiere: Kacheln mit Zustand und Bedürfnissen, gruppiert nach Art, Patenschaften (!pate).
import { fmt } from '../core/html.js';
import * as live from './api.js';
import { esc, bar, clamp } from './ui.js';
import { animalPic } from './images.js';
import { pawnLink, userPawnId, xrefHtml } from './xref.js';
import { game } from './game-info.js';
import { actBtn } from './actions.js';

// ---------- Patenschaften ----------
let pateOpen = null, pateName = '';
const PATE_RE = /^[\p{L}\p{N} '-]{2,16}$/u;
let curAnimals = [];
const normUser = (s) => String(s ?? '').replace(/^@/, '').trim().toLowerCase();

function canSponsor(a) {
  if (a.sponsor || !a.id || !live.isLinked() || !live.isAllowed('pate')) return false;
  const me = normUser(live.getMe()?.user);
  return !!me && !curAnimals.some((x) => normUser(x.sponsor) === me);
}

function sponsorHtml(a) {
  if (a.sponsor) {
    const mine = normUser(a.sponsor) === normUser(live.getMe()?.user) && live.isLinked();
    return `<div class="an-sponsor${mine ? ' mine' : ''}"><span class="ach" title="Pate dieses Tiers">Pate: @${(() => { const id = userPawnId(a.sponsor); return id ? xrefHtml(normUser(a.sponsor), id, true) : esc(normUser(a.sponsor)); })()}${mine ? ' (du)' : ''}</span></div>`;
  }
  if (!canSponsor(a)) return '';
  const price = Number(game.info?.sponsorPrice) || 0;
  const open = pateOpen === a.id;
  const btn = `<button type="button" class="act-btn pate-open${open ? ' on' : ''}" data-pate-open="${esc(a.id)}" aria-expanded="${open}">Pate werden${price ? ` · ${fmt(price)} 🪙` : ''}</button>`;
  if (!open) return `<div class="an-pate">${btn}</div>`;
  const nm = pateName.trim();
  const ok = !nm || PATE_RE.test(nm);
  const args = `#${a.id}${nm && ok ? ' ' + nm : ''}`;
  return `<div class="an-pate">${btn}
    <div class="pate-form">
      <input class="search pate-in" type="text" maxlength="16" placeholder="Name für das Tier (optional)" value="${esc(pateName)}" data-pate-name aria-label="Name für das Tier">
      <p class="small pate-hint" data-pate-hint${ok ? ' hidden' : ''}>2–16 Zeichen: Buchstaben, Ziffern, Leerzeichen, - und '</p>
      ${actBtn('pate', args, `Patenschaft${price ? ` · ${fmt(price)} 🪙` : ''}`, { confirm: true, armedLabel: price ? `${fmt(price)} 🪙 – sicher?` : 'Sicher?', cls: 'pate-go', title: 'Pate dieses Tiers werden' }).replace('<button ', ok ? '<button ' : '<button disabled ')}
    </div></div>`;
}

/** Klicks im Tier-Bereich (Pate); true = behandelt. */
function pateClick(e, redraw) {
  const o = e.target.closest('[data-pate-open]');
  if (!o) return false;
  const id = o.dataset.pateOpen;
  pateOpen = pateOpen === id ? null : id;
  pateName = '';
  redraw();
  return true;
}

/** Namensfeld: Argumente des Knopfes direkt nachführen (kein Neuzeichnen, Fokus bleibt). */
export function pateInput(e) {
  const inp = e.target.closest('[data-pate-name]');
  if (!inp) return;
  pateName = inp.value.replace(/\s+/g, ' ').trimStart();
  const ok = !pateName.trim() || PATE_RE.test(pateName.trim());
  const form = inp.closest('.pate-form');
  const go = form?.querySelector('[data-act="pate"]');
  if (go) { go.dataset.args = `#${pateOpen}${pateName.trim() && ok ? ' ' + pateName.trim() : ''}`; go.disabled = !ok; }
  const hint = form?.querySelector('[data-pate-hint]');
  if (hint) hint.hidden = ok;
}

// ---------- Kacheln ----------
// Tiere: Gebundene immer einzeln, die übrigen bei vielen Tieren nach Art gruppiert
const openKinds = new Set();
const genderSym = (g) => (/^(w|f)/i.test(g || '') ? '♀' : /^m/i.test(g || '') ? '♂' : '');

function animalChips(a) {
  const conds = (Array.isArray(a.conditions) ? a.conditions : []).map((c) => (typeof c === 'string' ? { label: c } : c)).filter((c) => c && c.label);
  conds.sort((x, y) => (y.bleeding ? 1 : 0) - (x.bleeding ? 1 : 0) || (y.bad ? 1 : 0) - (x.bad ? 1 : 0));
  const shown = conds.slice(0, 4);
  let out = shown.map((c) => `<span class="an-chip${c.bleeding ? ' bleed' : c.bad ? ' bad' : ''}" title="${esc(c.part ? `${c.label} · ${c.part}` : c.label)}">${c.bleeding ? '🩸 ' : ''}${esc(c.label)}</span>`).join('');
  if (conds.length > shown.length) out += `<span class="an-chip">+${conds.length - shown.length}</span>`;
  if (a.bleeding && !conds.some((c) => c.bleeding)) out = '<span class="an-chip bleed">🩸 blutet</span>' + out;
  return out ? `<div class="an-chips">${out}</div>` : '';
}

// Kleine Balkenzeile in der Tierkachel: Name · Balken (Farbe nach Zustand) · Prozent
const anBar = (label, pct, tn) => `<div class="an-bar"><span>${esc(label)}</span>${bar(clamp(pct), tn, label)}<span class="an-pct">${Math.round(clamp(pct))} %</span></div>`;

function animalRow(a) {
  const name = a.name ? esc(a.name) : esc(a.kind);
  const age = a.age != null ? `${fmt(Math.round(Number(a.age) * 10) / 10)} J.` : '';
  const meta = [a.name ? a.kind : '', genderSym(a.gender), age].filter(Boolean).join(' · ');
  const needs = (Array.isArray(a.needs) ? a.needs : []).filter((n) => n && n.label && n.pct != null);
  const bars = anBar('Gesundheit', a.healthPct)
    + needs.map((n) => anBar(n.label, n.pct)).join('')
    + (Number(a.pain) > 0 ? anBar('Schmerz', a.pain, Number(a.pain) >= 30 ? 'low' : 'mid') : '');
  return `<div class="an an-row${a.bond ? ' bonded' : ''}">
    <div class="an-head"><div class="an-pic">${animalPic(a)}</div>
      <div class="an-title"><b class="an-name">${name}</b><span class="small muted">${esc(meta)}</span></div></div>
    <div class="an-bars">${bars}</div>
    ${animalChips(a)}
    ${a.bond ? `<div class="an-bond"><span class="heart" aria-hidden="true">♥</span> gebunden an ${pawnLink(a.bond, a.bondId)}</div>` : ''}
    ${a.master ? `<div class="small muted">Meister: ${pawnLink(a.master, a.masterId)}</div>` : ''}
    ${sponsorHtml(a)}
  </div>`;
}

export function animalsHtml(list) {
  if (!Array.isArray(list)) return '';
  curAnimals = list;
  if (!list.length) return '<p class="muted small" style="margin:0">Keine Tiere in der Kolonie.</p>';
  const bonded = list.filter((a) => a.bond);
  const rest = list.filter((a) => !a.bond);
  let out = bonded.map(animalRow).join('');
  if (list.length <= 8) return out + rest.map(animalRow).join('');
  const groups = new Map();
  rest.forEach((a) => { if (!groups.has(a.kind)) groups.set(a.kind, []); groups.get(a.kind).push(a); });
  for (const [kind, arr] of [...groups].sort((x, y) => x[0].localeCompare(y[0], 'de'))) {
    if (arr.length === 1) { out += animalRow(arr[0]); continue; }
    const open = openKinds.has(kind);
    const worst = Math.min(...arr.map((a) => Number(a.healthPct) || 0));
    const hurt = arr.filter((a) => Number(a.pain) > 0 || (Array.isArray(a.conditions) && a.conditions.some((c) => c?.bad || c?.bleeding))).length;
    // Gruppe: schlechtester Wert je Bedürfnis (Hunger usw.), damit man Probleme ohne Aufklappen sieht
    const needMin = new Map();
    arr.forEach((x) => (Array.isArray(x.needs) ? x.needs : []).forEach((n) => { if (n?.label && n.pct != null) needMin.set(n.label, Math.min(needMin.get(n.label) ?? 100, Number(n.pct))); }));
    out += `<button type="button" class="an an-group an-row" data-kind="${esc(kind)}" aria-expanded="${open}">
      <div class="an-head"><div class="an-pic">${animalPic(arr[0])}</div>
        <div class="an-title"><b class="an-name">${esc(kind)} ×${arr.length}</b><span class="small muted">${open ? '▾ zuklappen' : '▸ alle zeigen'}</span></div></div>
      <div class="an-bars">${anBar('Gesundheit', worst)}${[...needMin].map(([l, v]) => anBar(l, v)).join('')}</div>
      <div class="small muted">schwächste Werte der Gruppe${hurt ? ` · ${hurt} verletzt/krank` : ''}</div></button>`;
    if (open) out += `<div class="an-sub">${arr.map(animalRow).join('')}</div>`;
  }
  return out;
}

/** Klick im Tier-Bereich (Pate werden, Gruppe auf-/zuklappen). true = behandelt. */
export function animalsClick(e, redraw) {
  if (pateClick(e, redraw)) return true;
  const g = e.target.closest('[data-kind]');
  if (!g) return false;
  const k = g.dataset.kind;
  if (openKinds.has(k)) openKinds.delete(k); else openKinds.add(k);
  redraw();
  return true;
}
