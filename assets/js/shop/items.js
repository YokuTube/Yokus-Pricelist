// Ansicht „Items“: Kachelraster mit Suche, Kategorien, Filtern und Sortierung.
import { esc } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { makeMatcher } from '../core/search.js';
import { fillAll as fillPics } from '../ui/pics.js';
import { onWhile } from '../live/api.js';
import { budgetBar, bindBudget } from './budget.js';
import { isFavorite, favFlag } from './favorites.js';
import { norm, takeQuery, filterPanel, openPanels, uniqSorted, countBy, options, pagedList, choiceGroup, toggleButtons } from './parts.js';
import { bindQuantity } from './quantity.js';
import { itemTile, catBarHtml, bindTiles } from './item-grid.js';

export function itemsView(data) {
  const { news } = data;
  const sold = data.items.filter((i) => i.available);
  const mods = countBy(sold, (i) => i.mod);
  const html = `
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
    ${catBarHtml('i-cats', sold)}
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
    bindTiles($('#i-list'), data);
    const onFav = () => { if (flags.has('__fav')) apply(); };
    $('#i-search').addEventListener('input', debounce(apply));
    ['#i-mod', '#i-sort'].forEach((s) => $(s).addEventListener('change', apply));
    window.addEventListener('ys-merkliste', onFav);
    apply();
    return () => window.removeEventListener('ys-merkliste', onFav);
  }
  return { html, bind };
}
