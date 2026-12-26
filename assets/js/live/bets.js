// Wetteinsätze: Karte „Duell läuft“, Mini-Duellzeile und Spielautomat – samt Einsatzwahl (feste Beträge + eigenes Feld).
import { fmt } from '../core/html.js';
import { clock } from '../ui/symbols.js';
import * as live from './api.js';
import { esc, barRow } from './ui.js';
import { portraitHtml } from './images.js';
import { xrefHtml } from './xref.js';
import { actBtn } from './actions.js';

// ---------- Duell-Wetten ----------
let betAmount = 0;
let duelStamp = { secs: 0, at: 0 };        // Restzeit der Wetten beim letzten Abruf (lokal weitergezählt)
let duelTicker = null;
const BET_STEPS = [50, 100, 250];
const duelLeft = () => Math.max(0, Math.round(duelStamp.secs - (Date.now() - duelStamp.at) / 1000));

export function noteDuel(g) {
  const d = g?.duel;
  if (d && d.betOpen) duelStamp = { secs: Number(d.betSecondsLeft) || 0, at: Date.now() };
}

function ensureDuelTicker() {
  if (duelTicker) return;
  duelTicker = setInterval(() => {
    const els = document.querySelectorAll('[data-duel-left]');
    if (!els.length) return;
    const t = `⏱ Wetten noch ${duelLeft()} s (Spielzeit)`;
    els.forEach((el) => { if (el.textContent !== t) el.textContent = t; });
  }, 1000);
}

function betAmounts(d) {
  const lo = Math.max(1, Number(d.minBet) || 1), hi = Math.max(lo, Number(d.maxBet) || lo);
  return [...new Set([lo, ...BET_STEPS, hi])].filter((v) => v >= lo && v <= hi).sort((a, b) => a - b);
}

function duelSide(s, cls) {
  return `<div class="duel-side ${cls}">
    ${portraitHtml({ name: s.name, id: s.id || s.user, portrait: 1 }, 'duel-portrait')}
    <b class="duel-name">${(s.id || s.user) ? xrefHtml(s.name, s.id || s.user) : esc(s.name)}</b>
    ${s.user ? `<span class="small muted duel-user">@${esc(s.user)}</span>` : '<span class="small muted duel-user">&nbsp;</span>'}
    ${s.healthPct == null ? barRow('Gesundheit', 0, '?', 'neutral', 'mini') : barRow('Gesundheit', s.healthPct, null, null, 'mini')}
  </div>`;
}

