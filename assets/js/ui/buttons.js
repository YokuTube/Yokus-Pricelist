// Befehl-Knöpfe: Antippen kopiert (das Kopieren selbst erledigt main.js über [data-copy]).
import { esc } from '../core/html.js';

/** Knopf, der einen Befehl beim Antippen kopiert. */
export function cmdBtn(text, extra = '') {
  return `<button type="button" class="cmd ${extra}" data-copy="${esc(text)}" title="Antippen zum Kopieren"><span class="txt">${esc(text)}</span><span class="copy" aria-hidden="true">⧉</span></button>`;
}

/** Knopf mit kurzem Text, der aber einen längeren Befehl kopiert (für Auswahllisten). */
export function pickBtn(label, command) {
  return `<button type="button" class="cmd pick-btn" data-copy="${esc(command)}" title="Kopiert: ${esc(command)}"><span class="txt">${esc(label)}</span></button>`;
}
