# Iron Arc: UI-Probleme und Ideen

Auftrag für einen Design-Agenten. Grundlage sind zwei Nutzbarkeitstests vom 28.12.2026 mit je drei Testern: einmal als
neuer Nutzer, einmal mit 5, 8 und 14 Monaten simulierter Nutzung. Getestet am Handy (375 × 812) und kurz am Desktop
(1280 × 800).

## Die App in Kürze

Deutsche Webseite im Anime-RPG-Stil: Gym-Ergebnisse eintragen und tägliche Gewohnheiten („Quests“) abhaken, dafür gibt es
XP und Level. Vier Tabs in der unteren Leiste: **Heute**, **Training**, **Fortschritt**, **Bestenliste**.

**Rahmen, der bleibt** (Details in `CLAUDE.md`):
- Dunkler, warmer Look mit Orange als Akzent, breite fette Titel, Mono-Labels, leicht gekippte Karten.
- Mobile first ab 360 px, am Desktop die Breite nutzen. HTML/CSS/JS ohne Framework.
- Tastaturbedienbar, sichtbarer Fokus, ausreichender Kontrast, `prefers-reduced-motion` beachten.
- Oberfläche auf Deutsch, eigene Zeichnungen, nichts von Life Reset kopieren.

**Das kam gut an und soll bleiben:** Quest-Karten mit großem Abhak-Kreis, das geführte Training mit Bildern,
„Letztes Mal“ über den Sätzen, der Dialog „Woche planen“, der Wochenkalender am Desktop, Rückfragen vor dem Löschen.

Legende: **[bestätigt]** = im Code oder in der App nachgeprüft, **[beobachtet]** = von Testern gemeldet,
**[Entscheidung]** = ändert eine Spielregel, der Besitzer muss erst zustimmen.

## Priorität 1

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 1 | Heute | Der Tab „Heute“ führt nach dem Zurückblättern nicht zum heutigen Tag. Man hakt leicht den falschen Tag ab. [bestätigt] | Tab-Tipp springt immer zu heute. Vergangene Tage deutlich kennzeichnen, dazu ein Knopf „Zu heute“. |
| 2 | Heute | Nach dem Abhaken werden weitere Tipps gut 0,6 s lang ignoriert, Einträge fehlen dann. [bestätigt] | Rückmeldung, die nichts blockiert: Haken sofort, Animation läuft nebenher. |
| 3 | Heute | „DONNERSTAG“ und „MITTWOCH“ brechen am Handy mitten im Wort um. [bestätigt] | Überschrift kleiner oder Pfeile in eine eigene Zeile. |
| 4 | Heute | Das für heute geplante oder laufende Training ist nicht zu sehen. [beobachtet] | Oben eine Karte „Heute: Ganzkörper A“ mit Starten oder Fortsetzen. |
| 5 | Training, Verlauf | Eine endlose Liste ohne Monate, Suche oder Filter: 141 Trainings ergeben 12.300 px. Trainingspausen sind nicht erkennbar. [bestätigt] | Nach Monaten gruppieren und aufklappen, zuerst nur die neuesten zeigen. |
| 6 | Heute | Alte Tage erreicht man nur Tag für Tag, drei Monate zurück sind rund 90 Tipps. [bestätigt] | Datum antippbar machen, Monatsraster mit erledigten Tagen und Trainings. |
| 7 | Training, Fortschritt | Mehr Wiederholungen bei gleichem Gewicht zählen nicht als Rekord, das Diagramm bleibt flach. Mit zwei 10-kg-Hanteln sieht man so keinen Fortschritt. [bestätigt] [Entscheidung] | Bestleistung als „75 kg × 12“ feiern, im Diagramm zwischen Gewicht und Wiederholungen umschalten. |
| 8 | Heute | Die Streak ist kaum zu halten: An Tagen ohne Training müssen alle Tages-Quests erledigt sein. In 14 simulierten Monaten waren es höchstens 4 Tage (die Simulation übertreibt das etwas). [bestätigt] [Entscheidung] | Eine offene Quest pro Tag erlauben. In jedem Fall zeigen, was heute noch für die Streak fehlt. |

