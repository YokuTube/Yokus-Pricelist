// Ansicht „Start“: Suche über alles, Einführung, Item-Streifen, Schaufenster, Glossar.
import { esc, rich, cap, slug, fmt } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { local } from '../core/storage.js';
import { makeMatcher } from '../core/search.js';
import { cmdBtn, pickBtn } from '../ui/buttons.js';
import { karmaBadge } from '../ui/symbols.js';
import { icon } from '../ui/icons.js';
import { fillAll as fillPics } from '../ui/pics.js';
import { eventPic, weatherPic } from '../ui/event-pics.js';
import { onWhile } from '../live/api.js';
import { norm, passQuery } from './parts.js';
import { showItemRow, bindQuantity } from './quantity.js';

function uniRow(title, sub, price, cmd, link, pic = '') {
  const body = `<div class="uni-title">${title}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}`;
  return `<div class="uni-row"><div class="uni-main${pic ? ' with-pic' : ''}">${pic ? `${pic}<div>${body}</div>` : body}</div>
    ${price ? `<div class="price">${fmt(price)}</div>` : ''}<div class="uni-act">${cmd ? cmdBtn(cmd) : link || ''}</div></div>`;
}

/** Schaufenster: je ein Beispiel-Ausschnitt, damit man sofort sieht, was alles geht. */
function showcase(data) {
  const on = (cmd) => data.commands.list.some((c) => c.cmd === cmd && c.enabled);
  const sold = data.items.filter((i) => i.enabled);
  const preferred = ['Steel', 'MedicineIndustrial', 'Silver', 'WoodLog', 'ComponentIndustrial', 'Beer'];
  const itemPick = [];
  preferred.forEach((d) => { const f = sold.find((i) => i.defName === d); if (f) itemPick.push(f); });
  sold.forEach((i) => { if (itemPick.length < 3 && !itemPick.includes(i)) itemPick.push(i); });
  const cheapest = (k) => data.events.filter((e) => e.karma === k).sort((a, b) => a.cost - b.cost)[0];
  const evPick = ['Good', 'Neutral', 'Bad', 'Doom'].map(cheapest).filter(Boolean);
  const wPref = ['Clear', 'Rain', 'RainyThunderstorm'];
  const wPick = wPref.map((d) => data.weather.find((w) => w.defName === d)).filter(Boolean);
  data.weather.forEach((w) => { if (wPick.length < 3 && !wPick.includes(w)) wPick.push(w); });
  const chips = (arr) => `<div class="cmd-row">${arr.join('')}</div>`;
  const card = (title, tab, desc, body, more) => `
    <article class="card show-card"><h3><a href="#/${tab}">${icon(tab, 20)}${esc(title)}</a></h3><p>${esc(desc)}</p>${body}${more ? `<a class="more" href="#/${tab}">${esc(more)} →</a>` : ''}</article>`;
  const out = [];
  if (itemPick.length) out.push(card('Items kaufen', 'items', 'Rohstoffe, Medizin, Waffen und mehr – direkt in die Kolonie oder an deinen Pawn.',
    itemPick.map((i) => showItemRow(i)).join(''), `Alle ${fmt(sold.length)} Items ansehen`));
  if (evPick.length) out.push(card('Events auslösen', 'events', 'Gutes wie Schlechtes passiert sofort im Spiel – für Coins.',
    evPick.map((e) => uniRow(`${esc(cap(e.label))} ${karmaBadge(e.karma)}`, esc(e.text || ''), e.cost, '!event ' + e.cmdName, '', eventPic(e.defName, e.label, e.karma, 44))).join(''), `Alle ${fmt(data.events.length)} Events ansehen`));
  if (wPick.length) out.push(card('Wetter ändern', 'wetter', 'Vom Sonnenschein bis zum Sturm.',
    wPick.map((w) => uniRow(esc(cap(w.label)), esc(w.text || ''), w.cost, '!weather ' + w.cmdName, '', weatherPic(w.defName, w.label, w.karma, 44, w.text))).join(''), `Alle ${fmt(data.weather.length)} Wetterlagen ansehen`));
  const own = [['!mypawn', '!mypawn'], ['!genderswap', '!genderswap'], ['!sethair list', '!sethair list'], ['!dyehair list', '!dyehair list'], ['!addtrait', '!addtrait ']]
    .filter(([, c]) => on(c.trim().split(' ')[0].slice(1)));
  if (own.length) out.push(card('Deinen Pawn gestalten', 'befehle', 'Aussehen, Eigenschaften und Werte deines Kolonisten ändern und ansehen.',
    chips(own.map(([l, c]) => pickBtn(l, c))), 'Alle Befehle ansehen'));
  const soc = [['!duel Name', '!duel '], ['!flirt', '!flirt'], ['!deeptalk', '!deeptalk'], ['!chitchat', '!chitchat'], ['!buildrapport', '!buildrapport']]
    .filter(([, c]) => on(c.trim().slice(1)));
  if (soc.length) out.push(card('Mit anderen Pawns', 'befehle', 'Plaudern, flirten, heiraten – oder zum Faustkampf herausfordern.',
    chips(soc.map(([l, c]) => pickBtn(l, c))), 'Soziales & Duelle ansehen'));
  const team = [on('goal') ? ['!goal', '!goal'] : null, on('vote') ? ['Abstimmung: einfach die Zahl schreiben', '2'] : null].filter(Boolean);
  if (team.length) out.push(card('Gemeinsam mit dem Chat', 'befehle', 'Abstimmen, welches Event als Nächstes kommt, und gemeinsame Ziele erreichen.',
    chips(team.map(([l, c]) => pickBtn(l, c))), 'Mehr ansehen'));
  out.push(card('Rassen & Eigenschaften', 'rassen', `Such dir aus ${fmt(data.races.length)} Rasse(n) mit ihren Xenotypen deinen Pawn aus und gib ihm unter ${fmt(data.traits.length)} Eigenschaften die passende.`,
    chips([pickBtn('!join', '!join'), pickBtn('!races', '!races')]), 'Rassen ansehen'));
  return out.join('');
}

