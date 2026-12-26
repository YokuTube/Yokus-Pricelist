// Ansicht „Items“: Kachelraster mit Kategorien; Antippen klappt Menge, Befehl und Beschreibung auf.
import { esc, fmt } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { makeMatcher } from '../core/search.js';
import { cmdBtn } from '../ui/buttons.js';
import { coin } from '../ui/symbols.js';
import { fillAll as fillPics, hasStaticPic } from '../ui/pics.js';
import { onWhile } from '../live/api.js';
import { CAT_REP, catIcon } from './categories.js';
import { needHtml, budgetBar, bindBudget, markCosts } from './budget.js';
import { starBtn, starMark, isFavorite, favFlag } from './favorites.js';
import { newsBadge } from './news.js';
import { norm, takeQuery, filterPanel, openPanels, uniqSorted, countBy, options, pagedList, choiceGroup, toggleButtons } from './parts.js';
import { qtyBox, bindQuantity } from './quantity.js';

function itemRow(i, news) {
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
function itemTile(i, news) {
  const emo = catIcon(i.category);
  return `<button type="button" class="it-tile${i.available ? '' : ' off'}" data-item="${esc(i.defName)}" aria-expanded="false" title="${esc(i.name)}${i.available ? '' : ' – gerade nicht im Store'}">
    ${newsBadge(news, 'item:' + i.defName)}${starMark('item:' + i.defName)}
    <span class="it-ico" data-pickey="t_${esc(i.defName)}" data-pcls="it-img" data-psize="56"><i class="it-emo" aria-hidden="true">${emo}</i></span>
    <span class="it-name">${esc(i.name)}</span>
    <span class="it-price">${coin(i.price)}</span>${needHtml(i.price)}
  </button>`;
}

export function itemsView(data) {
  const { news } = data;
  const sold = data.items.filter((i) => i.available);
  const cats = countBy(sold, (i) => i.category);
  const mods = countBy(sold, (i) => i.mod);
  const catList = [...cats.keys()].sort((a, b) => (cats.get(b) - cats.get(a)) || a.localeCompare(b, 'de'));
  const html = `
    <details class="help-box">
      <summary>So kaufst du ein Item</summary>
      <ul>
        <li>Wähle die <strong>Menge</strong>, tippe auf den Befehl-Knopf (z. B. <code>!buy steel 100</code>) und füge ihn im Chat ein. Du kannst auch einfach selbst tippen: <code>!buy medicine 5</code>.</li>
        <li>Bei Waffen und Kleidung sind Qualität und Material optional, z. B. <code>!buy &lt;Item&gt; excellent</code>. Qualitäten: awful, poor, normal, good, excellent, masterwork, legendary. Namen mit mehreren Wörtern schreibst du zusammen, ohne Leerzeichen.</li>
        <li><code>!use</code> benutzt es sofort, <code>!equip</code> rüstet es aus, <code>!wear</code> zieht es an. Das geht nur bei Items mit der passenden Markierung.</li>
        <li>Den genauen Preis für deine Wunschkombination zeigt <code>!pricecheck Steel</code>.</li>
      </ul>
    </details>
    <div class="toolbar">
      <input class="search" type="search" id="i-search" placeholder="Item suchen …" autocomplete="off" enterkeyhint="search">
      ${budgetBar(favFlag())}
      ${filterPanel(`
      <div class="filters-row">
        <select class="select" id="i-mod" aria-label="Herkunft">${options(uniqSorted([...mods.keys()]), mods, 'Alle Herkünfte')}</select>
        <select class="select" id="i-sort" aria-label="Sortierung">
          <option value="name">Name A–Z</option><option value="price-asc">Preis ↑</option><option value="price-desc">Preis ↓</option>
        </select>
      </div>
      <div class="filters-row">
        <button type="button" class="chip-btn" data-flag="usable" aria-pressed="false">benutzbar</button>
        <button type="button" class="chip-btn" data-flag="equippable" aria-pressed="false">ausrüstbar</button>
        <button type="button" class="chip-btn" data-flag="wearable" aria-pressed="false">anziehbar</button>
        <button type="button" class="chip-btn" data-flag="__all" aria-pressed="false" title="Auch Items zeigen, die der Streamer in RICS ausgeschaltet hat">auch nicht verkaufte</button>
      </div>`)}
    </div>
    <div class="cat-bar" id="i-cats" role="group" aria-label="Art des Items">
      <button type="button" class="cat-btn" data-cat="" aria-pressed="true" title="Alle"><span class="cb-i" aria-hidden="true">☰</span><span class="cb-l">Alle</span><b>${sold.length}</b></button>
      ${catList.map((c) => `<button type="button" class="cat-btn" data-cat="${esc(c)}" aria-pressed="false" title="${esc(c)}"><span class="cb-i" aria-hidden="true"${catRep(c, sold) ? ` data-pickey="t_${esc(catRep(c, sold))}" data-pcls="cb-img" data-psize="22"` : ''}>${catIcon(c)}</span><span class="cb-l">${esc(c)}</span><b>${cats.get(c)}</b></button>`).join('')}
    </div>
    <div id="i-count" class="result-count"></div>
    <div id="i-hint"></div>
    <div id="i-list" class="grid it-grid"></div>`;

  function bind(root) {
    const $ = (s) => root.querySelector(s);
    let cat = '';
    const show = pagedList($('#i-list'), $('#i-count'), (i) => itemTile(i, news), 'Nichts gefunden. Probier einen anderen Suchbegriff oder Filter.');
    const flags = toggleButtons(root, 'flag', () => { if (flags.has('__all')) withAll(); apply(); });
    const fits = bindBudget(root, () => apply());
    // Nicht verkaufte Items liegen in den großen Dateien: erst holen, wenn sie gebraucht werden
    const withAll = () => { if (!data.allItems) { $('#i-hint').innerHTML = '<p class="small muted">Lade alle Items des Spiels …</p>'; data.loadAllItems().then(() => { if (root.isConnected) apply(); }); } };
    const apply = () => {
      const q = norm($('#i-search').value), mod = $('#i-mod').value, sort = $('#i-sort').value;
      const m = makeMatcher(q);
      const showAll = flags.has('__all');
      const filterFlags = [...flags].filter((f) => !f.startsWith('__'));
      const matches = (i) => (!cat || i.category === cat) && (!mod || i.mod === mod) && filterFlags.every((f) => i[f]) && fits(i.price) &&
        (!flags.has('__fav') || isFavorite('item:' + i.defName)) &&
        (!q || m(`${i.name} ${i.defName} ${i.cmdName} ${i.category} ${i.mod}`));
      const list = data.items.filter((i) => (showAll || i.available) && matches(i));
      // Nichts gefunden, aber es gibt das Item im Spiel? Dann erklären, warum es fehlt.
      const hidden = !showAll && q ? data.items.filter((i) => !i.available && matches(i)) : [];
      $('#i-hint').innerHTML = hidden.length && list.length === 0
        ? `<div class="help-box"><strong>Gibt es im Spiel, wird aber gerade nicht verkauft:</strong> ${hidden.slice(0, 8).map((i) => esc(i.name)).join(', ')}${hidden.length > 8 ? ` und ${hidden.length - 8} weitere` : ''}.<br>Der Streamer hat sie in RICS ausgeschaltet.</div>`
        : hidden.length ? `<p class="small muted">Außerdem ${hidden.length} Treffer, die gerade nicht verkauft werden (Filter „auch nicht verkaufte“).</p>` : '';
      list.sort(sort === 'price-asc' ? (a, b) => a.price - b.price || a.name.localeCompare(b.name, 'de')
        : sort === 'price-desc' ? (a, b) => b.price - a.price || a.name.localeCompare(b.name, 'de')
          : (a, b) => a.name.localeCompare(b.name, 'de'));
      show(list);
      if (!list.length && q.length >= 3) withAll();   // gibt es das im Spiel, nur nicht im Store?
    };
    takeQuery($('#i-search')); openPanels(root); bindQuantity(root);
    // Spielsymbole nachladen, sobald die Live-Mod online ist
    onWhile(root, 'change', () => fillPics(root));
    choiceGroup($('#i-cats'), 'cat', (v) => { cat = v; apply(); });
    // Antippen einer Kachel klappt Menge/Befehl/Kaufen als Zeile unter der Kachelreihe auf
    root.addEventListener('click', (e) => {
      const t = e.target.closest('.it-tile'); if (!t) return;
      const host = $('#i-list');
      const open = host.querySelector('.item-detail');
      const same = open && open.dataset.for === t.dataset.item;
      if (open) { host.querySelector(`.it-tile[data-item="${CSS.escape(open.dataset.for)}"]`)?.setAttribute('aria-expanded', 'false'); open.remove(); }
      if (same) return;
      const it = data.items.find((x) => x.defName === t.dataset.item); if (!it) return;
      const tiles = [...host.querySelectorAll('.it-tile')];
      const cols = Math.max(1, getComputedStyle(host).gridTemplateColumns.split(' ').length);
      const idx = tiles.indexOf(t);
      const last = tiles[Math.min(tiles.length - 1, idx - (idx % cols) + cols - 1)];
      last.insertAdjacentHTML('afterend', itemRow(it, news));
      markCosts(host);
      t.setAttribute('aria-expanded', 'true');
      const detail = host.querySelector('.item-detail');   // kurz warten: „Sofort kaufen“ kommt erst noch dazu (buy.js) und soll mit ins Bild
      setTimeout(() => detail?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 120);
    });
    const onFav = () => { if (flags.has('__fav')) apply(); };
    $('#i-search').addEventListener('input', debounce(apply));
    ['#i-mod', '#i-sort'].forEach((s) => $(s).addEventListener('change', apply));
    window.addEventListener('ys-merkliste', onFav);
    apply();
    return () => window.removeEventListener('ys-merkliste', onFav);
  }
  return { html, bind };
}
