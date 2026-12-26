// Eingehende Duell-Herausforderung als Streifen unten (kein Vollbild-Fenster, nichts wird abgedunkelt).
import { toast } from '../core/dom.js';
import * as live from './api.js';
import { esc } from './ui.js';

let duelStrip = null, duelKey = null, duelDismissed = null, duelTimer = null;

function closeDuel() {
  clearInterval(duelTimer); duelTimer = null;
  duelStrip?.remove(); duelStrip = null;
}

function answerDuel(v) {
  duelDismissed = duelKey;
  closeDuel();
  live.act('duel', v)
    .then((msgs) => toast(msgs.length ? msgs.join(' · ') : (v === 'ja' ? 'Angenommen – der Kampf kommt.' : 'Abgelehnt.'), 6000))
    .catch((e) => toast(e.message, 5000));
}

function handleDuel() {
  const inc = live.isLive() && live.isAllowed('duel') ? (live.getMe()?.pawn?.duelIncoming || null) : null;
  if (!inc) { duelDismissed = null; duelKey = null; closeDuel(); return; }
  const key = `${inc.from}|${inc.fromUser || ''}`;
  if (duelStrip?.isConnected && duelKey === key) return;   // läuft schon
  if (duelDismissed === key) return;                        // schon weggeklickt
  closeDuel();
  duelKey = key;
  const total = Math.max(1, Math.round(Number(inc.secondsLeft) || 0));
  const t0 = Date.now();
  const el = document.createElement('div');
  el.className = 'duel-strip';
  el.setAttribute('role', 'alert');
  el.innerHTML = `<span class="ds-ico" aria-hidden="true">⚔</span>
    <span class="ds-text"><span class="ds-line"><b>${esc(inc.from)}</b> fordert dich heraus!</span><span class="ds-time"><i aria-hidden="true">⏱</i> <b id="duel-left">${total}</b> s</span></span>
    <button type="button" class="ds-btn yes" data-duel="ja"><span aria-hidden="true">✓</span> Annehmen</button>
    <button type="button" class="ds-btn no" data-duel="nein"><span aria-hidden="true">✕</span> Ablehnen</button>
    <span class="ds-bar" aria-hidden="true"><i id="duel-bar"></i></span>`;
  document.body.appendChild(el);
  duelStrip = el;
  el.querySelectorAll('[data-duel]').forEach((b) => b.addEventListener('click', () => answerDuel(b.dataset.duel)));
  const out = el.querySelector('#duel-left'), barEl = el.querySelector('#duel-bar');
  const tick = () => {
    const left = Math.max(0, total - Math.round((Date.now() - t0) / 1000));
    if (out) out.textContent = left;
    if (barEl) barEl.style.width = (left / total * 100) + '%';
    if (left <= 0) { duelDismissed = duelKey; closeDuel(); }   // Zeit um: gilt als abgelehnt, Streifen verschwindet
  };
  tick();
  duelTimer = setInterval(tick, 500);
}

export function initDuelStrip() {
  live.on('me', handleDuel);
  live.on('change', handleDuel);
}
