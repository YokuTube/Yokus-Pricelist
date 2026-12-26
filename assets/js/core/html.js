// Text -> sicheres HTML, Zahlen- und Namensformate. Ohne Abhängigkeiten.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** RimWorld-Text (<color=#..>, <b>, <i>) in sicheres HTML umwandeln. Alles andere wird entschärft. */
export function rich(text) {
  if (text == null) return '';
  let s = esc(String(text));
  s = s.replace(/&lt;color=#([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?&gt;([\s\S]*?)&lt;\/color&gt;/g, '<span style="color:#$1">$2</span>');
  s = s.replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/g, '<strong>$1</strong>');
  s = s.replace(/&lt;i&gt;([\s\S]*?)&lt;\/i&gt;/g, '<em>$1</em>');
  s = s.replace(/&lt;\/?[a-zA-Z][^&]*?&gt;/g, ''); // übrige Tags weg
  return s.replace(/\r?\n\r?\n/g, '</p><p>').replace(/\r?\n/g, '<br>');
}

/** Nur der Text ohne Formatierung (für Suche und kurze Zeilen). */
export function plain(text) {
  return String(text ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

export function cap(s) {
  s = plain(s);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Name → Schreibweise für Befehle (klein, zusammengeschrieben – RICS findet Namen mit Unterstrich nicht). */
export function slug(s) {
  return plain(s).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '');
}

export const fmt = (n) => { const v = Number(n || 0); return Number.isFinite(v) ? v.toLocaleString('de-DE') : '0'; };
/** „1 Stunde“ / „3 Stunden“. */
export const plural = (n, one, many) => `${fmt(n)} ${Number(n) === 1 ? one : many}`;
export const days = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
