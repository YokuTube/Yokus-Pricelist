// Aufklappbare Legende: Figuren-Farben und Übersichtsfarben des Bodens.
import { COLORS, REL, PL_COL, BLD } from './constants.js';
import { el } from './dom.js';

let legendOpen = false;
export const legend = () => {
  const dot = (css, txt, round = true) => el('li', {}, el('i', { class: 'mp-dot' + (round ? '' : ' sq'), style: 'background:' + css }), txt);
  const terr = [['g', 'Gras / Erde'], ['t', 'Wald'], ['s', 'Sand'], ['w', 'Flaches Wasser'], ['W', 'Tiefes Wasser'], ['r', 'Fels'], ['f', 'Gebauter Boden'], ['b', 'Brücke'], ['m', 'Schlamm / Sumpf'], ['i', 'Eis'], ['c', 'Kies']];
  const d = el('details', { class: 'mp-legend', open: legendOpen },
    el('summary', {}, 'Was bedeuten die Farben?'),
    el('div', { class: 'mp-leg-cols' },
      el('div', {}, el('b', { class: 'small' }, 'Figuren'), el('ul', {},
        dot('#3a342c', 'Kolonist (Porträt)'), dot('#4a5a3c', 'Haustier (grüner Ring)'), dot(REL.enemy[1], 'Feind'), dot(REL.guest[1], 'Gast / Händler'),
        dot(REL.prisoner[1], 'Gefangene / Sklaven'), dot(REL.other[1], 'Sonstige Fremde'))),
      el('div', {}, el('b', { class: 'small' }, 'Boden (Übersicht)'), el('ul', {}, terr.map(([k, n]) => dot(COLORS[k], n, false)))),
      el('div', {}, el('b', { class: 'small' }, 'Pflanzen (Übersicht)'), el('ul', {}, [['grass', 'Gras'], ['bush', 'Busch'], ['tree', 'Baum'], ['crop', 'Anbau'], ['other', 'Sonstige']].map(([k, n]) => dot(`rgb(${PL_COL[k][0]},${PL_COL[k][1]},${PL_COL[k][2]})`, n, false)))),
      el('div', {}, el('b', { class: 'small' }, 'Gebäude'), el('ul', {}, [['wall', 'Wand'], ['door', 'Tür'], ['bed', 'Bett'], ['bench', 'Werkbank'], ['table', 'Tisch'], ['storage', 'Lager'], ['other', 'Sonstiges']].map(([k, n]) => dot(BLD[k], n, false)))),
    ),
    el('p', { class: 'small muted' }, 'Ganz nah heranzoomen: dann siehst du den Boden und die Gebäude so wie im Spiel.'));
  d.addEventListener('toggle', () => { legendOpen = d.open; });
  return d;
};
