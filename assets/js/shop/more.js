// Ansicht „Mehr“: Kacheln zu allen Bereichen, die keinen eigenen Reiter haben.
import { esc } from '../core/html.js';
import { icon } from '../ui/icons.js';
import { install, isApp } from '../install.js';

/** tabs = [{ id, label }] aus tabs.js. */
export function moreView(tabs) {
  const tile = (id, label) => `<a class="more-tile" href="#/${id}">${icon(id, 26)}<span>${esc(label)}</span></a>`;
  const app = isApp() ? '' : `<button type="button" class="more-tile" data-install>${icon('app', 26)}<span>Als App</span></button>`;
  const html = `<div class="more-grid">${tabs.map((t) => tile(t.id, t.label)).join('')}${app}</div>`;
  function bind(root) {
    root.querySelector('[data-install]')?.addEventListener('click', () => { if (!install()) location.hash = '#/anleitung/app'; });
  }
  return { html, bind };
}
