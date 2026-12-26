// Ansicht „Ereignisse“: Chronik der letzten Briefe (/api/events alle 10 s, nur solange offen) und Gespräche.
import { fmt } from '../../core/html.js';
import { morph } from '../../core/dom.js';
import * as live from '../api.js';
import { esc, agoDe, agoShort } from '../ui.js';
import { isBadEventImg } from '../images.js';
import { linkText, xrefHtml, xrefVersion } from '../xref.js';
import { openKeys } from '../open-keys.js';
import { socialListHtml } from '../social.js';

const KIND_LABEL = { threat: 'Gefahr', bad: 'Schlecht', good: 'Gut', neutral: 'Neutral' };

// ---------- Symbole der Briefe ----------
const LETTER_KIND = {
  threat: { label: 'Gefahr', title: 'Gefahr / Katastrophe' },
  bad: { label: 'Schlecht', title: 'Schlecht' },
  good: { label: 'Gut', title: 'Gut' },
  neutral: { label: 'Neutral', title: 'Neutral' },
};
/** Großes Symbol einer Brief-Art als SVG: Gefahr rotes Dreieck, Schlecht oranger Pfeil nach unten, Gut grüner Haken, Neutral graue Scheibe. */
function kindIconHtml(kind, cls = '') {
  const k = LETTER_KIND[kind] ? kind : 'neutral';
  const sv = {
    threat: '<path d="M16 3 30 28H2z" class="ki-f"/><path d="M16 12v8" class="ki-s"/><circle cx="16" cy="24" r="1.4" class="ki-d"/>',
    bad: '<path d="M3 8h26L16 29z" class="ki-f"/><path d="M16 12v8" class="ki-s"/>',
    good: '<circle cx="16" cy="16" r="13" class="ki-f"/><path d="M9.500 16.500 14 21l8.500-9.500" class="ki-s"/>',
    neutral: '<circle cx="16" cy="16" r="13" class="ki-f"/><circle cx="16" cy="16" r="3.500" class="ki-d"/>',
  }[k];
  return `<svg class="kind-ico k-${k} ${cls}" viewBox="0 0 32 32" role="img" aria-label="${esc(LETTER_KIND[k].title)}"><title>${esc(LETTER_KIND[k].title)}</title>${sv}</svg>`;
}
/** Kleines Symbol je Art des Ereignisses (aus def/Titel), für die Karte neben dem Brief-Symbol. */
const EV_THEME = [
  [/raid|überfall|plünder|belager|invasion|angriff|infestation|ambush|hinterhalt|manhunter|mech/i, '⚔'],
  [/disease|krank|seuche|grippe|pest|malaria|pawn ist krank|infekt|cluster|parasit/i, '🦠'],
  [/trader|händler|handel|karawane|caravan|kaufmann|schiff|orbital|bettler/i, '💰'],
  [/wander|beitritt|schließt sich|rekrut|flüchtling|refugee|join|aufgenommen/i, '🚪'],
  [/weather|wetter|regen|schnee|sturm|gewitter|kälte|hitze|frost|nebel|flash|blitz|dürre|eclipse|finsternis|aurora|polarlicht|nieselregen/i, '🌦'],
  [/fest|party|feier|concert|konzert|ritual|hochzeit|bankett|tanz/i, '🎉'],
  [/geburt|baby|geboren/i, '👶'],
  [/tod|gestorben|tot\b|starb/i, '✝'],
  [/quest|auftrag|mission/i, '📜'],
  [/tier|animal|tame|rudel|herde|schwarm|manhunter|fledermaus/i, '🐾'],
  [/brand|feuer|fire|explos|kurzschluss|short/i, '🔥'],
  [/ernte|pflanz|crop|blight|seuche|saat/i, '🌾'],
  [/schiff|absturz|crash|drop|ship|chunk|pod|lieferung|abwurf/i, '📦'],
];
function eventTheme(e) {
  const hay = `${e?.def || ''} ${e?.letterDef || ''} ${e?.label || ''}`;
  for (const [re, emo] of EV_THEME) if (re.test(hay)) return emo;
  return '';
}

let evFilter = 'all';
const evOpen = new Set();   // aufgeklappte Einträge (über Schlüssel, übersteht Aktualisierungen)
// Schlüssel ohne „ago“ (das ändert sich ständig): Tag | Titel | laufende Nummer gleicher Einträge am selben Tag (von den ältesten her)
let evKeys = new Map();
const evKey = (e) => evKeys.get(e) ?? `${e.day}|${e.label}|0`;
function indexEvents(list) {
  evKeys = new Map();
  const seen = new Map();
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i], base = `${e.day}|${e.label}`, n = seen.get(base) || 0;
    seen.set(base, n + 1);
    evKeys.set(e, `${base}|${n}`);
  }
}

let evView = 'letters'; // 'letters' = Briefe, 'social' = Gespräche unter Kolonisten
let evSocial = [];

