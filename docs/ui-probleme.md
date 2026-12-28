# Iron Arc: UI-Probleme und Ideen

Auftrag für einen Design-Agenten. Stand: zweiter Test am 28.12.2026, Commit `013290f`. Getestet haben vier Tester, als
neue Nutzer und mit 3, 5, 8 und 14 Monaten simulierter Nutzung, am Handy (375 × 812) und am Desktop (1280 × 800).
Einer davon hat nur Stil und Einheitlichkeit geprüft.

## Die App in Kürze

Deutsche Webseite im Anime-RPG-Stil: Gym-Ergebnisse eintragen und tägliche Gewohnheiten („Quests“) abhaken, dafür gibt es
XP und Level. Vier Tabs in der unteren Leiste: **Heute**, **Training**, **Fortschritt**, **Bestenliste**.

**Rahmen, der bleibt** (Details in `CLAUDE.md`):
- Dunkler, warmer Look mit Orange als Akzent, breite fette Titel, Mono-Labels, leicht gekippte Karten.
- Mobile first ab 360 px, am Desktop die Breite nutzen. HTML/CSS/JS ohne Framework.
- Tastaturbedienbar, sichtbarer Fokus, ausreichender Kontrast, `prefers-reduced-motion` beachten.
- Oberfläche auf Deutsch, eigene Zeichnungen, nichts von fremden Marken kopieren.

**„Heute“ und „Training“ sind neu gestaltet und kamen gut an.** Sie sind der Maßstab für die übrigen Seiten. Ebenso
bleiben: Level-up-Szene, Trainingskarten mit Figur, Übungsfiguren, Quest-Formular mit Vorschau, Wochenleiste, Kalender,
Abschluss „Fertig für heute?“ mit leeren Übungen, drei Spalten am Desktop.

Legende: **[bestätigt]** = im Code oder in der App nachgeprüft, **[beobachtet]** = von Testern gemeldet,
**[Entscheidung]** = ändert eine Spielregel, der Besitzer muss erst zustimmen, **[Code]** = Programmfehler, braucht kein
Design. Nr. 1–31 stammen aus der ersten Liste, ab Nr. 32 ist neu.

## Größter Auftrag: die älteren Seiten angleichen

„Fortschritt“, „Bestenliste“ und „Pläne“ wirken eine Generation älter als „Heute“ und „Training“.

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 5 | Verlauf | Endlose Liste ohne Monate, Suche oder Filter: 141 Trainings ergeben 11.270 px. Pausen sind nicht erkennbar. [bestätigt] | Nach Monaten gruppieren und aufklappen, zuerst nur die neuesten zeigen. |
| 16 | Pläne | 59 Pläne ohne Empfehlung in der Liste, die Filter füllen den ersten Bildschirm. [beobachtet] | „Für dich empfohlen“ oben, Filter einklappen, nach Er/Sie vorfiltern. |
| 19 | Fortschritt | Konto und Abmelden stehen ganz unten, bei etwa 3.600 von 3.860 px. [beobachtet] | Konto-Symbol in der Kopfzeile. |
| 20 | Fortschritt | Antippen zeigt keinen Einzelwert, Übungsdiagramme haben keine Zeitraumwahl. [beobachtet] | Wert beim Antippen, Monatsmarken, dieselbe Zeitraumwahl wie beim Körpergewicht. |
| 22 | Fortschritt | Der Tab heißt „Fortschritt“, die Seite „Dein Rating“. [bestätigt] | Seite „FORTSCHRITT“ nennen. |
| 23 | Fortschritt | 233 Gewichtseinträge ungekürzt, Bestleistungen alphabetisch. [beobachtet] | Zuerst die neuesten, dann „Mehr anzeigen“. |
| 24 | Verlauf | „10.938 KG“ ohne Erklärung wirkt wie ein gehobenes Gewicht. [bestätigt] | „10.938 kg insgesamt bewegt“. |
| 28 | Bestenliste | „Gesamt“ belohnt vor allem lange Mitgliedschaft, das Ergebnis der Vorwoche ist montags weg. [beobachtet] | Reiter „Monat“, Sieger der Vorwoche. |
| 32 | Bestenliste | Seit dem Umbau sind die Zeilen 94 px hoch, Flamme und Level verrutschen, die eigene Zeile bricht um. Ursache: Die Abstände von `.streak` gelten auch für `.board .streak`. [bestätigt] [Code] | In `.board .streak` Außen- und Innenabstand auf 0, eigene Zeile einzeilig. |
| 33 | Desktop | Fortschritt, Bestenliste, Pläne und laufendes Training zeigen die alte Heldentafel, die neuen Seiten die orange Stadtkarte. [beobachtet] | Eine gemeinsame Bildwelt. |

