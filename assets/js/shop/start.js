// Ansicht „Start“: oben die Kolonisten (live), dann Suche über alles, Merkliste und direkt die Items zum Kaufen. Erklärungen stehen in guide.js.
import { esc, rich, cap, slug, fmt } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { makeMatcher } from '../core/search.js';
import { cmdBtn } from '../ui/buttons.js';
import { karmaBadge, coin } from '../ui/symbols.js';
import { fillAll as fillPics, hasStaticPic } from '../ui/pics.js';
import { eventPic, weatherPic } from '../ui/event-pics.js';
import { onWhile } from '../live/api.js';
import { pawnRow } from '../live/pawn-tile.js';
import { norm, passQuery, pagedList, choiceGroup } from './parts.js';
import { needHtml, markCosts, watchCosts } from './budget.js';
import { favoritesOf, starBtn } from './favorites.js';
import { fresh } from './news.js';
import { catIcon } from './categories.js';
import { showItemRow, bindQuantity } from './quantity.js';
import { itemTile, itemRow, catBarHtml, bindTiles, columns } from './item-grid.js';

function uniRow(title, sub, price, cmd, link, pic = '') {
  const body = `<div class="uni-title">${title}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}`;
  return `<div class="uni-row"><div class="uni-main${pic ? ' with-pic' : ''}">${pic ? `${pic}<div>${body}</div>` : body}</div>
    ${price ? `<div class="price">${fmt(price)}${needHtml(price)}</div>` : ''}<div class="uni-act">${cmd ? cmdBtn(cmd) : link || ''}</div></div>`;
}

/** Zeile für ein Event oder eine Wetterlage. */
const eventRow = (e, star = '') => uniRow(`${esc(cap(e.label))} ${karmaBadge(e.karma)}${star}`, esc(e.text || ''), e.cost, '!event ' + e.cmdName, '', eventPic(e.defName, e.label, e.karma, 44));
const weatherRow = (w, star = '') => uniRow(`${esc(cap(w.label))} ${karmaBadge(w.karma)}${star}`, esc(w.text || ''), w.cost, '!weather ' + w.cmdName, '', weatherPic(w.defName, w.label, w.karma, 44, w.text));

const PREFERRED = ['Steel', 'MedicineIndustrial', 'Silver', 'WoodLog', 'ComponentIndustrial', 'Beer'];
/** Bekannte Items zuerst, dann der Rest. */
const byPreference = (sold) => [...PREFERRED.map((d) => sold.find((i) => i.defName === d)).filter(Boolean), ...sold.filter((i) => !PREFERRED.includes(i.defName))];

/** Reihenfolge der Kacheln: Neues vorne (nur mit fertigem Bild), dann Bekanntes, dann A–Z. */
function startOrder(data, sold) {
  const first = fresh(data.news, sold.filter((i) => hasStaticPic('t_' + i.defName)), 4);
  return [...first, ...byPreference([...sold].sort((a, b) => a.name.localeCompare(b.name, 'de'))).filter((i) => !first.includes(i))];
}

// ---------- Merkliste: Kacheln nebeneinander, Antippen klappt den Eintrag darunter auf ----------
const favPic = ({ kind, entry }) => (kind === 'event' ? eventPic(entry.defName, entry.label, entry.karma, 44) : kind === 'weather' ? weatherPic(entry.defName, entry.label, entry.karma, 44, entry.text)
  : `<span class="it-ico" data-pickey="t_${esc(entry.defName)}" data-pcls="it-img" data-psize="44"><i class="it-emo" aria-hidden="true">${catIcon(entry.category)}</i></span>`);

function favoritesHtml(data, open) {
  const list = favoritesOf(data);
  if (!list.length) return '';
  const cost = (f) => f.entry.price ?? f.entry.cost;
  const tile = (f) => `<button type="button" class="it-tile fav-tile${f.entry ? '' : ' off'}" data-favopen="${esc(f.key)}" aria-expanded="${open === f.key}">
    ${f.entry ? favPic(f) : '<span class="it-ico"><i class="it-emo" aria-hidden="true">★</i></span>'}<span class="it-name">${esc(f.name)}</span>${f.entry ? `<span class="it-price">${coin(cost(f))}</span>${needHtml(cost(f))}` : ''}</button>`;
  const f = list.find((x) => x.key === open), star = f ? ' ' + starBtn(f.key, f.name) : '';
  const detail = !f ? '' : !f.entry ? `<div class="card fav-open"><b>${esc(f.name)}</b>${star}<div class="small muted">Gerade nicht im Store.</div></div>`
    : f.kind === 'item' ? itemRow(f.entry, data.news) : `<div class="card fav-open">${f.kind === 'event' ? eventRow(f.entry, star) : weatherRow(f.entry, star)}</div>`;
  return `<section class="favs" aria-label="Deine Merkliste"><h2 class="mini-h">★ Merkliste</h2><div class="fav-strip">${list.map(tile).join('')}</div>${detail}</section>`;
}

