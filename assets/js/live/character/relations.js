// Bereich „Beziehungen“: Netz (Kolonist in der Mitte) und Listen Familie / Freunde & Rivalen.
import { morph, reduceMotion } from '../../core/dom.js';
import { esc, section, relSign, relTone } from '../ui.js';
import { portraitHtml } from '../images.js';
import { noteFullName } from '../xref.js';
import { isMine } from '../actions.js';
import { logCache, keyOf } from './state.js';
import { pollLog } from './load.js';

// Wie im Spiel: ab +20 Freund, ab −20 Rivale. In Worten statt Pfeilen, damit sofort klar ist, wer was über wen denkt.
const relSentence = (subj, obj, v, du) => (v >= 20 ? `${subj} ${du ? 'magst' : 'mag'} ${obj}`
  : v <= -20 ? `${subj} ${du ? 'kannst' : 'kann'} ${obj} nicht leiden` : `${subj} ${du ? 'bist' : 'ist'} ${obj === 'dich' ? 'dir' : obj} gegenüber neutral`);
function relStatus(r) {
  const a = Number(r.opinion) || 0, b = Number(r.theirs) || 0;
  if (a >= 20 && b >= 20) return ['Freunde', 'good'];
  if (a <= -20 && b <= -20) return ['Rivalen', 'doom'];
  if (a >= 20 || b >= 20) return [a <= -20 || b <= -20 ? 'Kompliziert' : 'Einseitig befreundet', 'neutral'];
  if (a <= -20 || b <= -20) return ['Einseitige Abneigung', 'bad'];
  return ['Bekannt', 'neutral'];
}

function relRow(p, r) {
  const mine = isMine(p);
  const me = mine ? 'Du' : p.name;
  const who = r.user ? ` <span class="small muted">@${esc(r.user)}</span>` : '';
  const fam = (r.relations || []).map((x) => `<span class="badge accent">${esc(x)}</span>`).join('');
  const [st, tn] = relStatus(r);
  const status = r.dead ? '<span class="badge neutral">tot</span>' : `<span class="badge ${tn}">${st}</span>`;
  const a = Number(r.opinion) || 0, b = Number(r.theirs) || 0;
  const lines = r.dead ? '' : `<div class="rel-lines small">
      <div><span class="rel-op ${relTone(a)}">${relSign(a)}</span> ${esc(relSentence(me, r.name, a, mine))}</div>
      <div><span class="rel-op ${relTone(b)}">${relSign(b)}</span> ${esc(relSentence(r.name, mine ? 'dich' : p.name, b, false))}</div></div>`;
  // Porträt links (nur Kolonisten haben eins); Name führt zum Kolonisten, wenn er in der Kolonie lebt
  const pic = portraitHtml({ name: r.name, id: r.id, portrait: r.portrait }, 'rel-portrait');
  const name = r.colonist && r.id && !r.dead
    ? `<a class="rel-name" href="#/kolonie/${encodeURIComponent(r.id)}">${esc(r.name)}</a>` : `<b class="rel-name">${esc(r.name)}</b>`;
  return `<li class="rel-row" data-relkey="${esc(r.id || r.name)}">${pic}<div class="rel-body"><div class="rel-main">${name}${who}<span class="rel-badges">${fam}${status}</span></div>${lines}</div></li>`;
}

