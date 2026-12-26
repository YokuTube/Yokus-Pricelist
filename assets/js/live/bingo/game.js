// Kolonie-Bingo: Karte ziehen, mitlesen, Felder abhaken. Alles nur in diesem Browser gespeichert; läuft auf jedem Reiter, sobald man mitspielt.
import { toast } from '../../core/dom.js';
import { local } from '../../core/storage.js';
import * as live from '../api.js';
import { FIELDS, fieldOf } from './fields.js';
import { advance } from './rules.js';

const KEY = 'ys-bingo', SIZE = 4, NEW_AFTER = 6 * 3600000;   // nach so langer Pause (nächster Stream) gibt es eine neue Karte
const MIX = [[1, 7], [2, 6], [3, 3]];                         // so viele Felder je Häufigkeit
let st = local.getJson(KEY);
let polling = false;
const got = {};                                               // zuletzt gelesen: game, pawns, letters, talk

/** Alle Reihen, Spalten und Diagonalen als Listen von Feldnummern. */
const LINES = (() => {
  const n = [...Array(SIZE).keys()], out = n.flatMap((i) => [n.map((j) => i * SIZE + j), n.map((j) => j * SIZE + i)]);
  return [...out, n.map((i) => i * SIZE + i), n.map((i) => i * SIZE + SIZE - 1 - i)];
})();

export const state = () => st;
export const wonLines = (s = st) => (s ? LINES.filter((l) => l.every((i) => s.done.includes(s.card[i]))) : []);

const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function drawCard() {
  const card = Array(SIZE * SIZE).fill(null), picks = MIX.map(([tier, n]) => shuffle(FIELDS.filter((f) => f.tier === tier)).slice(0, n).map((f) => f.id));
  // Seltene Felder nie zu zweit in einer Reihe oder Spalte
  const cols = shuffle([...Array(SIZE).keys()]);
  shuffle([...Array(SIZE).keys()]).slice(0, picks[2].length).forEach((row, i) => { card[row * SIZE + cols[i]] = picks[2][i]; });
  const rest = shuffle([...picks[0], ...picks[1]]);
  return card.map((id) => id || rest.pop());
}

const changed = () => { if (st) local.setJson(KEY, st); else local.remove(KEY); window.dispatchEvent(new Event('ys-bingo')); };

export function newCard() {
  st = { card: drawCard(), done: [], wins: st?.wins || 0, base: null, prev: null, seen: [], talk: [], at: Date.now() };
  changed(); follow(); check();
}

function check() {
  if (!st || !got.game || !got.pawns || !got.letters) return;
  const before = wonLines().length, fresh = advance(st, got);
  st.at = Date.now();
  if (!fresh.length) { local.setJson(KEY, st); return; }
  const won = wonLines().length - before;
  st.wins += won;
  changed();
  const text = fresh.map((id) => fieldOf(id).text).join(', ');
  toast(won > 0 ? `🎉 BINGO! ${text}` : `Bingo: ${text} (${st.done.length} von ${st.card.length})`, won > 0 ? 7000 : 4000);
  if (won > 0) window.dispatchEvent(new Event('ys-bingo-won'));
}

/** Mitlesen, solange das Spiel läuft (dieselben Abfragen wie Leiste und „Ereignisse“). */
function follow() {
  if (!st || polling || !live.isLive()) return;
  if (Date.now() - st.at > NEW_AFTER) { newCard(); return; }
  polling = true;
  const alive = () => { const ok = live.isLive() && !!st; if (!ok) polling = false; return ok; };
  const read = (path, every, take) => live.poll({ path, every, alive, onResult: (r) => { if (r.status === 200 && r.data && !r.unchanged) { take(r.data); check(); } } });
  read('/api/game', 5000, (d) => { got.game = d; });
  read('/api/colony', 2000, (d) => { got.pawns = Array.isArray(d.pawns) ? d.pawns : []; });
  read('/api/events', 10000, (d) => { got.letters = d.events || []; got.talk = d.social || []; });
}

export function initBingo() {
  live.on('change', () => { if (!live.isLive()) { polling = false; got.game = got.pawns = got.letters = null; } follow(); });
  follow();
}
