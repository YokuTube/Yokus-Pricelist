// Ansicht „Bingo“: Karte mit 4 × 4 Feldern, die sich von selbst abhaken (Regeln in ../bingo/).
import { fmt } from '../../core/html.js';
import { morph, copyText, reduceMotion } from '../../core/dom.js';
import { cmdBtn } from '../../ui/buttons.js';
import { esc } from '../ui.js';
import { fieldOf } from '../bingo/fields.js';
import { state, wonLines, newCard } from '../bingo/game.js';

/** Günstigstes gutes oder neutrales Event, das dieses Feld auslösen würde (nie etwas Schlechtes vorschlagen). */
function helpFor(field, data) {
  if (!field.def) return '';
  const pool = [...data.events.map((e) => ({ e, cmd: '!event ' })), ...data.weather.map((e) => ({ e, cmd: '!weather ' }))];
  const hit = pool.filter(({ e }) => e.available !== false && ['Good', 'Neutral'].includes(e.karma) && field.def.test(e.defName)).sort((a, b) => a.e.cost - b.e.cost)[0];
  return hit ? `<div class="bg-help"><span class="small muted">Nachhelfen: ${esc(hit.e.label)} · ${fmt(hit.e.cost)} 🪙</span><div class="cmd-row">${cmdBtn(hit.cmd + hit.e.cmdName)}</div></div>` : '';
}

export function bingoView(data) {
  let open = null;
  const draw = () => {
    const s = state();
    if (!s) {
      return `<div class="card live-card"><h2>Kolonie-Bingo</h2><p>Vier in einer Reihe. Passiert etwas in der Kolonie, hakt sich das Feld von selbst ab.</p>
        <button type="button" class="btn primary" data-bingo-new>Mitspielen</button></div>`;
    }
    const lines = wonLines(), won = new Set(lines.flat()), f = open && fieldOf(open), done = f && s.done.includes(open);
    const cell = (id, i) => {
      const x = fieldOf(id), ok = s.done.includes(id);
      return x ? `<button type="button" class="bg-cell${ok ? ' done' : ''}${won.has(i) ? ' won' : ''}" data-key="${esc(id)}" data-bingo="${esc(id)}" aria-pressed="${open === id}" title="${esc(x.text)}${ok ? ' – passiert' : ''}">
        <span class="bg-ico" aria-hidden="true">${x.ico}</span><span class="bg-text">${esc(x.text)}</span>${ok ? '<span class="sr-only">abgehakt</span>' : ''}</button>` : '<span class="bg-cell"></span>';
    };
    const detail = !f ? '' : `<div class="card bg-detail" data-key="d-${esc(open)}"><b>${f.ico} ${esc(f.text)}</b>${done ? ' <span class="badge good">passiert</span>' : `${helpFor(f, data)}${f.people ? '<p class="small"><a href="#/kolonie">Zu den Kolonisten →</a></p>' : ''}`}</div>`;
    return `<div class="bg-wrap"><div class="bg-grid">${s.card.map(cell).join('')}</div>
      <div class="bg-side"><div class="bg-head"><h2>Bingo</h2><span class="muted">${s.done.length} von ${s.card.length}${s.wins ? ` · ${fmt(s.wins)}× Bingo` : ''}</span></div>${detail}
        <div class="cmd-row">${lines.length ? '<button type="button" class="btn primary" data-bingo-brag>Im Chat angeben</button>' : ''}${lines.length || !s.done.length ? '<button type="button" class="btn" data-bingo-new>Neue Karte</button>' : ''}</div></div></div>`;
  };
  function bind(root) {
    const host = root.firstElementChild, redraw = () => morph(host, draw());
    const party = () => {
      if (reduceMotion()) return;
      const box = document.createElement('div');
      box.className = 'bg-party'; box.setAttribute('aria-hidden', 'true');
      box.innerHTML = Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 90}ms">${['🎉', '⭐', '🪙', '🥳'][i % 4]}</i>`).join('');
      document.body.appendChild(box);
      setTimeout(() => box.remove(), 3600);
    };
    root.addEventListener('click', (e) => {
      const c = e.target.closest('[data-bingo]');
      if (c) { open = open === c.dataset.bingo ? null : c.dataset.bingo; redraw(); }
      else if (e.target.closest('[data-bingo-new]')) { open = null; newCard(); }
      else if (e.target.closest('[data-bingo-brag]')) copyText(`BINGO! 🎉 ${wonLines()[0].map((i) => fieldOf(state().card[i]).text).join(', ')}`);
    });
    window.addEventListener('ys-bingo', redraw);
    window.addEventListener('ys-bingo-won', party);
    redraw();
    return () => { window.removeEventListener('ys-bingo', redraw); window.removeEventListener('ys-bingo-won', party); };
  }
  return { html: '<div class="live-page"></div>', bind };
}
