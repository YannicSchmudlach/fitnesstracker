# Iron Arc: UI-Probleme und Ideen

Auftrag für den nächsten Agenten. Stand: dritter Test am 28.12.2026, Commit `6d0763a`. Getestet haben vier Tester, als
neue Nutzer und mit 3, 5, 8 und 14 Monaten simulierter Nutzung, am Handy (375 × 812) und am Desktop (1280 × 800).
Einer davon hat nur Stil und Einheitlichkeit geprüft, bei Breiten von 360 bis 1600 px.

**Ergebnis:** Nutzbarkeit Note 2 von allen drei Nutzer-Testern. Fast alle Punkte der letzten Liste sind umgesetzt. Was
hier steht, ist der Rest und was neu aufgefallen ist.

## Die App in Kürze

Deutsche Webseite im Anime-RPG-Stil: Gym-Ergebnisse eintragen und tägliche Gewohnheiten („Quests“) abhaken, dafür gibt es
XP und Level. Vier Tabs: **Heute**, **Training**, **Fortschritt**, **Bestenliste**, dazu das Konto-Symbol oben.

**Rahmen, der bleibt** (Details in `CLAUDE.md`, vor allem „Umfang Version 13“ und „Design“):
- Dunkler, warmer Look mit Orange als Akzent, breite fette Titel, Mono-Labels, leicht gekippte Karten.
- Farben: Orange = jetzt dran, Grün = erledigt, Creme = ausgewählt und Fokus, Gold = nur Rekord und Platz 1, Rot = löschen
  und Fehler.
- Mobile first ab 360 px, am Desktop die Breite nutzen. HTML/CSS/JS ohne Framework, Rechenlogik nur in Python.
- Tastaturbedienbar, sichtbarer Fokus, ausreichender Kontrast, `prefers-reduced-motion` beachten.
- Oberfläche auf Deutsch, eigene Zeichnungen, nichts von fremden Marken kopieren.

Legende: **[bestätigt]** = in der App, im Code oder durch Nachrechnen geprüft, **[beobachtet]** = von einem Tester gemeldet,
**[Entscheidung]** = ändert eine Spielregel oder eine festgelegte Annahme, der Besitzer muss erst zustimmen, **[Code]** =
Programmfehler, braucht kein Design. Nr. 1–55 stammen aus den ersten beiden Listen, ab Nr. 56 ist neu.

## Wichtig

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 53 | Gewichtsvorschlag, `tips`/`_raise` in `app/logic.py` | Die alten Fehler sind behoben, es gibt aber zwei neue Sackgassen. **a)** Aufwärmsatz in Zeile 1: 20, 47,5 und 47,5 kg mit je 12 Wdh. bei 3 geplanten Sätzen ergibt „Schaff heute alle 3 Sätze“ und wieder 20/47,5/47,5. Ohne „+ Satz“ steigt das Gewicht nie. **b)** Gescheiterter Versuch: 50 × 3, 47,5 × 12, 47,5 × 12 ergibt 50 × 4, obwohl das Ziel 8–12 ist. [bestätigt] [Code] | Als Aufwärmen nur leichtere Sätze **vor** dem ersten schwersten Satz werten und nicht als geplanten Satz vorschlagen. Liegt der schwerste Satz unter dem Zielbereich, zurück zum letzten geschafften Gewicht. |
| 56 | Pläne → „Diesen Plan nutzen“ | „Dazu eintragen“ ist vorausgewählt. Wer den Plan wechseln will, hat danach zwei Trainings pro Tag. „Heute“ verlangt sofort ein zweites, obwohl das heutige gespeichert ist, und aus „MO ✓“ wird „MO A“. [bestätigt] [Entscheidung] | Klar fragen: „Plan wechseln“ oder „Zusätzlich trainieren“, Wechsel als Vorgabe. Ist heute schon trainiert, bleibt der Tag erledigt. |
| 57 | Heute → vergangener Tag → „Nachtragen“ | Es öffnet sich ein leeres Formular „Workout · Laufende Session“. Der eigene Plan wird nicht angeboten, man tippt alles selbst. [bestätigt] | Zuerst die Einheit wählen: die für diesen Tag geplante oben, dann die anderen Tage des Plans, dann „Leeres Training“. Vorwerte einsetzen, Überschrift „Nachtrag für So, 27.12.“. |
| 58 | Rekorde | Seit auch mehr Wiederholungen zählen (Nr. 7), haben 108 von 143 Trainings einen Rekord, oft mehrere. Goldmoment und Stern im Verlauf nutzen sich ab. Die Testdaten steigern sich allerdings sehr gleichmäßig. [bestätigt] [Entscheidung] | Großer Goldmoment und Stern nur bei mehr Gewicht, Wiederholungsrekorde als kleine Zeile. |
| 59 | Heute, Desktop, vergangener Tag | Die linke Spalte ist fast leer: nur eine 76 px hohe Zeile, darunter rund 600 px Schwarz. Einzige Hauptseite ohne Figur. `week.js:60` [bestätigt] | Dieselbe Karte mit Figur wie heute, darauf „Kein Training“ und „Nachtragen“ oder das erledigte Training. |