## Neue Probleme auf „Heute“ und „Training“

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 34 | Training | Nach dem Speichern steht „Heute erledigt ✓“ direkt über dem **nächsten** Training. Das liest sich, als wäre dieses schon erledigt. [bestätigt] | Zwei Bereiche: „Heute erledigt: Ganzkörper C“ und darunter „Als Nächstes am Mittwoch: Ganzkörper A“. |
| 35 | Kalender | Die Monatspfeile verschieben sich je nach Wochenzahl um etwa 50 px, man tippt daneben. [beobachtet, zwei Tester] | Feste Höhe mit sechs Wochen, Monatsname antippbar für die Monatswahl. |
| 36 | Fertig für heute? | Lange Übungsnamen laufen in den Knopf „Eintragen“. [beobachtet, drei Tester] | Name umbrechen, Knopf mit fester Breite. |
| 37 | Fertig für heute? | ✓ steht auch bei 1 von 3 Sätzen. [beobachtet] | „1 von 3 Sätzen“. |
| 38 | Heute | Offene Supplements zeigen ein graues ✓ und sehen erledigt aus. [beobachtet] | Offen = leeres Kästchen, Haken nur bei erledigt. |
| 39 | Heute, Woche | Eine an einem anderen Tag erledigte Wochen-Quest ist grün, das Kästchen aber leer, darunter „Training wählen“. [beobachtet] | „Diese Woche geschafft ✓“. |
| 40 | Heute | „Heute 1/8“, obwohl weniger Karten zu sehen sind, weil Supplements einzeln zählen. [beobachtet] | Sammelkarte mit eigenem Zähler, z. B. „2 von 4“. |
| 41 | Training wählen | „Abbrechen“ steht erst ganz unten, der Dialog ist 1.948 px lang. [beobachtet] | × oben fest. |
| 42 | Laufendes Training, Desktop | Die Übung ist nur 132 px hoch, die Tafel daneben riesig. [beobachtet] | Übung groß in die linke Spalte. |
| 43 | Training | Die Übersicht zeigt weniger Sätze als der Plan, „Einstiegsphase“ wird erst im Training erklärt. [beobachtet] | Kleiner Hinweis „Einstieg: 1 Satz weniger“ schon in der Übersicht. |
| 44 | Heute | „Noch keine Streak“ auch nach 14 Monaten. [beobachtet] | „Neue Streak starten · Rekord 4 Tage“. |
| 45 | Training | Wochenplanung ist ohne Plan unter „Lieber etwas anderes?“ versteckt, „LOS“ in der Pause ist unklar. [beobachtet] | „Woche planen“ sichtbar anbieten, „Pause beenden“. |

## Noch offen aus der ersten Liste

| Nr. | Ort | Stand | Idee |
|---|---|---|---|
| 7 | Training, Fortschritt | Das Training zeigt jetzt „67,5 kg × 11“, Rekord, Bestleistungsliste und Diagramm werten nur das Gewicht. [bestätigt] [Entscheidung] | Mehr Wiederholungen feiern, im Diagramm umschalten. |
| 8 | Heute | Die Streak-Karte zeigt, wie viele Quests fehlen, nicht welche. Regel unverändert. [beobachtet] [Entscheidung] | Fehlende nennen, eine offene Quest pro Tag erlauben. |
| 11 | Training | Pausen-Countdown ist da, für Übungen auf Zeit fehlt ein Timer. [beobachtet] | Start/Stopp, der das Feld ausfüllt. |
| 17 | Plan eintragen | Vier Plannamen stehen doppelt in der Liste. [bestätigt] | Zusatz „für ihn“ oder „für sie“. |
| 21 | Fortschritt | Das Fitnessprofil sinkt nie und hat keinen Verlauf. [bestätigt] [Entscheidung] | Nur die letzten rund 180 Tage zählen, Verlauf zeigen. |
| 25 | Überall | „Vorziehen“, Core und die Flamme sind nicht erklärt. [beobachtet] | Einfachere Wörter oder Erklärung beim Antippen. |
| 27 | Level | Level 34 nach 14 Monaten, keine weiteren Belohnungen. [beobachtet] | Wenige Meilensteine, z. B. 100 Trainings. |
| 30 | Überall | Meldungen verdecken am Handy das Logo, Fehler bleiben 7 s stehen, auch nach der Korrektur. [beobachtet] | Unter der Kopfzeile zeigen, nach der Korrektur ausblenden. |
| 31 | Registrierung | „Bitte wähle Er oder Sie“ bleibt nach der Auswahl stehen. [bestätigt] | Nach der Auswahl ausblenden. |

Nr. 29 (leere Seite nach dem Abmelden) wurde nicht erneut geprüft.

## Stil und Einheitlichkeit

Noten: Farben 3, Schrift 3+, Komponenten 3, Bilder 2+, Animationen 2, Einheitlichkeit 3.

### Wichtig

