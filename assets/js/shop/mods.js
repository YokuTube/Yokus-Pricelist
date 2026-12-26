// Ansicht „Mods“: Liste der aktiven Mods.
import { esc, fmt } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { norm, pagedList } from './parts.js';

export function modsView(data) {
  const html = `
    <p class="intro">Diese Mods sind im Spiel aktiv (<strong>${fmt(data.mods.length)}</strong>). Items, Events und Eigenschaften stammen oft aus ihnen.</p>
    <div class="toolbar"><input class="search" type="search" id="m-search" placeholder="Mod suchen …" autocomplete="off" enterkeyhint="search"></div>
    <div id="m-count" class="result-count"></div>
    <div id="m-list" class="grid cols-2"></div>`;
  function bind(root) {
    const $ = (s) => root.querySelector(s);
    const show = pagedList($('#m-list'), $('#m-count'), (m) => `
        <article class="card" style="padding:12px 14px">
          <h3 style="font-size:1rem;overflow-wrap:anywhere">${esc(m.name)}</h3>
          <div class="meta">${m.author ? `<span class="chip">von ${esc(m.author)}</span>` : ''}${m.version ? `<span class="chip">${esc(m.version)}</span>` : ''}</div>
          ${m.steamId ? `<p style="margin:8px 0 0"><a href="https://steamcommunity.com/sharedfiles/filedetails/?id=${esc(m.steamId)}" target="_blank" rel="noopener">Im Steam Workshop ansehen ↗</a></p>` : ''}
        </article>`, 'Nichts gefunden.');
    const apply = () => {
      const q = norm($('#m-search').value);
      show(data.mods.filter((m) => !q || norm(`${m.name} ${m.author}`).includes(q)));
    };
    $('#m-search').addEventListener('input', debounce(apply));
    apply();
  }
  return { html, bind };
}
