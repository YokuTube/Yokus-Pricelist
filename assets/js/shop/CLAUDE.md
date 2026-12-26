# Preisliste (je Reiter eine Datei)

Ansicht = Funktion `xyView(data)` → `{ html, bind(root) }`. `root` ist bei jedem Öffnen ein frisches Element, Klick-Handler darauf verschwinden von selbst. `bind` darf eine Aufräumfunktion zurückgeben. Eingetragen wird die Ansicht in `../tabs.js`.

`data.js` lädt alle JSON-Dateien und bringt sie in eine einheitliche Form – die Ansichten lesen nie rohe Dateien. Fehlt eine Datei, bleibt nur ihr Teil leer.

## Woher die Daten kommen
- `StoreItems`, `Incidents`, `Weather`, `Traits`, `RaceSettings`, `ActiveMods`, `CommandSettings`, `RICSExtras_Labels` (deutsche Namen, Beschreibungen, Symbol-Liste): aus dem Spiel, per Upload-Skript. Nicht von Hand ändern.
- Von Hand gepflegt: `commands.json` (Befehlsdoku), `event-notes.json` (Erklärungen, deutsche Namen), `choices.json`/`picks.json` (Auswahlknöpfe), `site-config.json`.

## Entscheidungen
- **Spiegelt exakt RICS:** Item „kaufbar“ nur bei `Enabled`; `!use/!equip/!wear` nur beim jeweiligen Schalter. Ausgeschaltete Items sind ausgeblendet, werden aber bei der Suche erklärt („gibt es, wird gerade nicht verkauft“). Befehle: an/aus, Berechtigung und Alias live aus `CommandSettings.json`; Befehle inaktiver Mods verschwinden.
- **Befehlsnamen (laut RICS-Quellcode):** Items findet RICS über DefName, gespeicherten CustomName oder den aktuellen Spielnamen **ohne Leerzeichen** → deutscher Spielname, Befehl `!buy granitblöcke`; bei Sonderzeichen oder Doppelnamen der DefName. Events/Wetter findet RICS nur über DefName oder den gespeicherten ENGLISCHEN Namen → deutscher Name angezeigt, Befehl immer mit DefName (`!event ShipChunkDrop`). Nie Unterstriche statt Leerzeichen.
- Einstieg in die Kolonie ist `!join` (= `!joinqueue`), dann `!acceptpawn`. `!pawn` ist je nach Einstellung Kauf oder Liste.
- **Menge:** Jede Item-Zeile mit Kaufknopf nutzt `qtyBox()`/`showItemRow()` und `bindQuantity()` (`quantity.js`); der Befehl trägt die Menge. „Sofort kaufen“ (`../live/buy.js`) erscheint nur in Zeilen mit Mengenwahl oder bei ausdrücklicher Zahl im Befehl – nie „still“ ein Stück. `+`/`−` zählen beim Halten schneller; `touch-action: manipulation` in `base.css` verhindert Doppeltipp-Zoom.
- **Suche:** überall `makeMatcher()` (Wortstamm + Alltagsbegriffe), damit Startsuche und Reiter dasselbe finden.
- **Traits ändern** (`trait-panel.js`): eigene Eigenschaften aus `/api/me`, Auswahl baut `!addtrait/!removetrait/!replacetrait`, Ausführen über den Sofort-Knopf. `HIDDEN_TRAITS` (`trait-tone.js`) blendet nichtssagende Grundausstattung aus.
- Bilder: Platzhalter mit `data-pickey` ausgeben, `ui/pics.js` füllt sie (Datei aus `data/icons`, sonst Live-Mod, sonst bleibt das Ersatzsymbol).
