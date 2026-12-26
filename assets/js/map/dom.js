// Winzige DOM-Fabrik der Karte: Fremdtext landet so immer als Text, nie als HTML.
export const el = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;   // aria-pressed="false" muss stehen bleiben
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
};
export const clear = (e) => { while (e.firstChild) e.removeChild(e.firstChild); };
