// Ansicht „Karte“: Draufsicht aus reinen Daten (Raster + Punkte) auf Canvas.
// Gelände kommt einmal (/api/map/terrain/<id>), Figuren/Bauten/Welt alle 2 s (/api/map). Fremdtext nur über textContent bzw. Canvas-Text.
import { local } from '../core/storage.js';
import * as live from '../live/api.js';
import { FILTERS } from './constants.js';
import { el, clear } from './dom.js';
import { GFX } from './gfx.js';
import { readTerrain, buildOverview, requestTiles, markStale } from './terrain.js';
import { drawMap, drawWorld, findEnt } from './draw.js';
import { cardContent, miniCard } from './card.js';
import { legend } from './legend.js';

const FILT_KEY = 'ys-map-filter';
const ZOOM_MIN = 1, ZOOM_MAX = 24;
const FILTER_OF = { p: 'pawns', a: 'animals', s: 'strangers', b: 'blds' };   // Art der Auswahl -> Filter

/** Ausschnitt: s = Bildpunkte je Feld, x/z = Feld in der Mitte (z zeigt nach oben), w/h = Größe in CSS-Pixeln. */
const newCamera = () => ({
  s: 4, x: 0, z: 0, w: 300, h: 300, fitted: false,
  toPx(x, z) { return [(x - this.x) * this.s + this.w / 2, this.h / 2 - (z - this.z) * this.s]; },
  toCell(px, py) { return [(px - this.w / 2) / this.s + this.x, (this.h / 2 - py) / this.s + this.z]; },
  zoom(f) { this.s = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, this.s * f)); },
});

/** Porträts und Tierbilder als Image-Objekte; onLoad() zeichnet neu. */
function imageCache(alive, onLoad) {
  const pawns = new Map(), animals = new Map();   // id bzw. Tierart -> Image | false (lädt noch / gibt es nicht)
  const load = (map, key, src, onFail) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (alive()) { map.set(key, im); onLoad(); } };
    im.onerror = onFail || null;
    im.src = src;
  };
  return {
    // Gemaltes Porträt (gibt es erst, wenn der Server es einmal gerendert hat), sonst das normale; das gemalte später noch einmal versuchen
    pawn(id) {
      if (pawns.has(id)) return pawns.get(id);
      pawns.set(id, false);
      load(pawns, id, live.artUrl(id, 0), () => {
        if (!pawns.get(id)) load(pawns, id, live.portraitUrl(id, 0));
        setTimeout(() => { if (alive()) load(pawns, id, live.artUrl(id, Date.now() % 100000)); }, 30000);
      });
      return false;
    },
    // Tierbild (gleiche Quelle wie Kolonie › Tiere), sonst Spielsymbol, sonst Pfote; nach 30 s darf erneut gefragt werden
    animal(kind) {
      if (!kind) return false;
      if (animals.has(kind)) return animals.get(kind);
      animals.set(kind, false);
      load(animals, kind, live.animalImgUrl(kind), () => load(animals, kind, live.imgUrl(kind), () => setTimeout(() => animals.delete(kind), 30000)));
      return false;
    },
  };
}