// Beziehungsnetz: Kolonist in der Mitte, bis zu 10 wichtigste Beziehungen im Kreis (Familie zuerst, dann stärkste Meinung).
// Linienfarbe = Meinung (grün/rot/grau), Dicke = Stärke, gestrichelt + ♥ = Familie/Partner.
const REL_MAX = 10;
function relGraphHtml(p, list) {
  const strength = (r) => Math.abs(Number(r.opinion) || 0);
  const fam = list.filter((r) => (r.relations || []).length).sort((a, b) => strength(b) - strength(a));
  const rest = list.filter((r) => !(r.relations || []).length && !r.dead).sort((a, b) => strength(b) - strength(a));
  const pick = [...fam, ...rest].slice(0, REL_MAX);
  if (!pick.length) return '';
  const R = 37, n = pick.length;
  const lines = [], nodes = [];
  pick.forEach((r, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const x = 50 + R * Math.cos(a), y = 50 + R * Math.sin(a);
    const op = Number(r.opinion) || 0;
    const tn = r.dead ? 'neutral' : op >= 5 ? 'good' : op <= -5 ? 'doom' : 'neutral';
    const isFam = (r.relations || []).length > 0;
    const w = (1.5 + Math.min(100, Math.abs(op)) / 100 * 4.5).toFixed(1);
    lines.push(`<line class="rg-l ${tn}${isFam ? ' fam' : ''}" x1="50" y1="50" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke-width="${w}"/>`);
    const key = r.id || r.name;
    const goes = r.colonist && r.id && !r.dead;
    const rel = (r.relations || []).join(', ');
    const title = `${r.name}${rel ? ' – ' + rel : ''}${r.dead ? ' (tot)' : ` · Meinung ${relSign(op)}`}${goes ? ' · antippen öffnet den Kolonisten' : ' · antippen zeigt den Eintrag'}`;
    nodes.push(`<button type="button" class="rg-node ${tn}${isFam ? ' fam' : ''}${r.dead ? ' dead' : ''}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%" data-relnode="${esc(key)}"${goes ? ` data-relgo="${esc(r.id)}"` : ''} title="${esc(title)}" aria-label="${esc(title)}">${portraitHtml({ name: r.name, id: r.id, portrait: r.portrait }, 'rg-pic')}${isFam ? '<span class="rg-heart" aria-hidden="true">♥</span>' : ''}<span class="rg-name">${esc(String(r.name).split(' ')[0])}</span></button>`);
  });
  const summary = pick.map((r) => `${r.name}: ${(r.relations || []).join(', ') || relSign(Number(r.opinion) || 0)}`).join('; ');
  return `<div class="rg" role="group" aria-label="Beziehungsnetz von ${esc(p.name)}: ${esc(summary)}">
    <svg class="rg-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>
    ${nodes.join('')}
    <div class="rg-center" aria-hidden="true">${portraitHtml(p, 'rg-pic rg-me')}<span class="rg-name">${esc(String(p.name).split(' ')[0])}</span></div>
  </div>
  <p class="small muted rg-leg"><span class="rg-k good"></span>mag <span class="rg-k doom"></span>mag nicht <span class="rg-k neutral"></span>neutral <span class="rg-k fam"></span>♥ Familie · dicker = stärker</p>`;
}

function relHtml(p, data) {
  const list = (data?.relations || []).filter((r) => r && !r.animal);
  for (const r of list) if (r.colonist && r.id && !r.dead) noteFullName(r.id, r.name);
  if (!list.length) return '<div class="empty">Noch keine Beziehungen erfasst.</div>';
  const graph = relGraphHtml(p, list);
  const fam = list.filter((r) => (r.relations || []).length);
  const others = list.filter((r) => !(r.relations || []).length && !r.dead).sort((a, b) => (Number(b.opinion) || 0) - (Number(a.opinion) || 0));
  const famHtml = fam.length ? section('Partner & Familie', `<ul class="rel-list">${fam.map((r) => relRow(p, r)).join('')}</ul>`) : '';
  const othHtml = others.length ? section('Freunde & Rivalen', `<ul class="rel-list">${others.map((r) => relRow(p, r)).join('')}</ul>
    <p class="small muted" style="margin:8px 0 0">Die Zahl ist die Meinung wie im Spiel: ab +20 befreundet, ab −20 Rivalen.</p>`) : '';
  return graph + famHtml + othHtml || '<div class="empty">Noch keine Beziehungen erfasst.</div>';
}

function html(p) {
  const key = keyOf(p);
  const cached = logCache.get(key);
  return `<div class="rel-host" data-key="${esc(key)}" data-morph-keep data-logfor="${esc(key)}">${cached ? relHtml(p, cached) : '<div class="empty">Lade …</div>'}</div>`;
}

function start({ host, refreshBadges }) {
  const el = host.querySelector('.rel-host');
  pollLog(el, (d) => { if (!host._pawn) return false; morph(el, relHtml(host._pawn, d)); refreshBadges(); return true; }, () => morph(el, '<div class="empty">Noch keine Einträge – kommt gleich.</div>'));
}

function click(e, { host }) {
  const rn = e.target.closest('[data-relnode]');
  if (!rn) return false;
  if (rn.dataset.relgo) { location.hash = '#/kolonie/' + encodeURIComponent(rn.dataset.relgo); return true; }
  const row = [...host.querySelectorAll('[data-relkey]')].find((x) => x.dataset.relkey === rn.dataset.relnode);
  if (row) {
    row.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
    row.classList.remove('rel-hit'); void row.offsetWidth; row.classList.add('rel-hit');
    setTimeout(() => row.classList.remove('rel-hit'), 2200);
  }
  return true;
}

export const panel = { id: 'relations', label: 'Beziehungen', ico: '💞', html, start, click };
