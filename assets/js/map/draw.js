// Zeichnen der Karte auf Canvas: Lagerkarte (Boden, Gebäude, Figuren) und Weltkarte.
import { BLD, BLD_SYM, REL } from './constants.js';
import { GFX, bw, bh, tinted, shade } from './gfx.js';
import { TILE_MIN, drawChunks } from './terrain.js';

const IMG_MIN = 6;             // ab so vielen Bildpunkten je Feld: Gebäude mit Spielbild
const HEX = /^#[0-9a-f]{6}$/i;
const wallKey = (x, z) => x * 8192 + z;

/** Auswahl: { t: 'p' Kolonist | 'a' Tier | 's' Fremde | 'b' Gebäude, id } */
const sameSel = (a, b) => !!a && !!b && a.t === b.t && a.id === b.id;
export const findEnt = (sel, m) => {
  if (!sel || !m) return null;
  const list = sel.t === 'p' ? m.pawns : sel.t === 'a' ? m.animals : sel.t === 's' ? m.strangers : m.buildings;
  return (list || []).find((q) => q.id === sel.id) || null;
};

// Wände zusammenhängend: Nachbarmaske je Wand einmal je Datenstand (Bits 1 oben, 2 rechts, 4 unten, 8 links = Nachbar ist Wand)
const wallMasks = (m) => {
  if (m._wm) return;
  const set = new Set(); for (const b of m.buildings) if (b.k === 'wall') set.add(wallKey(b.x, b.z));
  for (const b of m.buildings) if (b.k === 'wall') b._wm = (set.has(wallKey(b.x, b.z + 1)) ? 1 : 0) | (set.has(wallKey(b.x + 1, b.z)) ? 2 : 0) | (set.has(wallKey(b.x, b.z - 1)) ? 4 : 0) | (set.has(wallKey(b.x - 1, b.z)) ? 8 : 0);
  m._wm = true;
};
// Gebäudebild auf die Grundfläche: einpassen, bei abweichendem Seitenverhältnis (Grundfläche liegend/stehend) um 90° gedreht (Richtung nach rot)
const drawBldImg = (ctx, bmp, px, py, w, h, rot) => {
  const iw = bw(bmp), ih = bh(bmp);
  const turn = Math.abs(w - h) > 2 && Math.abs(iw - ih) > 2 && (iw > ih) !== (w > h);
  const W = turn ? h : w, H = turn ? w : h, sc = Math.min(W / iw, H / ih), dw = iw * sc, dh = ih * sc;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
  if (!turn) { ctx.drawImage(bmp, px + (w - dw) / 2, py + (h - dh) / 2, dw, dh); return; }
  ctx.save(); ctx.translate(px + w / 2, py + h / 2); ctx.rotate((rot === 3 ? -1 : 1) * Math.PI / 2); ctx.drawImage(bmp, -dw / 2, -dh / 2, dw, dh); ctx.restore();
};
function drawBlds(ctx, cam, m, selected) {
  const symOk = cam.s >= 6, fs = Math.max(10, Math.min(22, cam.s * 1.6)), pics = cam.s >= IMG_MIN;
  wallMasks(m);
  for (const b of m.buildings) {
    const w = Math.max(2, b.sx * cam.s), h = Math.max(2, b.sz * cam.s);
    const [px, py] = cam.toPx(b.x - (b.sx - 1) / 2 - 0.5, b.z + (b.sz - 1) / 2 + 0.5);
    if (px > cam.w || py > cam.h || px + w < 0 || py + h < 0) continue;      // außerhalb des Bildes
    const ent = pics && b.def ? GFX.get('t_' + b.def, 'th', b.def) : null, col = HEX.test(b.col || '') ? b.col : null;
    let bmp = ent && ent.state === 'ok' ? ent.bmp : null;
    if (bmp && col) bmp = tinted(ent, col);
    if (b.k === 'wall') {                                                      // zusammenhängende Fläche: ganze Pixel, keine Fugen
      const x = Math.floor(px), y = Math.floor(py), ww = Math.ceil(px + w) - x, hh = Math.ceil(py + h) - y;
      if (bmp) { ctx.imageSmoothingEnabled = true; ctx.drawImage(bmp, x, y, ww, hh); }
      else {
        ctx.fillStyle = col || BLD.wall; ctx.fillRect(x, y, ww, hh);
        if (ww >= 8) {                                                         // Kante nur dort, wo keine Wand anschließt
          const mk = b._wm | 0, e = Math.max(1, Math.round(ww / 10)); ctx.fillStyle = col ? shade(col, 0.55) : '#2a2623';
          if (!(mk & 1)) ctx.fillRect(x, y, ww, e); if (!(mk & 2)) ctx.fillRect(x + ww - e, y, e, hh);
          if (!(mk & 4)) ctx.fillRect(x, y + hh - e, ww, e); if (!(mk & 8)) ctx.fillRect(x, y, e, hh);
        }
      }
      continue;
    }
    const on = selected?.t === 'b' && selected.id === b.id;
    if (bmp) {
      drawBldImg(ctx, bmp, px, py, w, h, b.rot);
      if (on) { ctx.lineWidth = 3; ctx.strokeStyle = '#d99a4e'; ctx.strokeRect(px - 1, py - 1, w + 2, h + 2); }
      continue;
    }
    if (b.k === 'fire') { ctx.font = Math.max(12, cam.s * 2.4) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🔥', px + cam.s / 2, py + cam.s / 2); continue; }
    ctx.fillStyle = BLD[b.k] || BLD.build;
    ctx.fillRect(px, py, w, h);
    if (on) { ctx.lineWidth = 3; ctx.strokeStyle = '#d99a4e'; ctx.strokeRect(px - 1, py - 1, w + 2, h + 2); }
    else if (w >= 5 && h >= 5) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.strokeRect(px + .5, py + .5, w - 1, h - 1); }
    const sym = BLD_SYM[b.k];
    if (sym && symOk && b.k !== 'bed') { ctx.font = fs + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(sym, px + w / 2, py + h / 2 + 1); }
    else if (sym && !symOk && w >= 4 && b.k !== 'bed') { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(px + w / 2 - 1.5, py + h / 2 - 1.5, 3, 3); }   // Punkt statt Symbol bei weitem Zoom
  }
}

