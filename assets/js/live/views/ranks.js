// Kolonie › Ranglisten: Podest für Platz 1–3, darunter Balkenzeilen – keine Münzen, nur Leistung der Kolonisten.
import { fmt } from '../../core/html.js';
import { esc, bar } from '../ui.js';
import { portraitHtml } from '../images.js';

const MEDAL = ['🥇', '🥈', '🥉'];
const RK_CATS = [
  { key: 'kills', title: 'Meiste Gegner', ico: '⚔', unit: 'besiegt', val: fmt },
  { key: 'daysInColony', title: 'Am längsten dabei', ico: '⌛', unit: 'Tage', val: fmt },
  { key: 'isekaiLevel', title: 'Höchste Isekai-Stufe', ico: '★', unit: 'Stufe', val: fmt },
];
export function ranksHtml(list, praise) {
  if (!list.length) return '';
  // Kategorien ohne Daten (z. B. Isekai-Stufe, wenn die Mod fehlt) ganz weglassen statt "Noch keine Werte"
  const cats = RK_CATS.filter((c) => c.key !== 'isekaiLevel' || list.some((p) => p.isekaiLevel != null));
  if (praise && typeof praise === 'object') cats.push({ key: '__praise', title: 'Beliebteste', ico: '👏', unit: 'Lob', val: fmt, get: (p) => Number(praise[p.id || p.user]) || 0 });
  const cards = cats.map((c) => {
    const get = c.get || ((p) => Number(p[c.key]));
    const rows = list.filter((p) => get(p) > 0).sort((a, b) => get(b) - get(a)).slice(0, 8);
    let body;
    if (!rows.length) body = '<p class="muted small" style="margin:0">Noch keine Werte.</p>';
    else {
      const best = get(rows[0]);
      const link = (p) => `#/kolonie/${encodeURIComponent(p.id || p.user)}`;
      const pod = [1, 0, 2].filter((i) => rows[i]).map((i) => {
        const p = rows[i];
        return `<a class="pd pd-${i + 1}" href="${link(p)}" title="${esc(p.name)}"><span class="pd-medal" aria-hidden="true">${MEDAL[i]}</span>${portraitHtml(p, 'pd-pic')}
          <b class="pd-name">${esc(p.name)}</b><span class="pd-val">${c.val(get(p))}</span><span class="pd-unit small muted">${c.unit}</span><span class="pd-step" aria-hidden="true">${i + 1}</span></a>`;
      }).join('');
      const rest = rows.slice(3).map((p, i) => `<li><a class="rk-row" href="${link(p)}"><b class="rk-pos">${i + 4}</b>${portraitHtml(p, 'rk-pic')}
          <span class="rk-main"><span class="rk-name">${esc(p.name)}</span>${bar((get(p) / best) * 100, 'acc', c.title)}</span><b class="rk-val">${c.val(get(p))}</b></a></li>`).join('');
      body = `<div class="podium">${pod}</div>${rest ? `<ol class="rk-list" start="4">${rest}</ol>` : ''}`;
    }
    return `<section class="card ch-sec rk-card"><h4><span class="rk-ico" aria-hidden="true">${c.ico}</span> ${esc(c.title)}</h4>${body}</section>`;
  }).join('');
  return `<div class="rank-grid rk-grid">${cards}</div>`;
}
