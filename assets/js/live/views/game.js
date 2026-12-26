// Ansicht „Spiel“: Übersicht, Forschung, Vorräte, Fraktionen & Besucher, Koloniewert.
import { morph } from '../../core/dom.js';
import { local } from '../../core/storage.js';
import * as live from '../api.js';
import { esc, subTabsHtml } from '../ui.js';
import { noteGame } from '../game-info.js';
import { runAct } from '../actions.js';
import { duelStripHtml, slotsCardHtml, noteDuel, betInput, betKey, betPick, slotPick } from '../bets.js';
import { conditionsHtml, condClick } from '../game/conditions.js';
import { overviewHtml, recentEventsHtml, goalsHtml, stockHtml } from '../game/overview.js';
import { researchHtml, researchClick } from '../game/research.js';
import { factionsHtml, visitorsHtml } from '../game/factions.js';
import { wealthHtml } from '../game/wealth.js';
import { isShopLetter } from '../letters.js';

const SPIEL_SUBS = [['overview', 'Übersicht'], ['research', 'Forschung'], ['stock', 'Vorräte'], ['factions', 'Fraktionen & Besucher'], ['history', 'Koloniewert']];
const SUB_KEY = 'ys-spiel-sub';
let spielSub = local.choice(SUB_KEY, SPIEL_SUBS.map((x) => x[0]), 'overview');

function spielHtml(g, res) {
  const gEvs = (g.events || []).filter((e) => !isShopLetter(e));
  const tabs = subTabsHtml(SPIEL_SUBS, spielSub, 'spsub');
  let body;
  if (spielSub === 'research') body = `<section class="card ch-sec rs-card"><h4>Forschung</h4>${researchHtml(res, g)}</section>`;
  else if (spielSub === 'stock') body = `<section class="card ch-sec"><h4>Vorräte</h4>${stockHtml(g.stock)}</section>`;
  else if (spielSub === 'factions') body = `<div class="grid cols-2 fit"><section class="card ch-sec"><h4>Fraktionen</h4>${factionsHtml(g.factions)}</section>${visitorsHtml(g.visitors, g.factions)}</div>`;
  else if (spielSub === 'history') body = `<section class="card ch-sec"><h4>Koloniewert-Verlauf</h4>${wealthHtml(g.wealthHistory, gEvs)}</section>`;
  else body = `${overviewHtml(g)}${duelStripHtml(g)}${slotsCardHtml(g)}
    <div class="grid cols-2 fit" style="margin-top:12px">
      <section class="card ch-sec"><h4>Gerade los</h4>${conditionsHtml(g.conditions)}</section>
      <section class="card ch-sec"><h4>Was zuletzt passiert ist</h4>${recentEventsHtml(gEvs)}</section>
      ${Array.isArray(g.goals) ? `<section class="card ch-sec" style="grid-column:1/-1"><h4>Gemeinschaftsziele</h4>${goalsHtml(g.goals)}</section>` : ''}
      <section class="card ch-sec"><h4>Erzähler</h4><p style="margin:0"><b>${esc(g.storyteller)}</b></p><p class="muted small" style="margin:4px 0 0">Schwierigkeit: ${esc(g.difficulty)}</p></section>
    </div>`;
  return tabs + body;
}

export function spielView() {
  const html = `<div class="live-page"><div id="spiel-host"><div class="empty">Lade …</div></div></div>`;
  function bind(root) {
    const host = root.querySelector('#spiel-host');
    let game = null, research = null, last = '';
    const draw = (force) => {
      if (!game) return;
      const key = JSON.stringify([game, research]);
      if (!force && key === last) return;
      last = key;
      morph(host, spielHtml(game, research));
    };
    live.poll({
      path: '/api/game', every: 5000, alive: () => host.isConnected,
      onResult: (r) => {
        if (r.unchanged || r.status !== 200 || !r.data) return;
        game = r.data;
        noteGame(game); noteDuel(game);
        draw(false);
      },
    });
    // Forschung: eigene Abfrage alle 30 s, nur solange „Spiel“ offen ist
    live.poll({
      path: '/api/research', every: 30000, alive: () => host.isConnected,
      onResult: (r) => {
        if (r.unchanged) return;
        if (r.status === 200 && r.data) research = r.data;
        else if (r.status === 404) research = null;
        else return;
        draw(false);
      },
    });
    // Knopf „Anschieben“: Wartezeit/Verknüpfung kommen mit /api/me
    let boostKey = '';
    live.onWhile(host, 'me', () => { const k = `${live.isLinked()}|${live.getMe()?.researchWaitHours}|${live.getMe()?.pawn?.id}`; if (k !== boostKey) { boostKey = k; draw(true); } });
    live.onWhile(host, 'change', () => draw(true));
    for (const t of ['input', 'change']) host.addEventListener(t, (e) => betInput(e, e.target.closest('.slot-card') ? 'slot' : 'duel', () => draw(true)));
    host.addEventListener('keydown', betKey);
    host.addEventListener('click', (e) => {
      if (betPick(e, () => draw(true))) return;
      if (slotPick(e, () => draw(true))) return;
      if (condClick(e, () => draw(true))) return;
      const ab = e.target.closest('[data-act]');
      if (ab) { runAct(host, ab, () => draw(true)); return; }
      const sb = e.target.closest('[data-spsub]');
      if (sb) {
        if (sb.dataset.spsub !== spielSub) { spielSub = sb.dataset.spsub; local.set(SUB_KEY, spielSub); draw(true); }
        return;
      }
      researchClick(e, () => draw(true));
    });
  }
  return { html, bind };
}
