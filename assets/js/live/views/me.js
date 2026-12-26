// Ansicht „Ich“: Verbinden, Münzstand, eigener Kolonist.
import { fmt } from '../../core/html.js';
import { morph } from '../../core/dom.js';
import { cmdBtn } from '../../ui/buttons.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { rateTitle, activeText } from '../coins.js';
import { game, noteGame } from '../game-info.js';
import { sinceHtml, closeSince } from '../character/since.js';
import { mountCharacter } from '../character/view.js';

const connectCard = () => `<div class="card live-card">
  <h2>Verbinde dich mit deinem Twitch-Namen</h2>
  <p>Dafür schreibst du einmal einen kurzen Code in den Chat.</p>
  <button type="button" class="btn primary" data-live="connect">Verbinden</button>
</div>`;

/** Karma und Aktivität in einer Zeile. */
function walletHtml(me) {
  const askNotify = 'Notification' in window && Notification.permission === 'default';
  const active = activeText(me);
  return `<div class="wallet" data-key="wallet"><span>Karma <b>${esc(fmt(me.karma))}</b></span>${active ? `<span class="${me.earning ? '' : 'wallet-idle'}" title="${esc(rateTitle(me))}">${esc(active)}</span>` : ''}
    ${askNotify ? '<button type="button" class="linklike notify-btn" data-notify="1">🔔 Benachrichtigen</button>' : ''}</div>`;
}

/** Noch kein Kolonist – oder er ist gestorben (steht in der Gedenkliste des Spiels). */
function noPawnHtml(me) {
  const dead = (game.info?.memorials || []).filter((m) => m.user && m.user === me.user).sort((a, b) => (b.diedDay || 0) - (a.diedDay || 0))[0];
  return `<div class="card live-card" data-key="kein"><h2>${dead ? `✝ ${esc(dead.name)} ist gestorben` : 'Du hast noch keinen Kolonisten'}</h2>
    ${dead ? `<p>${dead.cause ? esc(dead.cause) + ' · ' : ''}<a href="#/gedenken">Gedenken</a></p>` : ''}
    <div class="cmd-row">${cmdBtn(live.prefix() + 'join')}</div></div>`;
}

export function ichView() {
  const html = '<div class="live-page"><div id="ich-host"></div></div>';
  function bind(root) {
    const host = root.querySelector('#ich-host');
    let lastKey = '';
    const render = () => {
      if (!live.isLive()) return;
      if (!live.isLinked()) { if (lastKey !== 'nolink') { host.innerHTML = connectCard(); lastKey = 'nolink'; } return; }
      const me = live.getMe();
      if (!me) { host.innerHTML = '<div class="empty">Lade deine Daten …</div>'; lastKey = 'load'; return; }
      const since = sinceHtml(me.pawn), none = me.pawn ? '' : noPawnHtml(me);
      const key = JSON.stringify({ ...me, coins: 0 }) + since + none;
      if (key === lastKey) return;                 // nur Münzen geändert: die Animation übernimmt
      lastKey = key;
      morph(host, `${walletHtml(me)}${since}
        ${me.pawn ? '<div id="ich-char" data-key="pawn" data-morph-keep></div>' : none}
        <p class="ich-foot small muted">Verbunden als <b>${esc(me.displayName || me.user)}</b> · <button type="button" class="linklike" data-live="logout">Abmelden</button></p>`);
      if (me.pawn) mountCharacter(host.querySelector('#ich-char'), me.pawn);
    };
    for (const type of ['me', 'change']) live.onWhile(host, type, render);
    host.addEventListener('click', (e) => { if (e.target.closest('[data-since-close]')) { closeSince(); render(); } });
    // Gedenkliste (falls der eigene Kolonist gestorben ist); dieselbe Abfrage wie die Leiste, keine zusätzliche Anfrage
    live.poll({ path: '/api/game', every: 5000, alive: () => host.isConnected, onResult: (r) => { if (r.status === 200 && r.data && !r.unchanged) { noteGame(r.data); render(); } } });
    render();
  }
  return { html, bind };
}
