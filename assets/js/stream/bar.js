// Stream-Leiste: Twitch-Player und -Chat eingebettet (offizielle Twitch-Einbettung, keine App nötig), auf allen Reitern gleich.
// Zuschauer können Chat und/oder Stream schließen oder die Leiste einklappen (dann läuft der Player klein unten rechts weiter).
// Der Player lädt nie von selbst, erst nach Klick auf „Stream hier ansehen“ (kein doppelter Ton).
//
// Player und Chat liegen in einem festen Behälter (#stream-dock) und werden NIE im DOM verschoben oder neu aufgebaut
// (verschobene iframes laden neu). Alles Weitere geschieht nur über CSS-Klassen (layout.js).
import { esc } from '../core/html.js';
import { streamAllowed } from '../live/api.js';
import { CHANNEL, getStreamPrefs, setStreamPrefs, patchStreamPrefs } from './prefs.js';
import { applyLayout } from './layout.js';
import { initHandles } from './resize.js';

const parent = () => encodeURIComponent(location.hostname || 'localhost');
const dark = () => document.documentElement.dataset.theme !== 'light';
const playerSrc = () => `https://player.twitch.tv/?channel=${CHANNEL}&parent=${parent()}&autoplay=true`;
const chatSrc = () => `https://www.twitch.tv/embed/${CHANNEL}/chat?parent=${parent()}${dark() ? '&darkpopout' : ''}`;

const $ = (id) => document.getElementById(id);
let playing = false;   // Player läuft (bis „Stream ✕“ oder Stream ausgeschaltet)
let chatLoaded = false;
let bound = false;

// Alte Adresse #/stream: Leiste aufklappen (und wenn alles zu war, beides wieder einschalten).
export function openStreamBar() {
  const p = getStreamPrefs();
  if (!p.player && !p.chat) { p.player = true; p.chat = true; }
  setStreamPrefs({ ...p, collapsed: false });
  syncStreamDock();
}

// Nach jeder Änderung (Einstellung, Live-Status) aufrufen. Ändert nur Klassen/hidden, lädt nichts neu.
export function syncStreamDock() {
  syncInner();
  const d = $('stream-dock'), mini = !!d && !d.hidden && d.classList.contains('mini');
  document.body.classList.toggle('stream-mini', mini);   // schwebende Hinweise weichen dem kleinen Fenster aus
  if ($('stream-small')) $('stream-small').hidden = mini || $('stream-strip').hidden;
  initHandles();
  applyLayout();
}

function syncInner() {
  const wrap = $('stream-wrap'), d = $('stream-dock');
  if (!wrap || !d) return;
  if (!streamAllowed()) {
    // Streamer hat den Stream im Spiel abgeschaltet: Player und Chat ganz entfernen
    playing = false; chatLoaded = false;
    d.innerHTML = ''; delete d.dataset.ready; d.hidden = true; wrap.hidden = true;
    return;
  }
  const p = getStreamPrefs();
  if (!p.player) playing = false;
  wrap.hidden = false;
  if (!(p.player || p.chat)) {
    // Beides geschlossen: schmale Zeile bleibt stehen, damit man es wiederfindet (Nutzerwunsch)
    if (d.dataset.ready) { d.innerHTML = ''; delete d.dataset.ready; }
    chatLoaded = false; d.hidden = true;
    bind(wrap);
    wrap.classList.add('collapsed');
    $('stream-toolbar').hidden = true;
    $('stream-strip').hidden = false;
    $('stream-strip').dataset.restore = '1';
    $('stream-strip').querySelector('.stream-strip-text').textContent = 'Stream & Chat';
    return;
  }
  delete $('stream-strip').dataset.restore;
  if (!d.dataset.ready) build(d);
  bind(wrap);

  const open = !p.collapsed;
  const player = d.querySelector('.stream-player');
  const chat = d.querySelector('.stream-chat');
  player.hidden = !p.player || (!open && !playing);
  chat.hidden = !p.chat || !open;
  if (p.chat && !chatLoaded) {
    chatLoaded = true;
    chat.querySelector('.stream-chat-frame').innerHTML = `<iframe src="${esc(chatSrc())}" title="Twitch-Chat von ${CHANNEL}"></iframe>`;
  }
  if (!p.chat && chatLoaded) { chatLoaded = false; chat.querySelector('.stream-chat-frame').innerHTML = ''; }
  const frame = player.querySelector('.stream-frame');   // iframe nur einmal einsetzen, sonst lädt der Stream neu
  if (playing && !frame.querySelector('iframe')) frame.innerHTML = playerFrame();
  else if (!playing && !frame.querySelector('.stream-start')) frame.innerHTML = startButton();

  d.classList.toggle('mini', !open && playing);
  d.classList.toggle('has-player', p.player);
  d.classList.toggle('has-chat', p.chat);
  d.hidden = open ? false : !playing;
  wrap.classList.toggle('collapsed', !open);

  $('stream-toolbar').hidden = !open;
  $('stream-strip').hidden = open;
  $('stream-strip').querySelector('.stream-strip-text').innerHTML =
    playing ? '<i class="stream-dot" aria-hidden="true"></i>Stream läuft' : 'Stream & Chat';
  // Umschalter: geschlossenes lässt sich direkt in der Leiste wieder zeigen
  const cb = wrap.querySelector('[data-stream-chat-close]'), pb = wrap.querySelector('[data-stream-player-close]');
  cb.textContent = p.chat ? 'Chat ✕' : 'Chat zeigen'; cb.title = p.chat ? 'Chat schließen' : 'Chat wieder zeigen';
  pb.textContent = p.player ? 'Stream ✕' : 'Stream zeigen'; pb.title = p.player ? 'Stream schließen' : 'Stream wieder zeigen';
  cb.classList.toggle('off', !p.chat); pb.classList.toggle('off', !p.player);
  wrap.querySelector('.stream-popout').hidden = !p.chat;
}