// Ziel des Briefs (img: pawn) ist der Kolonist, um den es geht – genauer als die Namenssuche (Rufname + voller Name)
const evPawns = (e) => {
  const m = e?.img;
  if (!m || m.type !== 'pawn' || !m.id || !m.name) return [];
  const first = String(m.name).trim().split(/\s+/)[0];
  return [{ id: m.id, name: m.name }, { id: m.id, name: first }];
};

function socialHtml() {
  if (!evSocial.length) return '<div class="empty">Noch keine Gespräche aufgezeichnet.</div>';
  return socialListHtml(evSocial);
}

// Paket B: eine Symbolzeile (Briefe/Gespräche | Art-Filter mit Zähler), Karten mit Farbband und großem Symbol
function eventsLiveHtml(list) {
  const shop = list.filter((e) => !isShopLetter(e));
  const cnt = { all: shop.length, threat: 0, bad: 0, good: 0, neutral: 0 };
  for (const e of shop) cnt[kindOf(e)]++;
  const vbtn = ([k, ico, l]) => `<button type="button" class="ev-ib seg${evView === k ? ' on' : ''}" data-evv="${k}" aria-pressed="${evView === k}" title="${l}"><span class="ev-ib-i" aria-hidden="true">${ico}</span><span class="ev-ib-l">${l}</span></button>`;
  const fbtn = (k) => `<button type="button" class="ev-ib seg${evFilter === k ? ' on' : ''}" data-evf="${k}" aria-pressed="${evFilter === k}" title="${k === 'all' ? 'Alle' : LETTER_KIND[k].title}" aria-label="${k === 'all' ? 'Alle' : LETTER_KIND[k].title}: ${cnt[k]}">`
    + `<span class="ev-ib-i" aria-hidden="true">${k === 'all' ? '☰' : kindIconHtml(k)}</span><span class="ev-ib-n">${cnt[k]}</span></button>`;
  const bar = `<div class="ev-bar" role="toolbar" aria-label="Ansicht und Filter"><span class="ev-grp">${[['letters', '✉️', 'Briefe'], ['social', '💬', 'Gespräche']].map(vbtn).join('')}</span>`
    + (evView === 'letters' ? `<span class="ev-sep" aria-hidden="true"></span><span class="ev-grp" role="group" aria-label="Nach Art filtern">${['all', 'threat', 'bad', 'good', 'neutral'].map(fbtn).join('')}</span>` : '') + '</div>';
  if (evView === 'social') return bar + socialHtml();
  return bar + eventsLettersHtml(list);
}

