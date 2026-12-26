// Ansicht „Kolonie“: Unterreiter Kolonisten, Tiere, Ranglisten; #/kolonie/<id> zeigt einen Kolonisten.
import { fmt } from '../../core/html.js';
import { morph, scrollPageTo } from '../../core/dom.js';
import { local } from '../../core/storage.js';
import * as live from '../api.js';
import { esc, clamp, tone, subTabsHtml } from '../ui.js';
import { portraitHtml } from '../images.js';
import { noteColony } from '../xref.js';
import { game, noteGame } from '../game-info.js';
import { runAct } from '../actions.js';
import { duelCardHtml, noteDuel, betInput, betKey, betPick } from '../bets.js';
import { animalsHtml, animalsClick, pateInput } from '../animals.js';
import { mountCharacter } from '../character/view.js';
import { ranksHtml } from './ranks.js';

// ---------- Kachel eines Kolonisten ----------
const STATE_ICO = { downed: ['🩹', 'bad'], sleeping: ['💤', 'neutral'], mental: ['⚡', 'doom'], away: ['🚶', 'neutral'], dead: ['☠', 'doom'] };
/** Stimmungsfarbe wie im Charakter: schlecht/mittel nie grün. */
const moodCol = (v) => (v < 20 ? 'ext' : v < 35 ? 'maj' : v < 50 ? 'min' : v < 65 ? 'mid' : 'good');
function colonyTileHtml(p, meUser) {
  const mine = p.user && p.user === meUser;
  const st = STATE_ICO[p.state];
  const hp = clamp(p.healthPct), md = p.moodPct == null ? null : clamp(p.moodPct);
  return `<a data-key="${esc(p.id || p.user)}" class="card kol-tile${mine ? ' mine' : ''}" href="#/kolonie/${encodeURIComponent(p.id || p.user)}" title="${esc(p.name)}${p.stateLabel ? ' – ' + esc(p.stateLabel) : ''}">
    <span class="kt-pic">${portraitHtml(p, 'kt-portrait')}${st ? `<i class="kt-state s-${st[1]}" title="${esc(p.stateLabel || p.state)}">${st[0]}</i>` : ''}${mine ? '<span class="kt-me">Du</span>' : ''}</span>
    <b class="kt-name">${esc(p.name)}</b>
    <span class="kt-sub small muted">${p.user ? '@' + esc(p.displayName || p.user) : 'Kolonist'}</span>
    <span class="kt-bars">
      <span class="kt-br" title="Gesundheit ${Math.round(hp)} %"><span class="kt-ic" aria-hidden="true">❤</span><span class="kt-b c-${tone(hp)}"><i style="width:${hp}%"></i></span><span class="kt-n">${Math.round(hp)}</span></span>
      ${md == null ? '' : `<span class="kt-br" title="Stimmung ${Math.round(md)} %"><span class="kt-ic" aria-hidden="true">☺</span><span class="kt-b m-${moodCol(md)}"><i style="width:${md}%"></i></span><span class="kt-n">${Math.round(md)}</span></span>`}
    </span>
    ${p.job ? `<span class="kt-job small muted" title="${esc(p.job)}">${esc(p.job)}</span>` : '<span class="kt-job small muted">&nbsp;</span>'}
  </a>`;
}

