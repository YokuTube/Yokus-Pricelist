// Karte: Farben, Namen und Symbole für Boden, Gebäude, Pflanzen und Fremde.
export const COLORS = { g: '#6f8f4f', s: '#b9a56e', w: '#4f86b8', W: '#2f5b8a', r: '#6b6760', t: '#355f33',
  f: '#9a8f7e', b: '#7a5a34', m: '#5b5a37', i: '#cfe3ee', c: '#8d8a80' };   // f gebauter Boden, b Brücke, m Schlamm/Sumpf, i Eis, c Kies
export const RGB = {};
for (const [k, v] of Object.entries(COLORS)) RGB[k] = [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
export const BLD = { fire: '#e8812e', bed: '#c9b48a', door: '#8a6a3a', wall: '#4a4540', build: '#9b8a6b', bench: '#b5703a', table: '#a88a5a', seat: '#8f7a52', turret: '#a94a42',
  storage: '#7a8a96', joy: '#b06fb0', power: '#d8c23a', light: '#f0e08a', plant: '#4f9a4a', med: '#d8e6ea', other: '#8a8478' };
export const BLD_SYM = { bench: '🔨', table: '🍴', seat: '🪑', turret: '🎯', storage: '📦', joy: '🎲', power: '⚡', light: '💡', plant: '🌱', med: '🏥', bed: '🛏' };
export const BLD_NAME = { bench: 'Werkbank', table: 'Tisch', seat: 'Sitzplatz', turret: 'Geschütz', storage: 'Lager', joy: 'Freizeit', power: 'Strom', light: 'Licht', plant: 'Pflanze', med: 'Krankenbett', bed: 'Bett', fire: 'Feuer', door: 'Tür', other: 'Gebäude', build: 'Gebäude' };
export const REL = { enemy: ['Feind', '#c0392b'], guest: ['Gast', '#3b7dd8'], prisoner: ['Gefangene/r', '#e08a1e'], slave: ['Sklave/in', '#e08a1e'], other: ['Fremde/r', '#7d7d7d'] };
// Pflanzen in der Übersicht: Mischfarbe + Deckkraft je Art; gezoomt Bild (Bäume größer), bis zum Laden dieselbe Farbe
export const PL_COL = { grass: [128, 184, 84, 0.45], bush: [72, 144, 62, 0.6], tree: [34, 94, 40, 0.8], crop: [176, 196, 64, 0.6], other: [112, 140, 92, 0.4] };
export const FILTERS = [['pawns', 'Kolonisten'], ['animals', 'Tiere'], ['strangers', 'Fremde'], ['blds', 'Gebäude'], ['plants', 'Pflanzen']];
