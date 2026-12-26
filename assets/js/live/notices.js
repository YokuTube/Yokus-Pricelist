// Hinweise zum eigenen Kolonisten: Zustandswechsel (niedergestreckt …) und erfüllte Wünsche, auf Wunsch auch als Browser-Benachrichtigung.
import { toast } from '../core/dom.js';
import * as live from './api.js';

const notes = { key: null, state: null, wants: null };
const STATE_ALERT = {
  downed: (n) => ({ text: `${n} ist niedergestreckt!`, tone: 'bad' }),
  mental: (n, l) => ({ text: `${n}: ${l || 'Nervenzusammenbruch'}!`, tone: 'bad' }),
  dead: (n) => ({ text: `${n} ist gestorben.`, tone: 'doom' }),
};
let alertEl = null, alertTimer = null;

/** Auffällige Einblendung oben (antippen schließt sie). textContent statt HTML: Texte kommen aus dem Spiel. */
function flashAlert(text, tone = 'bad') {
  if (!alertEl) return;
  alertEl.className = `live-alert ${tone}`;
  alertEl.textContent = live.stripTags(text);
  alertEl.hidden = false;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { alertEl.hidden = true; }, 9000);
}

/** Browser-Benachrichtigung – nur wenn der Tab im Hintergrund ist und die Erlaubnis erteilt wurde. */
function osNotify(text) {
  try {
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('RICS Live', { body: text });
  } catch { /* egal */ }
}

function checkNotices() {
  const p = live.isLive() ? live.getMe()?.pawn : null;
  if (!p) { notes.key = null; return; }
  const key = p.id || p.user || p.name;
  const cnt = Array.isArray(p.wants?.list) ? p.wants.list.length : null;
  if (notes.key !== key) {                         // neuer Kolonist: einmal still merken, nichts melden
    notes.key = key; notes.state = p.state; notes.wants = cnt;
    return;
  }
  if (notes.state !== p.state && STATE_ALERT[p.state]) {
    const a = STATE_ALERT[p.state](p.name, p.stateLabel);
    flashAlert(a.text, a.tone); osNotify(a.text);
  }
  notes.state = p.state;
  if (notes.wants != null && cnt != null && cnt < notes.wants) {
    const txt = `Wunsch erfüllt! ${p.name} hat noch ${cnt} offen.`;
    flashAlert(txt, 'good'); osNotify(txt);
  }
  notes.wants = cnt;
}

export function initNotices() {
  alertEl = document.createElement('div');
  alertEl.className = 'live-alert';
  alertEl.setAttribute('role', 'alert');
  alertEl.hidden = true;
  alertEl.addEventListener('click', () => { alertEl.hidden = true; });
  document.body.appendChild(alertEl);
  live.on('me', checkNotices);
  live.on('change', () => { if (!live.isLive()) notes.key = null; });
  live.on('notice', (e) => toast(e.detail, 3500));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-notify]')) return;
    if (!('Notification' in window)) { toast('Dieser Browser kann keine Benachrichtigungen.'); return; }
    Notification.requestPermission().then((perm) => {
      toast(perm === 'granted' ? 'Benachrichtigungen sind an.' : 'Keine Erlaubnis – du bekommst die Hinweise nur auf der Seite.', 4000);
    }).catch(() => {});
  });
}