export function karteView() {
  const html = '<div class="live-page mp-page"><div class="mp-head"><h2 class="section-title" style="margin:0">Karte</h2><span class="small muted" id="mp-info"></span></div><div id="mp-subs" class="mp-subs"></div><div id="mp-body"></div></div>';

  function bind(root) {
    const body = root.querySelector('#mp-body'), subs = root.querySelector('#mp-subs'), info = root.querySelector('#mp-info');
    const alive = () => body.isConnected;
    const cam = newCamera(), images = imageCache(alive, () => draw());
    const filt = Object.fromEntries(FILTERS.map(([k]) => [k, true]));
    Object.assign(filt, local.getJson(FILT_KEY, {}));
    let data = null, which = null;                       // which = Karten-id oder 'world'
    let cv = null, ctx = null, raf = 0, card = null, strip = null;
    let selected = null;                                 // { t: 'p'|'a'|'s'|'b', id }
    let follow = false, mini = false;                    // Karte folgt der Figur (bis man selbst verschiebt); mini = Infofenster zu, Folgen läuft weiter
    let thing = null, thingTimer = 0;                    // Einzelheiten des gewählten Gebäudes

    const mapObj = () => data?.maps?.find((m) => m.id === which);

    // ---------- Zeichnen ----------
    function draw() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!ctx || !alive()) return;
        if (which === 'world') { drawWorld(ctx, cam, data?.world); return; }
        const m = mapObj();
        if (m && drawMap(ctx, cam, m, { t: terrain.get(m.id), filt, selected, pawnImg: images.pawn, animImg: images.animal })) draw();
      });
    }

    // ---------- Gelände ----------
    const terrain = new Map(), terrLoading = new Set();   // Karten-id -> Gelände (terrain.js)
    async function loadTerrain(id, ver) {                 // neu laden, wenn die Mod terrainVer erhöht
      if (terrLoading.has(id) || (terrain.has(id) && terrain.get(id).ver === ver)) return;
      terrLoading.add(id);
      try {
        const r = await live.getJson('/api/map/terrain/' + encodeURIComponent(id));
        if (r.status !== 200 || !r.data || !alive()) return;
        const t = readTerrain(r.data, ver);
        buildOverview(t, filt.plants);
        terrain.set(id, t);
        requestTiles(t);
        draw();
      } catch { /* später erneut */ } finally { terrLoading.delete(id); }
    }
    // Ein Spielbild ist angekommen: betroffene Stücke neu, Übersichtsfarbe nachziehen (gebündelt)
    let ovTimer = 0, plTimer = 0;
    const onGfx = (e) => {
      if (e.kind === 'th') { draw(); return; }
      for (const t of terrain.values()) markStale(t, e);
      if (e.kind === 'tr') {
        clearTimeout(ovTimer);
        ovTimer = setTimeout(() => { for (const t of terrain.values()) if (t.ovDirty) buildOverview(t, filt.plants); draw(); }, 200);
      } else { clearTimeout(plTimer); plTimer = setTimeout(draw, 150); }
    };
    GFX.subs.add(onGfx);

    // ---------- Gebäude-Einzelheiten (Mod liest erst auf Anfrage: 202 = noch nicht da) ----------
    function fetchThing(id, tries = 0) {
      clearTimeout(thingTimer);
      if (!thing || thing.id !== id) thing = { id, info: null, state: 'loading' };
      const settle = () => { thing = { id, info: thing.info, state: thing.info ? 'ok' : 'none' }; };
      live.getJson('/api/map/thing/' + encodeURIComponent(id)).then((r) => {
        if (!alive() || thing?.id !== id) return;
        if (r.status === 200 && r.data) { thing = { id, info: r.data, state: 'ok' }; thingTimer = setTimeout(() => fetchThing(id), 8000); }
        else if (r.status === 202 && tries < 8) thingTimer = setTimeout(() => fetchThing(id, tries + 1), 1200);
        else settle();
        drawCard();
      }).catch(() => { if (thing?.id === id) { settle(); drawCard(); } });
    }

    // ---------- Auswahl, Infokarte, Namensleiste ----------
    function deselect() {
      selected = null; follow = false; mini = false; clearTimeout(thingTimer);
      drawCard(); drawStrip(); draw();
    }

    function pick(sel, center) {
      selected = sel; follow = !!sel && sel.t !== 'b'; mini = false; clearTimeout(thingTimer);
      if (sel?.t === 'b') fetchThing(sel.id); else thing = null;
      drawCard(); drawStrip();
      const e = findEnt(sel, mapObj());
      if ((center || follow) && e) { cam.x = e.x; cam.z = e.z; }
      draw();
      if (sel && window.matchMedia('(max-width: 700px)').matches) cv.scrollIntoView({ block: 'start', behavior: 'smooth' });   // Handy: Infokarte verdeckt unten, Karte nach oben
    }

    function drawCard() {
      if (!card) return;
      clear(card);
      const m = mapObj(), e = findEnt(selected, m);
      card.hidden = !e;
      if (!e) return;
      mini = mini && follow;
      card.classList.toggle('mp-mini', mini);
      const parts = mini
        ? miniCard(e, selected.t, { onOpen: () => { mini = false; drawCard(); }, onStop: deselect })
        : cardContent(e, selected.t, m, {
          thing, follow,
          onClose: () => { if (follow) { mini = true; drawCard(); } else deselect(); },   // beim Folgen schließt ✕ nur das Fenster
          onFollow: () => { follow = !follow; if (follow) { cam.x = e.x; cam.z = e.z; } drawCard(); draw(); },
          onPick: (id) => pick({ t: 'p', id }, true),
        });
      card.append(...parts.filter(Boolean));
    }

    function drawStrip() {
      if (!strip) return;
      clear(strip);
      for (const p of mapObj()?.pawns || []) {
        strip.append(el('button', { type: 'button', class: 'mp-chip' + (selected?.t === 'p' && selected.id === p.id ? ' on' : ''), onclick: () => pick({ t: 'p', id: p.id }, true) }, p.name));
      }
    }

    function drawSubs() {
      clear(subs);
      const tab = (id, name, onclick) => el('button', { type: 'button', class: 'mp-sub', 'aria-selected': which === id, onclick }, name);
      for (const m of data?.maps || []) subs.append(tab(m.id, m.name, () => { which = m.id; cam.fitted = false; selected = null; rebuild(); }));
      subs.append(tab('world', 'Weltkarte', () => { which = 'world'; rebuild(); }));
    }

    // Treffertest in Bildpunkten: erst Figuren (großzügige 44-px-Fläche), dann Gebäude (mindestens 22 px Kantenlänge)
    function hit(px, py) {
      const m = mapObj(); if (!m) return null;
      let best = null, bd = 1e9;
      const test = (list, t, reach, bias) => { for (const q of list || []) { const [x, y] = cam.toPx(q.x, q.z), d = Math.hypot(x - px, y - py) - bias; if (d < reach && d < bd) { bd = d; best = { t, id: q.id }; } } };
      if (filt.pawns) test(m.pawns, 'p', 24, 4);
      if (filt.strangers) test(m.strangers, 's', 22, 0);
      if (filt.animals) test(m.animals, 'a', 22, 0);
      if (best || !filt.blds) return best;
      let area = 1e12;
      for (const b of m.buildings) {
        if (!b.id || b.k === 'wall') continue;
        const w = Math.max(22, b.sx * cam.s), h = Math.max(22, b.sz * cam.s), [cx, cy] = cam.toPx(b.x, b.z);
        if (Math.abs(px - cx) <= w / 2 && Math.abs(py - cy) <= h / 2 && w * h < area) { area = w * h; best = { t: 'b', id: b.id }; }
      }
      return best;
    }

    // ---------- Aufbau und Bedienung ----------
    function fit() {
      const m = mapObj(); if (!m) return;
      const camp = m.buildings.find((b) => b.k === 'fire') || m.pawns[0];
      cam.s = Math.max(2, Math.min(cam.w, cam.h) / 70);
      cam.x = camp ? camp.x : m.sizeX / 2; cam.z = camp ? camp.z : m.sizeZ / 2; cam.fitted = true;
    }

    function resize() {
      if (!cv) return;
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cam.w = Math.max(100, Math.round(r.width)); cam.h = Math.max(100, Math.round(r.height));
      cv.width = cam.w * dpr; cv.height = cam.h * dpr;
      ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!cam.fitted) fit();
      draw();
    }

    const zoomButtons = () => {
      const btn = (label, aria, onclick) => el('button', { type: 'button', 'aria-label': aria, onclick }, label);
      return el('div', { class: 'mp-ctl' },
        btn('+', 'Vergrößern', () => { cam.zoom(1.35); draw(); }),
        btn('−', 'Verkleinern', () => { cam.zoom(1 / 1.35); draw(); }),
        btn('zum Lager', null, () => { fit(); draw(); }));
    };

    const filterBar = () => el('div', { class: 'mp-filter', role: 'group', 'aria-label': 'Anzeigen' }, FILTERS.map(([k, label]) =>
      el('button', { type: 'button', class: 'mp-chip mp-fchip', 'aria-pressed': !!filt[k], onclick: (ev) => {
        filt[k] = !filt[k]; local.setJson(FILT_KEY, filt);
        ev.currentTarget.setAttribute('aria-pressed', String(filt[k]));
        if (k === 'plants') for (const t of terrain.values()) buildOverview(t, filt.plants);
        if (selected && !filt[FILTER_OF[selected.t]]) deselect();
        draw();
      } }, label)));

    /** Ziehen, Mausrad, zwei Finger, Antippen. */
    function bindPointer() {
      const pts = new Map(); let last = null, pinch = 0, moved = 0;
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; moved = 0; pinch = 0; });
      cv.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId) || which === 'world') return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 2) {
          const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (pinch) { cam.zoom(d / pinch); draw(); }
          pinch = d; moved = 99; return;
        }
        const dx = e.clientX - last[0], dy = e.clientY - last[1];
        cam.x -= dx / cam.s; cam.z += dy / cam.s;
        moved += Math.abs(dx) + Math.abs(dy); last = [e.clientX, e.clientY];
        if (follow && moved >= 6) { follow = false; if (mini) { mini = false; selected = null; drawStrip(); } drawCard(); }   // selbst verschoben: Folgen aus (Fenster war zu: ganz abwählen)
        draw();
      });
      const release = (e) => { pts.delete(e.pointerId); pinch = 0; last = [...pts.values()][0] || null; };
      cv.addEventListener('pointerup', (e) => {
        const wasTap = pts.size === 1 && moved < 6;
        release(e);
        if (!wasTap || which === 'world') return;
        const r = cv.getBoundingClientRect();
        pick(hit(e.clientX - r.left, e.clientY - r.top), false);
      });
      cv.addEventListener('pointercancel', release);
      cv.addEventListener('wheel', (e) => { if (which === 'world') return; e.preventDefault(); cam.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); draw(); }, { passive: false });
    }

    function rebuild() {
      const world = which === 'world';
      clear(body); drawSubs();
      cv = el('canvas', { class: 'mp-cv', 'aria-label': 'Karte' });
      card = el('div', { class: 'mp-card', hidden: true });
      strip = el('div', { class: 'mp-strip' });
      body.append(...[world ? null : filterBar(), el('div', { class: 'mp-wrap' }, cv, world ? null : zoomButtons(), card), strip, world ? null : legend()].filter(Boolean));
      bindPointer();
      if (ro) { ro.disconnect(); ro.observe(cv); }
      requestAnimationFrame(() => { resize(); drawStrip(); drawCard(); });
      if (!world) loadTerrain(which, mapObj()?.terrainVer);
    }

    const ro = window.ResizeObserver ? new ResizeObserver(() => { if (alive()) resize(); }) : null;
    body.append(el('div', { class: 'empty' }, 'Lade Karte …'));
    const offPoll = live.poll({
      path: '/api/map', every: 2000, alive,
      onResult: (r) => {
        if (r.status === 503 && !data) { clear(body); body.append(el('div', { class: 'empty' }, 'Die Karte wird gelesen …')); return; }
        if (r.status !== 200 || !r.data || r.unchanged) return;
        const first = !data; data = r.data;
        info.textContent = (data.maps || []).reduce((n, m) => n + m.pawns.length + (m.animals?.length || 0) + (m.strangers?.length || 0), 0) + ' Figuren';
        if (first || (which !== 'world' && !mapObj())) { which = location.hash.split('/')[2] === 'world' ? 'world' : (data.maps?.[0]?.id || 'world'); rebuild(); return; }
        if (follow && selected) { const e = findEnt(selected, mapObj()); if (e) { cam.x = e.x; cam.z = e.z; } }
        drawSubs(); drawStrip(); drawCard(); draw();
        if (which !== 'world') loadTerrain(which, mapObj()?.terrainVer);
      },
    });

    // Ansicht verlassen
    return () => { offPoll(); GFX.subs.delete(onGfx); ro?.disconnect(); cancelAnimationFrame(raf); [thingTimer, ovTimer, plTimer].forEach(clearTimeout); };
  }
  return { html, bind };
}
