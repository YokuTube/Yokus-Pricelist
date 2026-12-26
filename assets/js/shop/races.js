// Ansicht „Rassen“: je Rasse/Xenotyp eine Kachel mit Bild, Preis und Befehl.
import { esc, slug } from '../core/html.js';
import { cmdBtn } from '../ui/buttons.js';
import { coin } from '../ui/symbols.js';
import { fillAll as fillPics, hue } from '../ui/pics.js';
import { onWhile } from '../live/api.js';
import { choiceGroup } from './parts.js';

export function racesView(data) {
  const html = `
    <details class="help-box">
      <summary>So kommst du an einen Pawn</summary>
      <ul>
        <li>Der Einstieg ist <code>!join</code> (Warteschlange). Nur falls dir im Chat ein Pawn angeboten wird, bestätigst du mit <code>!acceptpawn</code>.</li>
        <li>Je nach Einstellung des Streamers kannst du auch selbst wählen: <code>!pawn Rasse Xenotyp</code>, z. B. <code>!pawn human hussar</code>. Hier siehst du, was die Rassen kosten.</li>
        <li>Zusätzlich kannst du Geschlecht (<code>male</code>/<code>female</code>) und Alter angeben: <code>!pawn human genie female 25</code>.</li>
        <li>Pro Zuschauer gibt es einen Pawn. Xenotypen brauchen das Biotech-DLC.</li>
      </ul>
    </details>
    <p class="intro"><strong>Tippe auf eine Kachel</strong> – du siehst die Beschreibung und den passenden Befehl zum Kopieren.</p>
    ${data.races.length > 1 ? `<div class="rc-filter" id="rc-filter" role="group" aria-label="Rasse wählen"><button type="button" class="chip-btn" aria-pressed="true" data-race="">Alle</button>${data.races.map((r) => `<button type="button" class="chip-btn" aria-pressed="false" data-race="${esc(r.key)}">${esc(r.name)}</button>`).join('')}</div>` : ''}
    <div id="r-list">
      ${data.races.length ? data.races.map((r) => raceSection(r)).join('') : '<div class="empty">Keine Rassen freigeschaltet.</div>'}
    </div>`;
  function bind(root) {
    const list = root.querySelector('#r-list');
    if (!list) return;
    fillPics(list);
    list.addEventListener('click', (ev) => {
      const b = ev.target.closest('.rc-btn');
      if (!b) return;
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      b.parentElement.querySelector('.rc-detail').hidden = !open;
    });
    const f = root.querySelector('#rc-filter');
    if (f) choiceGroup(f, 'race', (race) => list.querySelectorAll('.rc-sec').forEach((sec) => { sec.hidden = !!race && sec.dataset.race !== race; }));
    // Live-Mod geht später online: Bilder nachladen
    onWhile(list, 'change', () => fillPics(list));
  }
  return { html, bind };
}

/** Eine Kachel: großes Bild (Datei → Live-Mod → Buchstabe), Name, Preis oder „aus“; Antippen klappt Beschreibung + Befehl auf. */
function raceTile({ key, name, desc, price, on, cmd, extra }) {
  const ph = `<i class="rc-ph" style="--h:${hue(name)}" aria-hidden="true">${esc([...name][0] || '?')}</i>`;
  return `<article class="rc-tile${on ? '' : ' off'}">
    <button type="button" class="rc-btn" aria-expanded="false" title="${esc(name)}">
      <span class="rc-pic" data-pickey="${esc(key)}" data-pcls="rc-img" data-psize="96">${ph}</span>
      <span class="rc-name">${esc(name)}</span>
      <span class="rc-price">${on ? coin(price) : '<span class="rc-badge">aus</span>'}</span>
    </button>
    <div class="rc-detail" hidden>
      ${desc ? `<p class="rc-desc">${esc(desc)}</p>` : ''}
      ${extra || ''}
      ${on ? cmdBtn(cmd) : '<p class="small muted">Gerade nicht im Store.</p>'}
    </div>
  </article>`;
}

function raceSection(r) {
  const rk = slug(r.key);
  const g = [r.male ? '♂' : '', r.female ? '♀' : '', r.other ? '⚧' : ''].filter(Boolean).join(' ');
  const meta = `<span class="kv race-kv"><span title="Alter">⏳ <b>${r.minAge}–${r.maxAge ?? '∞'}</b></span>${g ? `<span title="Geschlecht"><b>${g}</b></span>` : ''}</span>`;
  const tiles = [];
  // Nicht-menschliche Rassen bekommen eine eigene Kachel; beim Menschen ist jeder Xenotyp eine Kachel (Mensch = nur Überschrift)
  if (r.key !== 'Human') tiles.push(raceTile({ key: 'r_' + r.key, name: r.name, desc: r.desc, price: r.price, on: true, cmd: `!pawn ${rk}`, extra: meta }));
  r.xenosAll.forEach((x) => tiles.push(raceTile({ key: 'x_' + x.def, name: x.name, desc: x.desc, price: x.price, on: x.on, cmd: `!pawn ${rk} ${slug(x.def)}` })));
  return `<section class="rc-sec" data-race="${esc(r.key)}"><h3 class="rc-group">${esc(r.name)} ${meta}</h3><div class="rc-grid">${tiles.join('')}</div></section>`;
}
