// Mengenwahl (− Zahl +) und Item-Zeilen, deren Befehl die gewählte Menge trägt.
import { esc, fmt } from '../core/html.js';
import { cmdBtn } from '../ui/buttons.js';
import { needHtml, markCosts } from './budget.js';

/** Mengenwahl (− Zahl +) mit Gesamtpreis; bindQuantity() verdrahtet sie. Überall gleich: Items-Karte, Schaufenster, Suche. */
export function qtyBox(max, label = false, price = 0) {
  return `<div class="qty-box" title="Wie viele? Wird automatisch in den Befehl eingebaut">
      ${label ? '<span class="small muted">Menge</span>' : ''}
      <button type="button" class="qty-btn" data-d="-1" aria-label="Weniger" title="Weniger (gedrückt halten = schnell)">−</button>
      <input class="qty" type="number" inputmode="numeric" min="1" max="${max}" value="1" aria-label="Menge">
      <button type="button" class="qty-btn" data-d="1" aria-label="Mehr" title="Mehr (gedrückt halten = schnell)">+</button>
      <span class="sum small muted">${price ? `Summe <span class="coin"></span>${fmt(price)}` : ''}</span>
    </div>`;
}

/** Befehl, mit dem man ein Item im Store bekommt (kaufen, sonst benutzen/ausrüsten/anziehen). */
const itemVerb = (i) => (i.enabled ? '!buy ' : i.usable ? '!use ' : i.equippable ? '!equip ' : '!wear ') + i.cmdName;

/** Item als Zeile mit Mengenwahl (Schaufenster und Suchergebnisse). Der Befehl-Knopf (und damit auch „Sofort kaufen“) trägt die gewählte Menge. */
export function showItemRow(i, { sub = i.category, star = '' } = {}) {
  const max = i.limit > 0 ? i.limit : 9999;
  const base = itemVerb(i);
  const multi = /^!(buy|use) /.test(base);   // equip/wear: immer ein Stück
  const btn = (multi ? cmdBtn(base).replace('class="cmd "', `class="cmd" data-qty data-base="${esc(base)}"`) : cmdBtn(base));
  const qty = multi && max > 1 ? qtyBox(max, false, i.price) : '';
  return `<div class="uni-row item-row show-item" data-price="${i.price}"><div class="uni-main"><div class="uni-title">${esc(i.name)}${star}</div><div class="small muted">${esc(sub)}</div></div>
    <div class="price">${fmt(i.price)}${needHtml(i.price)}</div><div class="uni-act">${qty}<div class="cmd-row">${btn}</div></div></div>`;
}

/** Menge pro Item-Zeile: passt Befehle und Summe live an. */
export function bindQuantity(root) {
  const sync = (row, fix) => {
    const inp = row.querySelector('.qty');
    const max = Number(inp.max) || 9999;
    let n = parseInt(inp.value, 10);
    if (!Number.isFinite(n) || n < 1) n = 1;
    n = Math.min(max, n);
    if (fix) inp.value = String(n);
    row.querySelectorAll('.cmd[data-qty]').forEach((b) => {
      const t = n > 1 ? `${b.dataset.base} ${n}` : b.dataset.base;
      b.dataset.copy = t;
      b.querySelector('.txt').textContent = t;
    });
    const sum = row.querySelector('.sum');
    if (sum) sum.innerHTML = `Summe <span class="coin"></span>${fmt(Number(row.dataset.price) * n)}`;
    const need = row.querySelector('[data-cost]');
    if (need) { need.dataset.cost = Number(row.dataset.price) * n; markCosts(row); }
  };
  root.addEventListener('input', (e) => { const row = e.target.closest('.item-row'); if (row && e.target.matches('.qty')) sync(row, false); });
  root.addEventListener('change', (e) => { const row = e.target.closest('.item-row'); if (row && e.target.matches('.qty')) sync(row, true); });
  // + / −: Antippen zählt um 1, gedrückt halten zählt schnell weiter (Pointer Events; Tastatur-Klick bleibt als Klick erhalten)
  const step = (b) => {
    const row = b.closest('.item-row'), inp = row?.querySelector('.qty');
    if (!inp) return;
    const d = Number(b.dataset.d) * (b._rep > 25 ? 10 : b._rep > 10 ? 5 : 1);
    inp.value = String(Math.max(1, (parseInt(inp.value, 10) || 1) + d));
    sync(row, true);
  };
  let hold = null;
  const ENDS = ['pointerup', 'pointercancel', 'blur'];   // blur ohne „capture“: nur das Fenster selbst, nicht jedes Feld
  const stopHold = () => { if (!hold) return; clearTimeout(hold.t1); clearInterval(hold.t2); hold = null; ENDS.forEach((t) => window.removeEventListener(t, stopHold)); };
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.qty-btn');
    if (!b || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopHold();
    b._rep = 0;
    step(b);
    hold = { b, t1: setTimeout(() => { hold.t2 = setInterval(() => { b._rep++; step(b); }, 90); }, 420) };
    ENDS.forEach((t) => window.addEventListener(t, stopHold));
    b._pointerDone = true;   // der folgende „click“ gehört zu diesem Druck und darf nicht noch einmal zählen
  });
  root.addEventListener('pointerleave', (e) => { if (e.target.matches?.('.qty-btn')) stopHold(); }, true);
  root.addEventListener('pointercancel', (e) => { const b = e.target.closest?.('.qty-btn'); if (b) b._pointerDone = false; });   // daraus wurde Scrollen: es folgt kein „click“
  root.addEventListener('contextmenu', (e) => { if (e.target.closest('.qty-btn')) e.preventDefault(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.qty-btn');
    if (!b) return;
    if (b._pointerDone) { b._pointerDone = false; return; }
    b._rep = 0; step(b);   // Tastatur (Enter/Leertaste)
  });
}
