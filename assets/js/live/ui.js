// HTML-Bausteine der Live-Ansichten: Entschärfen, Balken, Abschnitte, Unterreiter, Zeitangaben.
// Alle Texte aus der Schnittstelle sind Zuschauernamen/Spielinhalte: IMMER durch dieses esc() schicken
// (entfernt erst Unity-Rich-Text wie <color=..>, entschärft dann).
import { esc as escRaw, fmt } from '../core/html.js';
import { stripTags } from './api.js';

export const esc = (s) => escRaw(stripTags(s));
// RimWorld liefert „34 Tage“; nach „vor“ braucht es den Dativ („vor 34 Tagen“)
export const agoDe = (s) => String(s || '').replace(/(Tage|Jahre|Monate|Quadrums|Quartale)/g, (w) => ({ Tage: 'Tagen', Jahre: 'Jahren', Monate: 'Monaten', Quadrums: 'Quadrums', Quartale: 'Quartalen' }[w]));
export const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, Number(n) || 0));
export const tone = (p) => (p >= 60 ? 'good' : p >= 30 ? 'mid' : 'low');

// ---------- Zeit kurz: „2 Stunden“ -> „2 h“ ----------
export function agoShort(s) {
  return String(s || '').replace(/^vor\s+/i, '')
    .replace(/\bStunden?\b/g, 'h').replace(/\bMinuten?\b/g, 'min').replace(/\bTagen?\b|\bTage\b/g, 'd')
    .replace(/\bQuadrums?\b/g, 'Q').replace(/\bJahren?\b/g, 'J').replace(/\bMonaten?\b/g, 'Mon').replace(/\bSekunden?\b/g, 's').trim();
}

/** Balken 0–100. tn = good|mid|low|acc (sonst nach Wert), label für Vorleseprogramme. */
export function bar(pct, tn, label = 'Anteil') {
  const p = clamp(pct);
  return `<span class="lbar ${tn || tone(p)}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}" aria-label="${esc(label)}"><i style="width:${p}%"></i></span>`;
}
export function barRow(label, pct, text, tn, cls = '') {
  return `<div class="brow ${cls}"><span class="bl">${esc(label)}</span>${bar(pct, tn, label)}<span class="bv">${esc(text ?? Math.round(Number.isFinite(Number(pct)) ? Number(pct) : 0) + ' %')}</span></div>`;
}

export const section = (title, inner) => `<section class="ch-sec"><h4>${esc(title)}</h4>${inner}</section>`;

/** Zustand eines Kolonisten -> Farbe der Plakette. */
export const STATE_BADGE = { ok: 'good', sleeping: 'neutral', away: 'neutral', downed: 'bad', mental: 'doom', dead: 'doom' };

// Unterreiter in langen Seiten (Kolonie, Spiel): Wahl bleibt beim Seitenwechsel erhalten
export function subTabsHtml(tabs, cur, attr) {
  return `<div class="log-switch page-subs" role="tablist">${tabs.map(([k, l]) =>
    `<button type="button" class="seg${cur === k ? ' on' : ''}" data-${attr}="${k}" role="tab" aria-selected="${cur === k}">${l}</button>`).join('')}</div>`;
}

// Meinung/Wohlwollen: Vorzeichen und Farbe
export const relSign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(Math.round(Number(v) || 0)));
export const relTone = (v) => (v > 0 ? 'good' : v < 0 ? 'doom' : 'neutral');
// Wie im Spiel: ab +20 Freund, ab −20 Rivale. In Worten statt Pfeilen, damit sofort klar ist, wer was über wen denkt.
export const relSentence = (subj, obj, v, du) => (v >= 20 ? `${subj} ${du ? 'magst' : 'mag'} ${obj}`
  : v <= -20 ? `${subj} ${du ? 'kannst' : 'kann'} ${obj} nicht leiden` : `${subj} ${du ? 'bist' : 'ist'} ${obj === 'dich' ? 'dir' : obj} gegenüber neutral`);
