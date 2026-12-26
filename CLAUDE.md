# Yokus Store (GitHub Pages) – Projektanleitung

Antworte auf Deutsch. Öffentliche Preislisten-/Befehlsseite für Andreas' RICS-Stream (RimWorld). Repo: `github.com/YokuTube/Yokus-Pricelist` (Fork von `ekudram/RICS-Pricelist`, komplett neu geschrieben – ein „Sync fork“ vom Original würde Konflikte erzeugen). Reines HTML/CSS/JS ohne Build-Schritt. Gemeinsame Regeln: `../CLAUDE.md`.

**Live:** https://yokutube.github.io/Yokus-Pricelist/ (GitHub Pages, Branch `main`). Was auf `main` landet, ist nach 1–2 Minuten öffentlich.

## So findest du dich zurecht (nicht alles durchsuchen!)

1. **`docs/landkarte.md`** – eine Zeile je Datei. Zuerst dort nachsehen, dann nur die passende Datei öffnen.
2. Details stehen im Ordner selbst: `assets/js/shop/CLAUDE.md`, `assets/js/live/CLAUDE.md`, `assets/js/map/CLAUDE.md`, `assets/js/stream/CLAUDE.md`.

| Thema | Code | Aussehen |
|---|---|---|
| Preisliste: Start, Befehle, Items, Events, Wetter, Traits, Rassen, Mods, Mehr, Anleitung | `assets/js/shop/` | `shop.css` |
| Live-Teil: Leiste, Verbinden, Kaufen, Abstimmung, Duell, Abklingzeiten | `assets/js/live/` | `live.css`, `cooldowns.css` |
| Charakter-Ansicht (18 Bereiche) | `assets/js/live/character/` | `character.css`, `character-areas.css` |
| Reiter Ich, Kolonie, Spiel, Ereignisse, Gedenken | `assets/js/live/views/`, `…/live/game/` | `colony.css`, `game.css`, `events.css` |
| Karte | `assets/js/map/` | `map.css` |
| Twitch-Stream und -Chat | `assets/js/stream/` | `stream.css` |
| Reiter anlegen/umbenennen (höchstens 7 in der Leiste, Rest unter „Mehr“ mit `in: 'mehr'`) | `assets/js/tabs.js` | `base.css` |
| App auf dem Startbildschirm | `app.webmanifest`, `assets/js/install.js` | – |
| Farben, Knöpfe, Karten, Fußzeile | – | `base.css` |
| Texte zu Befehlen/Events | `data/commands.json`, `data/event-notes.json` | – |

## Nach jeder Änderung

```
python tools/check.py --fix     Importe, Dateigrößen, JSON; schreibt docs/landkarte.md und die Vorlade-Liste in index.html
node tools/test.mjs             Bedientests im Browser mit simulierter Live-Mod (braucht Playwright; in der Cloud vorhanden)
```

- **Eine Datei = ein Thema**, JS höchstens 300, CSS höchstens 400 Zeilen (prüft `check.py`). Wird es mehr: nach Thema aufteilen.
- **Erste Zeile jeder Datei** sagt kurz, wofür sie da ist – daraus entsteht die Landkarte.
- Wer was benutzen darf: `core` kennt niemanden · `ui` nur `core` und `live/api.js` · `shop`, `live`, `map`, `stream` nutzen `core`/`ui` · keine Import-Ringe.
- Neue Funktion lieber in die passende Datei als in eine neue Sammeldatei. Gleiches nicht doppelt bauen: Listen `pagedList`, Knopfgruppen `choiceGroup`, Browser-Speicher `core/storage.js`, Balken `live/ui.js`, Bilder `ui/pics.js` und `live/images.js`.

## Regeln