## Training

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 60 | Nummernleiste im Training | Eine Übung zeigt schon nach 1 von 2 Sätzen ein grünes ✓. `guided.js:389` [bestätigt] | Haken erst, wenn alle Sätze erledigt sind, vorher ein halb gefüllter Rand. |
| 61 | Duo am Handy | Nach dem Haken bleibt die Ansicht bei „Du · Pause“. Man muss nach jedem Satz hochscrollen und umschalten. [beobachtet] | Nach dem Satz automatisch zur anderen Person wechseln oder Knopf „Alex ist dran ›“. |
| 62 | Sätze eintragen | 20 kg im ersten Satz verstellt den Vorschlag für Satz 2 auf 20 statt 47,5 kg. `suggestion` in `guided.js:146` [beobachtet] [Code] | Ein leichterer erster Satz ändert die folgenden Vorschläge nicht. |
| 54 | Leichter Tag ohne eigene Vorwerte | Leichte und schwere Tage sind jetzt getrennt. Fehlen für den leichten Tag Vorwerte, gilt aber der schwere: 90 kg × 6 ergibt bei Ziel 12–15 den Vorschlag 90 × 7. [beobachtet] [Code] | Dann nur „Letztes Mal“ zeigen, keinen Vorschlag. |
| 63 | Übung auf Zeit | Eine nach 10 s abgebrochene Plank wird beim nächsten Mal mit 10 s vorgeschlagen, Ziel ist 20–45 s. [beobachtet] [Code] | Mindestens das untere Ziel vorschlagen. |
| 64 | Übersicht der Einheit | Zeigt „3 × 70 kg“, auch wenn zwei Sätze mit 67,5 kg geplant sind. `week.js:167` [bestätigt] [Code] | „67,5–70 kg“. |
| 36 | Fertig für heute? | Sehr lange Namen laufen weiter unter „Eintragen“, z. B. „Schlussentspannung (Shavasana)“. [beobachtet] | Name umbrechen. |
| 65 | Altes Training bearbeiten | Der Übungsname ist abgeschnitten. Der Rekordhinweis nennt „vorher 65 kg“, obwohl die Bestleistung 75 kg war. [beobachtet] | Name umbrechen, beim Bearbeiten „damals vorher“ schreiben. |

