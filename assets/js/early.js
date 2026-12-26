// Läuft als normales Skript vor allem anderen (kein Modul): gespeichertes Design und Rettung bei unvollständigem Laden.
(function () {
  // Gespeichertes Design sofort anwenden (verhindert Aufblitzen); umschalten: theme.js
  try { if (localStorage.getItem('ys-theme') === 'light') document.documentElement.dataset.theme = 'light'; } catch (e) { /* gesperrt */ }

  function message(html) {
    var view = document.getElementById('view');
    if (view) view.innerHTML = '<div class="card">' + html + '</div>';
  }

  // Direkt von der Festplatte geöffnet: Browser laden dann keine Module
  if (location.protocol === 'file:') {
    document.addEventListener('DOMContentLoaded', function () {
      message('<h2>So öffnest du die Seite</h2><p>Diese Datei kann nicht direkt per Doppelklick geöffnet werden. ' +
        'Starte <code>tools\\preview.bat</code> (Doppelklick) – das öffnet sie lokal im Browser. Im Internet läuft sie über GitHub Pages ganz normal.</p>');
    });
    return;
  }

  // Kurz nach einer Aktualisierung der Seite kann der Browser alte und neue Dateien mischen (Zwischenspeicher bis 10 min).
  // Startet die Seite deshalb nicht, einmal alle Skripte frisch holen und neu laden. main.js setzt ysReady, wenn alles läuft.
  var FLAG = 'ys-reloaded', busy = false;
  window.addEventListener('error', function (e) {
    var script = e.target && e.target.nodeName === 'SCRIPT';
    if (window.ysReady || busy || !(script || e.error instanceof SyntaxError)) return;
    busy = true;
    var again = true;
    try { again = Date.now() - Number(sessionStorage.getItem(FLAG) || 0) < 60000; sessionStorage.setItem(FLAG, String(Date.now())); } catch (x) { /* gesperrt: nicht neu laden, sonst Schleife */ }
    if (again) { message('<h2>Die Seite konnte nicht geladen werden</h2><p>Bitte lade sie in ein paar Minuten neu.</p>'); return; }
    var files = performance.getEntriesByType('resource').map(function (r) { return r.name; }).filter(function (u) { return /\/assets\/(js|css)\//.test(u); });
    Promise.all(files.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); })).then(function () { location.reload(); });
  }, true);
})();
