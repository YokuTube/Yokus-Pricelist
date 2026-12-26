// Charakter-Ansicht (auf „Ich“ und bei jedem Kolonisten): Kopf, Aktionsblock, 7 Reiter mit je 1–4 Bereichen.
//
// Ein Bereich ist eine Datei in diesem Ordner und exportiert `panel`:
//   id, label, ico          Kennung (steht auch im Browser-Speicher), Name, Symbol
//   html(p)                 Inhalt als HTML (p = Kolonist aus der Schnittstelle)
//   visible(p)              optional: nur zeigen, wenn true
//   start(ctx)              optional: nach jedem Zeichnen, solange offen (Daten nachladen, Abfragen starten – muss mehrfach aufrufbar sein)
//   click(e, ctx)           optional: Klick im Bereich; true = behandelt
//   keydown(e, ctx), beforeRepaint(ctx), afterAct(befehl, geklappt, ctx)   optional
// ctx = { host, pawn, repaint(), fullRepaint(), replace(), refreshBadges(), isOpen(id) }
// Neuer Bereich: Datei anlegen, unten importieren und in TABS eintragen.
import { esc } from '../ui.js';
import { morph } from '../../core/dom.js';
import { local } from '../../core/storage.js';
import { fillAll as fillPics } from '../../ui/pics.js';
import * as live from '../api.js';
import { noteFullName } from '../xref.js';
import { game, noteGame, interKey } from '../game-info.js';
import { runAct } from '../actions.js';
import { ui, keyOf } from './state.js';
import { heroHtml, heroClick, refreshBadges, ensureBadgeLog } from './hero.js';
import { actionBlockHtml, interactClick } from './interact.js';
import { panel as overview } from './overview.js';
import { panel as mood } from './mood.js';
import { panel as health } from './health.js';
import { panel as genes } from './genes.js';
import { panel as gear } from './gear.js';
import { panel as psyche } from './psyche.js';
import { panel as ideo } from './ideo.js';
import { panel as origin } from './origin.js';
import { panel as skills } from './skills.js';
import { panel as psycasts } from './psycasts.js';
import { panel as isekai } from './isekai.js';
import { panel as stats } from './stats.js';
import { panel as goals } from './goals.js';
import { panel as relations } from './relations.js';
import { panel as log } from './log.js';
import { panel as story } from './story.js';
import { panel as style } from './style.js';
import { panel as work } from './work.js';
import { pollOpinion } from './opinion.js';

const TABS = [
  { id: 'overview', label: 'Überblick', ico: '👤', panels: [overview, mood] },
  { id: 'body', label: 'Körper', ico: '❤️', panels: [health, genes, gear] },
  { id: 'char', label: 'Charakter', ico: '🧠', panels: [psyche, ideo, origin] },
  { id: 'skills', label: 'Können', ico: '🛠️', panels: [skills, psycasts, isekai, stats] },
  { id: 'goals', label: 'Ziele', ico: '🎯', panels: [goals] },
  { id: 'life', label: 'Leben', ico: '📖', panels: [relations, log, story] },
  { id: 'style', label: 'Aussehen & Arbeit', ico: '✂️', panels: [style, work] },
];

// ---------- Welcher Reiter/Bereich ist offen? (gemerkt) ----------
const TAB_KEY = 'ys-live-sub', AREA_KEY = 'ys-live-area';
let curTab = local.get(TAB_KEY) || 'overview';
const areaPref = local.getJson(AREA_KEY, {});   // Reiter-id -> Bereichs-id
// Alter gespeicherter Wert (frühere Unterreiter-id, z. B. 'mood') -> neuer Reiter + Bereich
if (!TABS.some((t) => t.id === curTab)) {
  const t = TABS.find((x) => x.panels.some((a) => a.id === curTab));
  if (t) { areaPref[t.id] = curTab; curTab = t.id; } else curTab = 'overview';
}

const panelsOf = (p, tab) => tab.panels.filter((a) => !a.visible || a.visible(p));
const visibleTabs = (p) => TABS.filter((t) => panelsOf(p, t).length);
const activeTab = (p) => { const v = visibleTabs(p); return v.find((t) => t.id === curTab) || v[0]; };
/** Der gerade offene Bereich. */
const activePanel = (p) => { const tab = activeTab(p), as = panelsOf(p, tab); return as.find((a) => a.id === areaPref[tab.id]) || as[0]; };

// ---------- HTML ----------
function tabsHtml(p) {
  const cur = activeTab(p);
  return `<div class="ch-tabs ch-iconbar" role="tablist" aria-label="Bereiche des Charakters">${visibleTabs(p).map((t) =>
    `<button type="button" role="tab" class="ch-tab" data-sub="${t.id}" aria-selected="${t === cur}" title="${esc(t.label)}"><span class="ct-ico" aria-hidden="true">${t.ico}</span><span class="ct-lab">${esc(t.label)}</span></button>`).join('')}</div>`;
}

