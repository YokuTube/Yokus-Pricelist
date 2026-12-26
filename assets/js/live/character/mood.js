// Bereich „Stimmung“: Skala mit Zusammenbruch-Grenzen, Gedanken wie im Stimmungs-Reiter des Spiels.
import { fmt } from '../../core/html.js';
import { esc, clamp, barRow, section } from '../ui.js';
import { symHtml } from '../images.js';
import { linkText } from '../xref.js';
import { ui, keyOf } from './state.js';

// Stimmung als feste Skala 0–100 %: Balken füllt sich bis zur Stimmung, Farbe = Zustand (Zusammenbruch-Grenzen aus
// PawnDetail.breaks in Prozent; fehlen sie → normaler Balken). Grenzen nur als dünne Striche, nichts wird gestaucht.
const BREAK_NAMES = [['extreme', 'extremer Zusammenbruch'], ['major', 'großer Zusammenbruch'], ['minor', 'kleiner Zusammenbruch']];
export function moodRow(p, text, legend = false) {
  if (p.moodPct == null) return '';
  const b = p.breaks;
  const th = b && typeof b === 'object' ? BREAK_NAMES.filter(([k]) => b[k] != null && Number.isFinite(Number(b[k]))).map(([k, l]) => [k, l, clamp(b[k])]) : [];
  if (!th.length) return barRow('Stimmung', p.moodPct, text);
  const v = clamp(p.moodPct);
  const cuts = th.slice().sort((x, y) => x[2] - y[2]);
  // Zustand: unter der tiefsten Grenze = extrem, darunter gestaffelt; Grenzen können fehlen → dann greifen die vorhandenen
  const hit = cuts.find(([, , x]) => v < x);
  const st = hit ? hit[0] : 'ok';
  const msg = { extreme: 'Gefahr: extremer Zusammenbruch', major: 'Gefahr: großer Zusammenbruch', minor: 'Gefahr: kleiner Zusammenbruch', ok: 'Stabil – kein Zusammenbruch' }[st];
  const top = cuts[cuts.length - 1][2];
  const ticks = cuts.map(([k, l, x]) => `<b class="mood-tick t-${k}" style="left:${x}%" title="${esc(l)} unter ${Math.round(x)} %"></b>`).join('');
  const title = `Stimmung ${Math.round(v)} % · ` + cuts.map(([, l, x]) => `${l} unter ${Math.round(x)} %`).join(' · ');
  const leg = legend ? `<div class="mood-leg small muted" aria-hidden="true">${cuts.slice().reverse().map(([k, l, x]) => `<span><i class="t-${k}"></i>${esc(l)} &lt; ${Math.round(x)} %</span>`).join('')}</div>` : '';
  const label = text && String(text).trim() && String(text).trim() !== `${Math.round(v)} %` ? esc(text) : '';
  // Farbe = Stimmung selbst (schlecht/mittel nie grün); ein Zusammenbruch-Risiko kann sie nur verschlechtern
  // (manche Kolonisten haben durch Mods/Eigenschaften fast keine Grenzen mehr – dann zählt allein der Wert)
  const byValue = v < 20 ? 0 : v < 35 ? 1 : v < 50 ? 2 : v < 65 ? 3 : 4;
  const byRisk = { extreme: 0, major: 1, minor: 2, ok: 4 }[st];
  const col = ['ext', 'maj', 'min', 'mid', 'good'][Math.min(byValue, byRisk)];
  return `<div class="brow mood-row m-${st} c-${col}"><span class="bl">Stimmung</span>`
    + `<span class="mood-scale" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v)}" aria-label="${esc(title)}" title="${esc(title)}">`
    + `<i class="mood-zone" style="width:${top}%"></i><i class="mood-fill" style="width:${v}%"></i>${ticks}</span>`
    + `<span class="bv mood-pct">${Math.round(v)} %</span>`
    + `<span class="mood-state"><i class="mood-dot-s" aria-hidden="true"></i><span class="mood-txt">${label ? `<b>${label}</b> · ` : ''}${msg}</span></span></div>${leg}`;
}

