// Bereich „Ziele“: Wünsche, Eigenheiten (mit Angeboten beim eigenen Kolonisten), Lebensziele.
import { fmt } from '../../core/html.js';
import * as live from '../api.js';
import { esc, clamp, barRow, section } from '../ui.js';
import { actBtn, isMine } from '../actions.js';
import { ui } from './state.js';

function ringHtml(pct, label = '') {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = 15.5, c = 2 * Math.PI * r;
  return `<span class="ring" role="img" aria-label="${esc(label || `${Math.round(p)} Prozent`)}" title="${Math.round(p)} %">
    <svg viewBox="0 0 36 36" width="40" height="40" aria-hidden="true"><circle cx="18" cy="18" r="${r}" class="ring-bg"/><circle cx="18" cy="18" r="${r}" class="ring-fg" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 18 18)"/></svg><b>${Math.round(p)}</b></span>`;
}

// ---------- Eigenheiten (Quirks): Farbe nach Wirkung ----------
function quirkTone(q) {
  const t = `${q?.label || ''} ${q?.desc || ''}`;
  const bad = /nachteil|schlecht|weniger|verringert|verlangsamt|langsam|abneigung|hasst|[−-]\s?\d|mindert|schwäche|anfällig|gereizt|aggressiv|furcht|angst/i.test(t);
  const good = /vorteil|besser|mehr\b|schneller|bonus|stärker|\+\s?\d|erhöht|gewinn|zufrieden|robust|immun|geschickt/i.test(t);
  return bad && !good ? 'bad' : good && !bad ? 'good' : bad && good ? 'mixed' : 'neutral';
}

// ---------- Angebote für Eigenheiten: eigene leichte Abfrage von /api/game, solange „Ziele“ offen ist ----------
let quirkOffers = null, offersLoaded = false;

function setOffers(g, repaint) {
  const next = Array.isArray(g?.quirkOffers) ? g.quirkOffers : null;
  const changed = !offersLoaded || JSON.stringify(next) !== JSON.stringify(quirkOffers);
  quirkOffers = next; offersLoaded = true;
  if (changed) repaint();
}

function refreshOffers({ repaint }) {
  live.getJson('/api/game').then((r) => { if (r.status === 200 && r.data) setOffers(r.data, repaint); }).catch(() => {});
}

function start({ host, pawn, repaint, isOpen }) {
  if (host._goalsPoll || !isMine(pawn)) return;
  host._goalsPoll = true;
  live.poll({
    path: '/api/game', every: 5000,
    alive: () => {
      const ok = isOpen('goals') && isMine(host._pawn);
      if (!ok) host._goalsPoll = false;
      return ok;
    },
    onResult: (r) => { if (r.status === 200 && r.data) setOffers(r.data, repaint); },
  });
}
const RARITY = { common: 'Gewöhnlich', uncommon: 'Ungewöhnlich', rare: 'Selten', legendary: 'Legendär' };

function offersHtml(p) {
  const pts = Number(p.wants?.rewardPoints) || 0;
  const list = quirkOffers.map((o, i) => {
    const r = RARITY[o.rarity] ? o.rarity : 'common';
    const key = 'q:' + o.label;
    const open = ui.open === key;
    const take = pts > 0 && live.isAllowed('quirks') ? actBtn('quirks', `nehmen ${i + 1}`, 'Nehmen', { confirm: true, title: 'Diese Eigenheit nehmen' }) : '';
    return `<li class="offer"><div class="offer-row">
        <button type="button" class="offer-main" data-trait="${esc(key)}" aria-expanded="${open}"><i class="rdot r-${r}" role="img" aria-label="${esc(RARITY[r])}" title="${esc(RARITY[r])}"></i><span>${esc(o.label)}</span></button>${take}</div>
        ${open ? `<p class="trait-desc"><span class="muted">${esc(RARITY[r])}.</span> ${esc(o.desc || '')}</p>` : ''}</li>`;
  }).join('');
  return `<div class="qpts"><span>Belohnungspunkte</span> <b>${fmt(pts)}</b></div>
    ${list ? `<ul class="goal-list offers">${list}</ul><p class="small muted trait-hint">Tippe auf ein Angebot für die Beschreibung.</p>` : '<p class="muted small" style="margin:8px 0 0">Gerade keine Angebote.</p>'}`;
}

