# Landkarte: welche Datei wofür?

> Erzeugt mit `python tools/check.py --fix` aus der ersten Zeile jeder Datei – nicht von Hand ändern, sondern dort.

## `assets/js/` – Start und seitenweite Teile

- `chat.js` – Optional: Zuschauer können sich mit Twitch verbinden und Befehle direkt aus der Seite in den Chat senden.
- `early.js` – Läuft als normales Skript vor allem anderen (kein Modul): gespeichertes Design und Rettung bei unvollständigem Laden.
- `feedback.js` – Feedback von Zuschauern (Fehler/Ideen) -> POST /api/feedback der Mod RICS Live.
- `install.js` – Als App auf dem Startbildschirm: Angebot des Browsers merken (Knopf unter „Mehr“) und nach langer Pause frisch laden.
- `main.js` – Einstieg: startet alle Teile und zeichnet die Ansicht zur Adresse (#/items, #/befehle/duel, #/kolonie/<id> …).
- `tabs.js` – Reiter: welche es gibt, welcher offen ist, Reiterleiste zeichnen.
- `theme.js` – Hell/Dunkel. Standard ist dunkel; nur wer „Hell“ wählt, bekommt das helle Design (wird gemerkt).

## `assets/js/core/` – Helfer ohne Fachwissen – kennen weder Preisliste noch Live-Mod

- `dom.js` – Helfer rund um die Seite selbst: Hinweise, Kopieren, sanftes Neuzeichnen (morph), Bildlauf.
- `html.js` – Text -> sicheres HTML, Zahlen- und Namensformate. Ohne Abhängigkeiten.
- `search.js` – Verzeihende Suche für alle Listen (Wortstamm, Alltagsbegriffe).
- `storage.js` – Browser-Speicher ohne Ausnahmen: Ist er gesperrt (privater Modus, Richtlinien), wird still nichts gemerkt.

## `assets/js/ui/` – Bausteine, die Preisliste und Live-Teil gemeinsam nutzen

- `buttons.js` – Befehl-Knöpfe: Antippen kopiert (das Kopieren selbst erledigt main.js über [data-copy]).
- `event-pics.js` – Bilder für Events und Wetter: passendes Spielsymbol oder Emoji auf farbigem Kreis.
- `icons.js` – Eigene, einfache Linien-Icons (kein Spielmaterial). Farbe kommt aus der Textfarbe.
- `pics.js` – Bilder für Items, Xenotypen, Rassen und Eigenschaften in Platzhalter [data-pickey] einsetzen (data/icons oder Live-Mod).
- `symbols.js` – Preis, Wartezeit und Wirkung (gut/neutral/schlecht/Katastrophe) als Symbole.

## `assets/js/shop/` – Preisliste: je Reiter eine Datei

- `budget.js` – „Was kann ich mir leisten?“: Münzstand (live oder selbst eingetragen), Filter und „noch 120 · ≈ 16 min“ neben Preisen.
- `categories.js` – Item-Kategorien: deutsche Namen, Symbol und typisches Item je Kategorie.
- `commands.js` – Ansicht „Befehle“: Karten je Befehl mit Eingabe, Beispielen, Auswahlwerten und Hinweisen.
- `data.js` – Lädt die JSON-Dateien aus data/ und bringt sie in eine einheitliche Form.
- `events.js` – Ansichten „Events“ und „Wetter“ (gleiche Karten, gleicher Filter nach Wirkung).
- `favorites.js` – Merkliste: Lieblings-Items, -Events und -Wetter (Stern), gemerkt im Browser, gezeigt auf der Startseite.
- `guide.js` – Ansicht „Anleitung“ (unter „Mehr“): alles Erklärende an einer Stelle, eingeklappt.
- `item-grid.js` – Kachelraster der Items (Reiter „Items“ und Startseite): Kategorienleiste, Kacheln, aufgeklapptes Item mit Menge und Kaufen.
- `items.js` – Ansicht „Items“: Kachelraster mit Suche, Kategorien, Filtern und Sortierung.
- `mods.js` – Ansicht „Mods“: Liste der aktiven Mods.
- `more.js` – Ansicht „Mehr“: Kacheln zu allen Bereichen, die keinen eigenen Reiter haben.
- `news.js` – Plaketten „neu“ und „billiger“ an Items, Events und Wetter (aus data/changes.json, Preise aus dem Spiel).
- `parts.js` – Gemeinsame Bausteine der Preislisten-Seiten: Filterleiste, Auswahllisten, seitenweises Zeichnen.
- `quantity.js` – Mengenwahl (− Zahl +) und Item-Zeilen, deren Befehl die gewählte Menge trägt.
- `races.js` – Ansicht „Rassen“: je Rasse/Xenotyp eine Kachel mit Bild, Preis und Befehl.
- `start.js` – Ansicht „Start“: oben die Kolonisten (live), dann Suche über alles, Merkliste und direkt die Items zum Kaufen. Erklärungen stehen in guide.js.
- `trait-panel.js` – Eigenschaften des eigenen Kolonisten ändern (oben im Reiter „Traits“): hinzufügen, entfernen, tauschen.
- `trait-tone.js` – Eigenschaften (Traits) einordnen: gut / schlecht / neutral, veraltet, ausgeblendet.
- `traits.js` – Ansicht „Traits“: alle kaufbaren Eigenschaften; oben die eigenen (trait-panel.js).

## `assets/js/live/` – Live-Teil: Verbindung und alles, was auf jedem Reiter läuft

- `actions.js` – Aktions-Knöpfe am eigenen/fremden Kolonisten: Antippen löst den Befehl aus (live.act), bei confirm erst „Sicher?“.
- `animals.js` – Kolonie › Tiere: Kacheln mit Zustand und Bedürfnissen, gruppiert nach Art, Patenschaften (!pate).
- `api.js` – RICS Live: Verbindung zur Live-Schnittstelle der Mod (siehe RICS-Live/docs/API.md). Einziger Zugang für alle anderen Dateien.
- `bets.js` – Wetteinsätze: Karte „Duell läuft“, Mini-Duellzeile und Spielautomat – samt Einsatzwahl (feste Beträge + eigenes Feld).
- `buy.js` – „Sofort kaufen/auslösen“: Knopf neben jedem erlaubten Befehl der Preisliste (nur live + verknüpft).
- `coins.js` – Münzstand mit Animation und Verdienst pro Minute (Leiste und „Ich“).
- `cooldowns.js` – Abklingzeiten auf Karten, Knöpfen und Bannern anzeigen (ändert fremde Ansichten nachträglich im DOM).
- `dialog.js` – Kleines Dialogfenster der Live-Ansichten.
- `duel-strip.js` – Eingehende Duell-Herausforderung als Streifen unten (kein Vollbild-Fenster, nichts wird abgedunkelt).
- `game-info.js` – Zuletzt gesehene GameInfo (/api/game): Lob-Zähler, Nachhilfe-, Paten- und Geschenkpreis – für Ansichten, die sie nicht selbst abfragen.
- `http.js` – Unterbau der Live-Verbindung: gemeinsamer Zustand, Ereignisse und die eine Funktion für Anfragen an die Mod.
- `images.js` – Bilder der Live-Mod: Porträts, Spielsymbole, Tierbilder – samt Ersatz, wenn ein Bild (noch) nicht da ist.
- `init.js` – Startet alles, was zum Live-Teil gehört und auf jedem Reiter läuft (einmal beim Laden der Seite, aus main.js).
- `letters.js` – Briefe des Spiels (/api/events, /api/game): eindeutige Schlüssel und Erkennen von Shop-Lieferungen.
- `link-dialog.js` – Dialog „Mit Twitch verbinden“: Code holen, im Chat bestätigen lassen (!link CODE), auf die Bestätigung warten.
- `notices.js` – Hinweise zum eigenen Kolonisten: Zustandswechsel (niedergestreckt …) und erfüllte Wünsche, auf Wunsch auch als Browser-Benachrichtigung.
- `open-keys.js` – Aufgeklappte <details data-okey="…"> merken, damit sie das Neuzeichnen (morph) überstehen.
- `pawn-tile.js` – Kachel eines Kolonisten (Reiter „Kolonie“) und die Kolonisten-Reihe auf der Startseite.
- `poll.js` – Wiederkehrende Abfragen (live.poll): je Pfad nur eine Anfrage, auch wenn mehrere Ansichten dasselbe wollen.
- `social.js` – Gespräche unter Kolonisten als Zeile „Porträt – Symbol – Porträt“ (Erlebnisse und Ereignisse).
- `strip.js` – Live-Leiste ganz oben: Kolonie, Tag/Wetter/Zustände, Verbinden bzw. Münzstand; dazu die Kolonisten-Porträts unter den Reitern.
- `timeline.js` – Zeitleiste (Geschichte, Kampflog): Farbpunkt + Symbol nach Schlüsselwörtern, ein Satz, Rest antippbar.
- `ui.js` – HTML-Bausteine der Live-Ansichten: Entschärfen, Balken, Abschnitte, Unterreiter, Zeitangaben.
- `vote.js` – Abstimmungs-Kärtchen (RICS Voting / eigene Frage des Streamers): schwebt auf jedem Reiter, solange eine Abstimmung läuft.
- `xref.js` – Querverweise: Namen von Kolonisten (und Tieren) im Text werden zu Links auf ihre Seite.

## `assets/js/live/views/` – Live-Teil: je Reiter eine Datei

- `bingo.js` – Ansicht „Bingo“: Karte mit 4 × 4 Feldern, die sich von selbst abhaken (Regeln in ../bingo/).
- `colony.js` – Ansicht „Kolonie“: Unterreiter Kolonisten, Tiere, Ranglisten; #/kolonie/<id> zeigt einen Kolonisten.
- `events.js` – Ansicht „Ereignisse“: Chronik der letzten Briefe (/api/events alle 10 s, nur solange offen) und Gespräche.
- `game.js` – Ansicht „Spiel“: Übersicht, Forschung, Vorräte, Fraktionen & Besucher, Koloniewert.
- `me.js` – Ansicht „Ich“: Verbinden, Münzstand, eigener Kolonist.
- `memorial.js` – Ansicht „Gedenken“: Gedenkwand aus /api/game (memorials), alle 5 s, nur solange offen.
- `ranks.js` – Kolonie › Ranglisten: Podest für Platz 1–3, darunter Balkenzeilen – keine Münzen, nur Leistung der Kolonisten.

## `assets/js/live/game/` – Live-Teil: Abschnitte des Reiters „Spiel“

- `conditions.js` – Tageszeit, Jahreszeit, Wetter und laufende Zustände (Hitzewelle …) als Symbole.
- `factions.js` – Spiel › Fraktionen & Besucher.
- `overview.js` – Spiel › Übersicht: Symbolreihe, letzte Ereignisse, Gemeinschaftsziele; Spiel › Vorräte.
- `research.js` – Spiel › Forschung: laufendes Projekt, Anschieben per Knopf, je Reiter eine aufklappbare Projektliste.
- `wealth.js` – Spiel › Koloniewert: Verlaufskurve (wealthHistory: [Tag, Wert]) mit Ereignis-Punkten.

## `assets/js/live/bingo/` – Live-Teil: Kolonie-Bingo (Felder und Ablauf)

- `fields.js` – Felder des Kolonie-Bingos und woran die Seite erkennt, dass etwas passiert ist. Nur Dinge, die die Mod wirklich meldet.
- `game.js` – Kolonie-Bingo: Karte ziehen, mitlesen, Felder abhaken. Alles nur in diesem Browser gespeichert; läuft auf jedem Reiter, sobald man mitspielt.
- `rules.js` – Bingo-Regeln: alten und neuen Stand der Kolonie vergleichen und Felder abhaken. Reine Rechnung ohne Anzeige und Speicher.

## `assets/js/live/character/` – Live-Teil: Charakter-Ansicht, je Bereich eine Datei (Schnittstelle: Kopf von view.js)

- `body.js` – Körperbau (Rimbody) – Teil von „Gesundheit“: Figur vorne/hinten nach Ermüdung gefärbt, Körperfett und Muskelmasse.
- `gear.js` – Bereich „Ausrüstung“: Waffe, Kleidung, Inventar (mit „Benutzen“ beim eigenen Kolonisten).
- `genes.js` – Bereich „Gene“ (Biotech + alle Mods mit Genen). Daten: PawnDetail.genes (RICS-Live/docs/API.md).
- `goals.js` – Bereich „Ziele“: Wünsche, Eigenheiten (mit Angeboten beim eigenen Kolonisten), Lebensziele.
- `health.js` – Bereich „Gesundheit“: Verletzungen, Krankheiten, Implantate, Körperfähigkeiten, Körperbau.
- `hero.js` – Kopf der Charakter-Ansicht: Porträts, Name, Zustand, Abzeichen, Gesundheit und Stimmung.
- `ideo.js` – Bereich „Glaube“ (Ideology): Meme, Gebote, Rollen, Rituale aus /api/ideos.
- `interact.js` – Aktionsblock „Mit <Name> …“ unter dem Kopf fremder Kolonisten: Loben, Gespräche, Geschenk, Nachhilfe, Beleidigen, Duell.
- `isekai.js` – Bereich „Isekai“: Stufe, Stats, Skilltree (SVG) mit Knoten-Info und Lernen.
- `load.js` – Daten nachladen für einzelne Bereiche: einmalig (loadStatic) oder laufend aus /api/log/<id> (pollLog).
- `log.js` – Bereich „Erlebnisse“: Unterhaltungen und Kampflog.
- `mood.js` – Bereich „Stimmung“: Skala mit Zusammenbruch-Grenzen, Gedanken wie im Stimmungs-Reiter des Spiels.
- `opinion.js` – „Mag dich“: was fremde Kolonisten über den eigenen denken – im Block „Mit <Name> …“ (beide Richtungen) und klein an den Kacheln.
- `origin.js` – Bereich „Herkunft“: Kindheit, Erwachsenenleben, Aufenthalt.
- `overview.js` – Bereich „Überblick“: Bedürfnisse, beste Fähigkeiten, Eigenschaften, gebundene Tiere.
- `psycasts.js` – Bereich „Psycasts“ (Vanilla Psycasts Expanded): Pfade ("Stile") mit ihren Psycasts je Stufe; gelernt / lernbar / gesperrt.
- `psyche-data.js` – Namen und Grenzwerte zu Psyche und Körperbau (/api/psyche), gebraucht von „Psyche“ und „Gesundheit“.
- `psyche.js` – Bereich „Psyche“ (RimPsyche): Persönlichkeit als Regler zwischen zwei Polen, Interessen als Balken, Liebe.
- `relations.js` – Bereich „Beziehungen“: Netz (Kolonist in der Mitte) und Listen Familie / Freunde & Rivalen.
- `share-card.js` – Kolonisten-Karte: der Kolonist als Bild zum Speichern oder Teilen (im Browser gezeichnet, nichts wird hochgeladen).
- `since.js` – „Seit du weg warst“: vergleicht den eigenen Kolonisten mit dem Stand vom letzten Besuch (nur in diesem Browser gespeichert).
- `skills.js` – Bereich „Fähigkeiten“ samt Expertise (Vanilla Skills Expanded).
- `state.js` – Gemeinsamer Zustand der Charakter-Ansicht.
- `stats.js` – Bereich „Alle Werte“ wie in der Infokarte des Spiels (/api/stats, nur solange offen; die Mod rechnet nur auf Anfrage).
- `story.js` – Bereich „Geschichte“: Erinnerungen des Kolonisten als Zeitleiste.
- `style.js` – Bereich „Aussehen“: Frisur/Bart aus Listen (RICS Addon: !sethair/!setbeard mit DefName), Haar-/Lieblingsfarbe per Farbwähler.
- `view.js` – Charakter-Ansicht (auf „Ich“ und bei jedem Kolonisten): Kopf, Aktionsblock, 7 Reiter mit je 1–4 Bereichen.
- `work.js` – Bereich „Arbeit“: Prioritäten wie im Spiel; Änderungen sammeln und mit einem Knopf übernehmen (!mypawn work …).

## `assets/js/map/` – Reiter „Karte“

- `card.js` – Infokarte zur ausgewählten Figur bzw. zum Gebäude.
- `constants.js` – Karte: Farben, Namen und Symbole für Boden, Gebäude, Pflanzen und Fremde.
- `dom.js` – Winzige DOM-Fabrik der Karte: Fremdtext landet so immer als Text, nie als HTML.
- `draw.js` – Zeichnen der Karte auf Canvas: Lagerkarte (Boden, Gebäude, Figuren) und Weltkarte.
- `gfx.js` – Karte: Spielgrafiken laden und einfärben.
- `legend.js` – Aufklappbare Legende: Figuren-Farben und Übersichtsfarben des Bodens.
- `terrain.js` – Gelände der Karte (/api/map/terrain/<id>): Daten einlesen, Übersicht (1 Pixel je Feld) und gezoomte Stücke mit Bodenkacheln und Pflanzen.
- `view.js` – Ansicht „Karte“: Draufsicht aus reinen Daten (Raster + Punkte) auf Canvas.

## `assets/js/stream/` – Twitch-Stream und -Chat auf der Seite

- `bar.js` – Stream-Leiste: Twitch-Player und -Chat eingebettet (offizielle Twitch-Einbettung, keine App nötig), auf allen Reitern gleich.
- `layout.js` – Stream-Leiste: Lage und Größe. Ändert nur Klassen und CSS-Variablen – die iframes bleiben unberührt (sonst laden sie neu).
- `prefs.js` – Stream-Leiste: Kanal und gemerkte Einstellungen (localStorage „ys-stream“).
- `resize.js` – Stream-Leiste: die drei Ziehgriffe (Spaltenbreite bzw. Leistenhöhe, Grenze Video|Chat waagerecht und senkrecht).

## `assets/css/` – Aussehen, Reihenfolge wie in index.html (später gewinnt)

- `base.css` – Grundlage: Farben (Variablen), Kopf, Reiter, Karten, Knöpfe, Eingaben, Hinweise – gilt überall.
- `shop.css` – Preisliste: Start, Befehle, Items, Events/Wetter, Traits, Rassen, Mods (assets/js/shop, ui).
- `live.css` – Live allgemein: Leiste, Münzen, Dialoge, Balken, Kauf- und Aktionsknöpfe, Abstimmung, Hinweise (assets/js/live/*.js).
- `character.css` – Charakter-Ansicht: Kopf, Aktionsblock, Reiter, Überblick, Stimmung, Fähigkeiten, Gesundheit, Ausrüstung, Ziele (assets/js/live/character).
- `character-areas.css` – Charakter-Ansicht: übrige Bereiche – Isekai, Psycasts, Psyche, Körperbau, Gene, Arbeit, Beziehungen, Aussehen, Glaube, Werte (assets/js/live/character).
- `colony.css` – Kolonie: Kacheln, Tiere, Ranglisten, Duell-Wetten, Spielautomat (assets/js/live/views/colony.js, animals.js, bets.js).
- `game.css` – Spiel und Gedenken: Übersicht, Zustände, Forschung, Vorräte, Fraktionen, Koloniewert (assets/js/live/game, views/game.js, views/memorial.js).
- `events.css` – Ereignisse, Gespräche, Zeitleiste (assets/js/live/views/events.js, social.js, timeline.js).
- `feedback.css` – Feedback-Fenster (assets/js/feedback.js).
- `stream.css` – Stream-Leiste (assets/js/stream).
- `cooldowns.css` – Abklingzeiten (assets/js/live/cooldowns.js): gesperrte Knöpfe, Plakette auf der Karte, Banner, Chips
- `map.css` – Karte: Fläche, Filter, Infokarte, Legende (assets/js/map).

## `tools/` – Werkzeuge für den eigenen Rechner

- `build-store.ps1` – Baut die kleine Datei data/store.json (nur verkaufte Items) und data/changes.json (Plaketten "neu"/"billiger").
- `check.py` – Schnellprüfung des Projekts - vor jedem Commit ausführen (nur Python-Standardbibliothek).
- `dev-server.py` – Kleiner lokaler Server zum Ansehen der Seite - ohne Zwischenspeicher, damit Änderungen sofort sichtbar sind.
- `live-fake.py` – Fake-Server fuer die RICS-Live-Schnittstelle (siehe RICS-Live/docs/API.md) - nur zum Testen der Webseite.
- `preview.bat` – Doppelklick: Seite lokal ansehen (startet einen kleinen Server und oeffnet den Browser).
- `sync-data.ps1` – Yokus Store - Daten automatisch aktualisieren
- `sync-pricelist.bat` – Doppelklick: Preisliste jetzt aktualisieren (kopiert die RICS-Daten und laedt sie hoch).
- `test.mjs` – Bedientests im echten Browser (ohne Spiel, mit live-fake.py). Braucht Node und Playwright; dauert unter einer Minute.

## `tools/fake/` – Testdaten des Testservers live-fake.py

- `colony.py` – Kolonie: Tiere, Forschung, Gedenken, Fraktionen, Besucher, Vorratswerte, Testbilder.
- `effects.py` – Was ausgeführte Befehle bewirken (POST /api/action).
- `game.py` – GameInfo (/api/game) samt laufendem Duell und Münz-Ticker.
- `map.py` – Karte: Gelände, Figuren, Gebäude (/api/map…).
- `map_images.py` – Spielbilder für die Karte aus losen Workshop-Texturen (nur lesen).
- `news.py` – Ereignisse, Abstimmung/Frage und eingehende Duelle.
- `pawns.py` – Die vier Test-Kolonisten (yoku, mira_spielt, eddi_tv, luna_88).
- `pawns_extra.py` – Zusatzdaten der Kolonisten: Isekai-Bäume, Gene, Ausrüstung, Arbeit, Tage in der Kolonie.
- `social.py` – Beziehungen und Lebensgeschichte (/api/log).
- `state.py` – Gemeinsamer Zustand: Port, erlaubte Befehle, Münzen, Anmeldungen, Abklingzeiten.
