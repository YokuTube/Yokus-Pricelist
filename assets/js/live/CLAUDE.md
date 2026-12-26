# Live-Teil (Mod „RICS Live“)

Sichtbar nur, solange die Mod läuft. Ohne sie verhält sich die Seite wie eine reine Preisliste. Schnittstelle: `../RICS-Live/docs/API.md` (neben diesem Repo). **Alle Felder sind optional** – fehlt eins (alte Mod), wird der Teil weggelassen oder die frühere Darstellung gezeigt.

## Aufbau
- `api.js` ist der einzige Zugang zur Mod (`import * as live from …`); `http.js` und `poll.js` sind sein Innenleben. Ereignisse: `live.on('change' | 'me' | 'notice', fn)`, in Ansichten `live.onWhile(el, …)` (meldet sich selbst ab).
- `live.poll({ path, every, alive, onResult })`: je Pfad nur eine Anfrage für alle. Die erste Antwort ist nie `unchanged`. 503 mit eigenem Text („Noch keine Daten“) betrifft nur diesen Pfad; erst zwei Fehlschläge nacheinander trennen die Verbindung.
- Adresse der Mod: `live.json` auf Branch `live` über die GitHub-API, bei erreichtem Abruflimit die Rohdatei.
- Neuzeichnen immer mit `morph()` (kein Flackern, Fokus bleibt). `data-key` = Element nur bei gleichem Schlüssel weiterverwenden, `data-morph-keep` = Inhalt nicht anfassen.
- `init.js` startet alles, was auf jedem Reiter läuft (Leiste, Kaufen, Abstimmung, Duell-Streifen, Hinweise).

## Etwas hinzufügen
- **Bereich im Charakter:** Datei in `character/` mit `export const panel = { id, label, ico, html, … }`, in `character/view.js` importieren und in `TABS` eintragen. Schnittstelle: Kopf von `view.js`.
- **Aktions-Knopf:** `actBtn()`/`tileBtn()` aus `actions.js` (Klick führt `character/view.js` bzw. die Ansicht mit `runAct` aus). `confirm: true` fragt vorher „Sicher?“. Knopf nur zeigen, wenn `live.isAllowed(befehl)`.
- **Aufklappbarer Eintrag im Charakter:** `data-trait="<schlüssel>"`, offen ist `ui.open` (`character/state.js`).
- **Name eines Kolonisten im Text:** `linkText()`/`xrefHtml()` aus `xref.js`.

## Entscheidungen
- Kolonist werden (`pawn`, `leave`) geht nie per Knopf – entscheidet der Streamer (Sperre auch in der Mod).
- Katastrophen-Events fragen vor dem Auslösen nach.
- **Abklingzeiten** (`cooldowns.js`) werden nachträglich ins DOM gesetzt: „für alle noch …“ (`GameInfo.cooldowns`) bzw. „du noch …“ (`me.cooldowns`); gilt beides, gewinnt die längere. Echtzeit zählt lokal, Spielzeit nur per Abfrage.
- **Abstimmung:** startet als Pille; eigene Frage des Streamers (`kind: "frage"`) startet aufgeklappt, Umstimmen erlaubt.
- **Seit du weg warst** (`character/since.js`, `ys-zuletzt`): merkt sich den Stand des eigenen Kolonisten nur im Browser und zeigt nach mindestens 1 Stunde Pause auf „Ich“, was sich geändert hat. Nur Werte aus dem Spiel; ohne Änderung keine Karte. Anderer Kolonist oder älterer Spielstand: kein Vergleich.
- **Bingo** (`bingo/fields.js` Felder, `bingo/rules.js` Vergleich, `bingo/game.js` Karte und Mitlesen, `views/bingo.js`, `ys-bingo`): läuft nur im Browser, nur für Leute, die mitspielen; ohne Münz-Gewinn, weil man die Karte im Browser fälschen könnte. Neue Felder nur mit etwas, das die Mod meldet; der Test „Bingo-Regeln“ prüft jedes Feld gegen die echten Namen in `data/Incidents.json`. Nichts verraten, was das Spiel verheimlicht. „Nachhelfen“ schlägt nur gute und neutrale Events vor.
- **Kolonisten-Kacheln** (`pawn-tile.js`): Reiter „Kolonie“ und Reihe auf der Startseite. Die kleine Porträt-Leiste (`strip.js`) erscheint nur auf „Ich“ und bei einem einzelnen Kolonisten (`body.show-pawns`).
- **Mag dich** (`character/opinion.js`; `likeHtml` = kleines Schild an der Kachel): Meinung aus `/api/log/<id>` (`relations`) im Block „Mit <Name> …“. Liefert das Spiel keine Meinung, steht nichts da.
- **„Ich“ oben**: nur Karma und Restzeit in einer Zeile – Münzstand steht schon in der Leiste, nicht doppelt zeigen.
- **Kolonisten-Karte** (`character/share-card.js`): Bild wird im Browser auf Canvas gemalt, nichts wird hochgeladen. Porträt per `fetch` mit CORS; ohne Leserecht steht dort der Anfangsbuchstabe.
- **Feedback** (`../feedback.js`): nur bei laufender Mod, Fenster nie über Stream/Chat, nur `textContent`. Lesen: `../RICS-Live/tools/feedback-lesen.py`.
- Nichts darf das Twitch-Chat-iframe überdecken (Twitch sperrt sonst den Chat für Mods): Streifen und Fenster weichen der Stream-Spalte aus.

## Testserver `tools/live-fake.py` (Daten in `tools/fake/`)
Umgebungsvariablen: `FAKE_ASK=1` Streamer-Frage · `FAKE_ITEM_LOCK`, `FAKE_TYPE_LOCK`, `FAKE_ALL_LOCK` Sperren · `FAKE_MANY=1` viele Tiere · `FAKE_USE_WAIT=<h>` Wartezeit Inventar · `FAKE_MOODS="mira_spielt=3"` Stimmungen · `FAKE_NOGFX=1`, `FAKE_NOPLANTS=1` alte Mod ohne Kartengrafik/Pflanzen · `FAKE_MANY_BLDS=0` ohne die 900 Probe-Gebäude · `FAKE_FEEDBACK_FILE=<pfad>`.