function html(p) {
  const mine = isMine(p);
  let out = '';
  if (p.wants) {
    const w = p.wants;
    const pct = w.needed > 0 ? (w.points / w.needed) * 100 : 0;
    const canWant = mine && live.isAllowed('wants');
    out += section('Wünsche', `${barRow('Punkte', pct, `${fmt(w.points)} / ${fmt(w.needed)}`, 'acc', 'wide')}
      ${(w.list || []).length ? `<ul class="goal-list want-list">${w.list.map((x, i) => { const wk = 'w:' + x.label, wopen = ui.open === wk; return `<li class="want"><button type="button" class="want-main" data-trait="${esc(wk)}" aria-expanded="${wopen}" title="${esc(x.desc || x.label)}">${x.pct != null ? ringHtml(x.pct, `Fortschritt ${Math.round(x.pct)} Prozent`) : '<span class="want-dot" aria-hidden="true">🎯</span>'}<span class="want-title">${esc(x.label)}</span><span class="want-reward" title="Belohnung: ${esc(fmt(x.reward))} Punkte"><i aria-hidden="true">🪙</i>+${esc(fmt(x.reward))}</span></button>
        ${wopen && x.desc ? `<p class="trait-desc want-desc">${esc(x.desc)}</p>` : ''}
        <span class="goal-side">${canWant && x.rerollable ? actBtn('wants', `reroll ${i + 1}`, w.rerollCost ? `↻ Tauschen · ${fmt(w.rerollCost)} 🪙` : '↻ Tauschen', { confirm: true, armedLabel: w.rerollCost ? `${fmt(w.rerollCost)} Münzen – sicher?` : 'Sicher?', title: w.rerollCost ? `Diesen Wunsch für ${fmt(w.rerollCost)} Münzen gegen einen neuen tauschen` : 'Diesen Wunsch gegen einen neuen tauschen' }) : ''}</span></li>`; }).join('')}</ul>` : '<p class="muted small" style="margin:8px 0 0">Gerade keine offenen Wünsche.</p>'}`);
  }
  const showOffers = mine && offersLoaded && quirkOffers != null;
  if (p.quirks || showOffers) {
    const have = p.quirks
      ? (p.quirks.length ? `<ul class="goal-list quirk-list">${p.quirks.map((x) => { const qk = 'qk:' + x.label, qo = ui.open === qk; return `<li class="quirk qt-${quirkTone(x)}"><button type="button" class="quirk-main" data-trait="${esc(qk)}" aria-expanded="${qo}" title="${esc(x.desc || x.label)}"><i class="quirk-dot" aria-hidden="true"></i><b>${esc(x.label)}</b></button>${qo && x.desc ? `<p class="trait-desc">${esc(x.desc)}</p>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted small" style="margin:0">Keine.</p>')
      : '';
    out += section('Eigenheiten (Quirks)', have + (showOffers ? `<h5 class="sub-h">Angebote</h5>${offersHtml(p)}` : ''));
  }
  if (p.aspirations) {
    const a = p.aspirations;
    const canAsp = mine && live.isAllowed('aspirations');
    out += section('Lebensziele', `${barRow('Fortschritt', a.pct, `${Math.round(clamp(a.pct))} %`, 'acc', 'wide')}
      ${(a.list || []).length ? `<ul class="goal-list">${a.list.map((x, i) => `<li class="${x.done ? 'done' : ''}"><div>${x.done ? '✓' : '○'} ${esc(x.label)}</div>
        ${!x.done && canAsp ? `<span class="goal-side">${actBtn('aspirations', `reroll ${i + 1}`, a.rerollCost ? `↻ Tauschen · ${fmt(a.rerollCost)} 🪙` : '↻ Tauschen', { confirm: true, armedLabel: a.rerollCost ? `${fmt(a.rerollCost)} Münzen – sicher?` : 'Teuer – sicher?', title: a.rerollCost ? `Lebensziel für ${fmt(a.rerollCost)} Münzen tauschen` : 'Lebensziel tauschen (kostet viel)' })}</span>` : ''}</li>`).join('')}</ul>` : ''}`);
  }
  return out || '<div class="empty">Keine Ziele.</div>';
}

export const panel = {
  id: 'goals', label: 'Ziele', ico: '🎯', visible: (p) => p.wants != null || p.quirks != null || p.aspirations != null, html, start,
  afterAct: (cmd, ok, ctx) => { if (cmd === 'quirks') refreshOffers(ctx); },
};