const playerFrame = () => `<iframe src="${esc(playerSrc())}" title="Stream von ${CHANNEL}" allow="autoplay; fullscreen"></iframe>`;

function startButton() {
  return `<button type="button" class="stream-start" data-stream-start>
      <span class="stream-start-icon" aria-hidden="true">▶</span>
      <span>Stream hier ansehen</span>
      <small>Startet mit Ton – nicht nötig, wenn du schon woanders zuschaust</small>
    </button>`;
}

function build(d) {
  d.dataset.ready = '1';
  d.innerHTML = `
    <div class="stream-player">
      <div class="stream-frame"></div>
      <div class="stream-mini-bar">
        <button type="button" class="stream-mini-btn" data-stream-expand title="Groß, mit Chat" aria-label="Stream groß zeigen">Groß</button>
        <button type="button" class="stream-mini-btn" data-stream-stop title="Stream beenden" aria-label="Stream beenden">✕</button>
      </div>
    </div>
    <div class="stream-split" id="stream-split" role="separator" aria-orientation="horizontal" tabindex="0"
      aria-label="Grenze zwischen Stream und Chat verschieben" title="Ziehen: Stream kleiner/größer, Chat größer/kleiner (Doppelklick: zurücksetzen)"></div>
    <div class="stream-chat">
      <div class="stream-chat-frame"></div>
    </div>`;
}

function bind(wrap) {
  if (bound) return; // Klick-Handler nur einmal, auch wenn der Inhalt neu aufgebaut wird
  bound = true;
  const update = (patch) => { patchStreamPrefs(patch); syncStreamDock(); };
  const prefs = getStreamPrefs;
  wrap.addEventListener('click', (e) => {
    const t = (sel) => e.target.closest(sel);
    if (t('[data-stream-start]')) {
      playing = true; syncStreamDock();
    } else if (t('[data-stream-mini]')) {   // ein Tipp: Stream läuft sofort im kleinen Fenster
      playing = true; update({ player: true, collapsed: true });
    } else if (t('[data-stream-stop]')) {
      playing = false; syncStreamDock();
    } else if (t('[data-stream-player-close]')) {
      update({ player: !prefs().player });
    } else if (t('[data-stream-chat-close]')) {
      update({ chat: !prefs().chat });
    } else if (t('[data-stream-pos]')) {
      update({ pos: t('[data-stream-pos]').dataset.streamPos });
    } else if (t('[data-stream-chatside]')) {
      update({ chatSide: t('[data-stream-chatside]').dataset.streamChatside });
    } else if (t('[data-stream-more]')) {   // selten gebraucht, darum zugeklappt
      const more = $('stream-more');
      more.hidden = !more.hidden;
      t('[data-stream-more]').setAttribute('aria-expanded', String(!more.hidden));
      applyLayout();
    } else if (t('[data-stream-collapse]')) {
      update({ collapsed: true });
    } else if (t('#stream-strip') && $('stream-strip').dataset.restore) {
      update({ player: true, chat: true, collapsed: false });
    } else if (t('[data-stream-expand]') || t('#stream-strip')) {
      update({ collapsed: false });
    }
  });
}
