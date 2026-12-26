// Kopf der Charakter-Ansicht: Porträts, Name, Zustand, Abzeichen, Gesundheit und Stimmung.
import { fmt } from '../../core/html.js';
import { morph, copyText } from '../../core/dom.js';
import * as live from '../api.js';
import { esc, barRow, STATE_BADGE } from '../ui.js';
import { portraitHtml } from '../images.js';
import { praiseOf } from '../game-info.js';
import { moodRow } from './mood.js';
import { logCache, keyOf } from './state.js';
import { openShareCard } from './share-card.js';

// ---------- Abzeichen: werden hier aus den Daten berechnet (nur das jeweils höchste je Gruppe) ----------
const DAY_BADGES = [[365, '1 Jahr in der Kolonie'], [100, '100 Tage in der Kolonie'], [50, '50 Tage in der Kolonie'], [10, '10 Tage in der Kolonie']];
const KILL_BADGES = [[50, '50 Gegner besiegt'], [10, '10 Gegner besiegt'], [1, 'Ersten Gegner besiegt']];
const ISEKAI_BADGES = [[50, 'Isekai-Meister'], [20, 'Isekai-Veteran'], [10, 'Isekai-Erfahren']];
const topBadge = (list, v) => list.find(([n]) => v >= n);

function praiseBadge(p) {
  const n = praiseOf(p);
  return n ? `<span class="ach praise" title="${fmt(n)}× gelobt">👏 ${fmt(n)}</span>` : '';
}

function badgeList(p) {
  const out = [];
  const add = (label, title) => out.push({ label, title: title || label });
  const d = topBadge(DAY_BADGES, Number(p.daysInColony) || 0);
  if (d) add(d[1]);
  const k = topBadge(KILL_BADGES, Number(p.kills) || 0);
  if (k) add(k[1]);
  const lvl = p.isekaiLevel ?? p.isekai?.level ?? null;
  const iz = lvl != null ? topBadge(ISEKAI_BADGES, Number(lvl) || 0) : null;
  if (iz) add(iz[1], `${iz[1]} – Isekai-Stufe ${fmt(lvl)}`);
  // Beziehungen stehen erst nach der ersten Abfrage von /api/log zur Verfügung (siehe ensureBadgeLog)
  const labels = (logCache.get(keyOf(p))?.relations || []).flatMap((r) => r.relations || []);
  if (labels.some((x) => /^ehe/i.test(x))) add('Verheiratet');
  else if (labels.some((x) => /^verlob/i.test(x))) add('Verlobt');
  const q = Array.isArray(p.quirks) ? p.quirks.length : 0;
  if (q >= 3) add(`${fmt(q)} Eigenheiten`, 'Ab drei Eigenheiten gibt es dieses Abzeichen');
  return out;
}

const badgesInner = (p) => praiseBadge(p) + badgeList(p).map((b) => `<span class="ach" title="${esc(b.title)}">${esc(b.label)}</span>`).join('');

export function refreshBadges(host) {
  const el = host.querySelector('.ch-badges');
  if (el && host._pawn) morph(el, badgesInner(host._pawn));
}

/** Einmalig /api/log holen, falls noch nicht geschehen – nur für die Beziehungs-Abzeichen. */
export function ensureBadgeLog(host) {
  const p = host._pawn;
  if (!p) return;
  const key = keyOf(p);
  if (!key || logCache.has(key) || host._badgeLog === key || host._opinionOf === key) return;
  host._badgeLog = key;
  live.getJson('/api/log/' + encodeURIComponent(key)).then((r) => {
    if (r.status === 200 && r.data) { logCache.set(key, r.data); refreshBadges(host); }
  }).catch(() => {});
}

let artBig = false; // gemaltes Porträt vergrößert (übersteht das Neuzeichnen)

export function heroHtml(p) {
  const meta = [p.race, p.xenotype && p.xenotype !== p.race ? p.xenotype : null, p.age != null ? `${fmt(p.age)} Jahre` : null, p.gender]
    .filter(Boolean).map(esc).join(' · ');
  const mood = moodRow(p, p.moodLabel || `${Math.round(p.moodPct)} %`);
  return `<div class="card ch-hero">
    <div class="ch-pics">${portraitHtml(p, 'ch-portrait')}${p.art ? `<button type="button" class="ch-art-btn${artBig ? ' big' : ''}" data-art-zoom aria-pressed="${artBig}" title="Gemaltes Porträt – antippen zum Vergrößern"><img class="ch-art" src="${esc(live.artUrl(p.id || p.user, p.art))}" alt="Gemaltes Porträt von ${esc(p.name)}" width="128" height="128" loading="lazy"></button>` : ''}</div>
    <div class="ch-id">
      <h2 class="ch-name">${esc(p.name)}</h2>
      <div class="ch-sub"><span class="muted">${p.user ? '@' + esc(p.displayName || p.user) : 'Kolonist'}</span>${p.fullName && p.fullName !== p.name ? ` · <span class="muted">${esc(p.fullName)}</span>` : ''}</div>
      <div class="ch-meta">${meta}</div>
      ${p.ideo ? `<div class="ch-ideo" title="Überzeugung ${Math.round(p.ideo.certainty || 0)} %">☯ <b>${esc(p.ideo.name)}</b>${p.ideo.role ? ` · ${esc(p.ideo.role)}` : ''} · ${Math.round(p.ideo.certainty || 0)} % überzeugt</div>` : ''}
      <div class="ch-state"><span class="badge ${STATE_BADGE[p.state] || 'neutral'}">${esc(p.stateLabel || p.state)}</span>${p.job ? `<span class="ch-job">${esc(p.job)}</span>` : ''}</div>
      <div class="ch-badges">${badgesInner(p)}</div>
      <div class="ch-tools">${p.id || p.user ? `<button type="button" class="linklike ch-share" data-share="${esc(p.id || p.user)}" title="Link zu diesem Kolonisten kopieren" aria-label="Link kopieren"><span aria-hidden="true">🔗</span></button>` : ''}<button type="button" class="linklike ch-share ch-cardbtn" data-sharecard title="Als Bild speichern oder teilen" aria-label="Kolonisten-Karte als Bild"><span aria-hidden="true">🖼️</span></button></div>
    </div>
    <div class="ch-bars">${barRow('Gesundheit', p.healthPct)}${mood}</div>
  </div>`;
}

/** Klicks im Kopf (Link kopieren, Karte als Bild, gemaltes Porträt vergrößern). true = behandelt. */
export function heroClick(e, { pawn, fullRepaint }) {
  if (e.target.closest('[data-sharecard]')) { openShareCard(pawn, badgeList(pawn).map((b) => b.label)); return true; }
  const share = e.target.closest('[data-share]');
  if (share) {   // Direktlink zur Charakter-Seite (gleiche Adresse wie „Kolonie“ → Kolonist)
    copyText(`${location.origin}${location.pathname}#/kolonie/${encodeURIComponent(share.dataset.share)}`);
    return true;
  }
  if (!e.target.closest('[data-art-zoom]')) return false;
  artBig = !artBig;
  fullRepaint();
  return true;
}