| Nr. | Thema | Problem | Idee |
|---|---|---|---|
| 46 | Orange | Heißt in der Streak „Tag zählt“, im Kalender „Training“. Derselbe Tag ist oben orange und im Kalender grün. | Überall gleiche Bedeutung, Hantel oder Haken als Zusatz. |
| 47 | Schilder | Sehen aus wie aktive Filter, beide sind creme gefüllt. In „Pläne“ wirken so vier Knöpfe je Karte aktiv. | Schilder nur mit Rand und grauer Schrift, Creme heißt „ausgewählt“. |
| 48 | Gold | Steht für Rekord, vergangenen Tag, „noch leer“, eigene Zeile und Tastaturfokus. | Gold nur für Rekord und Rang 1. |
| 49 | Löschen | Auslöser rot, Bestätigung im Dialog orange. | Bestätigung beim Löschen und Verwerfen ebenfalls rot. |
| 50 | Titel | Vier Titelstile, Listennamen in zwei Schriften. | Seitentitel immer groß und breit, Anton nur auf Bildern, eine Regel für Listennamen. |
| 51 | Rekord | Wirkt neben dem Level-up blass. | Kurzer Goldblitz und Funken aus dem Level-up. |
| 52 | Tractus-Bild | Der orange Schwung am Schuh erinnert an ein bekanntes Sportlogo. | Zwei gerade Streifen. |

### Feinschliff

- **Farbwerte:** 53 verschiedene Hex-Werte in `style.css`, nur 9 Farbvariablen. Variablen ergänzen für Text auf Orange, tiefe Fläche, starken Rand und dunkles Grün.
- **Schriftgrößen:** 26 verschiedene, die kleinste 9,9 px. Ziel: etwa 8 Stufen, mindestens 11 px.
- **Radien:** zwölf Werte. Ziel: 6, 10 und 16 px.
- **Antippflächen:** Filter- und Zurück-Knöpfe 40 px, Vorlagen löschen 28 px, aufklappbare Zeilen 42 px. Ziel: 44 px.
- **Kontrast:** „Ruhetag“ etwa 3,2 und offene Häkchen 3,4. Text braucht 4,5.
- **Balken:** in „Heute“ und im Quiz schräg, in „Fortschritt“ gerade.
- **Rangzahlen:** ab Platz 2 grün, obwohl Grün „erledigt“ heißt.
- **Yogamatten:** in drei Perspektiven gezeichnet, von vorn wirken sie wie eine Kiste. Als flaches Trapez zeichnen.
- **Quest-Bilder:** Wasser hat als einziges eine blaue Kontur, Schritte sind klein schwer lesbar, Meditieren zeigt auch bei „Er“ eine Frau.
- **„Wähle einen Plan“:** Der Titel läuft bei 360 px in die Figur.
- **Geschmackssache:** Funken schweben vor Zahlen und Knöpfen, dahinter wären sie ruhiger. Nur Tages-Quests sind gekippt.

## Programmfehler ohne Design

| Nr. | Ort | Problem | Lösung |
|---|---|---|---|
| 53 | Gewichtsvorschlag, `tips`/`_raise` in `app/logic.py` | **Schlägt teils zu viel Gewicht vor.** Aufwärmsätze zählen mit: 20, 47,5 und 47,5 kg ergeben 3 × 50 kg. Auch Monate nach dem letzten Training wird gesteigert. Ein einziger geschaffter Satz genügt. [bestätigt] | Nur Sätze mit dem höchsten Gewicht werten, Satzzahl des Plans prüfen, nach langer Pause nicht steigern. |
| 54 | Gewichtsvorschlag | Dieselbe Übung mit zwei Zielbereichen im Plan mischt leichte und schwere Tage. [beobachtet] | Letzte Werte je Plantag. |
| 55 | Gewichtsvorschlag | Innerhalb des Zielbereichs wird derselbe Wert ohne Hinweis wiederholt. [beobachtet] | „Heute 1 Wiederholung mehr“. |
| 15 | Verlauf | Ein altes Training unverändert speichern meldet „Neue Bestleistung“ und springt nach oben. [bestätigt] | Nur melden, wenn der heutige Rekord übertroffen ist, zum Eintrag zurückkehren. |
| 12 | Training | Leeres Speichern verlangt „Wiederholungen“, auch bei Sekunden. [bestätigt] | Text an die Übung anpassen. |

## Erledigt, bitte nicht wieder verlieren

Nr. 1 (Tab springt zu heute), 2 (schnelle Tipps gehen nicht verloren), 3 (Wochentage brechen nicht um), 4 (heutiges
Training auf „Heute“), 6 (Kalender), 9 (kürzere Seite „Heute“), 10 (Filter entfernt), 13 (letzte Werte, Vorschlag und
Bestleistung im Training), 14 (Abschluss zeigt leere Übungen), 18 (Plus-Knöpfe im Quest-Formular), 26 (Quest-Bild wählbar).

## Womit anfangen

1. **Programmfehler:** Nr. 53 zuerst, dann 32 und 15.
2. **Regeln festlegen:** Farben, Schilder, Titel, Größen (Nr. 46–50 und Feinschliff).
3. **Verlauf und Fortschritt** im neuen Stil (Nr. 5, 19, 20, 22–24), danach Bestenliste und Pläne.
4. **Kleine Korrekturen** auf „Heute“ und „Training“ (Nr. 34–45).

Bitte jeden Entwurf auch mit vollen Daten zeigen (über 100 Trainings, 14 Monate), nicht nur mit leerem Konto.

## Noch nicht getestet

Duo-Training, eigene Pläne, Export/Import, Withings und ein echtes Handy. Wie flüssig die Animationen laufen, wurde nur
aus Code und Einzelbildern beurteilt.
