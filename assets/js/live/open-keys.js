// Aufgeklappte <details data-okey="…"> merken, damit sie das Neuzeichnen (morph) überstehen.
export const openKeys = new Set();

// <details> meldet toggle ohne Bubbling -> in der Capture-Phase mitlesen
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d?.matches?.('details[data-okey]')) return;
  if (d.open) openKeys.add(d.dataset.okey); else openKeys.delete(d.dataset.okey);
}, true);