export function startView(data) {
  const sold = data.items.filter((i) => i.available), order = startOrder(data, sold);
  const html = `
    <div class="start-top"><section id="s-pawns" class="pawn-row" aria-label="Kolonisten" hidden></section><div id="fav-slot"></div></div>
    <input class="search" type="search" id="u-search" aria-label="Alles durchsuchen" placeholder="Suchen: Stahl, heilen, Regen …" autocomplete="off" enterkeyhint="search">
    <div id="u-results" class="uni" aria-live="polite"></div>
    <section id="s-shop" aria-label="Items kaufen">
      <h2 class="mini-h">Items kaufen</h2>
      ${catBarHtml('s-cats', sold)}
      <div id="s-list" class="grid it-grid"></div>
    </section>
    ${data.failed.length ? `<p class="warn" style="margin-top:16px">Einige Daten konnten nicht geladen werden (${data.failed.map(esc).join(', ')}). Manche Tabs sind deshalb leer.</p>` : ''}`;
  function bind(root) {
    pawnRow(root.querySelector('#s-pawns'));
    bindQuantity(root); watchCosts(root);
    onWhile(root, 'change', () => fillPics(root));   // Live-Mod geht später online: fehlende Symbole nachladen
    const list = root.querySelector('#s-list');
    const show = pagedList(list, null, (i) => itemTile(i, data.news), 'Gerade ist nichts im Angebot.', 4 * columns(list));
    choiceGroup(root.querySelector('#s-cats'), 'cat', (c) => show(c ? order.filter((i) => i.category === c) : order));
    bindTiles(list, data);
    show(order);

    const favSlot = root.querySelector('#fav-slot');
    let openFav = null;
    const drawFavs = () => { favSlot.innerHTML = favoritesHtml(data, openFav); fillPics(favSlot); markCosts(favSlot); };
    favSlot.addEventListener('click', (e) => {
      const key = e.target.closest('[data-favopen]')?.dataset.favopen;
      if (key) { openFav = openFav === key ? null : key; drawFavs(); }
    });
    window.addEventListener('ys-merkliste', drawFavs);
    drawFavs();

    const box = root.querySelector('#u-search'), out = root.querySelector('#u-results');
    const go = (tab, q) => `<a href="#/${tab}" data-q="${esc(q)}" class="small">Alle Treffer ansehen →</a>`;
    const draw = () => {
      const q = norm(box.value);
      root.classList.toggle('searching', q.length >= 2);   // Treffer statt Merkliste und Kacheln zeigen
      if (q.length < 2) { out.innerHTML = ''; return; }
      const m = makeMatcher(q);
      const sections = [];
      const cmds = data.commands.list.filter((c) => c.enabled && c.group !== 'mod' &&
        m([c.cmd, c.alias, c.summary, ...(c.usage || []).map((u) => u.syntax + ' ' + (u.note || ''))].join(' '))).slice(0, 5);
      if (cmds.length) sections.push(['Befehle',cmds.map((c) => uniRow(`<a href="#/befehle/${esc(c.cmd)}">!${esc(c.cmd)}</a>`, esc(c.summary), 0, '', '')).join(''), 'befehle']);
      const its = data.items.filter((i) => i.available && m(`${i.name} ${i.defName} ${i.category}`));
      const itsOff = data.items.filter((i) => !i.available && m(`${i.name} ${i.defName}`));
      if (its.length) sections.push([`Items (${fmt(its.length)})`,its.slice(0, 5).map((i) => showItemRow(i)).join(''), 'items']);
      else if (itsOff.length) sections.push(['Items',`<div class="small muted" style="padding:6px 0">Gibt es im Spiel, wird aber gerade nicht verkauft: ${itsOff.slice(0, 5).map((i) => esc(i.name)).join(', ')}.</div>`, 'items']);
      const evs = data.events.filter((e) => m(`${e.label} ${e.de} ${e.defName} ${e.text}`));
      if (evs.length) sections.push([`Events (${fmt(evs.length)})`,evs.slice(0, 5).map((e) => eventRow(e)).join(''), 'events']);
      const ws = data.weather.filter((e) => m(`${e.label} ${e.defName} ${e.text}`));
      if (ws.length) sections.push([`Wetter (${ws.length})`,ws.slice(0, 4).map((e) => weatherRow(e)).join(''), 'wetter']);
      const trs = data.traits.filter((t) => m(`${t.name} ${t.defName} ${t.description}`));
      if (trs.length) sections.push([`Traits (${trs.length})`,trs.slice(0, 4).map((t) => uniRow(rich(t.name), '', t.addPrice, t.canAdd ? '!addtrait ' + slug(t.name) : '')).join(''), 'traits']);
      out.innerHTML = sections.length
        ? sections.map(([title, rows, tab]) => `<div class="uni-sec"><h3>${title}</h3>${rows}${go(tab, box.value)}</div>`).join('')
        : `<div class="empty" style="padding:18px 0 4px">${data.allItems ? 'Dazu habe ich nichts gefunden. Probier ein anderes Wort – oder schau unter „Befehle“.' : 'Im Store nicht gefunden. Ich schaue im ganzen Spiel nach …'}</div>`;
      fillPics(out); markCosts(out);
      // Gar kein Treffer: vielleicht gibt es das Item im Spiel, nur nicht im Store (große Dateien erst jetzt holen)
      if (!sections.length && !data.allItems) data.loadAllItems().then(() => { if (root.isConnected && data.allItems && norm(box.value) === q) draw(); });
    };
    box.addEventListener('input', debounce(draw, 150));
    root.addEventListener('click', (e) => {   // Suchwort in den nächsten Reiter mitnehmen
      const a = e.target.closest('a[data-q]');
      if (a) passQuery(a.dataset.q);
    });
    return () => window.removeEventListener('ys-merkliste', drawFavs);
  }
  return { html, bind };
}