// Käufe/Lieferungen der Zuschauer (RICS-Briefe „Rimazon Delivery/Pet Delivery/Surgery …“, Rechnungstext mit „RIMAZON …“, „Customer:/Kunde:“) gehören nicht in den Kurier
export const isShopLetter = (e) => /rimazon/i.test(`${e?.label || ''} ${e?.text || ''}`) || /^\s*(Customer|Kunde)\s*:/im.test(e?.text || '');
const sentences = (t) => (String(t || '').replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+(?:["“”»«)]*)|[^.!?]+$/g) || []).map((x) => x.trim()).filter(Boolean);

function eventsLettersHtml(list) {
  list = list.filter((e) => !isShopLetter(e));
  indexEvents(list);
  if (!list.length) return '<div class="empty">Noch keine Briefe aufgezeichnet.</div>';
  const shown = list.filter((e) => evFilter === 'all' || kindOf(e) === evFilter);
  if (!shown.length) return '<div class="empty">Keine Ereignisse in dieser Art.</div>';
  return lettersBody(shown);
}

// Bild zum Ereignis (Feld img: pawn | img | null). Nur echte Bilder; Kolonist ohne Porträt = Initial.
function evFigHtml(e, big) {
  const m = e.img;
  if (!m || typeof m !== 'object') return '';
  let inner = '', cap = '';
  if (m.type === 'pawn' && (m.id || m.name)) {
    cap = m.name || '';
    const src = m.portrait && m.id ? live.portraitUrl(m.id, m.portrait) : '';
    if (src && isBadEventImg(src)) return '';
    inner = src
      ? `<img class="np-img" data-evimg src="${esc(src)}" alt="${esc(cap)}">`
      : `<span class="np-ph" aria-hidden="true">${esc(String(cap || '?').trim().charAt(0).toUpperCase())}</span>`;
  } else if (m.type === 'img' && m.img) {
    cap = m.name || '';
    const src = live.imgUrl(m.img);
    if (isBadEventImg(src)) return '';
    inner = `<img class="np-img" data-evimg src="${esc(src)}" alt="${esc(cap)}">`;
  } else return '';
  return `<figure class="np-fig${big ? ' big' : ''}">${inner}${big && cap ? `<figcaption class="small muted">${m.type === 'pawn' && m.id ? xrefHtml(cap, m.id, true) : esc(cap)}</figcaption>` : ''}</figure>`;
}

const kindOf = (e) => (KIND_LABEL[e.kind] ? e.kind : 'neutral');
const rubric = (k) => `<span class="np-rub k-${k}">${esc(KIND_LABEL[k])}</span>`;

// Kompakte Karte: Farbband, großes Symbol, Titel, eine Zeile Text; Antippen klappt den ganzen Brief auf
function letterCard(e) {
  const key = evKey(e), open = evOpen.has(key), k = kindOf(e);
  const lo = { span: true, pawns: evPawns(e) };
  const theme = eventTheme(e);
  const teaser = sentences(e.text)[0] || '';
  const more = !!e.text && e.text.replace(/\s+/g, ' ').trim() !== teaser;
  return `<article class="evc k-${k}${open ? ' open' : ''}">
    <button type="button" class="evc-main" data-evopen="${esc(key)}" aria-expanded="${open}">
      <span class="evc-sym">${kindIconHtml(k)}</span>
      <span class="evc-body"><span class="evc-title">${theme ? `<i class="evc-theme" aria-hidden="true">${theme}</i> ` : ''}${linkText(e.label, lo)}</span>${open ? '' : `<span class="evc-text">${linkText(teaser, lo)}</span>`}</span>
      <span class="evc-ago" title="vor ${esc(agoDe(e.ago))}"><i aria-hidden="true">⏱</i> ${esc(agoShort(e.ago))}</span>
      <span class="evc-chev" aria-hidden="true">${more || open ? (open ? '▾' : '▸') : ''}</span>
    </button>
    ${open && e.text ? `<div class="evc-open">${evFigHtml(e, false)}<p class="evc-full">${linkText(e.text, { pawns: evPawns(e) })}</p></div>` : ''}
  </article>`;
}

// Gefahr/Katastrophe: Zeitungs-Extrablatt mit Bild und Schlagzeile (alles andere bleibt kompakt)
function threatPaper(e) {
  const key = evKey(e), open = evOpen.has(key), k = 'threat';
  const lo = { span: true, pawns: evPawns(e) };
  const sn = sentences(e.text);
  const teaser = sn.slice(0, 2).join(' ');
  const more = !!e.text && e.text.replace(/\s+/g, ' ').trim() !== teaser;
  const body = !e.text ? '' : open ? `<p class="np-text">${linkText(e.text, lo)}</p>` : `<p class="np-text">${linkText(teaser, lo)}${more ? ' …' : ''}</p>`;
  return `<section class="np-issue evn-threat" aria-label="Extrablatt Tag ${fmt(e.day)}">
    <header class="np-head"><div class="np-name">${kindIconHtml('threat', 'np-ki')} Extrablatt</div><div class="np-sub">Tag ${fmt(e.day)}</div></header>
    <article class="np-art np-lead k-${k}"><button type="button" class="np-btn" data-evopen="${esc(key)}" aria-expanded="${open}">
      ${evFigHtml(e, true)}${rubric(k)}<h3 class="np-h">${linkText(e.label, lo)}</h3>
      ${body}<span class="np-meta small muted"><i aria-hidden="true">⏱</i> ${esc(agoShort(e.ago))}${e.text && (more || open) ? ` · ${open ? 'weniger' : 'weiterlesen'}` : ''}</span></button></article></section>`;
}

function lettersBody(shown) {
  let lastDay = null;
  return shown.map((e) => {
    const head = e.day !== lastDay ? `<div class="evd-head"><span>Tag ${fmt(e.day)}</span></div>` : '';
    lastDay = e.day;
    return head + (kindOf(e) === 'threat' ? threatPaper(e) : letterCard(e));
  }).join('');
}

export function ereignisseView() {
  const html = `<div class="live-page"><h2 class="section-title" style="margin:0 0 10px">Ereignisse</h2><div id="ev-host"><div class="empty">Lade …</div></div></div>`;
  function bind(root) {
    const host = root.querySelector('#ev-host');
    let list = null, last = '';
    const draw = (force) => {
      if (!list) return;
      const key = JSON.stringify([list, evSocial, evView, evFilter, [...evOpen], xrefVersion(), openKeys.size]);
      if (!force && key === last) return;
      last = key;
      morph(host, eventsLiveHtml(list));
    };
    live.poll({
      path: '/api/events', every: 10000, alive: () => host.isConnected,
      onResult: (r) => {
        if (r.unchanged || r.status !== 200 || !r.data) return;
        list = Array.isArray(r.data.events) ? r.data.events : [];
        evSocial = Array.isArray(r.data.social) ? r.data.social : [];
        draw(false);
      },
    });
    host.addEventListener('click', (e) => {
      const f = e.target.closest('[data-evf]'), o = e.target.closest('[data-evopen]'), vv = e.target.closest('[data-evv]');
      if (!f && !o && !vv) return;
      if (vv) evView = vv.dataset.evv;
      else if (f) evFilter = f.dataset.evf;
      else { const k = o.dataset.evopen; if (evOpen.has(k)) evOpen.delete(k); else evOpen.add(k); }
      draw(true);
    });
  }
  return { html, bind };
}
