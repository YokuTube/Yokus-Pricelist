// Briefe des Spiels (/api/events, /api/game): eindeutige Schlüssel und Erkennen von Shop-Lieferungen.

// Käufe/Lieferungen der Zuschauer (RICS-Briefe „Rimazon Delivery/Pet Delivery/Surgery …“, Rechnungstext mit „RIMAZON …“, „Customer:/Kunde:“) gehören nicht in den Kurier
export const isShopLetter = (e) => /rimazon/i.test(`${e?.label || ''} ${e?.text || ''}`) || /^\s*(Customer|Kunde)\s*:/im.test(e?.text || '');

/** Schlüssel ohne „ago“ (das ändert sich ständig): Tag | Titel | laufende Nummer gleicher Einträge am selben Tag (von den ältesten her). Map: Brief -> Schlüssel. */
export function letterKeys(list) {
  const keys = new Map(), seen = new Map();
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i], base = `${e.day}|${e.label}`, n = seen.get(base) || 0;
    seen.set(base, n + 1);
    keys.set(e, `${base}|${n}`);
  }
  return keys;
}
