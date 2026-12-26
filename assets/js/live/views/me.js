// Ansicht „Ich“: Verbinden, Münzstand, eigener Kolonist.
import { fmt } from '../../core/html.js';
import { morph } from '../../core/dom.js';
import { cmdBtn } from '../../ui/buttons.js';
import * as live from '../api.js';
import { esc } from '../ui.js';
import { coinsHtml, rateHtml, rateTitle } from '../coins.js';
import { mountCharacter } from '../character/view.js';

const connectCard = () => `<div class="card live-card">
  <h2>Verbinde dich mit deinem Twitch-Namen</h2>
  <p>Dann siehst du hier deinen Kolonisten und deine Münzen, und Käufe lassen sich direkt per Knopf auslösen – ohne etwas in den Chat zu tippen. Das Verbinden dauert einen Moment: du schreibst einmal einen kurzen Code in den Chat.</p>
  <button type="button" class="btn primary" data-live="connect">Verbinden</button>
</div>`;

function walletHtml(me) {
  const askNotify = 'Notification' in window && Notification.permission === 'default';
  return `<div class="card wallet">
    <div><span class="wallet-label">Deine Münzen</span><div class="wallet-coins">${coinsHtml(me.coins)} ${rateHtml(me)}</div>
      <div class="small muted wallet-rate">${esc(rateTitle(me))}</div></div>
    <div class="wallet-karma"><span class="wallet-label">Karma</span><div><b>${esc(fmt(me.karma))}</b></div></div>
    ${askNotify ? '<button type="button" class="btn notify-btn" data-notify="1">🔔 Benachrichtigungen erlauben</button>' : ''}
  </div>`;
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
      const key = JSON.stringify({ ...me, coins: 0 });
      if (key === lastKey) return;                 // nur Münzen geändert: die Animation übernimmt
      lastKey = key;
      const noPawn = `<div class="card live-card"><h2>Du hast noch keinen Kolonisten</h2>
        <p>Schreib <code>${esc(live.prefix())}join</code> in den Chat, um der Kolonie beizutreten. Sobald dir ein Pawn zugeteilt ist, erscheint er hier.</p>
        <div class="cmd-row">${cmdBtn(live.prefix() + 'join')}</div>
        <p class="small" style="margin:12px 0 0"><a href="#/befehle">Alle Befehle ansehen</a></p></div>`;
      morph(host, `${walletHtml(me)}
        ${me.pawn ? '<div id="ich-char" data-key="pawn" data-morph-keep style="margin-top:14px"></div>' : `<div data-key="kein" style="margin-top:14px">${noPawn}</div>`}
        <p class="ich-foot small muted">Verbunden als <b>${esc(me.displayName || me.user)}</b> · <button type="button" class="linklike" data-live="logout">Abmelden</button></p>`);
      if (me.pawn) mountCharacter(host.querySelector('#ich-char'), me.pawn);
    };
    for (const type of ['me', 'change']) live.onWhile(host, type, render);
    render();
  }
  return { html, bind };
}
