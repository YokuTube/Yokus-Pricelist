// Aktionsblock „Mit <Name> …“ unter dem Kopf fremder Kolonisten: Loben, Gespräche, Geschenk, Nachhilfe, Beleidigen, Duell.
import { fmt } from '../../core/html.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { actBtn, tileBtn, isMine } from '../actions.js';
import { game } from '../game-info.js';
import { opinionHtml } from './opinion.js';

/** Kachel „Loben“ (für fremde Kolonisten). */
function praiseBtnHtml(p) {
  if (!live.isLinked() || isMine(p) || !live.isAllowed('lob') || !p.name) return '';
  return tileBtn('lob', p.user ? '@' + p.user : p.name, { ico: '👏', label: 'Loben', tone: 'friend', title: `${p.name} loben` });
}

// Nachhilfe: eigener Kolonist unterrichtet in Fertigkeiten, in denen er deutlich besser ist
let tutorOpen = false;

function tutorSkills(p) {
  const t = game.info?.tutor || {};
  const minLevel = Number(t.minLevel) || 0, gap = Number(t.gap) || 0;
  const theirs = new Map((p.skills || []).map((s) => [s.label, s]));
  return (live.getMe()?.pawn?.skills || []).map((s) => ({ s, o: theirs.get(s.label) }))
    .filter(({ s, o }) => o && !s.disabled && !o.disabled && s.level >= minLevel && s.level >= o.level + gap)
    .sort((x, y) => (y.s.level - y.o.level) - (x.s.level - x.o.level))
    .map(({ s, o }) => ({ label: s.label, mine: s.level, theirs: o.level }));
}

function tutorTile(p) {
  const t = game.info?.tutor;
  if (!t || !live.isLinked() || !live.getMe()?.pawn || isMine(p) || !live.isAllowed('nachhilfe') || !p.name) return '';
  const price = Number(t.price) || 0;
  return `<button type="button" class="act-tile friend tutor-toggle${tutorOpen ? ' on' : ''}" data-tutor-toggle aria-expanded="${tutorOpen}" title="Nachhilfe geben: ${esc(p.name)} etwas beibringen"><span class="at-ico" aria-hidden="true">📚</span><span class="at-lab">Nachhilfe</span>${price ? `<span class="at-price"><i aria-hidden="true">🪙</i>${fmt(price)}</span>` : ''}</button>`;
}

function tutorBox(p) {
  const t = game.info?.tutor;
  if (!tutorOpen || !t || !tutorTile(p)) return '';
  const list = tutorSkills(p);
  const price = fmt(Number(t.price) || 0);
  return list.length
    ? `<div class="tutor-box"><p class="small muted">Du unterrichtest ${esc(p.name)} für <b>🪙 ${price}</b>. Deine Stufe → Stufe von ${esc(p.name)}.</p>
        <div class="tutor-skills">${list.map((k) => actBtn('nachhilfe', `${p.user ? '@' + p.user : p.name} ${k.label}`, `${k.label} ${k.mine} → ${k.theirs}`,
          { confirm: true, armedLabel: `🪙 ${price} – sicher?`, cls: 'tutor-skill', title: `${k.label}: ${price} Münzen` })).join('')}</div></div>`
    : `<div class="tutor-box"><p class="small muted">Gerade passt keine Fertigkeit: Du brauchst mindestens Stufe ${fmt(Number(t.minLevel) || 0)} und ${fmt(Number(t.gap) || 0)} Stufen mehr als ${esc(p.name)}.</p></div>`;
}

// Mit anderen Kolonisten interagieren (nur mit eigenem Kolonisten). Geschenk = RICS Extras, Gespräche = RICS.
const SOCIAL_ACTS = [['chitchat', 'Plaudern', '💬'], ['deeptalk', 'Tiefes Gespräch', '🧠'], ['buildrapport', 'Annähern', '🤝'], ['reassure', 'Trösten', '🫂'], ['flirt', 'Flirten', '💘']];

/** EIN Block „Mit <Name> …“: freundliche Kacheln zuerst (grün), Beleidigen und Herausfordern rot am Ende. */
export function actionBlockHtml(p) {
  if (!p?.name) return '';
  const linked = live.isLinked();
  if (!linked) return '';
  const hasPawn = !!live.getMe()?.pawn;
  const target = p.user ? '@' + p.user : (p.name || '');
  const nice = [], mean = [];
  const praise = praiseBtnHtml(p);
  if (praise) nice.push(praise);
  if (hasPawn && !isMine(p)) {
    for (const [cmd, label, ico] of SOCIAL_ACTS) if (live.isAllowed(cmd)) nice.push(tileBtn(cmd, target, { ico, label, title: `${label} mit ${p.name}` }));
    if (live.isAllowed('geschenk')) nice.push(tileBtn('geschenk', target, { ico: '🎁', label: 'Geschenk', price: game.giftPrice, confirm: true, armedLabel: 'Schenken?', tone: 'gift', title: `${p.name} etwas Zufälliges schenken (Bier, Schokolade, Jade …)` }));
    const tut = tutorTile(p);
    if (tut) nice.push(tut);
    if (live.isAllowed('insult')) mean.push(tileBtn('insult', target, { ico: '😠', label: 'Beleidigen', tone: 'foe', title: `${p.name} beleidigen` }));
    if (live.isAllowed('duel')) mean.push(tileBtn('duel', p.user || p.name || '', { ico: '⚔', label: 'Herausfordern', confirm: true, armedLabel: 'Wirklich?', tone: 'foe', title: `${p.name} zu einer Prügelei herausfordern` }));
  }
  if (mean.length) mean[0] = mean[0].replace('class="act-tile foe', 'class="act-tile foe sep');   // rote Kacheln beginnen eine neue Zeile
  const all = [...nice, ...mean];
  if (!all.length) return '';
  return `<div class="card act-block"><div class="ab-head">Mit <b>${esc(p.name)}</b> …<span class="ab-op">${opinionHtml(p)}</span></div><div class="ab-grid">${all.join('')}</div>${tutorBox(p)}</div>`;
}

/** Klick auf „Nachhilfe“ (auf-/zuklappen). true = behandelt. */
export function interactClick(e, { fullRepaint }) {
  if (!e.target.closest('[data-tutor-toggle]')) return false;
  tutorOpen = !tutorOpen;
  fullRepaint();
  return true;
}
