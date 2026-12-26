# Preisliste (je Reiter eine Datei)

Ansicht = Funktion `xyView(data)` → `{ html, bind(root) }`. `root` ist bei jedem Öffnen ein frisches Element, Klick-Handler darauf verschwinden von selbst. `bind` darf eine Aufräumfunktion zurückgeben. Eingetragen wird die Ansicht in `../tabs.js`.

`data.js` lädt alle JSON-Dateien und bringt sie in eine einheitliche Form – die Ansichten lesen nie rohe Dateien. Fehlt eine Datei, bleibt nur ihr Teil leer.

## Schnelles Laden
- Normal wird nur `store.json` geladen (verkaufte Items samt Namen und Beschreibungen, ca. 40 KB statt 380 KB). Sie entsteht bei jedem Hochladen neu und gilt nur, wenn `stamp` zu `meta.json` passt. Sonst lädt die Seite von selbst `StoreItems.json` und `RICSExtras_Labels.json` – neue Items fehlen also nie.
- `data.items` enthält zunächst nur Verkauftes (`data.allItems === false`). `data.loadAllItems()` holt den Rest: beim Filter „auch nicht verkaufte“ oder wenn eine Suche nichts findet. Danach `data.items` neu lesen, nicht zwischenspeichern.
- Bilder lädt `ui/pics.js` erst, wenn ihre Kachel gezeichnet wird.

## Woher die Daten kommen
- `StoreItems`, `Incidents`, `Weather`, `Traits`, `RaceSettings`, `ActiveMods`, `CommandSettings`, `RICSExtras_Labels` (deutsche Namen, Beschreibungen, Symbol-Liste): aus dem Spiel, per Upload-Skript. Nicht von Hand ändern.
- Von Hand gepflegt: `commands.json` (Befehlsdoku), `event-notes.json` (Erklärungen, deutsche Namen), `choices.json`/`picks.json` (Auswahlknöpfe), `site-config.json`.

## Entscheidungen
- **Spiegelt exakt RICS:** Item „kaufbar“ nur bei `Enabled`; `!use/!equip/!wear` nur beim jeweiligen Schalter. Ausgeschaltete Items sind ausgeblendet, werden aber bei der Suche erklärt („gibt es, wird gerade nicht verkauft“). Befehle: an/aus, Berechtigung und Alias live aus `CommandSettings.json`; Befehle inaktiver Mods verschwinden.
- **Befehlsnamen (laut RICS-Quellcode):** Items findet RICS über DefName, gespeicherten CustomName oder den aktuellen Spielnamen **ohne Leerzeichen** → deutscher Spielname, Befehl `!buy granitblöcke`; bei Sonderzeichen oder Doppelnamen der DefName. Events/Wetter findet RICS nur über DefName oder den gespeicherten ENGLISCHEN Namen → deutscher Name angezeigt, Befehl immer mit DefName (`!event ShipChunkDrop`). Nie Unterstriche statt Leerzeichen.
- Einstieg in die Kolonie ist `!join` (= `!joinqueue`), dann `!acceptpawn`. `!pawn` ist je nach Einstellung Kauf oder Liste.
- **Menge:** Jede Item-Zeile mit Kaufknopf nutzt `qtyBox()`/`showItemRow()` und `bindQuantity()` (`quantity.js`); der Befehl trägt die Menge. „Sofort kaufen“ (`../live/buy.js`) erscheint nur in Zeilen mit Mengenwahl oder bei ausdrücklicher Zahl im Befehl – nie „still“ ein Stück. `+`/`−` zählen beim Halten schneller; `touch-action: manipulation` in `base.css` verhindert Doppeltipp-Zoom.
- **Suche:** überall `makeMatcher()` (Wortstamm + Alltagsbegriffe), damit Startsuche und Reiter dasselbe finden.
- **Was kann ich mir leisten?** (`budget.js`): Münzstand live aus `/api/me`, ohne Verbindung selbst eingetragen (`ys-coins`). `needHtml(preis)` neben einen Preis setzen, `markCosts()`/`watchCosts()` füllen „noch 120 · ≈ 16 min“ (Dauer nur, solange man gerade verdient).
- **Merkliste** (`favorites.js`, `ys-merkliste`): `starBtn('item:Steel', name)`; Kachelreihe auf der Startseite und Filterknopf erscheinen nur, wenn etwas gemerkt ist.
- **Neu/billiger** (`news.js`, `changes.json`): nur Plaketten, 21 Tage lang; auf der Startseite stehen bis zu vier davon vorne (nur mit fertigem Bild). Kein eigener Abschnitt (Nutzerwunsch). Teurer Gewordenes wird nicht markiert.
- **Kachelraster** (`item-grid.js`): gemeinsam für Startseite und Reiter „Items“. Der Reiter hat zusätzlich Filter, Sortierung und nicht verkaufte Items.
- **Wetter** steckt im Reiter „Events“ (Umschalter oben), die Adresse `#/wetter` bleibt.
- **Traits ändern** (`trait-panel.js`): eigene Eigenschaften aus `/api/me`, Auswahl baut `!addtrait/!removetrait/!replacetrait`, Ausführen über den Sofort-Knopf. `HIDDEN_TRAITS` (`trait-tone.js`) blendet nichtssagende Grundausstattung aus.
- Bilder: Platzhalter mit `data-pickey` ausgeben, `ui/pics.js` füllt sie (Datei aus `data/icons`, sonst Live-Mod, sonst bleibt das Ersatzsymbol).
