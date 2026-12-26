// „Sofort kaufen/auslösen“: Knopf neben jedem erlaubten Befehl der Preisliste (nur live + verknüpft).
import { fmt, slug } from '../core/html.js';
import { toast } from '../core/dom.js';
import * as live from './api.js';
import { esc } from './ui.js';
import { makeDialog } from './dialog.js';

let DATA = null;
/** Preislisten-Daten (für Preisanzeige und Katastrophen-Nachfrage). */
export const setPriceData = (d) => { DATA = d; };
const ARGS_OK = /^[\p{L}\p{N} _\-.'#]*$/u;
const normName = (s) => s.toLowerCase().trim().replace(/\s+/g, ''); // RICS-Schreibweise: ohne Leerzeichen

/** Befehlstext → { cmd, args } – nur wenn per Knopf erlaubt und vollständig. */
function parseCommand(text) {
  const pre = live.prefix();
  const t = String(text || '').trim();
  if (!t.startsWith(pre)) return null;
  const rest = t.slice(pre.length).trim();
  const cmd = rest.split(/\s+/)[0].toLowerCase();
  if (!cmd || !live.isAllowed(cmd)) return null;
  const args = rest.slice(cmd.length).trim().replace(/\s+/g, ' ');
  if (args.length > 80 || !ARGS_OK.test(args)) return null;   // z. B. Platzhalter in < >: bleibt beim Kopieren
  return { cmd, args };
}

/** Preis nur, wenn eindeutig zuordenbar – sonst null. */
function priceOf({ cmd, args }) {
  if (!DATA) return null;
  if (cmd === 'buy' || cmd === 'use' || cmd === 'equip' || cmd === 'wear' || cmd === 'backpack') {
    const tok = args.split(' ').filter(Boolean);
    let qty = 1;
    if (tok.length > 1 && /^\d{1,6}$/.test(tok[tok.length - 1])) qty = Number(tok.pop());
    const name = normName(tok.join(' '));
    const hit = DATA.items.filter((i) => i.cmdName === name || normName(i.defName) === name);
    return hit.length === 1 ? { price: hit[0].price * qty, label: qty > 1 ? `${hit[0].name} ×${fmt(qty)}` : hit[0].name } : null;
  }
  if (cmd === 'event' || cmd === 'weather') {
    const list = cmd === 'event' ? DATA.events : DATA.weather;
    const name = normName(args);
    const hit = list.filter((x) => x.cmdName === name || normName(x.defName) === name);
    return hit.length === 1 ? { price: hit[0].cost, label: hit[0].de || hit[0].label } : null;
  }
  if (cmd === 'addtrait' || cmd === 'removetrait' || cmd === 'replacetrait') {
    const find = (n) => DATA.traits.find((t) => slug(t.name) === slug(n) || slug(t.defName) === slug(n));
    const tok = args.split(' ').filter(Boolean);
    if (cmd === 'replacetrait') {
      const o = tok.length === 2 ? find(tok[0]) : null, a = tok.length === 2 ? find(tok[1]) : null;
      return o && a ? { price: o.removePrice + a.addPrice, label: `${o.name} → ${a.name}` } : null;
    }
    const t = tok.length === 1 ? find(tok[0]) : null;
    return t ? { price: cmd === 'addtrait' ? t.addPrice : t.removePrice, label: t.name } : null;
  }
  return null;
}

const VERBS = { buy: 'Sofort kaufen', use: 'Sofort benutzen', equip: 'Sofort ausrüsten', wear: 'Sofort anziehen', backpack: 'Ins Gepäck',
  addtrait: 'Sofort hinzufügen', removetrait: 'Sofort entfernen', replacetrait: 'Sofort tauschen',
  event: 'Sofort auslösen', weather: 'Sofort auslösen', raid: 'Sofort auslösen', militaryaid: 'Sofort auslösen' };

function buyLabel(p) {
  const pr = priceOf(p);
  const verb = VERBS[p.cmd] || 'Sofort ausführen';
  return { verb, price: pr?.price ?? null };
}

/** Katastrophen-Event (Karma „Doom“)? Dann vor dem Auslösen nachfragen. */
function isDoom({ cmd, args }) {
  if (!DATA || (cmd !== 'event' && cmd !== 'weather')) return false;
  const list = cmd === 'event' ? DATA.events : DATA.weather;
  const name = normName(args);
  const hit = list.find((x) => x.cmdName === name || normName(x.defName) === name);
  return hit?.karma === 'Doom';
}

function confirmDoom(label) {
  return new Promise((resolve) => {
    const d = makeDialog(`
      <h3>Katastrophe auslösen?</h3>
      <p class="ld-warn">Willst du das wirklich tun? Es wird bestimmt eine Ente sterben. 🦆</p>
      ${label ? `<p class="ld-info">${esc(label)}</p>` : ''}
      <div class="ld-actions">
        <button type="button" class="btn primary" id="ld-doom-go">Ja, auslösen</button>
        <button type="button" class="btn" data-close>Lieber nicht</button>
      </div>`);
    let ok = false;
    d.querySelector('#ld-doom-go').addEventListener('click', () => { ok = true; d.close(); });
    d.addEventListener('close', () => resolve(ok));
    d.querySelector('[data-close]').focus();
  });
}

async function buyNow(btn) {
  const src = btn.previousElementSibling?.matches?.('[data-copy]') ? btn.previousElementSibling.dataset.copy : btn.dataset.liveBuy;
  const p = parseCommand(src);
  if (!p || btn.disabled) return;
  if (isDoom(p) && !(await confirmDoom(priceOf(p)?.label))) return;
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Läuft …</span>';
  try {
    const msgs = await live.act(p.cmd, p.args);
    toast(msgs.length ? msgs.join(' · ') : 'An RICS übergeben – Antwort im Chat', 7000);
  } catch (e) {
    toast(e.message, 5000);
  } finally {
    btn.innerHTML = old;
    btn.disabled = false;
    markBuyable();
  }
}

/** Neben jeden per Knopf erlaubten Befehl einen Knopf „Sofort kaufen/auslösen“ setzen (nur live + verknüpft). */
function markBuyable() {
  const on = live.isLinked() && live.isLive();
  const coins = live.getMe()?.coins;
  document.querySelectorAll('#view [data-copy]').forEach((b) => {
    const p = on ? parseCommand(b.dataset.copy) : null;
    let nb = b.nextElementSibling?.matches?.('[data-live-buy]') ? b.nextElementSibling : null;
    // Item-Kauf nur mit sichtbarer Mengenwahl (Zeile mit Menge) oder ausdrücklicher Zahl im Befehl – nie „still“ ein Stück
    if (p && ['buy', 'use', 'backpack'].includes(p.cmd) && !b.closest('.item-row') && !/ \d+$/.test(p.args)) { nb?.remove(); return; }
    if (!p) { nb?.remove(); return; }
    const { verb, price } = buyLabel(p);
    const poor = price != null && coins != null && price > coins;
    const html = `<span class="buy-ico" aria-hidden="true">⚡</span><span>${verb}</span>${price != null ? `<span class="buy-price">${fmt(price)}</span>` : ''}`;
    if (!nb) {
      nb = document.createElement('button');
      nb.type = 'button';
      nb.className = 'buy-now';
      b.after(nb);
    }
    if (nb.dataset.liveBuy !== b.dataset.copy || nb.dataset.html !== html) {
      nb.dataset.liveBuy = b.dataset.copy;
      nb.dataset.html = html;
      if (!nb.disabled || !nb.textContent.includes('Läuft')) nb.innerHTML = html;
    }
    nb.classList.toggle('poor', poor);
    const title = poor ? 'Dafür reichen deine Münzen gerade nicht' : `${b.dataset.copy} sofort ausführen`;
    if (nb.classList.contains('cd-block')) nb.dataset.cdTitle = title; else nb.title = title;   // gesperrt: Titel gehört gerade cooldowns.js
  });
  document.querySelectorAll('#view [data-live-buy]').forEach((nb) => {
    if (!on || !nb.previousElementSibling?.matches?.('[data-copy]')) nb.remove();
  });
}

/** Knöpfe setzen, sobald sich die Ansicht, der Münzstand oder die Verbindung ändert. */
export function initBuy() {
  live.on('change', markBuyable);
  live.on('me', markBuyable);
  const view = document.getElementById('view');
  if (view) {
    let t = null;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(markBuyable, 50); })
      .observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-copy'] });
  }
  document.addEventListener('click', (e) => {
    const nb = e.target.closest('[data-live-buy]');
    if (nb) { e.preventDefault(); e.stopPropagation(); buyNow(nb); }
  }, true);
}