## Heute, Verlauf, Fortschritt, Bestenliste

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 66 | Wochen-Quest an einem vergangenen Tag | „Training wählen“ startet ohne Hinweis für heute, abgehakt wird dann die heutige Woche. [beobachtet] [Entscheidung] | Für den gezeigten Tag starten oder vorher deutlich sagen, dass es für heute gilt. |
| 67 | Heute | „HEUTE ERLEDIGT ✓“ (Training) steht neben „Heute 0/5“ (Quests). [beobachtet] | „Training erledigt ✓“. |
| 68 | Heute am Handy | Wochen-Quests wie Yoga sieht man erst nach dem Umschalten auf „Woche“. [beobachtet, ein Tester] | Offene Zahl am Umschalter, z. B. „Woche · 4 offen“. |
| 69 | Wochen-Quests mit Training | „Quest bearbeiten“ steht erst am Ende der langen Auswahlliste. [beobachtet] | Stift wie bei den anderen Quests. |
| 70 | Tab „Training“ | War man zuletzt im Verlauf, führt der Tab wieder dorthin, erst ein zweiter Tipp zeigt die Einheit. [beobachtet] | Der Tab öffnet immer die heutige Einheit, wie bei „Heute“. |
| 24 | Verlauf | Die einzelne Zeile zeigt weiter nur „10.938 kg“. `training.js:209` [bestätigt] | „10.938 kg bewegt“. |
| 71 | Meilensteine | „›“ sieht antippbar aus, es passiert nichts. [bestätigt] | Leeres Kästchen oder Schloss. |
| 72 | Diagramm „Wiederholungen“ | Bei steigendem Gewicht ein Sägezahn, ein Gewichtsrekord sieht wie ein Absturz aus. [beobachtet] | Gewichtswechsel im Diagramm markieren. |
| 73 | Erklärungen | Zahl in der Monatswahl („Dezember 2026 · 8“), Flamme in der Bestenliste und Monatssäulen nur mit J A S O N D sind nicht erklärt. [beobachtet] | „8 Trainings“, „Streak 8“, Monate mit drei Buchstaben. |

## Stil und Einheitlichkeit

| Kategorie | zweiter Test | dritter Test |
|---|---|---|
| Farben | 3 | 2 |
| Schrift | 3+ | 2+ |
| Komponenten | 3 | 2− |
| Bilder | 2+ | 2+ |
| Animationen | 2 | 1− |
| Einheitlichkeit | 3 | 2 |

| Nr. | Thema | Problem | Idee |
|---|---|---|---|
| 46 | Auswahl | Quest-Bild (`style.css:324`), Quiz-Antwort (`:615`) und Tag in der Wochenleiste (`:708`) werden orange statt creme markiert. Im Kalender überdeckt der orange Heute-Rand die Auswahl (`:335`). [bestätigt] | Überall Creme. |
| 74 | Grün | „Heute 1 Wiederholung mehr“ (`:635`) und die Zuwächse im Fitnessprofil (`:599`) sind grün, aber nicht „erledigt“. [beobachtet] | Vorschlag orange, Zuwachs creme. |
| 47 | Schilder | Auf den Trainingskarten weiter creme gefüllt (`:66`), direkt über dem ebenso gefüllten „Gym“. [bestätigt] | Nur Rand, wie in „Pläne“. |
| 75 | Bestenliste | Alle Buchstaben-Felder sind orange (`:254`), „Das bist du“ geht unter. [bestätigt] | Nur das eigene Feld orange. |
| 76 | Dialoge | Am Handy liegen Konto, Kalender, Quest und Trainingswahl unten an, Supplements, Woche planen und Quiz mittig. Schließen geht mal mit ×, mal „Schließen“, mal „Abbrechen“. [beobachtet] | Eine Bauart: am Handy immer unten, immer × oben. |
| 77 | Links und Aufklapper | Textlinks in vier Arten, Aufklapp-Zeichen in drei. Das Browser-Dreieck (`:219`, `:446`, `:610`) sieht aus wie „▶ Starten“. [beobachtet] | Je eine Art, Winkel wie im Verlauf. |
| 33 | Laufendes Training, Desktop | Das Bild sitzt 6 px tiefer als auf den anderen Seiten und ist 418 statt 360 px breit. `.big { margin: 6px 0 }` (`:353`) trifft auch `.fig.big`. [beobachtet] [Code] | `--hero` verwenden, Abstand 0. |
| 50 | Titel | Umlaute stoßen bei zweizeiligen Titeln an die Zeile darüber (Zeilenhöhe 1,04, `:678`, auch `:735`). [beobachtet] | Zeilenhöhe 1,2 wie auf „Heute“. |
| 78 | Lange Titel bei 360 px | Auf „Training“ ragen sie in die Figur, „Heute“ ist schon begrenzt (`:113`). [beobachtet] | Dieselbe Begrenzung. |
| 79 | Yogamatten | Weiter in mehreren Perspektiven, von vorn wie ein Kasten (`poses-mobility-unten.js:19`, `poses-yoga-sitzen.js:7`). [beobachtet] | Flaches Trapez auf dem Boden. |
| 80 | Quest-Bilder | Wasser hat als einziges eine blaue Kontur (`art.js:228`), Schritte sind klein schwer lesbar, Meditieren zeigt auch bei „Er“ die Figur mit Dutt. [beobachtet] | Gleiche Kontur, größerer Schuh, Figur nach Er/Sie. |
| 32 | Bestenliste | Zeilen sind repariert. Nur bei 360 px bricht die eigene Zeile unter „Gesamt“ noch um. [beobachtet] | „(du)“ weglassen oder kürzen. |
| 81 | „Neuer Plan“ | Einzige Unterseite ohne Zurück-Knopf, das Feld für den Tagesnamen hat keine Beschriftung. `plans.js:386` [beobachtet] | Beides ergänzen. |