// ---------- Gedanken ----------
const THOUGHT = [
  [/essen|mahlzeit|hunger|nahrung|gegessen|roh|schmeck|köstlich|verhungert|mahl|speise|trunk|durst|getrunk/i, '🍽'],
  [/schlaf|müde|bett|ruhe\b|erschöpf|ausgeruht|schlaflos|matratze|geschlafen/i, '🛏'],
  [/schmerz|verletz|wund|krank|übel|schwäche|weh\b/i, '🤕'],
  [/tod|gestorben|tot\b|leiche|begräbnis|verstorben|gefallen|trauer/i, '✝'],
  [/liebe|\behe|verheirat|partner|verlobt|geliebt|beziehung|affäre|ehepartner|kuss|flirt/i, '💕'],
  [/gespräch|unterhalt|beleidig|plaudern|nett|geredet|sozial|freund|gesellig|einsam|rivale|streit/i, '💬'],
  [/raum|umgebung|schön|hässlich|dunkel|eng\b|drinnen|draußen|temperatur|kalt|heiß|hitze|frost|nass|regen|schmutz|dreck|gestank|beauty|schlafzimmer|zimmer|haus|decke|licht/i, '🏠'],
  [/droge|sucht|rausch|entzug|bier|alkohol|wein|smokeleaf|psychit/i, '💊'],
  [/arbeit|job|aufgabe|zwang|langweil|müh/i, '🔨'],
  [/glaube|ideo|ritual|zeremon|zuversicht|gebet|religion/i, '☯'],
];
function thoughtEmoji(label) {
  const t = String(label || '');
  for (const [re, emo] of THOUGHT) if (re.test(t)) return emo;
  return '💭';
}

/** Summe der Gedanken als zweiseitiger Balken (links schlecht, rechts gut). */
function sumBarHtml(sum, posSum, negSum) {
  const span = Math.max(20, Math.abs(posSum), Math.abs(negSum));
  const w = (v) => Math.min(50, (Math.abs(v) / span) * 50);
  return `<div class="th-bar" role="meter" aria-valuemin="${-span}" aria-valuemax="${span}" aria-valuenow="${Math.round(sum)}" aria-label="Summe der Gedanken">
    <i class="neg" style="width:${w(negSum)}%"></i><i class="pos" style="width:${w(posSum)}%"></i><b class="zero"></b></div>`;
}

// Antippen zeigt die Beschreibung (gleicher Mechanismus wie Eigenschaften)
function html(p) {
  const head = p.moodPct == null ? '' : `<div class="bgrid mood-wide">${moodRow(p, p.moodLabel || `${Math.round(p.moodPct)} %`, true)}</div>`;
  const list = [...(p.thoughts || [])].sort((a, b) => b.value - a.value);
  if (!list.length) return head + '<div class="empty">Gerade keine besonderen Gedanken.</div>';
  const sum = list.reduce((s, t) => s + (Number(t.value) || 0), 0);
  const sign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(Math.round(v * 10) / 10));
  const rows = list.map((t) => {
    const key = 't:' + t.label;
    const open = ui.open === key;
    const tn = t.value > 0 ? 'good' : t.value < 0 ? 'doom' : 'neutral';
    return `<button type="button" class="thought ${tn}" data-trait="${esc(key)}" aria-expanded="${open}" title="${esc(t.desc)}">
        ${symHtml(t.icon, thoughtEmoji(t.label), 'th-ico')}
        <span class="th-label">${linkText(t.label, { span: true, skip: keyOf(p) })}${t.count > 1 ? ` <span class="muted">×${fmt(t.count)}</span>` : ''}</span>
        <span class="th-val ${tn}">${sign(t.value)}</span>
      </button>${open && t.desc ? `<p class="trait-desc th-desc">${linkText(t.desc, { skip: keyOf(p) })}</p>` : ''}`;
  }).join('');
  const posSum = list.reduce((s, t) => s + Math.max(0, Number(t.value) || 0), 0), negSum = list.reduce((s, t) => s + Math.min(0, Number(t.value) || 0), 0);
  return head + section('Was gerade auf die Stimmung wirkt', `<div class="th-total"><span class="th-total-l">Summe</span>${sumBarHtml(sum, posSum, negSum)}<b class="th-total-v ${sum >= 0 ? 'th-pos' : 'th-neg'}">${sign(sum)}</b></div>
    <div class="thoughts">${rows}</div>
    <p class="small muted th-sum">Antippen zeigt die Beschreibung.</p>`);
}

export const panel = { id: 'mood', label: 'Stimmung', ico: '😊', visible: (p) => Array.isArray(p.thoughts), html };
