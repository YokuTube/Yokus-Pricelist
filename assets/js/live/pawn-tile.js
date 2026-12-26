// Kachel eines Kolonisten (Reiter „Kolonie“) und die Kolonisten-Reihe auf der Startseite.
import { morph } from '../core/dom.js';
import * as live from './api.js';
import { esc, clamp, tone } from './ui.js';
import { portraitHtml } from './images.js';
import { likeHtml, pollLikes } from './character/opinion.js';

const STATE_ICO = { downed: ['🩹', 'bad'], sleeping: ['💤', 'neutral'], mental: ['⚡', 'doom'], away: ['🚶', 'neutral'], dead: ['☠', 'doom'] };
/** Stimmungsfarbe wie im Charakter: schlecht/mittel nie grün. */
const moodCol = (v) => (v < 20 ? 'ext' : v < 35 ? 'maj' : v < 50 ? 'min' : v < 65 ? 'mid' : 'good');
/** Kachel eines Kolonisten; die eigene führt auf „Ich“. */
export function colonyTileHtml(p, meUser) {
  const mine = p.user && p.user === meUser;
  const st = STATE_ICO[p.state];
  const hp = clamp(p.healthPct), md = p.moodPct == null ? null : clamp(p.moodPct);
  return `<a data-key="${esc(p.id || p.user)}" class="card kol-tile${mine ? ' mine' : ''}" href="${mine ? '#/ich' : `#/kolonie/${encodeURIComponent(p.id || p.user)}`}" title="${esc(p.name)}${p.stateLabel ? ' – ' + esc(p.stateLabel) : ''}">
    <span class="kt-pic">${portraitHtml(p, 'kt-portrait')}${st ? `<i class="kt-state s-${st[1]}" title="${esc(p.stateLabel || p.state)}">${st[0]}</i>` : ''}${mine ? '<span class="kt-me">Du</span>' : ''}</span>${likeHtml(p)}
    <b class="kt-name">${esc(p.name)}</b>
    <span class="kt-sub small muted">${p.user ? '@' + esc(p.displayName || p.user) : 'Kolonist'}</span>
    <span class="kt-bars">
      <span class="kt-br" title="Gesundheit ${Math.round(hp)} %"><span class="kt-ic" aria-hidden="true">❤</span><span class="kt-b c-${tone(hp)}"><i style="width:${hp}%"></i></span><span class="kt-n">${Math.round(hp)}</span></span>
      ${md == null ? '' : `<span class="kt-br" title="Stimmung ${Math.round(md)} %"><span class="kt-ic" aria-hidden="true">☺</span><span class="kt-b m-${moodCol(md)}"><i style="width:${md}%"></i></span><span class="kt-n">${Math.round(md)}</span></span>`}
    </span>
    ${p.job ? `<span class="kt-job small muted" title="${esc(p.job)}">${esc(p.job)}</span>` : '<span class="kt-job small muted">&nbsp;</span>'}
  </a>`;
}

/** Reihe aller Kolonisten in `host` (eigener zuerst); versteckt, solange das Spiel nicht läuft. */
export function pawnRow(host) {
  let list = [], running = false;
  const draw = () => {
    const me = live.getMe()?.user, mine = (p) => (p.user && p.user === me ? 0 : 1);
    host.hidden = !live.isLive() || !list.length;
    morph(host, host.hidden ? '' : [...list].sort((a, b) => mine(a) - mine(b)).map((p) => colonyTileHtml(p, me)).join(''));
  };
  const start = () => {
    if (!live.isLive()) { list = []; running = false; host._likesOf = null; draw(); return; }
    pollLikes(host, draw);
    if (running) return;
    running = true;
    live.poll({ path: '/api/colony', every: 2000, alive: () => host.isConnected, onResult: (r) => { if (r.status === 200 && !r.unchanged) { list = r.data?.pawns || []; draw(); } } });
  };
  live.onWhile(host, 'change', start);
  let who = null;
  live.onWhile(host, 'me', () => { const k = live.getMe()?.user; if (k !== who) { who = k; draw(); } pollLikes(host, draw); });
  start();
}