/** Einführung als vier Symbolkarten. */
function introCardsHtml() {
  const card = (ico, title, text, extra = '') => `<li class="ic-card"><span class="ic-ico" aria-hidden="true">${ico}</span><b class="ic-t">${title}</b><span class="ic-x">${text}</span>${extra}</li>`;
  return `<ol class="intro-cards">
    ${card('🎮', 'Beitreten', 'Schreib <code>!join</code> in den Chat – dann bekommst du einen eigenen Kolonisten.')}
    ${card('🪙', 'Coins sammeln', 'Du bekommst sie fürs Dabeisein. <code>!bal</code> zeigt dir, wie viele.')}
    ${card('🔍', 'Stöbern', 'Items, Events, Wetter und Traits – alles mit Preis, nichts auswendig lernen.')}
    ${card('📋', 'Kopieren', 'Befehl antippen, im Chat einfügen, abschicken. Fertig.')}
  </ol>`;
}

/** Item-Streifen; Symbole setzt fillPics ein (auch nachträglich, wenn die Live-Mod online geht). */
function itemTeaserHtml(items, total) {
  if (!items.length) return '';
  const tiles = items.map((i) => `<a class="tz-tile" href="#/items" title="${esc(i.name)} – ${fmt(i.price)} Coins" data-tdef="${esc(i.defName)}"><span class="tz-pic" aria-hidden="true" data-pickey="t_${esc(i.defName)}" data-pcls="tz-img" data-psize="48"></span><b class="tz-name">${esc(i.name)}</b><span class="tz-price small muted">${fmt(i.price)} 🪙</span></a>`).join('');
  return `<div class="tz-teaser"><div class="tz-strip">${tiles}</div><a class="small tz-all" href="#/items">Alle ${fmt(total)} Items →</a></div>`;
}

