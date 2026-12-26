// Ansichten „Events“ und „Wetter“ (gleiche Karten, gleicher Filter nach Wirkung).
import { esc, rich, plain, cap, days } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { makeMatcher } from '../core/search.js';
import { cmdBtn } from '../ui/buttons.js';
import { coin, clock, kar, karSym } from '../ui/symbols.js';
import { eventPic, weatherPic } from '../ui/event-pics.js';
import { EVENT_TYPES } from './data.js';
import { needHtml, budgetBar, bindBudget } from './budget.js';
import { starBtn, isFavorite, favFlag } from './favorites.js';
import { newsBadge } from './news.js';
import { norm, takeQuery, filterPanel, openPanels, uniqSorted, countBy, options, pagedList, choiceGroup, toggleButtons } from './parts.js';

/** RimWorld-Text mit großem Anfangsbuchstaben (auch wenn davor Farb-Tags stehen). */
function richCap(label) {
  const html = rich(label);
  return html.replace(/^((?:<[^>]+>)*)([a-zäöüß])/, (m, tags, c) => tags + c.toUpperCase());
}

/** Englischer Beschreibungstext aus einer Mod (keine Übersetzung vorhanden)? Dann lieber weglassen als Englisch zu zeigen. */
function looksEnglish(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^a-zäöüß' ]+/g, ' ')} `;
  const en = (t.match(/ (the|and|of|is|are|with|that|to|in|for|will|can|from|by|this|their|which|an|it|its|be|as|on|or) /g) || []).length;
  const de = (t.match(/ (der|die|das|und|ist|sind|mit|von|zu|im|für|wird|kann|den|dem|ein|eine|nicht|auf|oder|sich|es|des) /g) || []).length;
  return en >= 2 && en > de * 2;
}

/** Verdrahtet Budgetzeile und Merklisten-Filter (kind = 'event' | 'weather'); Rückgabe: passes(eintrag) für den Filter. */
function bindExtras(root, kind, apply) {
  const flags = toggleButtons(root, 'flag', apply), fits = bindBudget(root, apply);
  const onFav = () => { if (flags.has('__fav')) apply(); };
  window.addEventListener('ys-merkliste', onFav);
  return {
    passes: (e) => fits(e.cost) && (!flags.has('__fav') || isFavorite(`${kind}:${e.defName}`)),
    stop: () => window.removeEventListener('ys-merkliste', onFav),
  };
}

function eventCard(e, cmdName, news) {
  const key = `${cmdName}:${e.defName}`;
  const title = cap(plain(e.label));
  const de = e.de && norm(e.de) !== norm(title) ? `<div class="sub">${esc(e.de)}</div>` : '';
  const pause = e.cooldownDays > 0 ? clock(`${e.cooldownDays} d`, `Pause: ${days(e.cooldownDays)} (Spieltage) warten, bevor es wieder geht`) : '';
  const type = e.type && e.type !== 'weather' && e.type !== 'misc' ? `<span class="chip accent">${esc(EVENT_TYPES[e.type] || '')}</span>` : '';
  const text = looksEnglish(e.text) ? '' : e.text;   // englischer Mod-Text ohne Übersetzung: weglassen
  return `
    <article class="card ev-card kar-${kar(e.karma).cls}${e.type === 'weather' ? ' has-wpic' : ''}">
      <div class="ev-top"><div class="ev-head">${e.type === 'weather' ? weatherPic(e.defName, e.label, e.karma, 56, e.text) : eventPic(e.defName, e.label, e.karma, 56)}<div><h3>${richCap(e.label)} ${newsBadge(news, key)}</h3>${de}</div></div><span class="ev-side">${karSym(e.karma)}${starBtn(key, title)}</span></div>
      ${text ? `<p>${esc(text)}</p>` : ''}
      <div class="meta">${type}${e.mod !== 'RimWorld' ? `<span class="chip">${esc(e.mod)}</span>` : ''}${pause}</div>
      <div class="ev-top" style="align-items:center"><div class="cmd-row">${cmdBtn(`!${cmdName} ${e.cmdName || e.defName}`)}</div><span class="ev-cost">${coin(e.cost, 'big')}${needHtml(e.cost)}</span></div>
    </article>`;
}

/** Filter nach Wirkung: vier Symbol-Knöpfe mit Zähler (umbrechen statt aus dem Bild zu laufen). */
function karmaChips(idPrefix, list = []) {
  const cnt = countBy(list, (e) => e.karma);
  return `<div class="filters-row kar-filter" id="${idPrefix}-karma" role="group" aria-label="Wirkung">
    <button type="button" class="chip-btn kar-btn" data-k="" aria-pressed="true" title="Alle"><span class="kb-sym" aria-hidden="true">☰</span><b>${list.length}</b></button>
    ${['Good', 'Neutral', 'Bad', 'Doom'].map((k) => `<button type="button" class="chip-btn kar-btn k-${kar(k).cls}" data-k="${k}" aria-pressed="false" title="${esc(kar(k).label)} – ${esc(kar(k).hint)}" aria-label="${esc(kar(k).label)}: ${cnt.get(k) || 0}"><span class="kb-sym" aria-hidden="true">${kar(k).sym}</span><b>${cnt.get(k) || 0}</b></button>`).join('')}
  </div>`;
}

