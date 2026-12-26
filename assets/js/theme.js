// Hell/Dunkel. Standard ist dunkel; nur wer „Hell“ wählt, bekommt das helle Design (wird gemerkt).
// index.html setzt die gespeicherte Wahl schon vor dem ersten Zeichnen (gleicher Schlüssel).
import { local } from './core/storage.js';

const KEY = 'ys-theme';

function apply(light) {
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  const btn = document.getElementById('theme-toggle');
  btn.textContent = light ? 'Dunkel' : 'Hell';
  btn.setAttribute('aria-label', light ? 'Zum dunklen Design wechseln' : 'Zum hellen Design wechseln');
}

export function initTheme() {
  apply(local.get(KEY) === 'light');
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const light = document.documentElement.dataset.theme !== 'light';
    local.set(KEY, light ? 'light' : 'dark');
    apply(light);
  });
}