export function startView(data) {
  const sold = data.items.filter((i) => i.enabled);
  const pickDefs = ['Steel', 'MedicineIndustrial', 'Silver', 'WoodLog', 'ComponentIndustrial', 'Beer'];
  const teaserItems = pickDefs.map((d) => sold.find((i) => i.defName === d)).filter(Boolean);
  sold.forEach((i) => { if (teaserItems.length < 6 && !teaserItems.includes(i)) teaserItems.push(i); });
  const teaser = sold.length ? `<h2 style="margin:22px 0 10px;font-size:1.15rem">Im Angebot</h2>${itemTeaserHtml(teaserItems, sold.length)}` : '';
  const html = `
    <section class="card uni">
      <label for="u-search" class="uni-label">Was willst du tun? Einfach suchen:</label>
      <input class="search" type="search" id="u-search" placeholder="z. B. heilen, Regen, Waffe, Heirat, Pawn …" autocomplete="off" enterkeyhint="search">
      <div id="u-results" aria-live="polite"></div>
    </section>

    <p id="welcome-show" class="small" style="margin:10px 0 0" hidden><button type="button" class="linklike" id="welcome-show-btn">Einführung wieder anzeigen</button></p>
    <section class="card hero" id="welcome" style="margin-top:14px">
      <div class="ev-top"><h2>Willkommen im Yokus Store</h2><button type="button" class="btn small-btn" id="welcome-hide" title="Blendet die Einführung aus. Du kannst sie jederzeit wieder einblenden.">Ausblenden</button></div>
      <p class="intro" style="margin:0">Hier siehst du, was du im Stream mit deinen Coins machen kannst: Items kaufen, Events und Wetter auslösen und deinen eigenen Kolonisten steuern. Nichts auswendig lernen – vier Schritte genügen:</p>
      ${introCardsHtml()}
    </section>

    ${teaser}
    <h2 style="margin:22px 0 10px;font-size:1.15rem">Die wichtigsten Befehle</h2>
    <div class="cmd-row">
      ${['!join', '!bal', '!mypawn', '!mypawn needs', '!lookup item steel', '!event list', '!commands'].map((c) => cmdBtn(c)).join('')}
    </div>

    <h2 class="section-title">Das ist möglich</h2>
    <p class="intro" style="margin-top:-4px">Ein Blick ins Schaufenster – tippe auf einen Befehl, um ihn zu kopieren, oder auf die Überschrift für die ganze Liste.</p>
    <div class="grid cols-2">${showcase(data)}</div>

    <h2 style="margin:22px 0 10px;font-size:1.15rem">Kurz erklärt</h2>
    <div class="card"><dl class="glossary" style="margin:0">
      <dt>Coins</dt><dd>Die Währung. Damit bezahlst du Items, Events, Operationen und mehr.</dd>
      <dt>Karma</dt><dd>Gutes tun (Heilen, Helfen, gute Events) belohnt dich, Schlechtes (Überfälle, Katastrophen) kostet Karma. Manche Befehle brauchen ein Mindest-Karma. Mit <code>!karmasettings</code> siehst du die Regeln.</dd>
      <dt>Pawn</dt><dd>Dein Kolonist im Spiel. Er gehört dir, bis er stirbt oder du ihn mit <code>!leave</code> abgibst.</dd>
      <dt>Pause (Cooldown)</dt><dd>Viele Events und Befehle kann man nicht dauernd wiederholen. Die Pause zählt in Spieltagen.</dd>
      <dt>Katastrophe</dt><dd>So heißen die gefährlichsten Events (englisch „Doom“) – sie können die Kolonie ernsthaft bedrohen und sind teuer.</dd>
    </dl></div>
    ${data.failed.length ? `<p class="warn" style="margin-top:16px">Einige Daten konnten nicht geladen werden (${data.failed.map(esc).join(', ')}). Manche Tabs sind deshalb leer.</p>` : ''}
  `;
  function bind(root) {
    bindQuantity(root); // Menge im Schaufenster
    onWhile(root, 'change', () => fillPics(root));   // Live-Mod geht später online: fehlende Symbole nachladen
    // Einführung ausblendbar (wird im Browser gemerkt)
    const welcome = root.querySelector('#welcome'), showLink = root.querySelector('#welcome-show');
    const setWelcome = (visible, remember) => {
      welcome.hidden = !visible; showLink.hidden = visible;
      if (remember) local.set('ys-welcome', visible ? 'show' : 'hide');
    };
    setWelcome(local.get('ys-welcome') !== 'hide', false);
    root.querySelector('#welcome-hide').addEventListener('click', () => setWelcome(false, true));
    root.querySelector('#welcome-show-btn').addEventListener('click', () => setWelcome(true, true));

    const box = root.querySelector('#u-search'), out = root.querySelector('#u-results');
    const go = (tab, q) => `<a href="#/${tab}" data-q="${esc(q)}" class="small">Alle Treffer ansehen →</a>`;
    const draw = () => {
      const q = norm(box.value);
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
      if (evs.length) sections.push([`Events (${fmt(evs.length)})`,evs.slice(0, 5).map((e) => uniRow(`${esc(cap(e.label))} ${karmaBadge(e.karma)}`, esc(e.text || ''), e.cost, '!event ' + e.cmdName, '', eventPic(e.defName, e.label, e.karma, 44))).join(''), 'events']);
      const ws = data.weather.filter((e) => m(`${e.label} ${e.defName} ${e.text}`));
      if (ws.length) sections.push([`Wetter (${ws.length})`,ws.slice(0, 4).map((e) => uniRow(`${esc(cap(e.label))} ${karmaBadge(e.karma)}`, esc(e.text || ''), e.cost, '!weather ' + e.cmdName, '', weatherPic(e.defName, e.label, e.karma, 44, e.text))).join(''), 'wetter']);
      const trs = data.traits.filter((t) => m(`${t.name} ${t.defName} ${t.description}`));
      if (trs.length) sections.push([`Traits (${trs.length})`,trs.slice(0, 4).map((t) => uniRow(rich(t.name), '', t.addPrice, t.canAdd ? '!addtrait ' + slug(t.name) : '')).join(''), 'traits']);
      out.innerHTML = sections.length
        ? sections.map(([title, rows, tab]) => `<div class="uni-sec"><h3>${title}</h3>${rows}${go(tab, box.value)}</div>`).join('')
        : '<div class="empty" style="padding:18px 0 4px">Dazu habe ich nichts gefunden. Probier ein anderes Wort – oder schau unter „Befehle“.</div>';
    };
    box.addEventListener('input', debounce(draw, 150));
    out.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-q]');
      if (a) passQuery(a.dataset.q);
    });
  }
  return { html, bind };
}
