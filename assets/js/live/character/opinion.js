// „Mag dich“: was fremde Kolonisten über den eigenen denken – im Block „Mit <Name> …“ (beide Richtungen) und klein an den Kacheln.
import { morph } from '../../core/dom.js';
import * as live from '../api.js';
import { esc, relSign, relTone, relSentence } from '../ui.js';
import { isMine } from '../actions.js';
import { logCache, keyOf } from './state.js';

const about = (owner, other) => (logCache.get(keyOf(owner))?.relations || []).find((r) => r.id === keyOf(other) || (r.user && r.user === other.user));

/** Leer, solange das Spiel keine Meinung liefert – nichts raten. */
export function opinionHtml(p) {
  const me = live.getMe()?.pawn;
  if (!me || !p || isMine(p)) return '';
  const a = about(p, me), b = a ? null : about(me, p);
  const theirs = a ? a.opinion : b?.theirs, mine = a ? a.theirs : b?.opinion;
  const part = (v, text) => (v == null || !Number.isFinite(Number(v)) ? '' : `<span class="op"><b class="rel-op ${relTone(v)}">${relSign(v)}</b> ${esc(text)}</span>`);
  return part(theirs, relSentence(p.name, 'dich', Number(theirs))) + part(mine, relSentence('Du', p.name, Number(mine), true));
}

/** Meinungen und Abzeichen eines fremden Kolonisten aktuell halten (alle 15 s, eine Anfrage für beides). */
export function pollOpinion(host, onLog) {
  const p = host._pawn, key = p && keyOf(p);
  if (!key || host._opinionOf === key || !live.getMe()?.pawn || isMine(p)) return;
  host._opinionOf = key;
  live.poll({
    path: '/api/log/' + encodeURIComponent(key), every: 15000, alive: () => host.isConnected && host._opinionOf === key,
    onResult: (r) => {
      if (r.status !== 200 || !r.data || r.unchanged || !host._pawn) return;
      logCache.set(key, r.data);
      const el = host.querySelector('.ab-op');
      if (el) morph(el, opinionHtml(host._pawn));
      onLog();
    },
  });
}

/** Kleines Schild an der Kachel: was dieser Kolonist von meinem hält (leer, wenn das Spiel nichts liefert). */
export function likeHtml(p) {
  const me = live.getMe()?.pawn, v = me && !isMine(p) ? about(me, p)?.theirs : null;
  if (v == null || !Number.isFinite(Number(v))) return '';
  return `<span class="like ${relTone(v)}" title="${esc(relSentence(p.name, 'dich', Number(v)))}"><span aria-hidden="true">${v >= 20 ? '😊' : v <= -20 ? '😠' : '😐'}</span> ${relSign(v)}</span>`;
}

/** Eigene Beziehungen aktuell halten, solange `host` da ist (alle 30 s, eine Anfrage für alle Kacheln). */
export function pollLikes(host, draw) {
  const me = live.isLinked() ? live.getMe()?.pawn : null, key = me && keyOf(me);
  if (!key || host._likesOf === key) return;
  host._likesOf = key;
  live.poll({
    path: '/api/log/' + encodeURIComponent(key), every: 30000, alive: () => { const ok = host.isConnected && host._likesOf === key; if (!ok) host._likesOf = null; return ok; },
    onResult: (r) => { if (r.status === 200 && r.data && !r.unchanged) { logCache.set(key, r.data); draw(); } },
  });
}
