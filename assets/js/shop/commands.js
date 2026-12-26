// Ansicht „Befehle“: Karten je Befehl mit Eingabe, Beispielen, Auswahlwerten und Hinweisen.
import { esc, slug } from '../core/html.js';
import { debounce } from '../core/dom.js';
import { makeMatcher } from '../core/search.js';
import { cmdBtn, pickBtn } from '../ui/buttons.js';
import { coin, clock } from '../ui/symbols.js';
import { norm, takeQuery, choiceGroup } from './parts.js';

// ---------- Befehle: Symbol je Kategorie / Befehl ----------
const GROUP_ICON = [
  [/start|einstieg|loslegen|beitreten|join/i, '🚀'], [/kauf|shop|item|kaufen|einkauf/i, '🛒'], [/event|ereign/i, '⚡'], [/wetter/i, '🌦'], [/pawn|kolonist|charakter|figur/i, '🧑'],
  [/sozial|duell|mit anderen|kampf|interaktion/i, '💬'], [/abstimm|ziel|gemein|team/i, '🗳'], [/info|hilfe|abfrage|status|liste|münz|konto|bank/i, 'ℹ️'], [/mod|streamer|admin/i, '🛠'],
  [/aussehen|stil|farbe/i, '✂️'], [/tier|pet/i, '🐾'], [/spiel|spaß|casino|glück|slot/i, '🎰'],
];
const groupIcon = (title, id) => { const h = `${title || ''} ${id || ''}`; for (const [re, e] of GROUP_ICON) if (re.test(h)) return e; return '❯'; };
const CMD_ICON = [
  [/^(buy|kaufen|pricecheck|price)/i, '🛒'], [/^(event|weather|wetter)/i, '⚡'], [/^(duel|attack|fight)/i, '⚔'], [/^(flirt|marry|romance|lovin)/i, '💘'], [/^(chitchat|deeptalk|buildrapport|reassure|insult)/i, '💬'],
  [/^(join|queue|leave|acceptpawn|pawn|mypawn)/i, '🧑'], [/^(bal|coins|gift|geschenk|donate|give)/i, '🪙'], [/^(vote|goal)/i, '🗳'], [/^(heal|revive|medic|healpawn)/i, '❤'], [/^(use|equip|wear)/i, '🎒'],
  [/^(sethair|setbeard|dyehair|setfav|skin|tattoo)/i, '✂️'], [/^(trait|addtrait|removetrait|replacetrait)/i, '⭐'], [/^(help|commands|lookup|list|info)/i, 'ℹ️'], [/^(wants|aspir|quirk)/i, '🎯'],
  [/^(slot|gamble|bet|wette)/i, '🎰'], [/^(lob|praise|nachhilfe|pate|forsch)/i, '👏'], [/^(work|prio)/i, '🔨'], [/^(gene|xeno|genderswap)/i, '🧬'],
];
const cmdIcon = (cmd, groupTitle, groupId) => { for (const [re, e] of CMD_ICON) if (re.test(cmd || '')) return e; return groupIcon(groupTitle, groupId); };

const SRC = { rics: 'RICS', addon: 'RICS-Addon', extras: 'Extras', voting: 'Abstimmung', live: 'Live-Seite' };

/** Mögliche Werte zu einem Befehl (aus den Daten oder fest) als antippbare Knöpfe. */
function pickValues(p, data) {
  if (p.values) return p.values;
  switch (p.from) {
    case 'weather': return data.weather.map((w) => w.cmdName);
    case 'races': return data.races.map((r) => slug(r.key));
    case 'xenotypes': return (data.races[0]?.xenos || []).map((x) => slug(x.name));
    default: return data.choices?.[p.from] || [];
  }
}

function pickHtml(p, data) {
  const vals = pickValues(p, data);
  if (!vals.length) return '';
  const race = data.races[0] ? slug(data.races[0].key) : 'human';
  const cmd = (v) => p.template.replace('{r}', race).replace('{c}', v).trimEnd();
  const label = esc((p.label || 'Auswahl').replace('{r}', race));
  const chips = vals.map((v) => pickBtn(v || cmd(v).replace(/^!/, ''), cmd(v))).join('');
  return vals.length > 16
    ? `<div class="pick"><details><summary>${label} (${vals.length} Möglichkeiten anzeigen)</summary><div class="cmd-row" style="margin-top:6px">${chips}</div></details></div>`
    : `<div class="pick"><div class="small muted">${label}</div><div class="cmd-row">${chips}</div></div>`;
}