### Feinschliff [beobachtet]

- **Umbrüche:** „20 XP“ bricht bei Schritten um, „Diese Woche geschafft · am Mo“ bei 1280 px. Bei 360 px steht der Stift
  von „Ausdauertraining“ allein in der Zeile, und „Fertig für heute?“ hat zwei verschieden breite Knöpfe.
- **Antippflächen:** Monatssäulen 19 px breit (14 Monate, 360 px), Wochentage in „Woche planen“ 37 px. Ziel: 44 px.
- **Kontrast:** Platzhalter „z. B. 5 g“ 4,2. Text braucht 4,5.
- **Maße:** Spaltenabstand 22, 24 und 28 px, Listenzeilen mal 10, mal 16 px Radius. Der Kalender hat oben 47 px Luft,
  andere Dialoge 18–20 px. Bei 768 px ist die Startleiste breiter als der Inhalt.
- **Schriftgrößen:** acht Stufen, dazu vier Ausreißer (12,8 / 24,8 / 30,4 / 36,8 px).
- **Farbwerte:** noch 51 verschiedene Hex-Werte neben 20 Variablen.
- **Kopfzeile:** leicht durchsichtig, beim Scrollen schimmert Text hinter Logo und Level durch (`:68`).

## Noch zu entscheiden

- **Nr. 8, Streak:** Die Karte nennt jetzt, was fehlt. Die Regel ist unverändert, der längste Streak nach 14 simulierten
  Monaten ist 4 Tage. Idee: eine offene Quest pro Tag erlauben. [Entscheidung]
- **Nr. 21, Fitnessprofil:** Der Verlauf ist da, der Wert sinkt weiter nie, auch nicht nach 5 Wochen Pause. Idee: nur die
  letzten rund 180 Tage zählen. [Entscheidung]

`CLAUDE.md` legt beides derzeit ausdrücklich so fest.

## Erledigt, bitte nicht wieder verlieren

Nr. 1–7, 9–20, 22, 23, 25–31, 34, 35, 37–45, 48, 49, 51, 52 und 55. Dazu Radien, schräge Balken, Rangzahlen und Funken
hinter dem Inhalt.

Besonders gut kamen an: Verlauf nach Monaten, Kalender mit Monatswahl, „Heute erledigt“ und „Als Nächstes“, „Letztes Mal /
Bestleistung / Rat“ im Training, die Stoppuhr, die den Reload übersteht, Level-up-Szene, feste Kopfzeile, gleich große Figur.

## Womit anfangen

1. **Nr. 53** mit Tests für beide Sackgassen, dazu Nr. 54, 62 und 63.
2. **Nr. 56–59**, nach Zustimmung zu 56 und 58.
3. **Regeln durchziehen:** Nr. 46, 47, 74–77.
4. **Kleine Korrekturen** und Feinschliff.

Bitte jeden Entwurf auch mit vollen Daten zeigen (über 100 Trainings, 14 Monate), nicht nur mit leerem Konto.

## Noch nicht getestet

Duo mit einem echten zweiten Konto, Import, Withings und ein echtes Handy. Wie flüssig die Animationen laufen, wurde nur
aus Code und Einzelbildern beurteilt.