export function duelCardHtml(g) {
  const d = g?.duel;
  if (!d || !d.a || !d.b) return '';
  ensureDuelTicker();
  const me = live.getMe();
  const fighting = !!me?.pawn && [d.a, d.b].some((s) => (s.id && s.id === me.pawn.id) || (s.user && s.user === me.user));
  const ba = Number(d.a.bets) || 0, bb = Number(d.b.bets) || 0, total = ba + bb;
  const pa = total > 0 ? (ba / total) * 100 : 50;
  const pot = d.pot != null ? Number(d.pot) : total;
  const hidden = d.a.healthPct == null || d.b.healthPct == null;
  let ctl = '';
  if (!d.betOpen) ctl = '<p class="small muted duel-note">Die Wetten sind geschlossen – der Kampf läuft.</p>';
  else if (live.isAllowed('wette')) {
    if (!live.isLinked()) ctl = `<p class="small muted duel-note">Verbinde dich oben, um per Knopf zu wetten – oder schreib <code>${esc(live.prefix())}wette Name Betrag</code> in den Chat.</p>`;
    else if (fighting) ctl = '<p class="small muted duel-note">Du kämpfst selbst mit – wetten darfst du nicht.</p>';
    else {
      const list = betAmounts(d);
      const lo = list[0], hi = list[list.length - 1];
      if (!(betAmount >= lo && betAmount <= hi)) betAmount = lo;
      const amts = list.map((v) => `<button type="button" class="chip-btn bet-amt" data-bet="${v}" aria-pressed="${v === betAmount}">${fmt(v)} 🪙</button>`).join('') + betInputHtml(lo, hi, betAmount);
      const bet = (s, cls) => actBtn('wette', `${s.user ? '@' + s.user : s.name} ${betAmount}`, `Auf ${s.name} wetten`,
        { confirm: true, armedLabel: `${fmt(betAmount)} 🪙 – sicher?`, cls: `duel-bet ${cls}`, title: `${fmt(betAmount)} Münzen auf ${s.name} setzen` });
      ctl = `<div class="duel-amts" role="group" aria-label="Einsatz">${amts}</div>
        <div class="duel-btns">${bet(d.a, 'a')}${bet(d.b, 'b')}</div>`;
    }
  }
  return `<section class="card duel-card" aria-label="Duell läuft">
    <div class="duel-head"><b class="duel-title">⚔ Duell läuft</b>${d.betOpen ? `<span class="duel-count" data-duel-left>⏱ Wetten noch ${duelLeft()} s (Spielzeit)</span>` : '<span class="badge neutral">Wetten zu</span>'}</div>
    <div class="duel-vs">${duelSide(d.a, 'a')}<span class="duel-x" aria-hidden="true">VS</span>${duelSide(d.b, 'b')}</div>
    <div class="duel-bets" role="img" aria-label="Wetten: ${fmt(ba)} gegen ${fmt(bb)} Münzen"><i class="a" style="width:${pa.toFixed(1)}%"></i><i class="b" style="width:${(100 - pa).toFixed(1)}%"></i></div>
    <div class="duel-sums"><span class="a">${fmt(ba)} 🪙</span><span class="pot">Topf ${fmt(pot)} 🪙</span><span class="b">${fmt(bb)} 🪙</span></div>
    ${hidden ? '<p class="small muted duel-note">Die Gesundheit der Kämpfer ist verdeckt bis Wettschluss.</p>' : ''}
    ${ctl}
  </section>`;
}

/** Schmale Duell-Leiste (statt der ganzen Karte): Mini-Porträts, führt zur Duell-Karte unter Kolonie. */
export function duelStripHtml(g) {
  const d = g?.duel;
  if (!d || !d.a || !d.b) return '';
  const side = (s, cls) => `<span class="dm-side ${cls}">${portraitHtml({ name: s.name, id: s.id || s.user, portrait: 1 }, 'dm-pic')}<b class="dm-name">${esc(s.name)}</b></span>`;
  return `<a class="duel-mini" href="#/kolonie" aria-label="Duell läuft – zur Duell-Karte"><span class="dm-ico" aria-hidden="true">⚔</span>
    ${side(d.a, 'a')}<span class="dm-vs" aria-hidden="true">VS</span>${side(d.b, 'b')}
    <span class="dm-go">${d.betOpen ? 'Wetten offen' : 'Wetten zu'} <span aria-hidden="true">→</span></span></a>`;
}

// ---------- Spielautomat (RICS Extras !slots): nur, wenn im Spiel einer mit Strom steht (GameInfo.slots) ----------
let slotBet = 0;

