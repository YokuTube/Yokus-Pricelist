// Karte: Spielgrafiken laden und einfärben.
import * as live from '../live/api.js';

// ---- Spielgrafiken (Bodenkacheln /api/img/tr_<def>, Gebäudesymbole /api/img/t_<def>) ----
// Gemeinsamer Lader (überlebt das Neuöffnen der Karte): höchstens 3 Anfragen gleichzeitig; 404 = "noch nicht gerendert" -> später erneut (Rückzug), danach aufgeben.
// Per fetch geladen, damit der Status bekannt ist und der Durchschnittsfarbwert gelesen werden darf (CORS); scheitert fetch, dient ein <img> (ohne Farbwert).
export const GFX = (() => {
  const ents = new Map(), queue = [], subs = new Set(), DELAYS = [3000, 8000, 20000, 45000, 120000, 120000];
  const OFF = { state: 'off', bmp: null, avg: null };        // Mod nicht erreichbar
  let inflight = 0;
  const avgOf = (bmp) => {                                  // Mittelwert über ein 8×8-Verkleinerung (Alpha gewichtet)
    try {
      const c = document.createElement('canvas'); c.width = c.height = 8;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0, a = 0;
      for (let i = 0; i < d.length; i += 4) { const w = d[i + 3]; r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; a += w; }
      return a ? [Math.round(r / a), Math.round(gg / a), Math.round(b / a)] : null;
    } catch { return null; }
  };
  const miss = (e) => {
    e.state = 'miss'; e.tries++;
    if (e.tries > DELAYS.length) { e.state = 'gone'; return; }
    setTimeout(() => { if (e.state === 'miss') { e.state = 'wait'; queue.push(e); pump(); } }, DELAYS[e.tries - 1]);
  };
  const done = (e) => { e.state = 'ok'; for (const f of subs) f(e); };
  async function run(e) {
    inflight++; e.state = 'load';
    try {
      const r = await fetch(e.url, { mode: 'cors' });
      if (r.status === 200) { const bmp = await createImageBitmap(await r.blob()); e.bmp = bmp; e.avg = avgOf(bmp); done(e); } else miss(e);
    } catch {
      await new Promise((res) => {                          // CORS/Netzfehler: <img> versuchen
        const im = new Image(); im.decoding = 'async';
        im.onload = () => { e.bmp = im; done(e); res(); }; im.onerror = () => { miss(e); res(); }; im.src = e.url;
      });
    } finally { inflight--; pump(); }
  }
  function pump() { while (inflight < 3 && queue.length) run(queue.shift()); }
  return {
    subs,
    // Eintrag holen (stößt das Laden an); e.state === 'ok' -> e.bmp / e.avg benutzbar
    get(key, kind, def) {
      const url = live.imgUrl(key);
      if (!url) return OFF;
      let e = ents.get(url);
      if (!e) { e = { url, key, kind, def, state: 'wait', tries: 0, bmp: null, avg: null }; ents.set(url, e); queue.push(e); pump(); }
      return e;
    },
    peek(key) { return ents.get(live.imgUrl(key)) || null; },
  };
})();
export const bw = (b) => b.naturalWidth || b.width, bh = (b) => b.naturalHeight || b.height;
// Gebäudebilder kommen weiß aus dem Spiel: Einfärben per Multiplikation, Alpha bleibt; je (Bild, Farbe) einmal, höchstens 128 px Kante
const TINT = new Map();
export const tinted = (ent, col) => {
  const key = ent.url + '|' + col; let c = TINT.get(key);
  if (c) return c;
  const bmp = ent.bmp, iw = bw(bmp), ih = bh(bmp), sc = Math.min(1, 128 / Math.max(iw, ih, 1)), W = Math.max(1, Math.round(iw * sc)), H = Math.max(1, Math.round(ih * sc));
  c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(bmp, 0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(bmp, 0, 0, W, H);
  if (TINT.size > 300) TINT.clear();
  TINT.set(key, c); return c;
};
export const shade = (hex, f) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).join(',')})`;
