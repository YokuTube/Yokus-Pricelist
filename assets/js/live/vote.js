// Abstimmungs-Kärtchen (RICS Voting / eigene Frage des Streamers): schwebt auf jedem Reiter, solange eine Abstimmung läuft.
import { fmt } from '../core/html.js';
import { toast, morph } from '../core/dom.js';
import { session } from '../core/storage.js';
import { fillAll as fillPics } from '../ui/pics.js';
import { optionPic } from '../ui/event-pics.js';
import * as live from './api.js';
import { esc, clamp } from './ui.js';

const VOTE_KEY = 'ys-vote';                 // sessionStorage: eigene Stimme zur laufenden Abstimmung
const MIN_KEY = 'ys-vote-min';              // sessionStorage: ein-/ausgeklappt, je Abstimmung
let voteEl = null, voteState = null, voteAt = 0, voteBusy = false, voteTick = null, votePolling = false;

const isFrage = (v) => v?.kind === 'frage';
function myVote() {
  const v = session.getJson(VOTE_KEY);
  return v && v.key === voteSig() ? v.n : null;
}
function rememberVote(n) {
  session.setJson(VOTE_KEY, { key: voteSig(), n });
}
const voteLeft = () => Math.max(0, Math.round((Number(voteState?.secondsLeft) || 0) - (Date.now() - voteAt) / 1000));

function voteHtml(v) {
  const opts = v.options || [];
  const mine = myVote();
  const linked = live.isLinked();
  const frage = isFrage(v);
  const canVote = linked && (mine == null || frage) && live.isAllowed('vote');   // bei Fragen darf man umstimmen
  const rows = opts.map((o, i) => {
    const n = i + 1, pct = clamp(o.pct), isMine = mine === n;
    const inner = `<span class="vb-fill" style="width:${pct}%"></span><span class="vb-n">${n}</span>${frage ? '' : optionPic(o.defName || o.def, o.label, o.karma, 40)}<span class="vb-l">${esc(o.label)}</span><span class="vb-p">${isMine ? '✓ ' : ''}${Math.round(pct)} %${o.count ? ` · ${fmt(o.count)}` : ''}</span>`;
    return `<li class="vote-opt${isMine ? ' mine' : ''}">${canVote
      ? `<button type="button" class="vote-big${frage ? '' : ' with-pic'}" data-vote="${n}" title="Für Nr. ${n} stimmen"${voteBusy ? ' disabled' : ''}>${inner}</button>`
      : `<div class="vote-big${frage ? '' : ' with-pic'} static${isMine ? ' mine' : ''}">${inner}</div>`}</li>`;
  }).join('');
  const note = linked && live.isAllowed('vote') && !frage ? '' : `<p class="small muted vote-note">${frage && linked && live.isAllowed('vote') ? 'Oder schreib' : 'Schreib'} die Zahl (1–${opts.length}) in den Chat${linked ? '.' : ', oder verbinde dich oben, um hier abzustimmen.'}</p>`;
  if (frage) {
    return `<div class="vote-head vote-q-head"><b>🗳 Frage von Yoku</b><span class="vt-left">Noch ${voteLeft()} s</span></div>
    <p class="vote-q">${esc(v.question || '')}</p>
    <ol class="vote-opts">${rows}</ol><p class="small muted vote-total">${fmt(v.total)} Stimmen</p>${note}`;
  }
  return `<div class="vote-head"><b>🗳 Abstimmung</b><span class="vt-left">Noch ${voteLeft()} s</span><span class="small muted">${fmt(v.total)} Stimmen</span></div>
    <ol class="vote-opts">${rows}</ol>${note}`;
}

function startVoteTick() {
  if (voteTick) return;
  voteTick = setInterval(() => { const el = voteEl?.querySelector('.vt-left'); if (el) el.textContent = `Noch ${voteLeft()} s`; }, 1000);
}
function stopVoteTick() { clearInterval(voteTick); voteTick = null; }