function cmdCard(c, data) {
  const dim = !c.enabled ? 'dim' : '';
  const shown = c.show || c.cmd;
  const aliasTxt = c.alias ? `<span class="small muted">auch: ${esc(c.alias.split(/[,;\s]+/).filter(Boolean).map((a) => (a.startsWith('!') ? a : '!' + a)).join(', '))}</span>` : '';
  const tags = [];
  if (!c.enabled) tags.push('<span class="chip" style="background:var(--doom);color:#fff">gerade aus</span>');
  if (c.perm && c.perm !== 'everyone') tags.push(`<span class="chip accent">nur ${esc(c.permLabel)}</span>`);
  if (c.requires) tags.push(`<span class="chip">braucht ${esc(c.requires)}</span>`);
  if (SRC[c.src] && c.src !== 'rics') tags.push(`<span class="chip">${esc(SRC[c.src])}</span>`);
  if (c.cooldown >= 30) tags.push(`<span class="chip">${clock(c.cooldown >= 120 ? `${Math.round(c.cooldown / 60)} min` : `${c.cooldown} s`, 'So lange musst du nach der Nutzung warten')}</span>`);
  if (c.cost > 0) tags.push(`<span class="chip">${coin(c.cost)}</span>`);
  const grp = (data.commands.groups || []).find((g) => g.id === c.group);

  const usage = (c.usage || []).map((u) => `
    <div class="usage-item">${cmdBtn(u.syntax.startsWith('!') || /^\d/.test(u.syntax) ? u.syntax : '!' + u.syntax)}${u.note ? `<div class="note">${esc(u.note)}</div>` : ''}</div>`).join('');
  const examples = (c.examples || []).length
    ? `<div><h4>Beispiele</h4><div class="cmd-row">${c.examples.map((e) => cmdBtn(e)).join('')}</div></div>` : '';
  const notes = (c.notes || []).length
    ? `<div><h4>Gut zu wissen</h4><ul>${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : '';

  return `
    <details class="card cmd-card ${dim}" data-cmd="${esc(c.cmd)}">
      <summary>
        <div class="cmd-head"><span class="cmd-ico" aria-hidden="true">${cmdIcon(c.cmd, grp?.title, c.group)}</span><span class="cmd-name">!${esc(shown)}</span>${aliasTxt}</div>
        <div class="tags" style="grid-column:1;grid-row:2">${tags.join('')}</div>
        <div class="cmd-sum">${esc(c.summary)}</div>
      </summary>
      <div class="cmd-body">
        <div><h4>Das gibst du ein</h4><div class="usage">${usage}${(data.picks?.[c.cmd] || []).map((p) => pickHtml(p, data)).join('')}</div></div>
        ${examples}
        ${/^(trait|traits|addtrait|removetrait|replacetrait|settraits)$/.test(c.cmd) ? '<p class="small" style="margin:0"><a href="#/traits">Eigenschaften auswählen und direkt ändern →</a></p>' : ''}
        <div><h4>Das passiert</h4><p style="margin:0">${esc(c.effect || '')}</p></div>
        ${notes}
      </div>
    </details>`;
}

export function commandsView(data) {
  const { groups, list } = data.commands;
  const html = `
    <p class="intro"><strong>Tippe auf einen Befehl</strong>, um ihn aufzuklappen. Jede Eingabe ist ein Knopf: antippen kopiert sie. Eckige Klammern <code>[ ]</code> sind optional, spitze <code>&lt; &gt;</code> musst du ersetzen.</p>
    <div class="toolbar">
      <input class="search" type="search" id="c-search" placeholder="Befehl suchen, z. B. kaufen, heilen, duel …" autocomplete="off" enterkeyhint="search">
      <div class="cat-bar" id="c-groups" role="group" aria-label="Bereich">
        <button type="button" class="cat-btn" data-g="" aria-pressed="true" title="Alle"><span class="cb-i" aria-hidden="true">☰</span><span class="cb-l">Alle</span></button>
        ${groups.map((g) => `<button type="button" class="cat-btn" data-g="${esc(g.id)}" aria-pressed="false" title="${esc(g.title)}"><span class="cb-i" aria-hidden="true">${groupIcon(g.title, g.id)}</span><span class="cb-l">${esc(g.title)}</span><b>${list.filter((c) => c.group === g.id && (c.enabled || false)).length}</b></button>`).join('')}
      </div>
      <div class="filters-row">
        <label class="small muted"><input type="checkbox" id="c-off"> ausgeschaltete Befehle anzeigen</label>
        <label class="small muted"><input type="checkbox" id="c-mods"> Befehle für Mods &amp; Streamer</label>
      </div>
    </div>
    <div id="c-count" class="result-count"></div>
    <div id="c-list" class="cols"></div>`;

  function bind(root) {
    const $ = (s) => root.querySelector(s);
    let group = '', showOff = false, showMods = false;
    const draw = () => {
      const q = norm($('#c-search').value);
      const m = makeMatcher(q);
      const match = (c) => !q || m([c.cmd, c.alias, c.summary, c.effect, ...(c.usage || []).flatMap((u) => [u.syntax, u.note]), ...(c.examples || []), ...(c.notes || [])].join(' '));
      const visible = list.filter((c) => match(c) && (showOff || c.enabled) && (showMods || c.group !== 'mod' || group === 'mod' || q) && (!group || c.group === group));
      $('#c-count').textContent = `${visible.length} Befehle`;
      if (!visible.length) { $('#c-list').innerHTML = '<div class="empty">Nichts gefunden. Versuch einen anderen Suchbegriff.</div>'; return; }
      $('#c-list').innerHTML = groups.map((g) => {
        const items = visible.filter((c) => c.group === g.id).sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
        if (!items.length) return '';
        return `<section class="group"><h3>${esc(g.title)}</h3><p>${esc(g.intro || '')}</p>${items.map((c) => cmdCard(c, data)).join('')}</section>`;
      }).join('');
      if (q && visible.length <= 6) root.querySelectorAll('.cmd-card').forEach((d) => { d.open = true; });
    };
    takeQuery($('#c-search'));
    $('#c-search').addEventListener('input', debounce(draw));
    choiceGroup($('#c-groups'), 'g', (v) => { group = v; draw(); });
    $('#c-off').addEventListener('change', (e) => { showOff = e.target.checked; draw(); });
    $('#c-mods').addEventListener('change', (e) => { showMods = e.target.checked; draw(); });
    draw();
    // Direktlink auf einen Befehl: #/befehle/duel
    const want = (location.hash.split('/')[2] || '').toLowerCase();
    if (want) {
      const el = root.querySelector(`.cmd-card[data-cmd="${CSS.escape(want)}"]`);
      if (el) { el.open = true; el.scrollIntoView({ block: 'center' }); }
    }
  }
  return { html, bind };
}
