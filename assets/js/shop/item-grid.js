// Kachelraster der Items (Reiter „Items“ und Startseite): Kategorienleiste, Kacheln, aufgeklapptes Item mit Menge und Kaufen.
import { esc, fmt } from '../core/html.js';
import { cmdBtn } from '../ui/buttons.js';
import { coin } from '../ui/symbols.js';
import { hasStaticPic } from '../ui/pics.js';
import { CAT_REP, catIcon } from './categories.js';
import { needHtml, markCosts } from './budget.js';
import { starBtn, starMark } from './favorites.js';
import { newsBadge } from './news.js';
import { countBy } from './parts.js';
import { qtyBox } from './quantity.js';

/** Aufgeklapptes Item. */
export function itemRow(i, news) {
  const limit = i.limit > 0 ? `<span class="chip" title="Mehr kannst du pro Kauf nicht nehmen">bis zu ${fmt(i.limit)} pro Kauf</span>` : '';
  const max = i.limit > 0 ? i.limit : 9999;
  const q = (text) => cmdBtn(text).replace('class="cmd "', `class="cmd" data-qty data-base="${esc(text)}"`);
  // Genau das anzeigen, was RICS für dieses Item erlaubt: kaufen nur bei "Enabled", benutzen/ausrüsten/anziehen je nach Schalter.
  const acts = [];
  if (i.enabled) acts.push(q('!buy ' + i.cmdName));
  if (i.usable) acts.push(q('!use ' + i.cmdName));
  if (i.equippable) acts.push(cmdBtn('!equip ' + i.cmdName));
  if (i.wearable) acts.push(cmdBtn('!wear ' + i.cmdName));
  const hasQty = i.enabled || i.usable;
  const qty = qtyBox(max, true, i.price);
  return `
    <article class="card item-row item-detail" data-price="${i.price}" data-for="${esc(i.defName)}">
      <div>
        <div class="it-d-head"><h3>${esc(i.name)} ${newsBadge(news, 'item:' + i.defName)}</h3>${starBtn('item:' + i.defName, i.name)}</div>
        <div class="meta"><span class="chip accent">${esc(i.category)}</span>${i.mod !== 'RimWorld' ? `<span class="chip">${esc(i.mod)}</span>` : ''}${limit}
        ${i.usable ? '<span class="chip">benutzbar</span>' : ''}${i.equippable ? '<span class="chip">ausrüstbar</span>' : ''}${i.wearable ? '<span class="chip">anziehbar</span>' : ''}</div>
        ${i.desc ? `<p class="small muted it-desc">${esc(i.desc)}</p>` : ''}
      </div>
      <div class="it-d-price">${coin(i.price, 'big')}${needHtml(i.price)}</div>
      <div class="acts">${!i.available ? '<span class="chip" style="background:var(--doom);color:#fff;justify-self:start" title="Der Streamer hat dieses Item in RICS ausgeschaltet">gerade nicht im Store</span>' : `${hasQty ? qty : ''}<div class="cmd-row">${acts.join('')}</div>`}</div>
    </article>`;
}

/** Typisches Item einer Kategorie, dessen Spielsymbol es gibt (bevorzugte Liste, sonst das teuerste verkaufte mit Symbol). */
function catRep(c, items) {
  const pool = items.filter((i) => i.category === c);
  for (const d of CAT_REP[c] || []) if (pool.some((i) => i.defName === d) && hasStaticPic('t_' + d)) return d;
  const withPic = pool.filter((i) => hasStaticPic('t_' + i.defName)).sort((a, b) => b.price - a.price);
  return withPic[0]?.defName || '';
}

/** Kachel: Spielsymbol (nur mit Live-Mod, sonst Symbol der Art), Name, Preis-Plakette. */
export function itemTile(i, news) {
  const emo = catIcon(i.category);
  return `<button type="button" class="it-tile${i.available ? '' : ' off'}" data-item="${esc(i.defName)}" aria-expanded="false" title="${esc(i.name)}${i.available ? '' : ' – gerade nicht im Store'}">
    ${newsBadge(news, 'item:' + i.defName)}${starMark('item:' + i.defName)}
    <span class="it-ico" data-pickey="t_${esc(i.defName)}" data-pcls="it-img" data-psize="56"><i class="it-emo" aria-hidden="true">${emo}</i></span>
    <span class="it-name">${esc(i.name)}</span>
    <span class="it-price">${coin(i.price)}</span>${needHtml(i.price)}
  </button>`;
}

/** Kategorienleiste; sold = verkaufte Items. Auswahl mit choiceGroup(…, 'cat', …). */
export function catBarHtml(id, sold) {
  const cats = countBy(sold, (i) => i.category);
  const catList = [...cats.keys()].sort((a, b) => (cats.get(b) - cats.get(a)) || a.localeCompare(b, 'de'));
  return `<div class="cat-bar" id="${id}" role="group" aria-label="Art des Items">
      <button type="button" class="cat-btn" data-cat="" aria-pressed="true" title="Alle"><span class="cb-i" aria-hidden="true">☰</span><span class="cb-l">Alle</span><b>${sold.length}</b></button>
      ${catList.map((c) => `<button type="button" class="cat-btn" data-cat="${esc(c)}" aria-pressed="false" title="${esc(c)}"><span class="cb-i" aria-hidden="true"${catRep(c, sold) ? ` data-pickey="t_${esc(catRep(c, sold))}" data-pcls="cb-img" data-psize="22"` : ''}>${catIcon(c)}</span><span class="cb-l">${esc(c)}</span><b>${cats.get(c)}</b></button>`).join('')}
    </div>`;
}

/** So viele Kacheln stehen gerade nebeneinander. */
export const columns = (host) => Math.max(1, getComputedStyle(host).gridTemplateColumns.split(' ').length);

/** Antippen einer Kachel klappt Menge/Befehl/Kaufen als Zeile unter der Kachelreihe auf. */
export function bindTiles(host, data) {
  host.addEventListener('click', (e) => {
    const t = e.target.closest('.it-tile'); if (!t) return;
    const open = host.querySelector('.item-detail');
    const same = open && open.dataset.for === t.dataset.item;
    if (open) { host.querySelector(`.it-tile[data-item="${CSS.escape(open.dataset.for)}"]`)?.setAttribute('aria-expanded', 'false'); open.remove(); }
    if (same) return;
    const it = data.items.find((x) => x.defName === t.dataset.item); if (!it) return;
    const tiles = [...host.querySelectorAll('.it-tile')];
    const cols = columns(host);
    const idx = tiles.indexOf(t);
    const last = tiles[Math.min(tiles.length - 1, idx - (idx % cols) + cols - 1)];
    last.insertAdjacentHTML('afterend', itemRow(it, data.news));
    markCosts(host);
    t.setAttribute('aria-expanded', 'true');
    const detail = host.querySelector('.item-detail');   // kurz warten: „Sofort kaufen“ kommt erst noch dazu (buy.js) und soll mit ins Bild
    setTimeout(() => detail?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 120);
  });
}