// Einklappen: pro Abstimmung gemerkt; sie startet als Pille (überall), nach eigener Stimme klappt sie ein.
const voteSig = () => (isFrage(voteState) ? String(voteState.question || '') + '#' : '') + (voteState?.options || []).map((o) => o.label).join('|');
function voteMinimized() {
  const st = session.getJson(MIN_KEY);
  if (st && st.sig === voteSig()) return st.min;
  // Standard: Pille (aufklappbar, nach der Wahl wieder eingeklappt).
  return !isFrage(voteState);
}
function setVoteMin(min) {
  session.setJson(MIN_KEY, { sig: voteSig(), min });
  renderVote();
}

function renderVote() {
  if (!voteEl) return;
  if (!voteState?.open || !live.isLive()) {
    voteEl.hidden = true; stopVoteTick(); morph(voteEl, '');
    return;
  }
  voteEl.hidden = false;
  const min = voteMinimized();
  voteEl.classList.toggle('min', min);
  if (min) {
    stopVoteTick();
    morph(voteEl, `<button type="button" class="vote-pill" data-vote-toggle aria-expanded="false" title="Abstimmung aufklappen">🗳 <span class="vp-w">${isFrage(voteState) ? 'Frage' : 'Abstimmung'} · noch</span> ${voteLeft()} s <span aria-hidden="true">▴</span></button>`);
    return;
  }
  morph(voteEl, `<button type="button" class="vote-min" data-vote-toggle aria-label="Abstimmung einklappen" title="Einklappen">▾</button>${voteHtml(voteState)}`);
  fillPics(voteEl);
  startVoteTick();
}

async function castVote(n) {
  if (voteBusy || !voteState?.open) return;
  voteBusy = true; renderVote();
  try {
    const msgs = await live.act('vote', String(n));
    // Klingt die Antwort nach Ablehnung (schon abgestimmt, beendet, ungültig …), die Stimme nicht als abgegeben merken
    if (msgs.some((m) => /schon|bereits|beendet|nicht|kein|ungültig|already|not/i.test(m))) {
      toast(msgs.join(' · '), 5000);
    } else {
      rememberVote(n);
      toast(msgs.length ? msgs.join(' · ') : `Stimme ${n} abgegeben`, 4000);
      if (!isFrage(voteState)) setVoteMin(true); // nach der eigenen Stimme Platz machen (Fragen bleiben offen: man kann umstimmen)
    }
  } catch (e) {
    toast(e.message, 5000);
  } finally {
    voteBusy = false; renderVote();
  }
}

function ensureVotePoll() {
  if (votePolling || !live.isLive()) return;
  votePolling = true;
  live.poll({
    path: '/api/vote', every: 2000, alive: () => live.isLive(),
    onResult: (r) => {
      if (r.status !== 200 || !r.data || r.unchanged) return;
      voteState = r.data; voteAt = Date.now();
      if (!voteState.open) session.remove(VOTE_KEY);
      renderVote();
    },
  });
}

export function initVote() {
  voteEl = document.createElement('aside');
  voteEl.className = 'vote-card card';
  voteEl.hidden = true;
  voteEl.setAttribute('aria-label', 'Laufende Abstimmung');
  document.body.appendChild(voteEl);
  voteEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-vote-toggle]')) { setVoteMin(!voteMinimized()); return; }
    const b = e.target.closest('[data-vote]');
    if (b && !b.disabled) castVote(Number(b.dataset.vote));
  });
  live.on('change', () => {
    if (!live.isLive()) { votePolling = false; voteState = null; renderVote(); }
    else ensureVotePoll();
  });
  // Außerhalb tippen: aufgeklappte Abstimmung wieder zur Pille einklappen (verdeckt so nichts)
  document.addEventListener('click', (e) => {
    if (!voteEl.hidden && !voteEl.classList.contains('min') && !voteEl.contains(e.target) && !isFrage(voteState)) setVoteMin(true);
  });
  ensureVotePoll();
}
