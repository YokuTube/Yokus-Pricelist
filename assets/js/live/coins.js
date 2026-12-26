// Münzstand mit Animation und Verdienst pro Minute (Leiste und „Ich“).
import { fmt } from '../core/html.js';
import { reduceMotion } from '../core/dom.js';
import { esc } from './ui.js';

export const coinsHtml = (v) =>
  `<span class="coins-box"><span class="coin-ico" aria-hidden="true">🪙</span><b data-live-coins data-v="${Number(v) || 0}">${fmt(v)}</b></span>`;

function animateNumber(el, from, to) {
  el.dataset.v = to;
  const token = (el._anim = {});
  const box = el.parentElement;
  if (reduceMotion()) el.textContent = fmt(to);
  else {
    const t0 = performance.now();
    const step = (t) => {
      if (el._anim !== token) return;
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if (!box) return;
  const b = document.createElement('span');
  const up = to > from;
  b.className = 'coin-delta ' + (up ? 'up' : 'down');
  b.textContent = (up ? '+' : '−') + fmt(Math.abs(to - from));
  box.appendChild(b);
  box.classList.remove('flash-up', 'flash-down');
  void box.offsetWidth;
  box.classList.add(up ? 'flash-up' : 'flash-down');
  setTimeout(() => { b.remove(); box.classList.remove('flash-up', 'flash-down'); }, 1600);
}

export function updateCoins(value) {
  const to = Number(value) || 0;
  document.querySelectorAll('[data-live-coins]').forEach((el) => {
    const from = Number(el.dataset.v);
    if (Number.isNaN(from)) { el.dataset.v = to; el.textContent = fmt(to); return; }
    if (from !== to) animateNumber(el, from, to);
  });
}

// Münzen pro Minute (RICS zahlt alle 2 Min. an aktive Zuschauer). Wird bei jedem /api/me aktualisiert.
function rateText(me) {
  const r = Number(me?.coinsPerMinute) || 0;
  if (!r) return '';
  const n = r.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return me.earning ? `+${n}/Min` : `+0/Min`;
}
export function rateTitle(me) {
  if (!me || !Number(me.coinsPerMinute)) return '';
  const n = Number(me.coinsPerMinute).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  return me.earning
    ? `Du verdienst gerade ${n} Münzen pro Minute (Auszahlung alle 2 Minuten). Noch ${me.activeMinutesLeft} Min. aktiv ohne neue Chat-Nachricht.`
    : `Gerade keine Münzen: Schreib etwas in den Twitch-Chat, dann verdienst du wieder ${n} pro Minute.`;
}
/** Kurzfassung für „Ich“ – Münzstand und Rate stehen schon in der Leiste. */
export const activeText = (me) => (!Number(me?.coinsPerMinute) ? '' : me.earning ? `Münzen laufen noch ${fmt(me.activeMinutesLeft)} Min.` : 'Gerade keine Münzen – schreib etwas in den Chat');
export const rateHtml = (me) => `<span class="coin-rate${me?.earning ? '' : ' idle'}" data-live-rate title="${esc(rateTitle(me))}">${esc(rateText(me))}</span>`;
export function updateRate(me) {
  document.querySelectorAll('[data-live-rate]').forEach((el) => {
    el.textContent = rateText(me);
    el.title = rateTitle(me);
    el.classList.toggle('idle', !me?.earning);
  });
}