export function kolonieView() {
  let user = '';
  try { user = decodeURIComponent(location.hash.replace(/^#\/?/, '').split('/')[1] || ''); } catch { user = ''; }   // kaputte %-Folge in der Adresse: Kolonie-Liste
  return user ? pawnDetail(user) : colonyList();
}

// ---------- Unterreiter ----------
const KOL_SUBS = [['pawns', 'Kolonisten'], ['animals', 'Tiere'], ['ranks', 'Ranglisten']];
const SUB_KEY = 'ys-kol-sub';
let kolSub = local.choice(SUB_KEY, KOL_SUBS.map((x) => x[0]), 'pawns');

/** Kolonie › Tiere öffnen (Klick auf einen Tiernamen irgendwo auf der Seite). */
export function showAnimals() {
  kolSub = 'animals'; local.set(SUB_KEY, kolSub);
  if (/^#\/?kolonie\/?$/.test(location.hash)) window.dispatchEvent(new Event('hashchange'));
  else location.hash = '#/kolonie';
}

function colonyList() {
  const html = `<div class="live-page">
    <div class="kol-head"><h2 class="section-title" style="margin:0">Die Kolonie</h2><span class="small muted" id="kol-count"></span></div>
    <div id="kol-duel"></div>
    <div id="kol-subs">${subTabsHtml(KOL_SUBS, kolSub, 'kolsub')}</div>
    <div id="kol-grid" class="kol-grid" data-sub="pawns"><div class="empty" style="grid-column:1/-1">Lade …</div></div>
    <div id="kol-ranks" data-sub="ranks"></div>
    <section id="tiere-sec" data-sub="animals">
      <div class="kol-head"><span class="small muted" id="tiere-count"></span></div>
      <div id="tiere" class="an-grid"><div class="empty">Lade …</div></div>
    </section></div>`;
  function bind(root) {
    const grid = root.querySelector('#kol-grid'), count = root.querySelector('#kol-count'), ranks = root.querySelector('#kol-ranks');
    const showSub = () => {
      root.querySelectorAll('[data-sub]').forEach((el) => { el.hidden = el.dataset.sub !== kolSub; });
      root.querySelector('#kol-subs').innerHTML = subTabsHtml(KOL_SUBS, kolSub, 'kolsub');
    };
    showSub();
    root.querySelector('#kol-subs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-kolsub]');
      if (!b || b.dataset.kolsub === kolSub) return;
      kolSub = b.dataset.kolsub; local.set(SUB_KEY, kolSub); showSub();
    });
    let last = '', plist = [], colony = null;
    const drawRanks = () => morph(ranks, ranksHtml(plist, game.info?.praise));
    const draw = (data) => {
      colony = data;
      const list = Array.isArray(data?.pawns) ? data.pawns : [];
      const me = live.getMe()?.user;
      const key = JSON.stringify([list, me]);
      if (key === last) return;
      last = key;
      count.textContent = list.length ? `${fmt(list.length)} Kolonist${list.length === 1 ? '' : 'en'}` : '';
      morph(grid, list.length ? list.map((p) => colonyTileHtml(p, me)).join('')
        : `<div class="empty" style="grid-column:1/-1">Noch keine Kolonisten zu sehen. Mit <code>${esc(live.prefix())}join</code> im Chat kannst du die Erste oder der Erste sein.</div>`);
      plist = list; noteColony(list);
      drawRanks();
    };
    live.poll({
      path: '/api/colony', every: 2000, alive: () => grid.isConnected,
      onResult: (r) => { if (r.status === 200 && !r.unchanged) draw(r.data); },
    });
    // „me“ kommt jede Sekunde: Kacheln und Tiere nur neu zeichnen, wenn sich ändert, wer ich bin
    let whoKey = '';
    live.onWhile(grid, 'me', () => {
      drawDuel();
      const me = live.getMe(), k = `${live.isLinked()}|${me?.user}|${me?.pawn?.id}`;
      if (k === whoKey) return;
      whoKey = k;
      if (colony) draw(colony);
      drawAnimals(true);
    });
    live.onWhile(grid, 'change', () => { drawDuel(); drawAnimals(true); });

    // Tiere: eigene 5-s-Abfrage von /api/game, solange diese Ansicht sichtbar ist
    const box = root.querySelector('#tiere'), tcount = root.querySelector('#tiere-count');
    let animals = null, alast = '';
    const drawAnimals = (force) => {
      if (!Array.isArray(animals)) return;
      const key = JSON.stringify(animals);
      if (!force && key === alast) return;
      alast = key;
      tcount.textContent = animals.length ? `${fmt(animals.length)} Tier${animals.length === 1 ? '' : 'e'}` : '';
      morph(box, animalsHtml(animals));
    };
    // Duell-Karte oben (Wetten), Daten aus derselben /api/game-Abfrage
    const duelBox = root.querySelector('#kol-duel');
    let dlast = '';
    const drawDuel = (force) => {
      const next = duelCardHtml(game.info);
      if (!force && next === dlast) return;
      dlast = next;
      morph(duelBox, next);
    };
    live.poll({
      path: '/api/game', every: 5000, alive: () => grid.isConnected,
      onResult: (r) => {
        if (r.status === 200 && r.data && !r.unchanged) {
          noteGame(r.data); noteDuel(r.data);
          animals = r.data.animalList; drawAnimals(false); drawDuel(); drawRanks();
        }
      },
    });
    for (const t of ['input', 'change']) duelBox.addEventListener(t, (e) => betInput(e, 'duel', () => drawDuel(true)));
    duelBox.addEventListener('keydown', betKey);
    duelBox.addEventListener('click', (e) => {
      if (betPick(e, () => drawDuel(true))) return;
      const ab = e.target.closest('[data-act]');
      if (ab) runAct(duelBox, ab, () => drawDuel(true));
    });
    box.addEventListener('input', pateInput);
    box.addEventListener('click', (e) => {
      const ab = e.target.closest('[data-act]');
      if (ab) { runAct(box, ab, () => drawAnimals(true)); return; }
      animalsClick(e, () => drawAnimals(true));
    });
  }
  return { html, bind };
}

// ---------- Seite eines Kolonisten ----------
let pdHash = null;
function pawnDetail(user) {
  const html = `<div class="live-page"><p class="back"><a href="#/kolonie">← Alle Kolonisten</a></p><div id="pd-host"><div class="empty">Lade …</div></div></div>`;
  function bind(root) {
    if (pdHash !== location.hash) scrollPageTo({ top: 0 });   // nur bei neuer Adresse, nicht beim Neuzeichnen derselben Seite
    pdHash = location.hash;
    const host = root.querySelector('#pd-host');
    let last = '', cur = null, vk = null;
    // Verknüpfung oder eigener Kolonist ändert sich: Ansicht neu zeichnen (z. B. Knopf „Herausfordern“)
    const linkKey = () => (live.isLinked() && live.getMe()?.pawn ? 'me' : '-');
    live.onWhile(host, 'me', () => { const k = linkKey(); if (cur && k !== vk) { vk = k; mountCharacter(host, cur); } });
    live.poll({
      path: '/api/pawn/' + encodeURIComponent(user), every: 2000, alive: () => host.isConnected,
      onResult: (r) => {
        if (r.unchanged) return;
        const key = r.status + JSON.stringify(r.data);
        if (key === last) return;
        last = key;
        if (r.status === 200 && r.data) { cur = r.data; vk = linkKey(); mountCharacter(host, r.data); }
        else if (r.status === 404) host.innerHTML = '<div class="empty">Diesen Kolonisten gibt es nicht (mehr).</div>';
      },
    });
  }
  return { html, bind };
}
