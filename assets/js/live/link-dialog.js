// Dialog „Mit Twitch verbinden“: Code holen, im Chat bestätigen lassen (!link CODE), auf die Bestätigung warten.
import { copyText, toast } from '../core/dom.js';
import { CHAT_POPOUT } from '../stream/prefs.js';
import * as live from './api.js';
import { esc } from './ui.js';
import { makeDialog } from './dialog.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

let linkDlgOpen = false;
export function openLinkDialog() {
  if (linkDlgOpen) return;
  linkDlgOpen = true;
  const d = makeDialog(`
    <h3>Mit Twitch verbinden</h3>
    <div id="ld-main" class="ld-main"><p class="muted">Code wird geholt …</p></div>
    <div class="ld-actions"><button type="button" class="btn" data-close>Schließen</button></div>`);
  const main = d.querySelector('#ld-main');
  let alive = true, pollTimer = null, clock = null;
  d.addEventListener('close', () => { alive = false; linkDlgOpen = false; clearTimeout(pollTimer); clearInterval(clock); });

  const showError = (msg) => {
    main.innerHTML = `<p class="ld-err">${esc(msg)}</p><button type="button" class="btn primary" data-retry>Neuen Code holen</button>`;
    main.querySelector('[data-retry]').addEventListener('click', start);
  };

  async function start() {
    clearTimeout(pollTimer); clearInterval(clock);
    main.innerHTML = '<p class="muted">Code wird geholt …</p>';
    let r;
    try { r = await live.startLink(); } catch (e) { if (alive) showError(e.message === 'net' ? 'Keine Verbindung zum Spiel.' : e.message); return; }
    if (!alive) return;
    const cmd = `${live.prefix()}link ${r.code}`;
    const until = Date.now() + (Number(r.expiresInSec) || 300) * 1000;
    main.innerHTML = `
      <p class="ld-lead">Schreib im Twitch-Chat:</p>
      <div class="ld-code"><code>${esc(cmd)}</code></div>
      <div class="ld-row">
        <button type="button" class="btn primary" data-copy-code>Kopieren</button>
        <a class="btn" href="${CHAT_POPOUT}" target="_blank" rel="noopener">Chat öffnen ↗</a>
      </div>
      <p class="small muted ld-wait"><span class="ld-spin" aria-hidden="true"></span>Warte auf deine Nachricht … noch <b id="ld-left">${mmss(Math.round((until - Date.now()) / 1000))}</b> gültig</p>`;
    main.querySelector('[data-copy-code]').addEventListener('click', () => copyText(cmd));
    const left = main.querySelector('#ld-left');
    clock = setInterval(() => { if (left) left.textContent = mmss(Math.max(0, Math.round((until - Date.now()) / 1000))); }, 1000);
    let errs = 0;
    const tick = async () => {
      if (!alive) return;
      try {
        const s = await live.pollLink(r.pendingId);
        if (!alive) return;
        errs = 0;
        if (s.state === 'done') {
          clearInterval(clock);
          toast(`Verbunden als ${s.displayName || s.user}`);
          d.close();
          return;
        }
        if (s.state === 'expired') { clearInterval(clock); showError('Der Code ist abgelaufen.'); return; }
      } catch {
        if (++errs >= 5) { clearInterval(clock); showError('Keine Verbindung zum Spiel.'); return; }
      }
      pollTimer = setTimeout(tick, 2000);
    };
    pollTimer = setTimeout(tick, 2000);
  }
  start();
}
