// Aktions-Knöpfe am eigenen/fremden Kolonisten: Antippen löst den Befehl aus (live.act), bei confirm erst „Sicher?“.
import { fmt } from '../core/html.js';
import { toast } from '../core/dom.js';
import * as live from './api.js';
import { esc } from './ui.js';

export const isMine = (p) => !!p?.user && live.isLinked() && p.user === live.getMe()?.user;
let armedKey = null, armedTimer = null, busyKey = null, armedAt = 0;   // Bestätigung per zweitem Tippen / laufende Aktion

/** Kleiner Knopf; bei confirm erst „Sicher?“, dann beim zweiten Tippen ausführen. Der Zustand kommt aus dem HTML (übersteht morph). */
export function actBtn(cmd, args, label, { confirm = false, title = '', cls = '', armedLabel = 'Sicher?' } = {}) {
  const key = cmd + ' ' + args;
  const busy = busyKey === key, armed = armedKey === key;
  return `<button type="button" class="act-btn ${cls}${armed ? ' armed' : ''}" data-act="${esc(cmd)}" data-args="${esc(args)}"${confirm ? ' data-confirm="1"' : ''}${busy ? ' disabled' : ''} title="${esc(armed ? 'Zum Bestätigen noch einmal antippen' : title)}">${busy ? '…' : esc(armed ? armedLabel : label)}</button>`;
}

/** Knopf als Kachel: großes Symbol, kleine Beschriftung, Preis als Münze. Zustand (Sicher?/…) kommt aus dem HTML (übersteht morph). */
export function tileBtn(cmd, args, { ico, label, price = 0, confirm = false, armedLabel = 'Sicher?', tone = 'friend', title = '' } = {}) {
  const key = cmd + ' ' + args;
  const busy = busyKey === key, armed = armedKey === key;
  return `<button type="button" class="act-tile ${tone}${armed ? ' armed' : ''}" data-act="${esc(cmd)}" data-args="${esc(args)}"${confirm ? ' data-confirm="1"' : ''}${busy ? ' disabled' : ''} title="${esc(armed ? 'Zum Bestätigen noch einmal antippen' : title)}"><span class="at-ico" aria-hidden="true">${busy ? '…' : armed ? '❓' : ico}</span><span class="at-lab">${esc(armed ? armedLabel : label)}</span>${price && !armed ? `<span class="at-price"><i aria-hidden="true">🪙</i>${fmt(price)}</span>` : ''}</button>`;
}

/**
 * Klick auf einen [data-act]-Knopf ausführen. redraw() zeichnet den Bereich mit dem Knopf neu (Zustand „Sicher?“/„…“ steckt im HTML),
 * after(cmd, ok) läuft nach der Antwort, vor dem letzten Neuzeichnen.
 */
export async function runAct(host, btn, redraw, after) {
  const cmd = btn.dataset.act, args = btn.dataset.args, key = cmd + ' ' + args;
  if (busyKey || btn.disabled) return;
  if (btn.dataset.confirm && armedKey === key && Date.now() - armedAt < 500) return;   // Doppeltippen soll nicht gleich bestätigen
  if (btn.dataset.confirm && armedKey !== key) {
    armedKey = key; armedAt = Date.now();
    clearTimeout(armedTimer);
    armedTimer = setTimeout(() => { if (armedKey === key) { armedKey = null; if (host.isConnected) redraw(); } }, 4000);
    redraw();
    return;
  }
  clearTimeout(armedTimer);
  armedKey = null; busyKey = key;
  redraw();
  let ok = false;
  try {
    const msgs = await live.act(cmd, args);
    ok = true;
    toast(msgs.length ? msgs.join(' · ') : 'An RICS übergeben.', 7000);
  } catch (e) {
    toast(e.message, 5000);
  } finally {
    busyKey = null;
    after?.(cmd, ok);
    if (host.isConnected) redraw();
  }
}
