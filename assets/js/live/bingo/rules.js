// Bingo-Regeln: alten und neuen Stand der Kolonie vergleichen und Felder abhaken. Reine Rechnung ohne Anzeige und Speicher.
import { isShopLetter, letterKeys } from '../letters.js';
import { fieldOf } from './fields.js';

/** Zahlen und Listen, die sich vergleichen lassen. */
function snapshot(g, pawns) {
  const ids = (test) => pawns.filter(test).map((p) => p.id || p.user), n = (v) => Number(v) || 0;
  return {
    day: n(g.day), colony: g.colony || '', n: pawns.length, colonists: n(g.colonists), animals: n(g.animals), wealth: n(g.wealth),
    downed: ids((p) => p.state === 'downed'), mental: ids((p) => p.state === 'mental'), sad: ids((p) => p.moodPct != null && p.moodPct < 20),
    asleep: ids((p) => p.state === 'sleeping').length, happy: ids((p) => p.moodPct >= 60).length,
    praise: Object.values(g.praise || {}).reduce((s, v) => s + n(v), 0), kills: pawns.reduce((s, p) => s + n(p.kills), 0),
    goals: (g.goals || []).filter((x) => x.done).map((x) => x.title), dead: (g.memorials || []).map((m) => `${m.name}|${m.diedDay}`),
    duel: g.duel?.a && g.duel?.b ? `${g.duel.a.id}|${g.duel.b.id}` : '', research: g.research?.label || '', researchPct: n(g.research?.pct),
    conds: (g.conditions || []).map((c) => c.kind).filter(Boolean), weather: g.weatherDef || '',
  };
}

const talkKey = (t) => `${t.kind}|${t.text}`;
/** Neue Gespräche: alles vor der Stelle, an der die alte Liste beginnt (neueste stehen vorne). */
function newTalk(list, old) {
  const keys = list.map(talkKey), m = Math.min(4, old.length);
  if (!m) return list;
  const at = keys.findIndex((_, i) => old.slice(0, Math.min(m, keys.length - i)).every((k, j) => keys[i + j] === k));
  return at < 0 ? list : list.slice(0, at);
}

/** Karte `s` mit dem neuen Stand vergleichen (ändert `s`). Rückgabe: ids der neu abgehakten Felder. */
export function advance(s, { game, pawns, letters, talk }) {
  const now = snapshot(game, pawns), keys = letterKeys(letters), first = !s.base || now.day < s.prev.day || now.colony !== s.prev.colony;
  let fresh = [];
  if (!first) {   // beim Start und nach dem Laden eines älteren Spielstands nur merken, nichts abhaken
    const newLetters = letters.filter((e) => !s.seen.includes(keys.get(e)) && !isShopLetter(e) && (e.day == null || Number(e.day) >= s.base.day));
    const defs = [...newLetters.map((e) => e.def || ''), ...now.conds.filter((k) => !s.prev.conds.includes(k)), now.weather !== s.prev.weather ? now.weather : ''];
    const c = { letters: newLetters, talk: newTalk(talk, s.talk), defs, now, prev: s.prev, base: s.base };
    fresh = s.card.filter((id) => !s.done.includes(id) && fieldOf(id)?.hit(c));
    s.done.push(...fresh);
  } else s.base = now;
  s.prev = now; s.seen = [...keys.values()]; s.talk = talk.slice(0, 8).map(talkKey);
  return fresh;
}
