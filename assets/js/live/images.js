// Bilder der Live-Mod: Porträts, Spielsymbole, Tierbilder – samt Ersatz, wenn ein Bild (noch) nicht da ist.
import { portraitUrl, imgUrl, animalImgUrl } from './api.js';
import { esc } from './ui.js';

// ---------- Porträts ----------
const badPortraits = new Map();   // Porträt-Adresse -> Zeitpunkt des Fehlers: danach 60 s lang direkt der Platzhalter, kein erneutes <img>
export const isBadPortrait = (u) => { const t = badPortraits.get(u); if (t == null) return false; if (Date.now() - t > 60000) { badPortraits.delete(u); return false; } return true; };

export function portraitHtml(p, cls) {
  const ini = esc((p.name || p.displayName || '?').trim().charAt(0).toUpperCase() || '?');
  if (!p.portrait || isBadPortrait(portraitUrl(p.id || p.user, p.portrait))) return `<div class="portrait ph ${cls}" aria-hidden="true">${ini}</div>`;
  return `<img class="portrait ${cls}" src="${esc(portraitUrl(p.id || p.user, p.portrait))}" alt="Porträt von ${esc(p.name)}" width="96" height="96" loading="lazy" data-portrait data-initial="${ini}">`;
}

// ---------- Symbole ----------
/** Spielsymbol (Bildschlüssel -> /api/img/<key>) oder Ersatz-Emoji, wenn es keins gibt bzw. es nicht lädt. */
export function iconImg(key, fb, cls = 'vi', size = 40) {
  if (!key) return `<span class="${cls} vi-ph" aria-hidden="true">${fb}</span>`;
  return `<img class="${cls}" src="${esc(animalImgUrl(key))}" alt="" width="${size}" height="${size}" loading="lazy" data-vimg data-fb="${esc(fb)}" data-cls="${cls}">`;
}

/** Spielsymbol mit Emoji als Ersatz. */
export function symHtml(key, emo, cls = '') {
  const src = imgUrl(key);
  return src
    ? `<img class="sym-img ${cls}" src="${esc(src)}" alt="" width="32" height="32" loading="lazy" data-sym="${esc(emo || '')}">`
    : `<span class="sym-emo ${cls}" aria-hidden="true">${esc(emo || '')}</span>`;
}

/** Gen-Symbol; lädt es nicht, bleibt der Anfangsbuchstabe. */
export function geneIcon(key, label, cls = '') {
  const ini = esc((label || '?').trim().charAt(0).toUpperCase() || '?');
  if (!key) return `<span class="gn-ph ${cls}" aria-hidden="true">${ini}</span>`;
  return `<img class="gn-ico ${cls}" src="${esc(animalImgUrl(key))}" alt="" width="40" height="40" loading="lazy" data-geneimg="${ini}">`;
}
export function animalPic(a) {
  return a.img
    ? `<img class="an-img" src="${esc(animalImgUrl(a.img))}" alt="${esc(a.kind)}" width="52" height="52" loading="lazy" data-animg>`
    : '<span class="an-ph" aria-hidden="true">🐾</span>';
}

// ---------- Bilder in „Ereignisse“ ----------
const badEvImgs = new Set();   // nicht ladbare Adressen: beim nächsten Zeichnen gar nicht erst anbieten
export const isBadEventImg = (src) => badEvImgs.has(src);

// ---------- Ersatz für nicht ladbare Bilder ----------
const placeholder = (img, tag, cls, text) => {
  const ph = document.createElement(tag);
  ph.className = cls;
  ph.setAttribute('aria-hidden', 'true');
  ph.textContent = text;
  img.replaceWith(ph);
};
/** Spielsymbole gibt es unter zwei Adressen: Scheitert /api/animalimg/, einmal /api/img/ versuchen. true = neuer Versuch läuft. */
const tryOtherUrl = (img) => {
  const src = img.getAttribute('src') || '';
  if (!src.includes('/api/animalimg/')) return false;
  img.src = src.replace('/api/animalimg/', '/api/img/');
  return true;
};
// Attribut am <img> -> was bei einem Ladefehler passiert
const FALLBACK = {
  vimg: (img) => tryOtherUrl(img) || placeholder(img, 'span', (img.dataset.cls || 'vi') + ' vi-ph', img.dataset.fb || '•'),
  sym: (img) => placeholder(img, 'span', img.className.replace('sym-img', 'sym-emo'), img.dataset.sym || ''),
  geneimg: (img) => tryOtherUrl(img) || placeholder(img, 'span', 'gn-ph', img.dataset.geneimg || '?'),
  animg: (img) => tryOtherUrl(img) || placeholder(img, 'span', 'an-ph', '🐾'),
  evimg: (img) => { badEvImgs.add(img.getAttribute('src')); img.closest('.np-fig')?.remove(); },   // Zeitungsbild fehlt: einfach weglassen
  portrait: (img) => { badPortraits.set(img.getAttribute('src'), Date.now()); placeholder(img, 'div', img.className.replace('portrait', 'portrait ph'), img.dataset.initial || '?'); },
};
export function initImageFallbacks() {
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img?.nodeName !== 'IMG') return;
    const kind = Object.keys(FALLBACK).find((k) => img.dataset[k] !== undefined);
    if (kind) FALLBACK[kind](img);
  }, true);
}
