# Geheimaufträge: Regelwerk

Idee für die Mod, noch nicht gebaut. Jeder Zuschauer bekommt heimlich eine kleine Aufgabe, die er nur mit anderen schafft. Die anderen merken nur, dass sich jemand komisch benimmt.

## Abgrenzung

| | Worum geht es? | Wer handelt? |
|---|---|---|
| Wünsche, Lebensziele (gibt es schon) | das Leben des eigenen Kolonisten | der eigene Kolonist, oft von allein |
| Bingo | was der Kolonie passiert | niemand, man schaut zu |
| **Geheimauftrag** | **ein bestimmter anderer Zuschauer** | **man selbst, im Chat oder auf der Seite** |

Faustregel gegen Doppeltes: Lässt sich ein Auftrag ohne einen anderen Zuschauer schaffen, gehört er nicht hierher.

## Ablauf

1. Wer mitspielen will, holt sich auf der Seite einen Auftrag. Einmal ablehnen ist erlaubt.
2. Nur er sieht ihn. Die Mod prüft mit und meldet ihm „Geschafft“, Münzen inklusive.
3. **Verdacht:** Jeder darf zweimal pro Stream raten, wer welchen Auftrag hat. Richtig geraten: Der Auftrag platzt und der Rater bekommt die Münzen. Falsch geraten: Der Verdächtigte erfährt es.
4. Danach, spätestens am Ende des Streams, wird aufgelöst: „Eddi wollte die ganze Zeit, dass Mira ihn beleidigt.“

## Aufträge

{A} und {B} sind andere Zuschauer mit eigenem Kolonisten. Bei zehn Mitspielern ergeben diese Vorlagen mehrere Hundert verschiedene Aufträge.

| Auftrag | Woran erkennt man es? | Stufe |
|---|---|---|
| Bring {A} dazu, dich zu mögen | Meinung von {A} über dich steigt auf +20 | mittel |
| Mach dich bei {A} unbeliebt | Meinung von {A} über dich fällt auf −20 | mittel |
| Lass dich von {A} beleidigen | Gespräch: Beleidigung, {A} an dich | leicht |
| Lass dich von irgendwem anflirten | Gespräch: Flirt an dich | leicht |
| Hol dir einen Korb | dein Flirt oder Antrag wird abgelehnt | leicht |
| Bekomm ein Geschenk von {A} | Befehl `geschenk` von {A} an dich | leicht |
| Lass dich von {A} loben | Befehl `lob` von {A} an dich | leicht |
| Lass dich dreimal loben | Lob-Zähler +3, verschiedene Leute | mittel |
| Führe tiefe Gespräche mit drei Leuten | Gespräch: tiefes Gespräch, drei verschiedene | mittel |
| Bekomm Nachhilfe von {A} | Befehl `nachhilfe` von {A} an dich | mittel |
| Lass dich von {A} zum Duell fordern | Duell, {A} hat gefordert | mittel |
| Verlier ein Duell gegen {A} | Duell-Ergebnis | mittel |
| Gewinne gegen jemanden mit besserem Nahkampf | Duell-Ergebnis, Fertigkeiten vorher | schwer |
| Sorge dafür, dass {A} und {B} sich duellieren | Duell zwischen {A} und {B} | schwer |
| Verkupple {A} und {B} | Flirt zwischen {A} und {B} | schwer |
| Versöhne {A} und {B} | gegenseitige Meinung steigt von unter 0 auf über 0 | schwer |
| Sorge dafür, dass bei der nächsten Abstimmung Nummer 3 gewinnt | Ergebnis der Abstimmung | mittel |

## Fair bleiben

- Nur wer selbst mitspielt, wird Ziel. Niemand ist Ziel von mehr als zwei Aufträgen gleichzeitig.
- Höchstens jeder vierte Auftrag ist unfreundlich, und keiner verlangt, dass jemand stirbt oder die Kolonie Schaden nimmt.
- Nur Aufträge austeilen, die gerade möglich sind: Ziel lebt, ist da, Befehl ist erlaubt und nicht gesperrt.
- Passiert dasselbe von allein (Kolonisten beleidigen sich auch ohne Zuschauer), zählt es trotzdem. Das macht es unberechenbar.

## Vor dem Bauen nachsehen

- Steht in `/api/log` bei `social` immer zuerst, wer angefangen hat? Davon hängt „von {A} an dich“ ab.
- Erkennt die Mod einen Korb und den Sieger eines Duells?
- Verändern Mods wie Rimpsyche oder RimRelations die Meinungswerte so stark, dass ±20 zu leicht oder zu schwer ist?
- Haben Wünsche oder Lebensziele schon etwas Ähnliches?

## Aufteilung

Die Mod teilt aus, prüft, zahlt und hält geheim. Die Seite zeigt nur an und schickt „neuer Auftrag“, „ablehnen“ und „Verdacht“ ab. Nichts davon darf im Browser entschieden werden, sonst kann man schummeln oder fremde Aufträge auslesen.
