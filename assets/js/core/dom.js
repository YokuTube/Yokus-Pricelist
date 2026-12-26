// Helfer rund um die Seite selbst: Hinweise, Kopieren, sanftes Neuzeichnen (morph), Bildlauf.

export function debounce(fn, ms = 120) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

let toastTimer;
export function toast(msg, ms = 1800) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export async function copyText(text) {
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {   // kein Zugriff (z. B. ohne https oder im eingebetteten Browser): alter Weg
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
  }
  if (ok) toast('Kopiert: ' + text); else toast('Kopieren klappt hier nicht. Bitte abtippen: ' + text, 6000);
}

export const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Inhalt eines Elements auf neues HTML bringen, ohne bestehende Knoten neu zu erzeugen (kein Flackern bei Live-Updates:
// Bilder bleiben stehen, Balken gleiten per CSS-Übergang). Elemente mit data-key werden nur bei gleichem Schlüssel
// weiterverwendet; iframes und animierte Münzzähler (data-live-coins) bleiben unangetastet.
export function morph(el, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphChildren(el, tpl.content);
}

function morphChildren(a, b) {
  const an = [...a.childNodes];
  const bn = [...b.childNodes];
  bn.forEach((y, i) => {
    const x = an[i];
    if (!x) a.appendChild(y);
    else morphNode(a, x, y);
  });
  for (let i = bn.length; i < an.length; i++) an[i].remove();
}

function morphNode(parent, x, y) {
  if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName
      || (x.nodeType === 1 && (x.getAttribute('data-key') || '') !== (y.getAttribute('data-key') || ''))) {
    parent.replaceChild(y, x);
    return;
  }
  if (x.nodeType !== 1) {
    if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
    return;
  }
  if (x.hasAttribute('data-live-coins') || x.nodeName === 'IFRAME' || x.hasAttribute('data-morph-keep')) return;
  for (const { name, value } of [...y.attributes]) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
  for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name);
  morphChildren(x, y);
}

// Seitenlage des Streams: dann scrollt <body> statt des Fensters (Bildlaufleiste direkt neben dem Store, nicht neben dem Stream)
const scrollBox = () => (document.documentElement.classList.contains('stream-side-scroll') ? document.body : window);
export const scrollTopNow = () => Math.max(window.scrollY || 0, document.body.scrollTop || 0);
export const scrollPageTo = (opts) => scrollBox().scrollTo(opts);
