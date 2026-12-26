// Ansicht „Traits“: alle kaufbaren Eigenschaften; oben die eigenen (trait-panel.js).
import { esc, rich, plain, slug } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { makeMatcher } from '../core/search.js';
import { cmdBtn } from '../ui/buttons.js';
import { coin } from '../ui/symbols.js';
import { norm, takeQuery, pagedList, choiceGroup, toggleButtons } from './parts.js';
import { traitTone, traitLegacy, TRAIT_SYM, TRAIT_LABEL } from './trait-tone.js';
import { traitPanel } from './trait-panel.js';

function traitCard(t) {
  const tone = t.tone || traitTone(t);
  const stats = t.stats.length ? `<div><div class="small muted">Wirkung</div><ul style="margin:4px 0 0;padding-left:18px">${t.stats.map((s) => `<li>${rich(s)}</li>`).join('')}</ul></div>` : '';
  const conf = t.conflicts.length ? `<div class="small muted">Verträgt sich nicht mit: ${t.conflicts.map((c) => rich(c)).join(', ')}</div>` : '';
  const slugName = slug(t.name) || slug(t.defName);
  const price = (ok, v) => (ok ? coin(v) : '<span class="muted" title="nicht möglich">–</span>');
  return `
    <article class="card ev-card tr-card tone-${tone}${t.legacy ? ' legacy' : ''}">
      <div class="ev-top"><h3><span class="tr-sym" role="img" aria-label="${esc(TRAIT_LABEL[tone])}" title="${esc(TRAIT_LABEL[tone])}" data-pickey="tr_${esc(t.defName)}_${t.degree}" data-pcls="tr-img" data-psize="40">${TRAIT_SYM[tone]}</span> ${rich(t.name)}</h3>${t.mod !== 'RimWorld' ? `<span class="chip">${esc(t.mod)}</span>` : ''}${t.legacy ? '<span class="chip" title="Aus einer früheren Mod-Version – wird beim ersten Laden umgewandelt">veraltet</span>' : ''}</div>
      <div class="rt small"><p>${rich(t.description)}</p></div>
      ${stats}${conf}
      <div class="kv tr-prices">
        <span title="Hinzufügen">＋ ${price(t.canAdd, t.addPrice)}</span>
        <span title="Entfernen">－ ${price(t.canRemove, t.removePrice)}</span>
      </div>
      <div class="cmd-row">${t.canAdd ? cmdBtn('!addtrait ' + slugName) : ''}${t.canRemove ? cmdBtn('!removetrait ' + slugName) : ''}</div>
    </article>`;
}

export function traitsView(data) {
  const tr = data.traits;
  tr.forEach((t) => { t.tone = traitTone(t); t.legacy = traitLegacy(t); });
  const panel = traitPanel(data);
  const html = `
    ${panel.html}
    <details class="help-box">
      <summary>So änderst du die Eigenschaften deines Pawns</summary>
      <ul>
        <li><code>!addtrait Name</code> fügt eine hinzu, <code>!removetrait Name</code> entfernt eine, <code>!replacetrait alt neu</code> tauscht.</li>
        <li>Ein Pawn kann nur eine begrenzte Anzahl haben, und manche Eigenschaften schließen einander aus (steht in der Karte).</li>
        <li>Mehr zu einer Eigenschaft: <code>!trait Name</code>.</li>
      </ul>
    </details>
    <div class="toolbar">
      <input class="search" type="search" id="t-search" placeholder="Eigenschaft suchen …" autocomplete="off" enterkeyhint="search">
      <div class="filters-row kar-filter" id="t-tone" role="group" aria-label="Wirkung">
        <button type="button" class="chip-btn kar-btn" data-tone="" aria-pressed="true" title="Alle"><span class="kb-sym" aria-hidden="true">☰</span><b>${tr.length}</b></button>
        ${['good', 'neutral', 'bad'].map((k) => `<button type="button" class="chip-btn kar-btn k-${k}" data-tone="${k}" aria-pressed="false" title="${esc(TRAIT_LABEL[k])}" aria-label="${esc(TRAIT_LABEL[k])}: ${tr.filter((t) => t.tone === k).length}"><span class="kb-sym" aria-hidden="true">${TRAIT_SYM[k]}</span><b>${tr.filter((t) => t.tone === k).length}</b></button>`).join('')}
      </div>
      <div class="filters-row">
        <button type="button" class="chip-btn" data-f="canAdd" aria-pressed="false">kann man hinzufügen</button>
        <button type="button" class="chip-btn" data-f="canRemove" aria-pressed="false">kann man entfernen</button>
        <select class="select" id="t-sort" aria-label="Sortierung"><option value="name">Name A–Z</option><option value="add">Preis hinzufügen ↑</option><option value="remove">Preis entfernen ↑</option></select>
      </div>
    </div>
    <div id="t-count" class="result-count"></div>
    <div id="t-list" class="grid cols-2"></div>`;
  function bind(root) {
    const $ = (s) => root.querySelector(s);
    panel.bind(root);
    let tone = '';
    const show = pagedList($('#t-list'), $('#t-count'), traitCard, 'Nichts gefunden.');
    const flags = toggleButtons(root, 'f', () => apply());
    const apply = () => {
      const q = norm($('#t-search').value), sort = $('#t-sort').value, m = makeMatcher(q);
      const list = tr.filter((t) => (!tone || t.tone === tone) && [...flags].every((f) => t[f]) && m(plain(`${t.name} ${t.defName} ${t.description} ${t.stats.join(' ')}`)));
      list.sort(sort === 'add' ? (a, b) => (a.canAdd ? a.addPrice : 1e12) - (b.canAdd ? b.addPrice : 1e12)
        : sort === 'remove' ? (a, b) => (a.canRemove ? a.removePrice : 1e12) - (b.canRemove ? b.removePrice : 1e12)
          : (a, b) => plain(a.name).localeCompare(plain(b.name), 'de'));
      // veraltete/abgelegte Eigenschaften ans Ende (Reihenfolge sonst unverändert)
      show([...list.filter((t) => !t.legacy), ...list.filter((t) => t.legacy)]);
    };
    takeQuery($('#t-search'));
    $('#t-search').addEventListener('input', debounce(apply));
    $('#t-sort').addEventListener('change', apply);
    choiceGroup($('#t-tone'), 'tone', (v) => { tone = v; apply(); });
    apply();
  }
  return { html, bind };
}
