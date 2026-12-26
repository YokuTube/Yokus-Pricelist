// Namen und Grenzwerte zu Psyche und Körperbau (/api/psyche), gebraucht von „Psyche“ und „Gesundheit“.
import { newLoad, loadStatic } from './load.js';

export const psy = { defs: null, load: newLoad() };
export const loadPsyche = (repaint) => loadStatic(psy.load, '/api/psyche', (d) => { psy.defs = d; }, repaint);
