// Preis, Wartezeit und Wirkung (gut/neutral/schlecht/Katastrophe) als Symbole.
import { esc, fmt } from '../core/html.js';

/** Preis als Münze + Zahl. */
export const coin = (n, cls = '') => `<span class="pcoin ${cls}" title="${esc(fmt(n))} Münzen"><i class="pc-ico" aria-hidden="true">🪙</i>${esc(fmt(n))}</span>`;
/** Wartezeit als Uhr + Zahl. */
export const clock = (txt, title = 'Wartezeit') => `<span class="pclock" title="${esc(title)}"><i aria-hidden="true">⏱</i>${esc(txt)}</span>`;

// ---------- Gut / Schlecht: farbiger Rand + Symbol ----------
export const KAR = {
  Good: { cls: 'good', sym: '▲', label: 'Gut', hint: 'Gut: belohnt dein Karma.' },
  Neutral: { cls: 'neutral', sym: '■', label: 'Neutral', hint: 'Neutral: weder gut noch schlecht.' },
  Bad: { cls: 'bad', sym: '▼', label: 'Schlecht', hint: 'Schlecht: kostet Karma.' },
  Doom: { cls: 'doom', sym: '☠', label: 'Katastrophe', hint: 'Katastrophe: sehr gefährlich, kostet viel Karma.' },
};
export const kar = (k) => KAR[k] || KAR.Neutral;
export const karSym = (k) => { const i = kar(k); return `<span class="kar-sym k-${i.cls}" role="img" aria-label="${esc(i.label)}" title="${esc(i.hint)}">${i.sym}</span>`; };

export const KARMA = {
  Good: { cls: 'good', label: 'Gut', hint: 'Gutes Event: belohnt dein Karma.' },
  Neutral: { cls: 'neutral', label: 'Neutral', hint: 'Neutrales Event: weder gut noch schlecht.' },
  Bad: { cls: 'bad', label: 'Schlecht', hint: 'Schlechtes Event: kostet Karma.' },
  Doom: { cls: 'doom', label: 'Katastrophe', hint: 'Sehr gefährlich (Doom): kostet viel Karma.' },
};

export const karmaInfo = (k) => KARMA[k] || { cls: 'neutral', label: k && k !== 'None' ? k : 'Neutral', hint: '' };

export const karmaBadge = (k) => {
  const i = karmaInfo(k);
  return `<span class="badge ${i.cls}" title="${esc(i.hint)}">${esc(i.label)}</span>`;
};