/** Inhalt des offenen Reiters: Bereichs-Umschalter (nur bei mehr als einem sichtbaren Bereich) + offener Bereich. */
function tabPanelHtml(p) {
  const as = panelsOf(p, activeTab(p)), cur = activePanel(p);
  const sw = as.length > 1 ? `<div class="log-switch page-subs">${as.map((a) => `<button type="button" class="seg${cur === a ? ' on' : ''}" data-area="${a.id}" aria-pressed="${cur === a}"><span aria-hidden="true">${a.ico}</span> ${esc(a.label)}</button>`).join('')}</div>` : '';
  // Ein Fehler in einem Bereich (z. B. unerwartete Daten einer Mod) darf nur diesen Bereich treffen, nie die ganze Ansicht
  let body;
  try { body = cur.html(p); } catch (err) { console.warn('Bereich', cur.id, err); body = '<div class="empty">Dieser Bereich ist gerade nicht verfügbar.</div>'; }
  return sw + body;
}

function characterHtml(p) {
  return `<div class="ch" data-key="${esc(keyOf(p))}">${heroHtml(p)}${actionBlockHtml(p)}${tabsHtml(p)}<div class="ch-panel card" role="tabpanel">${tabPanelHtml(p)}</div></div>`;
}

// ---------- Zeichnen ----------
const contextOf = (host) => ({
  host, pawn: host._pawn,
  repaint: () => { if (host.isConnected) repaint(host); },
  fullRepaint: () => { if (host.isConnected) fullRepaint(host); },
  replace: () => replacePanel(host),
  refreshBadges: () => refreshBadges(host),
  isOpen: (id) => host.isConnected && !!host._pawn && activePanel(host._pawn).id === id,
});

function afterPaint(host) {
  fillPics(host);
  pollOpinion(host, () => refreshBadges(host));
  ensureBadgeLog(host);
  startInterPoll(host);
  refreshBadges(host);
  if (host._pawn) activePanel(host._pawn).start?.(contextOf(host));
}

/** Inhalt des offenen Bereichs per morph neu zeichnen (kein Flackern, Zustand der Knöpfe bleibt). */
function repaint(host) {
  const p = host._pawn, box = host.querySelector('.ch-panel');
  if (!p || !box) return;
  activePanel(p).beforeRepaint?.(contextOf(host));
  morph(box, tabPanelHtml(p));
  afterPaint(host);
}

/** Bereich gewechselt: Inhalt komplett ersetzen. */
function replacePanel(host) {
  host.querySelector('.ch-panel').innerHTML = tabPanelHtml(host._pawn);
  afterPaint(host);
}

function fullRepaint(host) {
  if (!host._pawn) return;
  morph(host, characterHtml(host._pawn));
  afterPaint(host);
}

/** GameInfo (Lob-Zähler, Nachhilfe, Preise) für die Charakterseite: alle 15 s, nur solange sie offen ist. */
function startInterPoll(host) {
  if (host._interPoll) return;
  host._interPoll = true;
  let last = interKey(game.info);
  live.poll({
    path: '/api/game', every: 15000,
    alive: () => { const ok = host.isConnected; if (!ok) host._interPoll = false; return ok; },
    onResult: (r) => {
      if (r.status !== 200 || !r.data) return;
      noteGame(r.data);
      const k = interKey(r.data);
      if (k !== last) { last = k; fullRepaint(host); }
    },
  });
}

/** Kolonist `p` in `host` anzeigen bzw. aktualisieren. */
export function mountCharacter(host, p) {
  host._pawn = p;
  noteFullName(keyOf(p), p.fullName);
  fullRepaint(host);
  if (host._bound) return;
  host._bound = true;
  host.addEventListener('click', (e) => onClick(e, host));
  host.addEventListener('keydown', (e) => { if (host._pawn) activePanel(host._pawn).keydown?.(e, contextOf(host)); });
}

function onClick(e, host) {
  const pawn = host._pawn;
  if (!pawn) return;
  const ctx = contextOf(host), panel = activePanel(pawn);
  if (heroClick(e, ctx) || interactClick(e, ctx)) return;
  const act = e.target.closest('[data-act]');
  if (act) {   // Knöpfe außerhalb des Bereichs (Kopf, Aktionsblock) brauchen ein Neuzeichnen des Ganzen für „Sicher?“/„…“
    runAct(host, act, act.closest('.ch-panel') ? ctx.repaint : ctx.fullRepaint, (cmd, ok) => panel.afterAct?.(cmd, ok, ctx));
    return;
  }
  if (panel.click?.(e, ctx)) return;
  const area = e.target.closest('[data-area]'), tab = e.target.closest('[data-sub]'), entry = e.target.closest('[data-trait]');
  if (area) {
    areaPref[activeTab(pawn).id] = area.dataset.area; local.setJson(AREA_KEY, areaPref); ui.open = null;
    ctx.replace();
  } else if (tab) {
    curTab = tab.dataset.sub; local.set(TAB_KEY, curTab);
    host.querySelectorAll('.ch-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sub === curTab)));
    ctx.replace();
  } else if (entry) {
    ui.open = ui.open === entry.dataset.trait ? null : entry.dataset.trait;
    ctx.repaint();
  }
}
