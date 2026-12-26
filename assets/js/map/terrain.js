// Gelände der Karte (/api/map/terrain/<id>): Daten einlesen, Übersicht (1 Pixel je Feld) und gezoomte Stücke mit Bodenkacheln und Pflanzen.
import { RGB, PL_COL } from './constants.js';
import { GFX, bw, bh } from './gfx.js';

const CH = 32;                 // Felder je Stück (Kante)
export const TILE_MIN = 5;     // ab so vielen Bildpunkten je Feld: Bodenkacheln statt Übersicht
const CHUNK_BYTES = 48 * 1024 * 1024;
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const ALPHA_IX = {}; for (let i = 0; i < ALPHA.length; i++) ALPHA_IX[ALPHA[i]] = i;

// Übersicht = ein Pixel je Feld (Durchschnittsfarbe der Bodenkachel bzw. Kategoriefarbe), hochskaliert.
// Ab TILE_MIN Bildpunkten je Feld kommen Stücke (32×32 Felder, Offscreen-Canvas) mit den Bodenkacheln darüber – nur sichtbare, begrenzt zwischengespeichert.
// Wasser hat im Spiel kein Standbild (animierter Shader, die Mod liefert dafür eine einfarbige, oft weiße Kachel) -> immer Kategoriefarbe
const tileOk = (t, i) => !t.water || !t.water[i];
const defCols = (t) => t.defs.map((d, i) => { const e = tileOk(t, i) && GFX.peek('tr_' + d); return (e && e.state === 'ok' && e.avg) || t.catRgb[i] || RGB.g; });
export const buildOverview = (t, plants) => {
  const w = t.w, h = t.h;
  if (!t.ov) { t.ov = document.createElement('canvas'); t.ov.width = w; t.ov.height = h; }
  const g = t.ov.getContext('2d'), img = g.createImageData(w, h), px = img.data, cols = t.idx ? defCols(t) : null, pl = plants && t.pidx ? t.pidx : null;
  for (let gz = 0; gz < h; gz++) {
    const row = t.data.rows[gz] || '', base = (h - 1 - gz) * w * 4;
    for (let gx = 0; gx < w; gx++) {
      const col = cols ? cols[t.idx[gz * w + gx]] || RGB.g : RGB[row[gx]] || RGB.g, o = base + gx * 4;
      const pk = pl ? pl[gz * w + gx] : 0;
      if (pk) { const pc = t.pcol[pk], a = pc[3]; px[o] = col[0] + (pc[0] - col[0]) * a; px[o + 1] = col[1] + (pc[1] - col[1]) * a; px[o + 2] = col[2] + (pc[2] - col[2]) * a; }
      else { px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; }
      px[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0); t.ovDirty = false;
};

/** Antwort der Schnittstelle -> Gelände-Objekt { w, h, step, idx, defs, pidx, pdefs, chunks, … }. Felder defs/cells und pdefs/pcells sind optional (alte Mod). */
export function readTerrain(d, ver) {
  const w = Math.max(1, d.w | 0), h = Math.max(1, d.h | 0), step = Math.max(1, d.step | 0);
  const t = { data: d, ver, w, h, step, idx: null, pidx: null, pdefs: [], pkinds: [], pcol: [], defs: [], catRgb: [], catCss: [], chunks: new Map(), bytes: 0, ov: null, ovDirty: false };
  if (Array.isArray(d.defs) && d.defs.length && Array.isArray(d.cells) && d.cells.length) {   // Spielgrafik-Felder (alte Mod: nichts davon)
    const enc2 = d.enc === 2, idx = new Uint16Array(w * h), cnt = new Array(d.defs.length).fill(0), first = new Array(d.defs.length);
    for (let gz = 0; gz < h; gz++) {
      const cr = d.cells[gz] || '', rr = d.rows[gz] || '';
      for (let gx = 0; gx < w; gx++) {
        const v = enc2 ? ALPHA_IX[cr[gx * 2]] * 64 + ALPHA_IX[cr[gx * 2 + 1]] : ALPHA_IX[cr[gx]];
        const k = v < d.defs.length ? v : 0;
        idx[gz * w + gx] = k; cnt[k]++; if (first[k] == null) first[k] = rr[gx];
      }
    }
    t.idx = idx; t.defs = d.defs.map(String);
    t.catRgb = t.defs.map((_, i) => RGB[first[i]] || RGB.g);
    t.water = t.defs.map((_, i) => first[i] === 'w' || first[i] === 'W');
    t.catCss = t.catRgb.map((c) => `rgb(${c[0]},${c[1]},${c[2]})`);
    t.order = t.defs.map((_, i) => i).sort((a, b) => cnt[b] - cnt[a]);
  }
  if (Array.isArray(d.pdefs) && d.pdefs.length > 1 && Array.isArray(d.pcells) && d.pcells.length) {   // Pflanzen (optional, Index 0 = keine)
    const enc2 = d.penc === 2, pidx = new Uint16Array(w * h), n = d.pdefs.length;
    for (let gz = 0; gz < h; gz++) {
      const cr = d.pcells[gz] || '';
      for (let gx = 0; gx < w; gx++) {
        const v = enc2 ? ALPHA_IX[cr[gx * 2]] * 64 + ALPHA_IX[cr[gx * 2 + 1]] : ALPHA_IX[cr[gx]];
        pidx[gz * w + gx] = v > 0 && v < n ? v : 0;
      }
    }
    t.pidx = pidx; t.pdefs = d.pdefs.map(String);
    t.pkinds = t.pdefs.map((_, i) => (Array.isArray(d.pkinds) && PL_COL[d.pkinds[i]] ? d.pkinds[i] : 'other'));
    t.pcol = t.pkinds.map((k) => PL_COL[k]);
  }
  return t;
}

/** Bodenkacheln anfordern, häufigste Böden zuerst. */
export function requestTiles(t) {
  if (t.idx) for (const i of t.order) if (tileOk(t, i)) GFX.get('tr_' + t.defs[i], 'tr', t.defs[i]);
}

/** Bild `e` (GFX-Eintrag) ist da: betroffene Stücke zum Neuzeichnen vormerken. */
export function markStale(t, e) {
  const i = (e.kind === 'tr' ? t.defs : t.pdefs).indexOf(e.def);
  if (i < 0) return;
  if (e.kind === 'tr') t.ovDirty = true;
  for (const c of t.chunks.values()) {
    if (e.kind === 'tr') { if (c.missing.has(i)) c.stale = true; } else if (c.plMissing?.has(i)) c.plStale = true;
  }
}
// Stück bauen: je Feld der 16×16-Ausschnitt ((x mod 4)·16, (3 − z mod 4)·16) der 64×64-Kachel; ohne Kachel Kategoriefarbe
const buildChunk = (t, ccx, ccz, L, old) => {
  const size = CH * L, cv = old?.cv || document.createElement('canvas');
  if (!old) { cv.width = size; cv.height = size; }
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
  const ents = t.defs.map((d, i) => { const e = tileOk(t, i) && GFX.peek('tr_' + d); return e && e.state === 'ok' ? e.bmp : null; }), missing = new Set();
  for (let lz = 0; lz < CH; lz++) {
    const gz = ccz * CH + lz; if (gz >= t.h) break;
    const dy = (CH - 1 - lz) * L, ty = 3 - (gz & 3);
    for (let lx = 0; lx < CH; lx++) {
      const gx = ccx * CH + lx; if (gx >= t.w) break;
      const k = t.idx[gz * t.w + gx], bmp = ents[k];
      if (bmp) { const tw = bw(bmp) / 4, th = bh(bmp) / 4; g.drawImage(bmp, (gx & 3) * tw, ty * th, tw, th, lx * L, dy, L, L); }
      else { missing.add(k); g.fillStyle = t.catCss[k]; g.fillRect(lx * L, dy, L, L); }
    }
  }
  const c = old || { cv, bytes: size * size * 4 };
  c.missing = missing; c.stale = false;
  if (!old) t.bytes += c.bytes;
  return c;
};
// Pflanzenschicht eines Stücks: durchsichtig, 1 Feld Rand rundum (Bäume ragen über die Kante), von oben nach unten gemalt; ohne Bild die Mischfarbe
const buildLayer = (t, ccx, ccz, L, c) => {
  const size = (CH + 2) * L;
  if (!c.pl) { c.pl = document.createElement('canvas'); c.pl.width = size; c.pl.height = size; c.bytes += size * size * 4; t.bytes += size * size * 4; }
  const g = c.pl.getContext('2d'); g.clearRect(0, 0, size, size); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
  const ents = new Array(t.pdefs.length), missing = new Set();
  for (let gz = Math.min(t.h - 1, ccz * CH + CH); gz >= Math.max(0, ccz * CH - 1); gz--) {
    const dy = (CH - gz + ccz * CH) * L;                       // Zeile -1 (unterhalb) .. CH (oberhalb) -> y mit 1 Feld Rand
    for (let gx = Math.max(0, ccx * CH - 1); gx <= Math.min(t.w - 1, ccx * CH + CH); gx++) {
      const k = t.pidx[gz * t.w + gx]; if (!k) continue;
      const dx = (gx - ccx * CH + 1) * L, tree = t.pkinds[k] === 'tree';
      let bmp = ents[k];
      if (bmp === undefined) { const e = GFX.get('t_' + t.pdefs[k], 'pl', t.pdefs[k]); bmp = ents[k] = e.state === 'ok' ? e.bmp : null; }
      if (bmp) {
        const h0 = ((gx * 73856093) ^ (gz * 19349663)) >>> 0, jx = ((h0 & 255) / 255 - 0.5) * 0.2 * L, jy = (((h0 >> 8) & 255) / 255 - 0.5) * 0.2 * L;
        const iw = bw(bmp), ih = bh(bmp), box = tree ? 1.6 * L : L, sc = Math.min(box / iw, box / ih), dw = iw * sc, dh = ih * sc;
        const cx = dx + L / 2 + jx, by = dy + (tree ? 0.95 : 0.5) * L + (tree ? 0 : dh / 2) + jy;   // Baum: Fuß am Feldrand, Krone ragt nach oben; sonst mittig
        g.drawImage(bmp, cx - dw / 2, by - dh, dw, dh);
      } else {
        missing.add(k); const pc = t.pcol[k]; g.fillStyle = `rgba(${pc[0]},${pc[1]},${pc[2]},${Math.min(0.9, pc[3] + 0.1)})`;
        if (tree) { g.beginPath(); g.arc(dx + L / 2, dy + 0.3 * L, 0.7 * L, 0, 7); g.fill(); } else g.fillRect(dx, dy, L, L);
      }
    }
  }
  c.plMissing = missing; c.plStale = false;
};

/** Sichtbare Stücke zeichnen; je Bild nur begrenzt viel neu bauen, darunter liegt immer die Übersicht. true = es fehlt noch etwas (nächstes Bild). */
export function drawChunks(ctx, cam, t, ps, plants) {
  const L = ps <= 10 ? 8 : 16, step = t.step;
  const [wx0, wz1] = cam.toCell(0, 0), [wx1, wz0] = cam.toCell(cam.w, cam.h);
  const cx0 = Math.max(0, Math.floor((wx0 + 0.5) / step / CH)), cx1 = Math.min(Math.floor((t.w - 1) / CH), Math.floor((wx1 + 0.5) / step / CH));
  const cz0 = Math.max(0, Math.floor((wz0 + 0.5) / step / CH)), cz1 = Math.min(Math.floor((t.h - 1) / CH), Math.floor((wz1 + 0.5) / step / CH));
  const list = [];
  for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) list.push([cx, cz, Math.hypot((cx + 0.5) * CH * step - cam.x, (cz + 0.5) * CH * step - cam.z)]);
  list.sort((a, b) => a[2] - b[2]);
  const t0 = performance.now(); let built = 0, more = false; const vis = [];
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
  for (const [cx, cz] of list) {
    const key = L + ':' + cx + ':' + cz;
    let c = t.chunks.get(key);
    if (!c || c.stale) {
      if (built && performance.now() - t0 > 6) { more = true; if (!c) continue; }
      else { c = buildChunk(t, cx, cz, L, c); built++; }
    }
    t.chunks.delete(key); t.chunks.set(key, c);                         // ans Ende = zuletzt benutzt
    const span = CH * step, X0 = cam.toPx(cx * span - 0.5, 0)[0], X1 = cam.toPx((cx + 1) * span - 0.5, 0)[0];
    const Y0 = cam.toPx(0, (cz + 1) * span - 0.5)[1], Y1 = cam.toPx(0, cz * span - 0.5)[1];
    const x = Math.floor(X0), y = Math.floor(Y0);
    ctx.drawImage(c.cv, x, y, Math.ceil(X1) - x, Math.ceil(Y1) - y);
    vis.push([c, cx, cz, X0, Y0, X1]);
  }
  if (t.pidx && plants) {                                           // Pflanzen über dem gesamten Boden (damit Kronen nicht vom Nachbarstück überdeckt werden)
    for (const [c, cx, cz, X0, Y0, X1] of vis) {
      if (!c.pl || c.plStale) {
        if (built && performance.now() - t0 > 6) { more = true; if (!c.pl) continue; }
        else { buildLayer(t, cx, cz, L, c); built++; }
      }
      const k = (X1 - X0) / CH;
      ctx.drawImage(c.pl, X0 - k, Y0 - k, (CH + 2) * k, (CH + 2) * k);
    }
  }
  while (t.bytes > CHUNK_BYTES && t.chunks.size) { const k = t.chunks.keys().next().value, c = t.chunks.get(k); t.bytes -= c.bytes; t.chunks.delete(k); }
  return more;
}
