// Kleines Dialogfenster der Live-Ansichten.
export function makeDialog(html) {
  const d = document.createElement('dialog');
  d.className = 'live-dialog';
  d.innerHTML = `<div class="ld-body">${html}</div>`;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => d.close()));
  d.showModal();
  return d;
}
