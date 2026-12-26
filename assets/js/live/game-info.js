// Zuletzt gesehene GameInfo (/api/game): Lob-Zähler, Nachhilfe-, Paten- und Geschenkpreis – für Ansichten, die sie nicht selbst abfragen.
import { noteAnimals } from './xref.js';

export const game = { info: null, giftPrice: 0 };

export function noteGame(g) {
  if (!g || typeof g !== 'object') return;
  game.info = g;
  noteAnimals(g.animalList);
}
/** Ändert sich dieser Schlüssel, muss die Charakterseite neu gezeichnet werden. */
export const interKey = (g) => JSON.stringify([g?.praise ?? null, g?.tutor ?? null, g?.sponsorPrice ?? null]);

/** Wie oft wurde der Kolonist gelobt? */
export const praiseOf = (p) => {
  const m = game.info?.praise;
  const n = m && typeof m === 'object' ? Number(m[p.id || p.user]) : 0;
  return n > 0 ? n : 0;
};
