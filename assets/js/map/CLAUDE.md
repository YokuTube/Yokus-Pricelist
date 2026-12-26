# Karte (Canvas, reine Daten)

`view.js` hält den Zustand (Auswahl, Folgen, Filter, Ausschnitt `cam`) und die Bedienung; `draw.js` und `terrain.js` zeichnen nur, was man ihnen gibt. Vorgaben: `../RICS-Live/docs/plans/2026-10-24-karte-mehr.md` und `…-karte-spielgrafik.md`.

- **Daten:** `/api/map` alle 2 s (`maps[]` mit `pawns`, `animals`, `strangers`, `buildings`; `world[]`), Gelände einmal über `/api/map/terrain/<id>`, neu bei höherem `terrainVer`. Alle Zusatzfelder optional.
- **Koordinaten:** z zeigt nach oben; Feld x belegt `[x − 0,5; x + 0,5]`. Umrechnen nur über `cam.toPx()`/`cam.toCell()`.
- **Gelände:** herausgezoomt ein Pixel je Feld (Durchschnittsfarbe der Kachel). Ab 5 px je Feld Stücke à 32×32 Felder mit Bodenkacheln `tr_<def>`, höchstens ~6 ms Neubau je Bild, Speichergrenze 48 MB. Wasser hat im Spiel kein Standbild → immer Kategoriefarbe.
- **Pflanzen:** eigene durchsichtige Schicht mit 1 Feld Rand, damit Kronen über Stückkanten ragen.
- **Gebäude:** Spielbild `t_<def>` ab 6 px je Feld, sonst Farbkästchen; `col` färbt per Multiplikation. Wände als zusammenhängende Fläche, nicht antippbar.
- **Bilder** nur über `GFX` (3 gleichzeitig, 404 = später erneut). 404-Meldungen in der Konsole sind Absicht der Schnittstelle.
- **Treffer:** Figuren 44 px, Gebäude mindestens 22 px. Gebäude-Karte über `/api/map/thing/<id>` (202 = „lädt …“).
- Beim Folgen schließt ✕ nur das Fenster, die Karte folgt weiter. Keine Nähe-Linien zwischen Kolonisten (stören, Nutzerwunsch).
- Farben: `rel` enemy rot, guest blau, prisoner/slave orange, other grau. Fremdtext nur als Text (`dom.js`, Canvas), nie als HTML.
