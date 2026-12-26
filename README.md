# Yokus Store – Preisliste & Befehle für RICS

Eine Seite für GitHub Pages, die zeigt, was der Chat im Stream kaufen, auslösen und tun kann: **Befehle** (mit Eingabe, Beispiel und Wirkung), **Items**, **Events**, **Wetter**, **Eigenschaften**, **Rassen** und **Mods**. Hell/Dunkel, am Handy gut bedienbar, jeder Befehl lässt sich mit einem Tipp kopieren.

Aufgebaut aus der Vorlage von [ekudram/RICS-Pricelist](https://github.com/ekudram/RICS-Pricelist), inzwischen aber komplett neu geschrieben (kein Build-Schritt, reines HTML/CSS/JS).

## Daten aktualisieren (ein Klick)

Die Seite liest die JSON-Dateien aus `data/`. Die kommen aus dem Spiel (`%AppData%\LocalLow\Ludeon Studios\RimWorld by Ludeon Studios\Config\CAP_ChatInteractive`). Hochladen musst du sie nicht selbst – es genügt ein Klick, wenn du etwas geändert hast (z. B. alle paar Wochen):

| Wo | Wie |
|---|---|
| **Im Spiel (empfohlen)** | In der RICS-Leiste auf **„Preisliste hochladen“** (Mod „RICS Extras“) klicken, dann **„Jetzt hochladen“**. Das Fenster meldet, ob es geklappt hat. |
| **Ohne Spiel** | Doppelklick auf `tools\sync-pricelist.bat` |
| **Nur testen** | `powershell -ExecutionPolicy Bypass -File tools\sync-data.ps1 -DryRun` |

Beim Hochladen entsteht außerdem automatisch `data/store.json` – eine kleine Datei nur mit den verkauften Items, damit die Seite schnell lädt. Schaltest du Items ein oder aus, sind sie nach dem nächsten Hochladen automatisch dabei bzw. weg.

Es läuft nichts im Hintergrund und nichts nach Zeitplan. Hat sich seit dem letzten Mal nichts geändert, sagt der Knopf „Alles schon aktuell“.

Das Skript kopiert **nur** diese acht Dateien: `StoreItems`, `Incidents`, `Traits`, `RaceSettings`, `Weather`, `ActiveMods`, `CommandSettings` und `RICSExtras_Labels` (deutsche Namen). Dazu kommen die Symbole in `data/icons/`, die das Spiel selbst dort ablegt. Zuschauerdaten (`viewers.json`) und Einstellungen mit Zugangsdaten werden nie angefasst. Ungültige oder gerade geschriebene Dateien werden übersprungen. Danach committet und pusht es mit deinem angemeldeten GitHub-Konto (`gh auth login`). Klappt das Hochladen nicht (z. B. kein Internet), wird es beim nächsten Klick nachgeholt. GitHub Pages braucht 1–2 Minuten, bis es sichtbar ist; die Seite zeigt oben rechts „Stand“. Liegt der Projektordner woanders, stellst du den Pfad zum Skript in den Mod-Einstellungen von „RICS Extras“ ein.

## Befehlstexte pflegen

- `data/commands.json` – die von Hand geschriebenen Erklärungen pro Befehl (Eingabe, Beispiele, Wirkung, Hinweise). Neue Befehle dort eintragen.
- Ob ein Befehl gerade an ist, wer ihn nutzen darf und welche **Aliase** er hat, kommt automatisch aus `CommandSettings.json`. Ausgeschaltete Befehle sind ausgeblendet, Aliase werden angezeigt (wichtig, falls eine Übersetzungs-Mod Befehlsnamen ändert).
- `data/picks.json` – Auswahlhilfen: bei Befehlen wie `!sethair`, `!weather`, `!dye` zeigt die Seite die möglichen Werte als antippbare Knöpfe. Werte kommen aus den Daten (Wetter, Rassen) oder aus `data/choices.json` (Farbnamen aus RICS, Fertigkeiten, Raid-Arten).
- `data/event-notes.json` – Erklärungen in einfachem Deutsch für Events und Wetter (Schlüssel = DefName). Fehlt ein Eintrag, nutzt die Seite die Beschreibung aus dem Spiel oder eine allgemeine nach Art des Events.

## Optional: direkt aus der Seite senden („Mit Twitch verbinden“)

Standardmäßig kopiert ein Tipp auf einen Befehl ihn nur – nichts weiter, niemand muss sich anmelden. Wer will, kann sich freiwillig mit Twitch verbinden; danach fragt ein Dialog vor jedem Befehl „Im Chat senden?“ (Text ist änderbar, es wird nie ohne Bestätigung gesendet). Wer sich nicht anmeldet, sieht davon nur einen kleinen, unauffälligen Link in der Kopfzeile.

**Einrichten (einmalig, nur du als Streamer):**
1. Auf <https://dev.twitch.tv/console> eine Anwendung registrieren. **OAuth-Redirect-URL** = die Adresse deiner Seite, z. B. `https://yokutube.github.io/Yokus-Pricelist/` (mit Schrägstrich am Ende, genau so). Kategorie „Website Integration“, Client-Typ „Öffentlich“.
2. Die **Client-ID** kopieren und in `data/site-config.json` eintragen, dazu den Kanalnamen:
   ```json
   { "channel": "dein_kanalname", "twitchClientId": "abc123…" }
   ```
3. Hochladen. Fertig. Bleibt eines der beiden Felder leer, ist die Funktion komplett aus.

Hinweis: Die Anmeldung läuft nur im Browser des Zuschauers (nur Berechtigung `user:write:chat`, das Token wird nur für diese Browser-Sitzung gespeichert). Gesendet wird als echte Chatnachricht des Zuschauers im Namen des Zuschauers.

## Dateien

```
index.html          Gerüst
assets/js/          Programm, nach Themen in Ordnern: shop (Preisliste), live (Live-Mod), map (Karte), stream (Twitch), ui, core
assets/css/         Aussehen, eine Datei je Thema
data/               JSON-Daten (siehe oben) und Symbole
tools/              Hochladen (sync-data.ps1, build-store.ps1, sync-pricelist.bat), Vorschau (preview.bat), Prüfung (check.py), Tests (test.mjs), Testserver (live-fake.py)
docs/landkarte.md   Liste aller Dateien mit Kurzbeschreibung
CLAUDE.md           Anleitung für KI-Agenten (weitere in den Ordnern unter assets/js)
```

Der Live-Teil ist nur sichtbar, wenn die Live-Mod des Streamers läuft.

Lokal ansehen: Doppelklick auf `tools\preview.bat` (startet einen kleinen Server ohne Zwischenspeicher und öffnet <http://localhost:8765>). Die Seite lässt sich nicht per Doppelklick auf `index.html` öffnen.

## Anpassen

- Titel: in `index.html` (`<h1>`) und im `<title>`.
- Farben: oben in `assets/css/base.css` (`:root` = dunkles Blau, `[data-theme="light"]` = hell). Das Design ist standardmäßig dunkel; wer „Hell“ wählt, bekommt das helle Design (wird im Browser gemerkt).
