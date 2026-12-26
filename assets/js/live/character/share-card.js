// Kolonisten-Karte: der Kolonist als Bild zum Speichern oder Teilen (im Browser gezeichnet, nichts wird hochgeladen).
import { plain, fmt } from '../../core/html.js';
import { toast } from '../../core/dom.js';
import { CHANNEL } from '../../stream/prefs.js';
import { HIDDEN_TRAITS } from '../../shop/trait-tone.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { makeDialog } from '../dialog.js';

const W = 1080, H = 1350, PAD = 70;
// Feste Farben: Die Karte sieht im hellen und dunklen Design gleich aus
const C = { bg1: '#2f2b26', bg2: '#1b1916', box: '#25221e', line: '#3d372f', text: '#ece4d6', muted: '#b3a791', accent: '#d99a4e' };
const SANS = 'system-ui, "Segoe UI", Roboto, sans-serif', HEAD = '"Bahnschrift", "DIN Alternate", "Arial Narrow", system-ui, sans-serif';
const clean = (s) => plain(live.stripTags(s ?? ''));

/** Gemaltes Porträt, sonst normales; null, wenn beide nicht (mit Leserecht) ladbar sind. */
async function loadPortrait(p) {
  const id = p.id || p.user;
  for (const url of [p.art && live.artUrl(id, p.art), p.portrait && live.portraitUrl(id, p.portrait)].filter(Boolean)) {
    try { const r = await fetch(url, { mode: 'cors' }); if (r.ok) return await createImageBitmap(await r.blob()); } catch { /* nächstes versuchen */ }
  }
  return null;
}

function painter(ctx) {
  const box = (x, y, w, h, r, fill, stroke) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); } };
  /** Text; wird verkleinert, bis er in `max` passt (höchstens auf 60 %), dann gekürzt. */
  const text = (s, x, y, { size = 30, weight = 400, color = C.text, font = SANS, align = 'left', max = W } = {}) => {
    const set = (px) => { ctx.font = `${weight} ${px}px ${font}`; };
    let px = size, t = s;
    for (set(px); ctx.measureText(t).width > max && px > size * 0.6; px -= 1) set(px);
    while (ctx.measureText(t).width > max && t.length > 2) t = t.slice(0, -2).trimEnd() + '…';
    ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(t, x, y);
  };
  /** Schilder nebeneinander mit Umbruch, höchstens `rows` Zeilen; Rückgabe: y unter der letzten Zeile. */
  const chips = (list, y, { fill, color, stroke, rows = 2 }) => {
    let x = PAD, row = 1;
    ctx.font = `600 27px ${SANS}`;
    for (const s of list) {
      const w = Math.min(W - 2 * PAD, ctx.measureText(s).width + 40);
      if (x + w > W - PAD) { if (row++ === rows) break; x = PAD; y += 62; }
      box(x, y, w, 50, 25, fill, stroke);
      text(s, x + 20, y + 35, { size: 27, weight: 600, color, max: w - 36 });
      x += w + 12; ctx.font = `600 27px ${SANS}`;
    }
    return y + 50;
  };
  return { box, text, chips };
}