/** o = { t: Gelände, filt: Filter, selected, pawnImg(id), animImg(art) }. true = Boden noch nicht fertig (nächstes Bild). */
export function drawMap(ctx, cam, m, { t, filt, selected, pawnImg, animImg }) {
  ctx.fillStyle = '#1d1b18'; ctx.fillRect(0, 0, cam.w, cam.h);
  let more = false;
  if (t) {
    const ps = cam.s * t.step, [x0, y0] = cam.toPx(-0.5, t.h * t.step - 0.5);       // Feld x belegt [x−0,5; x+0,5] – wie Figuren und Gebäude
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(t.ov, x0, y0, t.w * ps, t.h * ps);
    if (t.idx && ps >= TILE_MIN) more = drawChunks(ctx, cam, t, ps, filt.plants);
  }
  if (filt.blds) drawBlds(ctx, cam, m, selected);
  const ps = filt.pawns ? m.pawns : [];
  const sel = findEnt(selected, m);
  // Wege (gestrichelt) zum Ziel; keine Nähe-Linien zwischen Kolonisten (Nutzerwunsch 2026-10-24: stören)
  ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,255,255,.45)';
  const walkers = sel && (selected.t === 'a' || selected.t === 's') ? ps.concat([sel]) : ps;
  for (const p of walkers) if (p.dx != null) { const [a, b] = cam.toPx(p.x, p.z), [c, d] = cam.toPx(p.dx, p.dz); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  ctx.setLineDash([]);
  const tag = (txt, px, py, r) => {
    ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const w = ctx.measureText(txt).width + 8;
    ctx.fillStyle = '#000b'; ctx.fillRect(px - w / 2, py + r + 2, w, 15);
    ctx.fillStyle = '#fff'; ctx.fillText(txt, px, py + r + 3);
  };
  const ring = (px, py, r, on, col) => { ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = on ? '#d99a4e' : (col || '#000a'); ctx.stroke(); };
  const inView = (px, py) => px > -30 && py > -30 && px < cam.w + 30 && py < cam.h + 30;
  if (filt.strangers) for (const q of m.strangers || []) {
    const [px, py] = cam.toPx(q.x, q.z), r = 9, on = sameSel(selected, { t: 's', id: q.id }), c = (REL[q.rel] || REL.other)[1];
    if (!inView(px, py)) continue;
    ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fillStyle = c; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(q.rel === 'enemy' ? '⚔' : '👤', px, py + 1);
    ring(px, py, r, on, '#000a');
    if (on || cam.s >= 5) tag(q.name || q.label || '?', px, py, r);
  }
  if (filt.animals) for (const q of m.animals || []) {
    const [px, py] = cam.toPx(q.x, q.z), r = 10, on = sameSel(selected, { t: 'a', id: q.id });
    if (!inView(px, py)) continue;
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.closePath(); ctx.fillStyle = '#4a5a3c'; ctx.fill(); ctx.clip();
    const im = animImg(q.kind);
    if (im) ctx.drawImage(im, px - r, py - r, 2 * r, 2 * r);
    else { ctx.fillStyle = '#e8e0c8'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐾', px, py + 1); }
    ctx.restore();
    ring(px, py, r, on, '#8fd0a8');
    if (q.sleeping) { ctx.font = '11px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText('💤', px + r - 3, py - r); }
    if (on || cam.s >= 5) tag(q.name || q.label || '?', px, py, r);
  }
  for (const p of ps) {
    const [px, py] = cam.toPx(p.x, p.z), r = 13;
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.closePath(); ctx.fillStyle = '#3a342c'; ctx.fill(); ctx.clip();
    const im = pawnImg(p.id);
    if (im) ctx.drawImage(im, px - r, py - r, 2 * r, 2 * r);
    else { ctx.fillStyle = '#ece4d6'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((p.name || '?')[0].toUpperCase(), px, py + 1); }
    ctx.restore();
    ring(px, py, r, sameSel(selected, { t: 'p', id: p.id }));
    if (p.sleeping) { ctx.font = '12px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText('💤', px + r - 4, py - r); }
    // Verletzt: kleiner Gesundheitsbalken über der Figur (grün > gelb > rot)
    if (p.health != null && p.health < 100) {
      const hv = Math.max(0, Math.min(100, p.health)), barW = 2 * r + 4, by = py - r - 7;
      ctx.fillStyle = '#000c'; ctx.fillRect(px - barW / 2, by, barW, 5);
      ctx.fillStyle = hv > 60 ? '#6cc04a' : hv > 30 ? '#e0b030' : '#d04535'; ctx.fillRect(px - barW / 2 + 1, by + 1, (barW - 2) * hv / 100, 3);
    }
    tag(p.name, px, py, r);
  }
  // Maßstab
  const nice = [5, 10, 20, 50, 100].find((n) => n * cam.s >= 50) || 100;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(10, cam.h - 14); ctx.lineTo(10 + nice * cam.s, cam.h - 14); ctx.stroke();
  ctx.font = '12px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(nice + ' Felder', 10, cam.h - 18);
  return more;
}

export function drawWorld(ctx, cam, world) {
  ctx.fillStyle = '#1d2a38'; ctx.fillRect(0, 0, cam.w, cam.h);
  // Ausschnitt: alle Objekte samt Ziel, mindestens 24 Grad breit, mit Rand
  const pts = [];
  for (const o of world || []) { pts.push([o.lon, o.lat]); if (o.destLon != null) pts.push([o.destLon, o.destLat]); }
  let minX = -180, maxX = 180, minY = -90, maxY = 90;
  if (pts.length) {
    minX = Math.min(...pts.map((q) => q[0])); maxX = Math.max(...pts.map((q) => q[0])); minY = Math.min(...pts.map((q) => q[1])); maxY = Math.max(...pts.map((q) => q[1]));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const sp = Math.max(24, (maxX - minX) * 1.4, ((maxY - minY) * 1.4 * cam.w) / cam.h);
    minX = cx - sp / 2; maxX = cx + sp / 2; minY = cy - (sp * cam.h) / cam.w / 2; maxY = cy + (sp * cam.h) / cam.w / 2;
  }
  const P = (lon, lat) => [((lon - minX) / (maxX - minX)) * cam.w, ((maxY - lat) / (maxY - minY)) * cam.h];
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.setLineDash([]);
  const stepG = (maxX - minX) > 100 ? 30 : (maxX - minX) > 40 ? 10 : 5;
  for (let g = Math.ceil(minX / stepG) * stepG; g <= maxX; g += stepG) { const [x] = P(g, 0); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, cam.h); ctx.stroke(); }
  for (let g = Math.ceil(minY / stepG) * stepG; g <= maxY; g += stepG) { const [, y] = P(0, g); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cam.w, y); ctx.stroke(); }
  for (const o of world || []) {
    const [x, y] = P(o.lon, o.lat);
    if (o.kind === 'caravan' && o.destLon != null) { const [a, b] = P(o.destLon, o.destLat); ctx.setLineDash([6, 4]); ctx.strokeStyle = '#d99a4e'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(a, b); ctx.stroke(); ctx.setLineDash([]); ctx.strokeRect(a - 4, b - 4, 8, 8); }
    ctx.fillStyle = o.kind === 'settlement' ? '#8fbf7a' : '#d99a4e';
    if (o.kind === 'settlement') ctx.fillRect(x - 6, y - 6, 12, 12); else { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
    ctx.font = '12px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(o.name, x, y + 9);
  }
}
