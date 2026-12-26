// „Mag dich“: was ein fremder Kolonist über den eigenen denkt und umgekehrt, im Kopf des Blocks „Mit <Name> …“.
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
