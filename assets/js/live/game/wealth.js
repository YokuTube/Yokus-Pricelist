// Spiel › Koloniewert: Verlaufskurve (wealthHistory: [Tag, Wert]) mit Ereignis-Punkten.
import { fmt } from '../../core/html.js';
import { esc } from '../ui.js';
import { EV_SYM } from './overview.js';

/** Ereignis-Punkte auf der Kurve (nur wenn Tag und Art bekannt). */
function wealthMarkers(pts, events, lo, span, BOT, TOP, height) {
  if (!Array.isArray(events) || pts.length < 2) return '';
  const d0 = pts[0][0], d1 = pts[pts.length - 1][0];
  if (d1 <= d0) return '';
  const seen = new Set();
  return events.filter((x) => x && Number.isFinite(Number(x.day)) && Number(x.day) >= d0 && Number(x.day) <= d1 && !/rimazon/i.test(x.label || '')).slice(0, 20).map((x) => {
    const day = Number(x.day);
    // nächster Punkt der Kurve (x der Kurve ist der Index, ein Punkt je Spieltag)
    let bi = 0;
    pts.forEach((p, i) => { if (Math.abs(p[0] - day) < Math.abs(pts[bi][0] - day)) bi = i; });
    const best = pts[bi];
    const left = (bi / (pts.length - 1)) * 100;
    const top = (BOT - ((best[1] - lo) / span) * (BOT - TOP)) / height * 100;
    const k = EV_SYM[x.kind] ? x.kind : 'neutral';
    const key = `${Math.round(left)}|${k}`;
    if (seen.has(key)) return '';
    seen.add(key);
    return `<i class="wv-ev k-${k}" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%" title="Tag ${fmt(day)}: ${esc(x.label)}"></i>`;
  }).join('');
}

/** Koloniewert-Verlauf (wealthHistory: [Tag, Wert]). Die Linie ist ein SVG ohne Text; Beschriftung kommt als HTML, damit sie nicht skaliert. */
export function wealthHtml(hist, events) {
  const pts = (Array.isArray(hist) ? hist : [])
    .filter((x) => Array.isArray(x) && Number.isFinite(Number(x[0])) && Number.isFinite(Number(x[1])))
    .map(([d, v]) => [Number(d), Number(v)])
    .sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) return '<p class="muted small" style="margin:0">Noch zu wenig Tage für einen Verlauf.</p>';
  const vals = pts.map((p) => p[1]);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const W = 300, H = 120, TOP = 6, BOT = 114;
  const xy = pts.map(([, v], i) => [(i / (pts.length - 1)) * W, BOT - ((v - lo) / span) * (BOT - TOP)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const first = pts[0], last = pts[pts.length - 1];
  const diff = last[1] - first[1];
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  const tn = diff > 0 ? 'good' : diff < 0 ? 'doom' : 'neutral';
  return `<div class="wv-head"><b>${fmt(last[1])} Silber</b><span class="wv-diff ${tn}">${sign}${fmt(Math.abs(Math.round(diff)))} seit Tag ${fmt(first[0])}</span></div>
    <div class="wv-plot">
      <span class="wv-hi">${fmt(Math.round(hi))}</span><span class="wv-lo">${fmt(Math.round(lo))}</span>${wealthMarkers(pts, events, lo, span, BOT, TOP, H)}
      <svg class="wv-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Koloniewert von Tag ${fmt(first[0])} bis Tag ${fmt(last[0])}">
        <line class="wv-grid" x1="0" x2="${W}" y1="${TOP}" y2="${TOP}"/>
        <line class="wv-grid" x1="0" x2="${W}" y1="${BOT}" y2="${BOT}"/>
        <path class="wv-area" d="${area}"/>
        <path class="wv-line" d="${line}"/>
      </svg></div>
    <div class="wv-axis small muted"><span>Tag ${fmt(first[0])}</span><span>Tag ${fmt(last[0])}</span></div>`;
}