## Priorität 2

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 9 | Heute | Am Handy fast vier Bildschirme lang, die Wochen-Quests liegen ganz unten. [beobachtet] | Kompaktere Karten, Supplements zusammenfassen, Sprungmarke zu den Wochen-Quests. |
| 10 | Heute | Der Filter Offen/Erledigt gilt nur für Tages-Quests, Wochen-Quests bleiben immer sichtbar und zählen nicht mit. [bestätigt] | Filter auf beide anwenden oder nur über die Tages-Quests setzen. |
| 11 | Training | Übungen auf Zeit und Pausen haben keinen Timer. [bestätigt] | Timer mit Start/Stopp, der das Feld selbst ausfüllt, dazu ein Pausen-Countdown. |
| 12 | Training | Leer speichern verlangt „Wiederholungen“, obwohl das Feld „Sek.“ heißt. [bestätigt] | Text an die Übung anpassen. |
| 13 | Training | Felder starten leer, es gibt keinen Vorschlag zum Steigern. Der Starthinweis „10–14 kg“ steht weiter neben „Letztes Mal 75 kg“. [beobachtet] | „Werte vom letzten Mal übernehmen“, kurzer Steigerungstipp, Bestleistung anzeigen, Starthinweis nur beim ersten Mal. |
| 14 | Training | „Training speichern“ sieht aus wie „Weiter“ und steht direkt darunter. Auch halb leere Trainings werden ohne Hinweis gespeichert. [beobachtet] | Speichern anders gewichten, vorher „4 Übungen noch leer“ anzeigen. |
| 15 | Training, Verlauf | Ein altes Training erneut speichern feiert überholte Werte als „Neue Bestleistung“. Danach landet man ganz oben statt am Eintrag. [bestätigt] | Beim Bearbeiten nur „Gespeichert“ melden und zum Eintrag zurückkehren. |
| 16 | Pläne | 59 Pläne ohne Empfehlung, die Filter füllen fast den ersten Bildschirm. Für „Sie“ erscheinen auch Pläne „Für ihn“. [beobachtet] | Oben „Für dich empfohlen“, Filter einklappen, passend vorfiltern. |
| 17 | Training, Plan eintragen | Vier Plannamen stehen doppelt in der Liste, weil „für ihn/für sie“ fehlt. [bestätigt] | Zusatz „für ihn“ oder „für sie“ anzeigen. |
| 18 | Neue Quest | „Schrittweite (1 oder 2 Werte, mit Leerzeichen)“ ist unverständlich. [bestätigt] | Zwei vorausgefüllte Felder „Plus-Knopf 1“ und „Plus-Knopf 2“ mit Vorschau der Karte. |
| 19 | Fortschritt | Konto und Abmelden stehen ganz unten. [beobachtet] | Konto-Symbol in der Kopfzeile. |
| 20 | Fortschritt | Diagramme zeigen beim Antippen keinen Wert, nur das erste und letzte Datum sind beschriftet. Übungsdiagramme haben keine Zeitraumwahl. [beobachtet] | Wert beim Antippen, Monatsmarken, dieselbe Zeitraumwahl wie beim Körpergewicht. |
| 21 | Fortschritt | Das Fitnessprofil sinkt nie, auch nicht nach fünf Wochen Pause, und nähert sich nach Jahren 100. Ein Verlauf fehlt. [bestätigt] [Entscheidung] | Nur die letzten rund 180 Tage zählen, Verlauf über die Monate zeigen. |

## Priorität 3

| Nr. | Ort | Problem | Idee |
|---|---|---|---|
| 22 | Fortschritt | Der Tab heißt „Fortschritt“, die Seite „Dein Rating“. [bestätigt] | Einen Namen für beides. |
| 23 | Fortschritt | Lange Listen: 136 Gewichtseinträge ergeben rund 5.500 px, 18 Bestleistungen stehen alphabetisch. [beobachtet] | Zuerst die neuesten, dann „Mehr anzeigen“. |
| 24 | Training, Verlauf | „1.625 kg“ ohne Erklärung wirkt wie ein gehobenes Gewicht. [bestätigt] | „1.625 kg insgesamt bewegt“. |
| 25 | Überall | Unklare Begriffe: Push/Pull/Split, „Core anhängen“, „Wiederholungen in Reserve“, Streak, Tractus, „Vorziehen“, Cardio neben Ausdauer. Die Flamme oben ist unbeschriftet. [beobachtet] | Einfachere Wörter oder eine kurze Erklärung beim Antippen. |
| 26 | Heute | Eine neue Quest landet ohne Bestätigung am Ende der Liste. „Obst essen“ bekam ein Schuh-Bild. [beobachtet] | Zur neuen Karte scrollen, Bild wählbar oder neutral. |
| 27 | Level | Level werden zäh: Level 9 nach einem Monat, 32 nach einem Jahr. Weitere Belohnungen fehlen. [beobachtet] | Wenige Meilensteine, z. B. 100 Trainings. |
| 28 | Bestenliste | „Gesamt“ belohnt vor allem lange Mitgliedschaft, das Ergebnis der Vorwoche ist montags weg. [beobachtet] | Reiter „Monat“, Sieger der Vorwoche anzeigen. |
| 29 | Abmelden | Die Seite bleibt etwa zwei Sekunden leer. [beobachtet, einmal] | Ladeanzeige. |
| 30 | Überall | Meldungen am oberen Rand verdecken kurz Logo und Kopfzeile. [beobachtet] | Meldungen unter der Kopfzeile oder über der Tab-Leiste zeigen. |
| 31 | Registrierung | „Bitte wähle Er oder Sie“ bleibt nach der Auswahl stehen. [beobachtet, einmal] | Fehler nach der Auswahl ausblenden. |

## Womit anfangen

1. **Heute:** heutiges Training, kompakte Quest-Karten, Streak-Hinweis, Rücksprung zu heute, Kalender (Nr. 1–4, 6, 8–10).
2. **Training:** Übungsansicht mit letzten Werten, Steigerung und Timer (Nr. 7, 11–14).
3. **Verlauf und Fortschritt:** Monatsgruppen, Diagramme, Bestleistungen, Konto (Nr. 5, 15, 19–24).

Bitte jeden Entwurf auch mit vollen Daten zeigen (über 100 Trainings, 14 Monate), nicht nur mit leerem Konto.

## Noch nicht getestet

Duo-Training, eigene Pläne, Export/Import, Withings und ein echtes Handy.