async function draw(p, badges) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d'), { box, text, chips } = painter(ctx);
  const name = clean(p.name) || '?';

  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.bg1); g.addColorStop(0.5, C.bg2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 10; ctx.strokeStyle = C.accent; ctx.strokeRect(20, 20, W - 40, H - 40);
  text('YOKUS STORE', PAD, 98, { size: 34, weight: 700, color: C.accent, font: HEAD });
  text(clean(live.getStatus()?.colony), W - PAD, 98, { size: 30, color: C.muted, align: 'right', max: 560 });

  // Porträt
  const S = 360, X = PAD, Y = 140, img = await loadPortrait(p);
  box(X, Y, S, S, 24, C.box);
  ctx.save(); ctx.beginPath(); ctx.roundRect(X, Y, S, S, 24); ctx.clip();
  if (img) { const k = Math.max(S / img.width, S / img.height); ctx.drawImage(img, X + (S - img.width * k) / 2, Y + (S - img.height * k) / 2, img.width * k, img.height * k); }
  else text(name.charAt(0).toUpperCase(), X + S / 2, Y + S / 2 + 70, { size: 200, weight: 700, color: C.muted, align: 'center' });
  ctx.restore();
  box(X, Y, S, S, 24, null, C.accent);

  // Name und Angaben
  const tx = X + S + 44, tw = W - PAD - tx;
  const race = [p.race, p.xenotype !== p.race ? p.xenotype : null].map(clean).filter(Boolean).join(' · ');
  const lines = [
    [name, { size: 84, weight: 800, font: HEAD }, 92],
    [clean(p.fullName) !== name ? clean(p.fullName) : '', { size: 32, color: C.muted }, 48],
    [p.user ? '@' + clean(p.displayName || p.user) : '', { size: 38, weight: 700, color: C.accent }, 60],
    [race, { size: 32 }, 46],
    [[p.age != null ? `${fmt(p.age)} Jahre` : '', clean(p.gender)].filter(Boolean).join(' · '), { size: 32 }, 46],
    [p.adulthood ? clean(p.adulthood) : '', { size: 30, color: C.muted }, 44],
  ];
  let y = Y + 4;
  for (const [s, o, step] of lines) if (s) { y += step; text(s, tx, y - 14, { ...o, max: tw }); }

  // Zahlen
  const lvl = p.isekaiLevel ?? p.isekai?.level;
  const stats = [[p.daysInColony, 'Tage dabei'], [p.kills, 'Gegner besiegt'], [lvl, 'Isekai-Stufe']].filter(([v]) => Number(v) > 0);
  y = Y + S + 40;
  if (stats.length) {
    const w = (W - 2 * PAD - 20 * (stats.length - 1)) / stats.length;
    stats.forEach(([v, label], i) => { const x = PAD + i * (w + 20); box(x, y, w, 126, 16, C.box, C.line); text(fmt(v), x + w / 2, y + 66, { size: 54, weight: 800, align: 'center', max: w - 30 }); text(label, x + w / 2, y + 104, { size: 25, color: C.muted, align: 'center', max: w - 24 }); });
    y += 166;
  }

  // Beste Fähigkeiten
  const skills = (p.skills || []).filter((s) => !s.disabled).sort((a, b) => b.level - a.level || b.passion - a.passion).slice(0, 6);
  for (const s of skills) {
    text(clean(s.label), PAD, y + 26, { size: 30, max: 330 });
    box(PAD + 360, y + 6, 410, 22, 11, C.box, C.line);
    if (s.level > 0) box(PAD + 360, y + 6, Math.max(22, 410 * Math.min(1, s.level / 20)), 22, 11, C.accent);
    text(`${fmt(s.level)}${s.passion >= 2 ? ' 🔥🔥' : s.passion === 1 ? ' 🔥' : ''}`, PAD + 794, y + 28, { size: 32, weight: 700 });
    y += 52;
  }
  if (skills.length) y += 22;

  const traits = (p.traits || []).filter((t) => !HIDDEN_TRAITS.has(t.def)).map((t) => clean(t.label)).filter(Boolean);
  if (traits.length) y = chips(traits, y, { fill: C.box, stroke: C.line, color: C.text }) + 14;
  if (badges.length && y < H - 200) chips(badges, y, { fill: C.accent, color: '#1b1409', rows: 1 });
  text(`twitch.tv/${CHANNEL}`, PAD, H - 62, { size: 28, color: C.muted });
  text(`${location.host}${location.pathname}`.replace(/\/$/, ''), W - PAD, H - 62, { size: 24, color: C.muted, align: 'right', max: 600 });
  return canvas;
}

/** Dialog mit fertigem Bild; badges = Texte der Abzeichen (hero.js). */
export async function openShareCard(p, badges) {
  const name = clean(p.name) || 'Kolonist';
  const d = makeDialog(`<h3>Karte von ${esc(name)}</h3>
    <div class="sc-box"><p class="muted">Bild wird gemalt …</p></div>
    <div class="ld-actions"><button type="button" class="btn primary" data-sc="share" hidden>Teilen</button><a class="btn" data-sc="save" hidden>Bild speichern</a><button type="button" class="btn" data-close>Schließen</button></div>`);
  let url = '';
  d.addEventListener('close', () => URL.revokeObjectURL(url));
  const canvas = await draw(p, badges).catch((e) => { console.warn('Kolonisten-Karte', e); return null; });
  const blob = canvas && await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (!d.isConnected) return;
  if (!blob) { d.querySelector('.sc-box').innerHTML = '<p class="ld-err">Das Bild konnte nicht erstellt werden.</p>'; return; }
  url = URL.createObjectURL(blob);
  const img = new Image(W, H);
  img.className = 'sc-img'; img.alt = `Karte von ${name}`; img.src = url;
  d.querySelector('.sc-box').replaceChildren(img);
  const file = new File([blob], `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'kolonist'}.png`, { type: 'image/png' });
  const save = d.querySelector('[data-sc="save"]'), share = d.querySelector('[data-sc="share"]');
  save.href = url; save.download = file.name; save.hidden = false;
  share.hidden = !navigator.canShare?.({ files: [file] });
  share.addEventListener('click', () => navigator.share({ files: [file], title: name }).catch((e) => { if (e.name !== 'AbortError') toast('Teilen klappt hier nicht – speichere das Bild einfach.', 4000); }));
}