export function eventsView(data) {
  const ev = data.events, { news } = data;
  const mods = countBy(ev, (e) => e.mod);
  const types = countBy(ev, (e) => e.type);
  const html = `
    <details class="help-box">
      <summary>So funktionieren Events</summary>
      <ul>
        <li>Tippe auf den Befehl-Knopf (z. B. <code>!event aurora</code>), füge ihn im Chat ein – das Event passiert im Spiel, und die Coins werden abgezogen.</li>
        <li><strong>Gut</strong> belohnt dein Karma, <strong>Schlecht</strong> und <strong>Katastrophe</strong> kosten Karma. Katastrophen sind sehr gefährlich und teuer.</li>
        <li><strong>Pause</strong> heißt: Danach muss ein paar Spieltage gewartet werden, bevor dasselbe Event wieder geht (falls der Streamer das eingeschaltet hat).</li>
        <li>Alle Events auf einmal im Chat: <code>!event list</code>. Etwas Bestimmtes suchen: <code>!lookup event raid</code>.</li>
      </ul>
    </details>
    <div class="toolbar">
      <input class="search" type="search" id="e-search" placeholder="Event suchen …" autocomplete="off" enterkeyhint="search">
      ${budgetBar(favFlag())}
      ${karmaChips('e', ev)}
      ${filterPanel(`<div class="filters-row">
        <select class="select" id="e-type" aria-label="Art">${`<option value="">Alle Arten</option>` + Object.entries(EVENT_TYPES).filter(([k]) => types.has(k)).map(([k, v]) => `<option value="${k}">${esc(v)} (${types.get(k)})</option>`).join('')}</select>
        <select class="select" id="e-mod" aria-label="Herkunft">${options(uniqSorted([...mods.keys()]), mods, 'Alle Herkünfte')}</select>
        <select class="select" id="e-sort" aria-label="Sortierung"><option value="price-asc">Preis ↑</option><option value="price-desc">Preis ↓</option><option value="name">Name A–Z</option></select>
      </div>`, 'Art, Herkunft & Sortierung')}
    </div>
    <div id="e-count" class="result-count"></div>
    <div id="e-list" class="grid cols-2"></div>`;

  function bind(root) {
    const $ = (s) => root.querySelector(s);
    let karma = '';
    const show = pagedList($('#e-list'), $('#e-count'), (e) => eventCard(e, 'event', news), 'Nichts gefunden. Probier einen anderen Suchbegriff oder Filter.');
    const apply = () => {
      const q = norm($('#e-search').value), type = $('#e-type').value, mod = $('#e-mod').value, sort = $('#e-sort').value, m = makeMatcher(q);
      const list = ev.filter((e) => extras.passes(e) && (!karma || e.karma === karma) && (!type || e.type === type) && (!mod || e.mod === mod) &&
        m(`${plain(e.label)} ${e.de} ${e.defName} ${e.text} ${e.mod}`));
      list.sort(sort === 'name' ? (a, b) => plain(a.label).localeCompare(plain(b.label), 'de')
        : sort === 'price-desc' ? (a, b) => b.cost - a.cost || plain(a.label).localeCompare(plain(b.label), 'de')
          : (a, b) => a.cost - b.cost || plain(a.label).localeCompare(plain(b.label), 'de'));
      show(list);
    };
    const extras = bindExtras(root, 'event', () => apply());
    takeQuery($('#e-search')); openPanels(root);
    $('#e-search').addEventListener('input', debounce(apply));
    ['#e-type', '#e-mod', '#e-sort'].forEach((s) => $(s).addEventListener('change', apply));
    choiceGroup($('#e-karma'), 'k', (v) => { karma = v; apply(); });
    apply();
    return extras.stop;
  }
  return { html, bind };
}

export function weatherView(data) {
  const w = data.weather, { news } = data;
  const mods = countBy(w, (e) => e.mod);
  const html = `
    <details class="help-box">
      <summary>So änderst du das Wetter</summary>
      <ul><li>Tippe auf den Befehl-Knopf (z. B. <code>!weather rain</code>) und füge ihn im Chat ein. Das Wetter wechselt, die Coins werden abgezogen.</li>
      <li>Teile des Namens reichen: „rain“ findet auch „foggy rain“. Gefährliche Wetterlagen sind als „Schlecht“ oder „Katastrophe“ markiert.</li></ul>
    </details>
    <div class="toolbar">
      <input class="search" type="search" id="w-search" placeholder="Wetter suchen …" autocomplete="off" enterkeyhint="search">
      ${budgetBar(favFlag())}
      ${karmaChips('w', w)}
      <div class="filters-row"><select class="select" id="w-mod" aria-label="Herkunft">${options(uniqSorted([...mods.keys()]), mods, 'Alle Herkünfte')}</select></div>
    </div>
    <div id="w-count" class="result-count"></div>
    <div id="w-list" class="grid cols-2"></div>`;
  function bind(root) {
    const $ = (s) => root.querySelector(s);
    let karma = '';
    const show = pagedList($('#w-list'), $('#w-count'), (e) => eventCard({ ...e, type: 'weather', cooldownDays: 0, de: '' }, 'weather', news), 'Nichts gefunden.');
    const apply = () => {
      const q = norm($('#w-search').value), mod = $('#w-mod').value, m = makeMatcher(q);
      show(w.filter((e) => extras.passes(e) && (!karma || e.karma === karma) && (!mod || e.mod === mod) && m(`${plain(e.label)} ${e.defName} ${e.text}`))
        .sort((a, b) => a.cost - b.cost || plain(a.label).localeCompare(plain(b.label), 'de')));
    };
    const extras = bindExtras(root, 'weather', () => apply());
    takeQuery($('#w-search'));
    $('#w-search').addEventListener('input', debounce(apply));
    $('#w-mod').addEventListener('change', apply);
    choiceGroup($('#w-karma'), 'k', (v) => { karma = v; apply(); });
    apply();
    return extras.stop;
  }
  return { html, bind };
}