export function slotsCardHtml(g) {
  const raw = g?.slots;
  if (!raw || !live.isAllowed('slots')) return '';
  const sl = { minBet: Math.round(Number(raw.minBet)), maxBet: Math.round(Number(raw.maxBet)), cooldownHours: Number(raw.cooldownHours) || 0 };
  if (!(sl.minBet >= 1) || !(sl.maxBet >= sl.minBet)) return '';   // ohne gültige Einsätze keinen Knopf zeigen
  const amounts = [...new Set([sl.minBet, 25, 50, 100, sl.maxBet].filter((v) => v >= sl.minBet && v <= sl.maxBet))].sort((a, b) => a - b);
  if (!(slotBet >= sl.minBet && slotBet <= sl.maxBet)) slotBet = amounts[0];
  let ctl;
  if (!live.isLinked()) ctl = `<p class="small muted" style="margin:0">Verbinde dich oben, um per Knopf zu spielen – oder schreib <code>${esc(live.prefix())}slots Einsatz</code> in den Chat.</p>`;
  else {
    const chips = amounts.map((v) => `<button type="button" class="chip-btn" data-slotbet="${v}" aria-pressed="${v === slotBet}">${fmt(v)} 🪙</button>`).join('') + betInputHtml(sl.minBet, sl.maxBet, slotBet);
    ctl = `<div class="duel-amts" role="group" aria-label="Einsatz">${chips}</div>
      ${actBtn('slots', String(slotBet), `🎰 Drehen · ${fmt(slotBet)} 🪙`, { confirm: true, armedLabel: `${fmt(slotBet)} 🪙 – los?`, cls: 'slot-go', title: `Für ${fmt(slotBet)} Münzen drehen` })}`;
  }
  return `<section class="card slot-card" aria-label="Spielautomat">
    <img class="slot-img" src="assets/img/slot-machine.png" alt="" width="96" height="96">
    <div class="slot-body"><div class="slot-head"><b>Spielautomat</b><span class="small muted">${clock(`${fmt(sl.cooldownHours)} h`, 'Pause zwischen zwei Drehs (Spielstunden)')}</span></div>
      <p class="small muted" style="margin:0">Drei Walzen – meistens verlierst du, manchmal gewinnst du richtig.</p>
      ${ctl}</div>
  </section>`;
}

export function slotPick(e, redraw) {
  const b = e.target.closest('[data-slotbet]');
  if (!b) return false;
  slotBet = Number(b.dataset.slotbet) || 0;
  const inp = b.closest('.slot-card')?.querySelector('.bet-input');
  if (inp) inp.value = slotBet;
  redraw();
  return true;
}

// Eigener Einsatz: Zahlenfeld neben den festen Beträgen. Beim Tippen wird nur der Wert gemerkt (kein Neuzeichnen, Fokus bleibt);
// erst bei „change“ (Verlassen/Enter) wird auf min..max begrenzt und neu gezeichnet. Das Feld selbst wird von morph weiterverwendet.
function betInputHtml(lo, hi, val) {
  return `<label class="bet-own"><span class="small muted">Eigener Einsatz</span><input type="number" class="bet-input" data-betinput min="${lo}" max="${hi}" step="1" inputmode="numeric" pattern="[0-9]*" value="${val}" aria-label="Eigener Einsatz in Münzen (${fmt(lo)} bis ${fmt(hi)})"><span aria-hidden="true">🪙</span></label>`;
}

/** Eingabe im Einsatzfeld; kind = 'slot' | 'duel'. */
export function betInput(e, kind, redraw) {
  const el = e.target.closest?.('[data-betinput]');
  if (!el) return false;
  const lo = Number(el.min) || 1, hi = Number(el.max) || lo;
  const v = Math.round(Number(el.value));
  const set = (n) => { if (kind === 'slot') slotBet = n; else betAmount = n; };
  if (e.type === 'input') { if (Number.isFinite(v) && el.value !== '') set(Math.max(lo, Math.min(hi, v))); return true; }
  if (e.type === 'change') {
    const n = Number.isFinite(v) && el.value !== '' ? Math.max(lo, Math.min(hi, v)) : (kind === 'slot' ? slotBet : betAmount);
    set(n); el.value = n; redraw();
  }
  return true;
}
export function betKey(e) {
  if (e.key === 'Enter' && e.target.closest?.('[data-betinput]')) { e.preventDefault(); e.target.blur(); }
}

/** Klick auf einen Einsatz-Knopf; true = behandelt. */
export function betPick(e, redraw) {
  const b = e.target.closest('[data-bet]');
  if (!b) return false;
  betAmount = Number(b.dataset.bet) || 0;
  const inp = b.closest('.duel-card')?.querySelector('.bet-input');
  if (inp) inp.value = betAmount;
  redraw();
  return true;
}
