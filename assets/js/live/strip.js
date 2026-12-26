// Live-Leiste ganz oben: Kolonie, Tag/Wetter/Zustände, Verbinden bzw. Münzstand; dazu die Kolonisten-Porträts unter den Reitern.
import { morph } from '../core/dom.js';
import * as live from './api.js';
import { esc, clamp, tone, STATE_BADGE } from './ui.js';
import { isBadPortrait } from './images.js';
import { coinsHtml, rateHtml, updateCoins, updateRate } from './coins.js';
import { noteColony } from './xref.js';
import { game } from './game-info.js';
import { stripChipsHtml } from './game/conditions.js';
import { state as bingoState } from './bingo/game.js';

let strip = null, pawnNav = null;
let stripName = null;
let barGame = null, barPawns = null, barPolling = false;

const MOOD_TONE = (p) => (p.state === 'downed' || p.state === 'mental' ? 'low' : tone(p.moodPct ?? p.healthPct ?? 100));

function pawnBarHtml(list) {
  if (!list?.length) return '';
  const me = live.getMe()?.user;
  return list.map((p) => {
    const mine = p.user && p.user === me;
    const mood = p.moodPct == null ? null : Math.round(p.moodPct);
    const ini = esc((p.name || '?').charAt(0).toUpperCase());
    const img = p.portrait && !isBadPortrait(live.portraitUrl(p.id || p.user, p.portrait))
      ? `<img src="${esc(live.portraitUrl(p.id || p.user, p.portrait))}" alt="" width="40" height="40" data-portrait data-initial="${ini}" class="portrait">`
      : `<div class="portrait ph" aria-hidden="true">${ini}</div>`;
    const st = p.state && p.state !== 'ok' ? `<i class="lp-state ${STATE_BADGE[p.state] || 'neutral'}" title="${esc(p.stateLabel || '')}"></i>` : '';
    return `<a data-key="${esc(p.id || p.user)}" class="lp${mine ? ' mine' : ''}${p.user ? ' viewer' : ''}" href="#/kolonie/${encodeURIComponent(p.id || p.user)}"
        title="${esc(p.name)}${p.user ? ' (@' + esc(p.displayName || p.user) + ')' : ''} – ${esc(p.stateLabel || '')}${mood != null ? ' · Stimmung ' + mood + ' %' : ''}">
      <span class="lp-pic">${img}${st}</span>
      <span class="lp-mood ${MOOD_TONE(p)}"><i style="width:${clamp(mood ?? 0)}%"></i></span>
      <span class="lp-name">${esc(p.name)}</span>
    </a>`;
  }).join('');
}

/** Eigener Bingo-Stand; nur für Leute, die mitspielen. */
const bingoChip = () => { const s = bingoState(); return s ? `<a class="lg-chip bg-chip" href="#/bingo" title="Dein Bingo">▦ ${s.done.length}/${s.card.length}</a>` : ''; };

function fillBar() {
  const g = strip?.querySelector('#live-game-slot');
  if (g) morph(g, bingoChip() + stripChipsHtml(barGame));
  if (pawnNav) { morph(pawnNav, pawnBarHtml(barPawns)); pawnNav.hidden = !barPawns?.length; }
}

function startBarPolling() {
  if (barPolling || !live.isLive()) return;
  barPolling = true;
  const alive = () => { const ok = live.isLive(); if (!ok) barPolling = false; return ok; };
  live.poll({ path: '/api/game', every: 5000, alive, onResult: (r) => { if (r.status === 200 && !r.unchanged) { barGame = r.data; game.giftPrice = Number(r.data?.giftPrice) || 0; fillBar(); } } });
  live.poll({ path: '/api/colony', every: 2000, alive, onResult: (r) => { if (r.status === 200 && !r.unchanged) { barPawns = r.data?.pawns || []; noteColony(barPawns); fillBar(); } } });
}

function renderStrip() {
  if (!strip) return;
  if (!live.isLive()) { strip.hidden = true; strip.innerHTML = ''; stripName = null; barPolling = false; barGame = null; barPawns = null; fillBar(); return; }
  const st = live.getStatus();
  const me = live.getMe();
  stripName = me?.displayName || null;
  let right;
  if (!live.isLinked()) right = '<button type="button" class="btn live-connect" data-live="connect">Verbinden</button>';
  else if (!me) right = '<span class="small muted">Verbunden …</span>';
  else right = `<a class="live-me" href="#/ich" title="Zu deiner Seite"><span class="live-name">${esc(me.displayName || me.user)}</span>${coinsHtml(me.coins)}${rateHtml(me)}</a>`;
  strip.hidden = false;
  strip.innerHTML = `<div class="wrap live-in">
    <span class="live-badge" title="Der Stream läuft – die Seite ist mit dem Spiel verbunden"><i aria-hidden="true"></i>LIVE</span>
    ${st?.colony ? `<span class="live-colony">${esc(st.colony)}</span>` : ''}
    <span id="live-game-slot" class="live-game-slot"></span>
    <span class="live-sp"></span>${right}</div>`;
  fillBar();
  startBarPolling();
}

export function initStrip() {
  strip = document.createElement('div');
  strip.className = 'live-strip';
  strip.hidden = true;
  // Die Leiste scrollt mit der Seite weg; nur die Reiterzeile klebt (Handy: wenig Platz)
  pawnNav = document.createElement('nav');   // nur auf „Ich“ und bei einem Kolonisten sichtbar (body.show-pawns)
  pawnNav.id = 'live-pawns'; pawnNav.className = 'live-pawns wrap'; pawnNav.hidden = true; pawnNav.setAttribute('aria-label', 'Kolonisten');
  const bar = document.querySelector('.tabs-bar');
  bar.before(strip); bar.after(pawnNav);
  live.on('change', renderStrip);
  window.addEventListener('ys-bingo', fillBar);
  live.on('me', (e) => {
    if ((e.detail?.displayName || null) !== stripName && live.isLinked()) renderStrip();
    updateCoins(e.detail?.coins);
    updateRate(e.detail);
    fillBar(); // eigenen Kolonisten hervorheben
  });
}
