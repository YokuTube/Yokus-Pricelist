// Eigene, einfache Linien-Icons (kein Spielmaterial). Farbe kommt aus der Textfarbe.
const P = {
  start: '<path d="M12 3c1 3-3 4.5-3 8a3 3 0 0 0 6 0c0-1.3-.5-2-1-3 2 1 4 3.2 4 6a6 6 0 0 1-12 0c0-5 4-6.500 6-11z"/><path d="M4 21h16"/>',
  befehle: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  items: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4M12 12v9"/>',
  events: '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>',
  wetter: '<path d="M7 18a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 8.500 4.800 4.800 0 0 1 17 18z"/><path d="M9 21l1-2M14 21l1-2"/>',
  traits: '<path d="M12 3l2.600 5.600 6 .7-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z"/>',
  rassen: '<circle cx="12" cy="8" r="3.500"/><path d="M5 21c0-4 3-6.500 7-6.500s7 2.500 7 6.500"/>',
  ich: '<circle cx="12" cy="8" r="3.500"/><path d="M5 21c0-4 3-6.500 7-6.500s7 2.500 7 6.500"/><path d="M17 4l1 2 2 .3-1.500 1.400.4 2L17 8.700"/>',
  kolonie: '<path d="M3 20V10l5-4 5 4v10M13 20v-7l4-3 4 3v7M3 20h18"/><path d="M6.500 20v-4h3v4"/>',
  stream: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 9l5 2.500-5 2.500z"/><path d="M8 21h8"/>',
  karte: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  spiel: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ereignisse: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  gedenken: '<path d="M6 21V10a6 6 0 0 1 12 0v11z"/><path d="M4 21h16M12 8v6M9.500 10.500h5"/>',
  bingo: '<rect x="3.500" y="3.500" width="17" height="17" rx="2"/><path d="M9.200 3.500v17M14.800 3.500v17M3.500 9.200h17M3.500 14.800h17"/><path d="M4.800 6.300l1.300 1.300L8 5.200M10.500 12l1.300 1.300 1.900-2.400M16.200 17.700l1.300 1.300 1.900-2.400"/>',
  mehr: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  anleitung: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.2"/>',
  app: '<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M12 7v7M9 11l3 3 3-3M10.500 18.500h3"/>',
  mods: '<path d="M10 3h4v2.500a1.500 1.500 0 1 0 3 0V3h4v7h-2.500a1.500 1.500 0 1 0 0 3H21v8h-7v-2.500a1.500 1.500 0 1 0-3 0V21H3v-8h2.500a1.500 1.500 0 1 0 0-3H3V3h7z"/>',
};

export function icon(name, size = 18) {
  const p = P[name];
  if (!p) return '';
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
