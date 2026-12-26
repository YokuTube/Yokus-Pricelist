// Gemeinsamer Zustand der Charakter-Ansicht.

/** Schlüssel des aufgeklappten Eintrags ([data-trait]) – höchstens einer, übersteht das Neuzeichnen. */
export const ui = { open: null };

/** Kolonist -> letzte Antwort von /api/log/<id> (Gespräche, Kämpfe, Beziehungen, Geschichte, Aussehen). */
export const logCache = new Map();

export const keyOf = (p) => p.id || p.user;
