// „Was kann ich mir leisten?“: Münzstand (live oder selbst eingetragen), Filter und „noch 120 · ≈ 16 min“ neben Preisen.
import { fmt } from '../core/html.js';
import { local } from '../core/storage.js';
import * as live from '../live/api.js';
import { coinsHtml } from '../live/coins.js';

const KEY = 'ys-coins';   // selbst eingetragener Münzstand (nur ohne Live-Verbindung benutzt)
let typed = local.get(KEY);

const liveCoins = () => { const c = live.isLinked() ? live.getMe()?.coins : null; return c == null ? null : Number(c); };
/** Bekannter Münzstand oder null. */
const coinsNow = () => liveCoins() ?? (typed === null || typed === '' ? null : Number(typed) || 0);

function waitText(missing) {
  const me = live.isLinked() ? live.getMe() : null, rate = Number(me?.coinsPerMinute) || 0;
  if (!me?.earning || rate <= 0) return '';
  const min = Math.ceil(missing / rate);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** Platzhalter neben einem Preis; gefüllt von markCosts(). */
export const needHtml = (price) => `<span class="need" data-cost="${Number(price) || 0}"></span>`;

/** Alle [data-cost] unter root: zeigen, was noch fehlt (und wie lange das beim jetzigen Verdienst dauert). */
export function markCosts(root) {
  const have = coinsNow();
  root.querySelectorAll('[data-cost]').forEach((el) => {
    const missing = have === null ? 0 : Number(el.dataset.cost) - have;
    const wait = missing > 0 ? waitText(missing) : '';
    const text = missing > 0 ? `noch ${fmt(missing)}${wait && !el.closest('.it-tile') ? ` · ≈ ${wait}` : ''}` : '';   // Kacheln: nur der Betrag, sonst bricht es um
    if (el.textContent === text) return;
    el.textContent = text;
    el.title = text ? `Dir fehlen ${fmt(missing)} Münzen${wait ? `. Beim jetzigen Verdienst dauert das etwa ${wait}, solange du im Chat aktiv bist` : ''}.` : '';
  });
}

/** markCosts() jetzt und immer, wenn sich Münzstand oder Verdienst ändern. */
export function watchCosts(root) {
  let last = '';
  const run = () => {
    const me = live.isLinked() ? live.getMe() : null, k = `${coinsNow()}|${me?.earning}|${me?.coinsPerMinute}`;
    if (k !== last) { last = k; markCosts(root); }
  };
  for (const type of ['me', 'change']) live.onWhile(root, type, run);
  run();
}

const statusHtml = () => (liveCoins() !== null
  ? `<span class="small muted">Du hast</span> ${coinsHtml(liveCoins())}`
  : `<label class="small muted">Meine Münzen <input type="number" class="bg-in" data-budget-in inputmode="numeric" min="0" step="1" value="${typed ?? ''}" placeholder="z. B. 500"></label>`);

/** Zeile unter der Suche: Münzstand, Filter und weitere Knöpfe ([data-flag]). */
export const budgetBar = (more = '') => `<div class="filters-row budget"><span class="bg-now" data-budget-now>${statusHtml()}</span>
  <button type="button" class="chip-btn" data-afford aria-pressed="false" title="Nur zeigen, wofür deine Münzen reichen"><span aria-hidden="true">🪙</span> kann ich mir leisten</button>${more}</div>`;

/** Verdrahtet budgetBar(). apply() zeichnet die Liste neu; Rückgabe: fits(preis) für den Filter. */
export function bindBudget(root, apply) {
  const now = root.querySelector('[data-budget-now]'), btn = root.querySelector('[data-afford]');
  let on = false, seen = coinsNow(), wasLive = liveCoins() !== null;
  const refresh = () => {
    if ((liveCoins() !== null) !== wasLive) { wasLive = !wasLive; now.innerHTML = statusHtml(); }
    if (coinsNow() === seen) return;
    seen = coinsNow();
    if (on) apply();
  };
  btn.addEventListener('click', () => {
    if (!on && coinsNow() === null) { root.querySelector('[data-budget-in]')?.focus(); return; }   // erst Münzstand eintragen
    on = !on;
    btn.setAttribute('aria-pressed', String(on));
    apply();
  });
  now.addEventListener('input', (e) => {
    if (!e.target.matches('[data-budget-in]')) return;
    typed = e.target.value; local.set(KEY, typed);
    if (typed !== '' && !on) { on = true; btn.setAttribute('aria-pressed', 'true'); } else if (typed === '' && on) { on = false; btn.setAttribute('aria-pressed', 'false'); }
    seen = coinsNow(); apply(); markCosts(root);
  });
  for (const type of ['me', 'change']) live.onWhile(root, type, refresh);
  watchCosts(root);
  return (price) => !on || price <= coinsNow();
}
