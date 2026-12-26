# Was noch am Spiel-PC zu tun ist

Offene Aufgaben, für die das Spiel, die Mod oder Windows gebraucht wird. Erledigtes hier löschen.
So geht's los: Claude am Spiel-PC sagen „Mach mit `docs/am-spiel-pc.md` weiter“.

## Zuerst (dauert ein paar Minuten)

- [ ] **Zweimal „Preisliste hochladen“ klicken** (RICS-Leiste). Der erste Klick holt die neue Version auf den PC, ab dem zweiten entsteht `data/store.json` mit, dann lädt die Seite schnell.
  Prüfen: keine Fehlermeldung, danach meldet `python tools/check.py` 0 Fehler. Das Upload-Skript wurde nur mit PowerShell 7 getestet, nicht mit der von Windows (5.1).
- [ ] **Neun Items ohne Bild, deutschen Namen und Beschreibung.** Vermutung: Beim Upload am 22.12.2026 war `RICSExtras_Labels.json` nicht dabei, der Export aus RICS Extras ist also älter als die neuen Items. Export neu laufen lassen, hochladen, nachsehen.
  `CE_RestraintCross`, `GR_EldritchChickenEggUnfertilized`, `GR_EldritchChickenEggFertilized`, `GR_EldritchReptileEggUnfertilized`, `GR_EldritchReptileEggFertilized`, `GR_EldritchMilk`, `GR_DarkYoungWoodLog`, `GR_EldritchInsectJelly`, `GR_ROM_RawCHFood_FormlessMeat`

## Bauen (in der Mod)

- [ ] **Event-Texte:** 97 von 256 Events haben keine Erklärung (z. B. `HerdMigration`, `LE_GauranlenBloom`). Echte Texte aus dem Spiel mit exportieren, z. B. die Brieftexte der Events. **Nichts selbst ausdenken**, ohne Text bleibt es leer.
- [ ] **Kauf vormerken**, wenn das Geld nicht reicht. Läuft in der Mod, damit es auch bei geschlossener Seite klappt.
  - Genau ein vorgemerkter Kauf je Zuschauer, nur Items, keine Events und kein Wetter.
  - Der Knopf entscheidet selbst: Geld reicht = „Sofort kaufen“, sonst „Kaufen, sobald es reicht“.
  - Klein neben den Münzen anzeigen, Antippen bricht ab. Verfällt bei höherem Preis oder Stream-Ende.

- [ ] **Geheimaufträge** (Lieblingsidee): fertiges Regelwerk in [`geheimauftraege.md`](geheimauftraege.md). Zuerst dort „Vor dem Bauen nachsehen“.
- [ ] **Bingo mit Münz-Gewinn** (optional): Dafür müsste die Mod die Karten austeilen und prüfen, im Browser ließe sich schummeln.

## Mit echtem Spiel und Stream ansehen

Bisher lief alles nur mit einem nachgestellten Spiel (`tools/live-fake.py`).

- [ ] Verbinden, ein Item kaufen, ein Event auslösen, abstimmen.
- [ ] Startseite: Kolonisten erscheinen, die kleine Zahl („+30“) stimmt mit dem Spiel überein.
- [ ] „Ich“: „Seit du weg warst“ erscheint nach mindestens einer Stunde Pause und stimmt.
- [ ] Kolonisten-Karte (🖼️): Das Porträt ist auf dem Bild, nicht nur der Anfangsbuchstabe.
- [ ] **Bingo:** Felder haken sich beim passenden Ereignis ab und nicht grundlos. Prüfen, ob in `/api/events` das Feld `def` wirklich der interne Ereignisname ist (z. B. `RaidEnemy`) und welche `kind`-Werte Gespräche haben (Beleidigung, Flirt, Geschenk, Antrag, Trennung). Danach Muster in `assets/js/live/bingo/fields.js` anpassen.
- [ ] Stream und Chat am PC in allen Lagen („⚙ Anordnen“).

## In der Mod nachschlagen

- [ ] **Bildadresse:** Welche Symbole liegen unter `/api/img/<key>`, welche unter `/api/animalimg/<key>`? `iconImg`, `geneIcon` und `animalPic` probieren bisher beide. Danach den Umweg in `assets/js/live/images.js` entfernen.
- [ ] **Befehle ohne Doku**, weil Eingabe und Wirkung nicht belegt sind: `!giftcoins`, `!layered`, `!facialanimation`, `!anomaly`.

## Am Handy (geht auch ohne Spiel-PC)

- [ ] „▶ Stream klein“: Läuft der Stream von allein los? Twitch empfiehlt für eingebettete Player eine größere Mindestgröße.
- [ ] „Mehr“ → „Als App“: Landet die Seite auf dem Startbildschirm und öffnet sich ohne Browserleiste?