- **Neue größere Änderungen an der öffentlichen Seite vorher kurz bestätigen lassen.**
- **Upload per Knopf, keine Automatik** (ausdrücklicher Wunsch): Eintrag „Preisliste hochladen“ in der RICS-Leiste (Mod `RICS-Extras`, `src/PricelistButton.cs`) startet `tools/sync-data.ps1`. Aufgabenplanung, Wächter oder Zeitpläne **nicht wieder einführen**.
- Pfade, auf die das Spiel zugreift, **nicht verschieben**: `tools/sync-data.ps1`, `data/*.json`, `data/icons/*.png`.
- `data/store.json`, `data/changes.json` und `data/meta.json` erzeugt das Upload-Skript (`tools/build-store.ps1`). Nach einer Handänderung an `StoreItems.json` dieses Skript laufen lassen – `check.py` meldet, wenn etwas nicht zusammenpasst.
- Nur die acht Dateien aus `$Allowed` in `sync-data.ps1` dürfen aus dem RICS-Config-Ordner ins Repo – nie `viewers.json` oder Einstellungen mit Tokens.
- Twitch-Senden ist **bewusst aus** (`data/site-config.json` leer) – nicht ohne Rückfrage einschalten.
- Branch `live` schreibt die Mod per force push (`live.json` = Adresse der Schnittstelle) – **nicht** in `main` mergen, nicht löschen.
- `.ps1`-Dateien nur mit ASCII-Zeichen (Windows PowerShell 5.1 liest BOM-loses UTF-8 falsch).
- **Wenig Text, wenig Platz** (Nutzerwunsch): Die Seite ist für Zuschauer, die sie schon kennen – keine Titelzeile, kein Logo, keine Begrüßung; Startseite = Kolonisten + Items zum Kaufen, sonst nichts; Erklärungen nur in „Mehr“ → „Anleitung“ (`shop/guide.js`); keine erklärenden Füll- oder Werbesätze („Was du hier machen kannst …“), Überschrift reicht. Kein eigener Abschnitt oder Reiter für etwas, das meistens leer oder unverändert ist – solche Infos als kleine Plakette am vorhandenen Eintrag zeigen.
- **Nichts erfinden:** Texte zu Events, Items und Befehlen nur aus echten Spieldaten oder vom Nutzer. Fehlt eine Beschreibung, bleibt sie leer.
- **Handy und PC sind gleich wichtig** – immer beides ansehen (390 × 844 mit „Stream klein“, 1920 × 1080 mit Stream rechts) und dem Nutzer beides zeigen. Handy: 44-px-Ziele, keine Querscroll-Seiten, Filter am Handy eingeklappt.
- **Sicherheit:** Fremdtext (Spiel, Zuschauer, Mods) nie roh in HTML: `esc()` aus `core/html.js`, im Live-Teil `esc()` aus `live/ui.js`. `index.html` erlaubt per Content-Security-Policy nur eigene Skripte – keine Inline-Skripte und kein `onclick="…"`; neue fremde Adressen (z. B. iframes) dort eintragen.

## Entscheidungen, die für alles gelten

- Erwartet: Eine Mod übersetzt RICS bald ins Deutsche → nichts hart auf englische Befehle/Namen verdrahten; Aliase kommen aus `CommandSettings.json`.
- Die Wildshow ist archiviert (2026-11-14); die Seite kennt nur das Hauptspiel.
- Die RICS-Item-Einstellungen wurden am 9.10.2026 auf den alten Stand (ca. 70 Items) zurückgesetzt; Sicherung unter `...\Config\CAP_ChatInteractive\Backups\StoreItems_vor_Rueckstellung_*.json`.
- Start ohne Aussetzer: `early.js` (gespeichertes Design, einmaliges Neuladen, wenn der Browser nach einem Update alte und neue Dateien mischt) läuft vor den Modulen.

## Lokal ansehen

`tools\preview.bat` oder `python tools/dev-server.py` → http://localhost:8765 (nicht per Doppelklick auf `index.html`). Mit Live-Teil ohne Spiel: zusätzlich `python tools/live-fake.py`, dann http://localhost:8765/?live=http://127.0.0.1:8790 (`?live=` wirkt nur auf localhost). Schalter des Testservers stehen in `assets/js/live/CLAUDE.md`.

## Offen / bekannt

- 97 von 256 Events haben keine Erklärung. Geplant: echte Texte aus dem Spiel (z. B. über RICS Extras exportieren), wenn der Nutzer am Spiel-PC ist – nicht selbst ausdenken.
- **Kauf vormerken** (vom Nutzer gewünscht, kommt in die Mod, nicht nur in die Seite – sonst liefe es nur bei offener Seite): genau ein vorgemerkter Kauf je Zuschauer, nur Items, keine Events/Wetter. Der Knopf entscheidet selbst: Geld reicht = „Sofort kaufen“, sonst „Kaufen, sobald es reicht“. Klein neben den Münzen zeigen, Antippen bricht ab. Verfällt bei höherem Preis oder Stream-Ende.
- Ohne Doku, weil Eingabe/Wirkung nicht belegt sind: `!giftcoins`, `!layered`, `!facialanimation`, `!anomaly`.
- `iconImg`, `geneIcon` und `animalPic` fragen Symbole unter `/api/animalimg/<key>` und bei Fehler unter `/api/img/<key>` ab. Laut früherer Doku sollte `/api/img/` reichen – in der Mod prüfen, welche Adresse für welche Symbole gilt, dann den Umweg in `live/images.js` entfernen.
