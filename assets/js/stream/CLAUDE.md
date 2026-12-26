# Stream-Leiste (Twitch-Player und -Chat)

Offizielle Einbettung, Kanal `dasyoku`, auf allen Reitern gleich. `#/stream` (alte Adresse) führt auf Start und klappt die Leiste auf.

**Wichtigste Regel:** Player und Chat (`iframe` in `#stream-dock`) nie verschieben oder neu aufbauen – sonst laden sie neu und der Ton reißt ab. Alles geschieht über Klassen und CSS-Variablen (`layout.js`). `tools/test.mjs` prüft das.

- **Lage** (`pos`): `top` (klebt unter den Reitern bei Fenstern ≥ 700 × 900 px), `bottom` (feste Leiste unten, auch Handy), `left`/`right` (feste Spalte, nur ≥ 1200 px). Ohne eigene Wahl: ≥ 1400 px und breiter als ca. 4:3 → rechts, sonst oben. Handy: anfangs eingeklappt.
- **Chat-Lage** in der Spalte (`chatSide`): unter/über dem Video oder links/rechts daneben in voller Höhe.
- **Größen** ziehbar (`resize.js`), Doppelklick setzt zurück: Spaltenbreite `w`, Leistenhöhe `h`, Videohöhe `vh`, Chatbreite `cw`. Gemerkt in localStorage `ys-stream` zusammen mit `player`, `chat`, `collapsed`.
- CSS-Variablen: `--side-w`, `--chat-w`, `--bot-h`, `--vid-h`, `--dock-h` (Höhe der klebenden Leiste, damit angesprungene Elemente nicht darunter liegen), `--tabs-h` (aus `../tabs.js`).
- In der Seitenlage scrollt `<body>` statt des Fensters: Bildlauf immer über `scrollPageTo()`/`scrollTopNow()` aus `core/dom.js`.
- Der Player startet nie von selbst (kein doppelter Ton). Eingeklappt läuft er klein unten rechts weiter. Ist beides geschlossen, bleibt eine schmale Zeile zum Wiederfinden.
- Der Streamer kann alles abschalten (`stream: false` in `live.json` → `live.streamAllowed()`).

## Handy
- „▶ Stream klein“ startet mit einem Tipp das kleine Fenster (`body.stream-mini`). Seine Knöpfe stehen neben dem Bild, nie darüber.
- Alles, was unten schwebt (Abstimmung, Duell, Hinweise, Dialoge, „nach oben“), rückt über `--mini-b` nach oben. Neues Schwebendes dort in `stream.css` mit eintragen; der Test „Handy: Stream klein …“ prüft Überdeckungen.
