# Iron Arc – Fitnesstracker im Anime-RPG-Stil

„Iron Arc“ ist ein Arbeitstitel (von Claude gewählt, vom Nutzer noch nicht bestätigt).

## Ziel
Eigene Webseite im Stil von [Life Reset](https://www.lifereset.com/): Gym-Ergebnisse eintragen und tägliche
Gewohnheiten abhaken („Kreatin genommen“, „3 Liter Wasser getrunken“). Erst mal **nur eine Webseite**, keine native App.

## Vom Nutzer festgelegt
- Optisch eng an Life Reset halten, die Seite soll auch so gebrandet wirken.
- Gym-Ergebnisse und tägliche Gewohnheiten sind der Kern.
- Arbeitsweise: Sonnet 5.6 setzt um, Opus 5.6 prüft (Funktion, Aussehen, alles durchtesten), ein neuer Sonnet 5.6
  setzt das Feedback um. Recherche/Nachschlagen macht Haiku.
- Technik: **Python, uv und Docker**.
- Version 2: wöchentliche Quest „Mobility Training“, Login für mehrere Nutzer, Bestenliste.
- Kommunikation und Oberfläche auf Deutsch.

## Annahmen (von Claude, änderbar)
- Backend FastAPI + SQLite (`sqlite3` aus der Standardbibliothek, kein ORM). Oberfläche HTML/CSS/JS ohne Framework,
  Build oder npm, ausgeliefert von derselben App.
- Daten liegen in SQLite in einem Docker-Volume und überstehen Neustart und Neubau. Export/Import als JSON dient als Backup.
- Der Port bleibt an `127.0.0.1` gebunden. Zugriff von anderen Geräten erst, wenn der Nutzer es will, und dann nur mit
  HTTPS und eingeschränkter Registrierung (z. B. Einladungscode).
- Stil ja, fremde Inhalte nein: kein Logo, Name, Text oder Bild von Life Reset kopieren. Illustrationen sind eigene SVG/CSS.

## Umfang Version 1
1. **Heute**: Tagesansicht mit Vor/Zurück (keine Zukunft), Streak, Level, Quest-Karten, Filter Offen/Erledigt.
   - Ja/Nein-Quest (Kreatin, 5 g) und Mengen-Quest (Wasser, Ziel 3 l, Schritte +0,25 l / +0,5 l, auch wieder abziehbar).
   - Eigene Quests anlegen, bearbeiten, löschen. Löschen entfernt sie ab heute, vergangene Tage bleiben erhalten.
2. **Training**: Workout mit Übungen und Sätzen (Gewicht frei eintippbar, auch 61,25 kg mit Komma; Wiederholungen).
   - Vorlagen Push/Pull/Legs, eigene Vorlagen speichern und löschen, eigene Übungsnamen.
   - Beim Eintragen die letzten Werte der Übung zeigen. Laufendes Workout übersteht einen Reload.
   - Verlauf: ansehen, bearbeiten, löschen. Neue Bestleistung hervorheben.
3. **Fortschritt**: Level, XP, Werte, Gewichtsverlauf je Übung als Diagramm, Bestleistungen, Export/Import.

## Umfang Version 2
1. **Wochen-Quests**: Quests gelten täglich oder wöchentlich (Montag bis Sonntag). Wöchentliche sind immer Abhak-Quests
   mit Ziel „n-mal pro Woche“ (1–7, höchstens ein Haken pro Tag). Vorgabe für alle: „Mobility Training“, 1× pro Woche.
   Auf „Heute“ stehen sie in einem eigenen Abschnitt mit Wochenfortschritt. Wird das Ziel geändert, gilt es für die ganze
   laufende Woche, gesetzte Haken zählen weiter, frühere Wochen bleiben unverändert.
2. **Konten**: Registrieren und Anmelden mit Nutzername und Passwort, Abmelden. Keine E-Mail, daher Passwort-Reset nur
   per Befehl im Container. Jeder sieht und ändert nur eigene Daten. Neue Konten bekommen Kreatin, Wasser, Omega 3,
   Vitamin D3, Vitamin B12 (täglich, ohne vorgegebene Dosis) und Mobility.
   Daten aus Version 1 gehören dem **ersten** Konto, das sich registriert.
3. **Bestenliste**: eigener Tab, „Diese Woche“ und „Gesamt“ nach XP, eigener Platz hervorgehoben. Andere sehen nur
   Nutzername, Level, XP und aktuelle Streak, nie Trainings oder Quests. Gleiche XP = gleicher Platz.

Bewusst nicht dabei: Freunde/Gruppen, Ligen, Saisons, Profilbilder, Rollen/Admin, Schutz gegen Schummeln.

Nicht geplant: KI-Kalorien, App-Blocker, Meditation, Buchzusammenfassungen, Hard Mode.

## Spielregeln
- XP wird immer aus den Einträgen **berechnet**, nie gespeichert. So gibt es keine doppelten XP durch An- und Abhaken.
- Erledigte Quest: 20 XP. Workout: 50 XP + 5 XP je Satz mit Wiederholungen > 0, höchstens 200 XP pro Tag aus Training.
- Wochen-Quest: 50 XP, sobald das Wochenziel erreicht ist, einmal pro Woche und auf den Tag gebucht, an dem es erreicht wurde.
  Sie zählt als eine erledigte Quest (Disziplin), ist aber für die Tages-Streak egal.
- Von Level n zu n+1 braucht es 100 × n XP, Start bei Level 1.
- Werte: Stärke = Anzahl Sätze, Disziplin = erledigte Quests, Konstanz = längste Streak.
- Ein Tag zählt für die Streak, wenn ein Workout gespeichert wurde oder alle Quests des Tages erledigt sind.
  Ein noch offener heutiger Tag bricht die Streak nicht.
- Bestleistung = höchstes Gewicht einer Übung bei mindestens 1 Wiederholung. Der allererste Eintrag zählt nicht als Rekord.

## Design
- Fast schwarzer, warmer Hintergrund (`#0b0a08`), Karten `#1a1713` mit feinem Rand, Text creme (`#f3ead9`),
  Akzent Orange (`#ff6a00`), Erfolg Grün, Rekorde Gold.
- Schriften: sehr breit und fett für Titel und Zahlen (Archivo, `wdth` 125, 800–900), schmal und fett in Großbuchstaben
  für Slogans (Anton), Mono in Großbuchstaben für kleine Labels.
- Anime-Stimmung: Glut/Funken, Stadtlichter, japanische Schriftzeichen als Deko, leicht gekippte Karten,
  segmentierter XP-Balken, Level-Plakette mit abgeschnittener Ecke.
- Mobile first (ab 360 px), untere Tab-Leiste; am Desktop sinnvoll genutzte Breite.
- Tastaturbedienbar, sichtbarer Fokus, ausreichender Kontrast, `prefers-reduced-motion` beachten.

## Technik
- Start: `docker compose up --build`, dann http://localhost:5173 (auch in `.claude/launch.json`).
- uv ist auf dem Rechner des Nutzers nicht installiert und läuft deshalb nur im Container. Abhängigkeiten stehen in
  `pyproject.toml` und `uv.lock`, nie `pip install`.
- Tests: `docker compose run --rm --no-deps web uv run pytest` (nutzen eine temporäre Datenbank, nie das Volume).
- Rechenlogik (XP, Streak, Rekorde, Import-Prüfung) steht in Python, getrennt von HTTP und SQL, und nur dort.
  Der Browser zeigt an, was die API liefert.
- „Heute“ bestimmt der Browser und schickt es als lokales Datum mit; der Container läuft in UTC.
- Fremde Container, Images und Volumes auf dem Rechner (z. B. `temptest-*`) nie stoppen oder löschen, kein `docker prune`.
- Passwörter nur als `hashlib.scrypt`-Hash mit Salt, Sitzungs-Token nur gehasht in der DB, Cookie `HttpOnly` + `SameSite`.
  Jede Abfrage filtert nach Nutzer; fremde IDs ergeben 404. Export/Import betrifft nur das eigene Konto.
- Auf der echten Instanz (Port 5173) nie ein Testkonto registrieren, es würde die Daten aus Version 1 übernehmen.
  Zum Testen immer eine eigene Instanz mit Wegwerf-Volume starten (Port 5174).
- Tage immer als lokales `YYYY-MM-DD`, nie über `toISOString()` (sonst falscher Tag kurz nach Mitternacht).
- Nutzereingaben und Importe nie ungefiltert als HTML einsetzen. Import prüfen, bevor er Daten ersetzt.
- So wenig Code wie möglich, keine Funktionen auf Vorrat.
- Commits und Pushes nur, wenn der Nutzer es verlangt.
