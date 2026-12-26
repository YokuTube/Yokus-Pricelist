// Kleines Einstellungsfeld am Knopf „Stream“ im Kopf: Stream und Chat ein-/ausschalten.
import { getStreamPrefs, patchStreamPrefs } from './prefs.js';

/** onChange zeichnet die Leiste neu. */
export function initStreamMenu(onChange) {
  const btn = document.getElementById('stream-toggle');
  const panel = document.getElementById('stream-panel');
  if (!btn || !panel) return;
  const draw = () => {
    const p = getStreamPrefs();
    panel.innerHTML = `
      <p class="stream-panel-title">Auf dieser Seite zeigen</p>
      <label><input type="checkbox" data-pref="player" ${p.player ? 'checked' : ''}> Stream</label>
      <label><input type="checkbox" data-pref="chat" ${p.chat ? 'checked' : ''}> Chat</label>
      <p class="stream-panel-note">Wird in diesem Browser gemerkt.</p>`;
  };
  const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (panel.hidden) { draw(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); } else close();
  });
  panel.addEventListener('click', (e) => e.stopPropagation());
  panel.addEventListener('change', (e) => {
    const key = e.target?.dataset?.pref;
    if (!key) return;
    patchStreamPrefs({ [key]: e.target.checked, ...(e.target.checked ? { collapsed: false } : {}) });
    onChange();
  });
  document.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
