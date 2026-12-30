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
- Betrieb auf dem Raspberry Pi (`/opt/fitnesstracker`, neben Pi-hole auf Port 443, n8n, Home Assistant): ein eigener
  Tailscale-Container (Profil `tailscale`, Rechnername `iron-arc`) liefert HTTPS und lässt nur eigene Geräte zu, das ersetzt den
  Einladungscode. Der erlaubte Name steht als `IRON_ARC_HOST` in `.env` (nicht im Git).
- **Updates dürfen nie Daten verlieren** (vom Nutzer festgelegt). `update.sh` baut, sichert nach `backups/` und schaltet
  erst dann um; `db.init()` legt vor jeder Migration eine Kopie ins Volume. Neue Migration: `MIGRATION_n` anhängen,
  `VERSION` erhöhen, nie eine alte ändern oder Nutzerdaten löschen. Projektname in `compose.yaml` nie ändern, sonst
  startet die App mit einem leeren Volume.
- Stil ja, fremde Inhalte nein: kein Logo, Name, Text oder Bild von Life Reset kopieren. Illustrationen sind eigene SVG/CSS.

## Umfang Version 1
1. **Heute**: Tagesansicht mit Vor/Zurück (keine Zukunft), Streak, Level, Quest-Karten (Aufbau seit Version 11).
   - Ja/Nein-Quest (Kreatin, 5 g) und Mengen-Quest (Wasser, Ziel 3 l, Schritte +0,25 l / +0,5 l, auch wieder abziehbar).
   - Eigene Quests anlegen, bearbeiten, löschen. Löschen entfernt sie ab heute, vergangene Tage bleiben erhalten.
2. **Training**: Workout mit Übungen und Sätzen (Gewicht frei eintippbar, auch 61,25 kg mit Komma; Wiederholungen).
   - Vorlagen Push/Pull/Legs, eigene Vorlagen speichern und löschen, eigene Übungsnamen.
   - Beim Eintragen die letzten Werte der Übung zeigen. Laufendes Workout übersteht einen Reload.
   - Verlauf: ansehen, bearbeiten, löschen. Neue Bestleistung hervorheben.
3. **Fortschritt**: Level, XP, Werte, Gewichtsverlauf je Übung als Diagramm, Bestleistungen, Export/Import.

## Umfang Version 2
1. **Wochen-Quests**: Quests gelten täglich oder wöchentlich (Montag bis Sonntag). Wöchentliche sind immer Abhak-Quests
   mit Ziel „n-mal pro Woche“ (1–7, höchstens ein Haken pro Tag). Vorgabe für alle: „Mobility Training“ und
   „Meditieren“, je 1× pro Woche.
   Auf „Heute“ stehen sie in einem eigenen Abschnitt mit Wochenfortschritt. Wird das Ziel geändert, gilt es für die ganze
   laufende Woche, gesetzte Haken zählen weiter, frühere Wochen bleiben unverändert.
2. **Konten**: Registrieren und Anmelden mit Nutzername und Passwort, Abmelden. Keine E-Mail, daher Passwort-Reset nur
   per Befehl im Container. Jeder sieht und ändert nur eigene Daten. Neue Konten bekommen Kreatin, Wasser, Omega 3,
   Vitamin D3, Vitamin B12 (täglich, ohne vorgegebene Dosis) sowie Mobility und Meditieren (wöchentlich).
   Später dazugekommen: Lesen (täglich, 20 XP) und Ausdauertraining (wöchentlich), bei „Er“ außerdem Tractus-Training (Version 8),
   Plattfuß-Training (wöchentlich, Version 10).
   Daten aus Version 1 gehören dem **ersten** Konto, das sich registriert.
3. **Bestenliste**: eigener Tab, „Diese Woche“ und „Gesamt“ nach XP, eigener Platz hervorgehoben. Andere sehen nur
   Nutzername, Level, XP und aktuelle Streak, nie Trainings oder Quests. Gleiche XP = gleicher Platz.

Bewusst nicht dabei: Freunde/Gruppen, Ligen, Saisons, Profilbilder, Rollen/Admin, Schutz gegen Schummeln.

## Umfang Version 3: Trainingspläne
Vom Nutzer festgelegt:
- Mehrere fertige Pläne, sowohl 3er-Split als auch Ganzkörper. Fertigen Plan nutzen **oder** eigenen erstellen.
- Zielpersonen: Mann (185 cm, 76 kg, Rückkehrer nach sehr langer Pause) und Frau (152 cm, 45 kg).
- Orte: Gym; Zuhause mit zwei Hanteln à 10 kg; Büro (nur Mann) mit genau diesen Übungen:
  Push: Bankdrücken, Butterfly, Schrägbank, Trizepsdrücken, Schulterdrücken, Seitheben.
  Pull: Rudern, Latzug, breites Rudern, Bizepscurls, manchmal Klimmzüge. Beine: Beinbeuger, Beinstrecker, Squats/Beinpresse.
- Dazu Übungen ohne Gewicht, z. B. für den Bauch.
- Duo-Workout: Mann und Frau trainieren zusammen.
- Größere Auswahl fertiger Pläne für alle (Ganzkörper, Push, Pull, Beine), Übungen vorgegeben, Gewichte stellt jeder
  selbst ein.
- Pläne für zuhause setzen vor allem auf das eigene Körpergewicht, dort gibt es nur zwei Hanteln à 10 kg.
- Zu **jeder** Übung ein Beispielbild im Anime-Stil, die anstehende Übung wird gezeigt, am besten animiert.
- Opus erstellt die Pläne, Sonnet baut sie ein, ein weiterer Opus prüft.

Annahmen (von Claude, änderbar):
- Erfahrung der Frau ist unbekannt, geplant wird wie für Einsteiger/Rückkehrer. Die Hanteln sind nicht verstellbar.
- Pläne und Übungskatalog stehen als Daten in `app/plans.json`, nicht im Code. Die Pläne speichern keine Körpermaße.
- Die Pläne für alle nutzen nur vorhandene Übungen aus dem Katalog.
- Ein Plan hat Trainingstage. Als nächster gilt der nach dem zuletzt gespeicherten
  (seit Version 12 über alle Orts-Varianten); was wann dran ist, sagt seit Version 9 der Wochenplan.
- Einstiegsphase (seit Version 12 über alle Orts-Varianten gezählt): Bei fertigen Plänen ist in den ersten 14 Tagen
  jede Übung einen Satz kürzer (mindestens 1). Sie beginnt mit dem ersten Training des Plans und nach 28 oder mehr Tagen
  Pause erneut. Eigene Pläne und sanfte Pläne (Mobility, Yoga, Faszienrolle, Füße, Balance, Haltung) haben keine Einstiegsphase.
- Eigener Plan: leer beginnen oder einen fertigen kopieren und anpassen. Vorlagen aus Version 1 bleiben.
- Geführtes Training: eine Übung nach der anderen mit Bild, Ziel (Sätze, Wiederholungen, Pause) und nächster Übung.
- Duo an **einem** Gerät: beide wechseln sich satzweise ab, jeder mit eigenen Gewichten und ggf. eigener Variante.
  Gespeichert wird in beide Konten, der Partner bestätigt dafür mit Name und Passwort. Als Gast wird nur das eigene gespeichert.
- Übungen auf Zeit (Plank) zählen Sekunden statt Wiederholungen, Übungen ohne Gewicht brauchen keine kg-Angabe.
- Übungsbilder sind eigene SVG-Zeichnungen (Mann und Frau), Start- und Endposition, bei `prefers-reduced-motion` ohne Bewegung.
- Eigene Übungen ohne Katalogeintrag bekommen ein neutrales Bild oder eines, das man aus dem Katalog auswählt.
- Die Pläne sind allgemeine Vorschläge, keine medizinische Beratung; ein kurzer Hinweis steht in der App.

## Umfang Version 4
Vom Nutzer festgelegt:
- Supplement „Eisen“ für die Frau. Neue Wochen-Quest „Ausdauertraining“, 2× pro Woche.
- Supplements bringen nur noch 5 XP.
- Eigenes Körpergewicht eintragen und den Verlauf über längere Zeit als Kurve sehen.
- Fünf neue Übungen ohne Gewicht mit Bild: Kniebeuge, Tischrudern, Pike-Liegestütze, enge Liegestütze, Rückenstrecken.

Annahmen (von Claude, änderbar):
- „Er“ oder „Sie“ setzt die Figur in den Übungen und im großen Bild (seit Version 7 Pflicht und fest). Nur wer sich mit
  „Sie“ registriert, bekommt Eisen als tägliche Quest dazu. Ausdauertraining bekommen alle, auch bestehende Konten.
- Supplement ist ein Merkmal der Quest (Kreatin, Omega 3, D3, B12, Eisen), bei eigenen Quests im Formular wählbar.
  XP werden berechnet, deshalb gelten die 5 XP auch rückwirkend.
- Körpergewicht: ein Wert pro Tag, auch nachträglich, im Tab Fortschritt. Es ist privat (nie in der Bestenliste),
  bringt keine XP und wird nicht bewertet (kein BMI, kein Zielgewicht). Es ist Teil von Export und Import.

## Umfang Version 5: Withings
Vom Nutzer festgelegt:
- Die Messungen der Withings Body Scan beider Personen kommen automatisch in die App. Eintragen von Hand bleibt möglich.

Annahmen (von Claude, änderbar):
- Körpergewicht und seit Version 7 die Schritte. Körperfett, Muskelmasse usw. liefert die API auch, das ist nicht eingebaut.
- Jeder verbindet unter Fortschritt sein eigenes Withings-Konto (OAuth). Eins kann nur an einem Iron-Arc-Konto hängen.
- Der Server fragt alle 15 Minuten nach. Kein Webhook, denn die App ist nicht öffentlich erreichbar.
- Pro Tag zählt die erste Messung. Ein vorhandener Wert wird nie überschrieben, Handeinträge haben damit Vorrang.
- Messungen, die Withings keiner Person sicher zuordnet, werden ausgelassen.
- Zugangsdaten stehen als `WITHINGS_CLIENT_ID` und `WITHINGS_CLIENT_SECRET` in `.env` (nie im Git oder im Chat). Fehlen
  sie, zeigt die App nichts davon. Tokens stehen nur in der DB, nie in API, Export oder Log.
- Rücksprungadresse ist die Startseite der App. Das Sitzungs-Cookie (`SameSite=strict`) kommt beim Rücksprung nicht mit,
  deshalb löst erst die geladene Seite den Code ein.
- Tests sprechen nie mit dem echten Withings.

## Umfang Version 6: großer Übungskatalog
Vom Nutzer festgelegt:
- Sehr große Auswahl: Übungen aus dem Gym, Calisthenics und viele Mobility-Übungen (Hüfte, Rücken, Brustwirbelsäule …),
  aus denen man sich ein Mobility-Workout bauen kann. Jede mit animiertem Bild für Mann und Frau.
- Fertige Mobility-Pläne.

Annahmen (von Claude, änderbar):
- Bereiche (`group`): push, pull, legs, core, full, mobility, yoga, roller (Faszienrolle), feet (Füße), balance (Balance), posture (Haltung). „Calisthenics“ ist das Feld `calisthenics`.
- `assisted`: Maschinen mit Unterstützungsgewicht (mehr ist leichter). Sie zählen für XP und „Letztes Mal“, aber nicht für
  Rekorde, Bestleistungen und Diagramm.
- `places`: `home` nur, wenn zwei 10-kg-Hanteln, Matte, Stuhl, Wand oder Alltagsdinge (Springseil, Besenstiel, Ball) reichen, `office` nur ohne Gerät.
- Ausdauergeräte (Laufband, Rad …) fehlen, weil Sätze und Wiederholungen dafür nicht passen.
- Mobility-Pläne: 9 Stück, überall ohne Geräte machbar (Matte, Stuhl, Wand, Türrahmen), ohne Einstiegsphase.
  Ein Mobility-Tag wird nie von selbst zum aktiven Plan.
- Die Wochen-Quest „Mobility Training“ lässt sich von Hand abhaken, seit Version 10 auch durch ein Training aus der Auswahl.
- Zeichnungen: `figure-kit.js` (Maße, Geräte, Haltungen), `poses-*.js` (je Übung eine Haltung als Funktion von u, gilt für Mann
  und Frau), `figures.js` (zeichnet und bewegt). Neue Übung = Pose in einer `poses-*.js` und Eintrag in `plans.json`, der Test
  prüft, dass beides zusammenpasst.

Nicht geplant: KI-Kalorien, App-Blocker, angeleitete Meditationen (nur die Abhak-Quest), Buchzusammenfassungen, Hard Mode.

## Umfang Version 7: Schritte, Yoga, Füße, Faszienrolle
Vom Nutzer festgelegt:
- Die Schritte werden aus Withings ausgelesen. Tägliche Aufgabe: 10.000 Schritte, 20 XP.
- Übungen gegen Plattfuß (auch mit Alltagsdingen wie einem Handtuch) und mit der Faszienrolle.
- Wöchentliche Aufgabe Yoga mit einem Plan mit vielen Übungen.
- Neue Übungen: aus mehreren Quellen recherchiert, hochwertig, für Anfänger und Fortgeschrittene.
- Er/Sie wird beim Registrieren einmal festgelegt und ändert sich danach nicht.
- Bei Mobility und Yoga gibt es keine Bewertung.

Annahmen (von Claude, änderbar):
- „Schritte“ ist eine Mengen-Quest (+1.000 / +5.000, auch von Hand). Yoga zählt 1× pro Woche (Abhaken siehe Version 10).
  Bestehende Konten bekommen beide, Schritte spätestens ab dem Tag des Updates auf Version 10 (frühere Streaks bleiben).
- Withings füllt jede Mengen-Quest mit der Einheit „Schritte“, für die letzten 7 Tage, ohne einen höheren Wert zu
  verkleinern. Dafür braucht es das Recht `user.activity`, bestehende Verbindungen müssen einmal neu verbunden werden.
  Die Waage zählt keine Schritte: nötig sind eine Withings-Uhr oder die in der Withings-App verknüpfte Schrittzählung
  des Handys.
- Konten aus der Zeit davor wählen Er/Sie einmal neu (der alte Wert ließ sich versehentlich umschalten). Ändern lässt es
  sich nicht mehr, auch nicht per Import. Im Duo ist die eigene Figur die des Kontos, der Partner die andere.
- „Keine Bewertung“ heißt: Übungen aus Mobility, Yoga, Faszienrolle, Füße, Balance und Haltung zählen nicht für Rekorde, Bestleistungen und
  Diagramm. XP, Sätze, Streak und „Letztes Mal“ bleiben.
- Backups vor Version 5 bekommen beim Import Yoga und Schritte dazu.

## Umfang Version 8: Tractus-Training
Vom Nutzer festgelegt:
- Eine wöchentliche Aufgabe für ihn gegen Schmerzen am Tractus iliotibialis beim Joggen, z. B. mit der Faszienrolle.

Annahmen (von Claude, änderbar):
- Nur Konten mit „Er“, 1× pro Woche, löschbar.
- Dazu ein Plan gleichen Namens (seit Version 10 drei Trainingstage). Schwerpunkt ist die Kräftigung der seitlichen Hüfte, weil Quellen das am besten belegen;
  Rollen und Dehnen sind umstritten.
- Plantyp Faszienrolle, daher ohne Einstiegsphase.
- Backups vor Version 6 bekommen die Quest beim Import dazu.

## Umfang Version 9: Wochenplan und Level-up
Vom Nutzer festgelegt:
- Level-up-Animation.
- Trainingsseite: oben ein Wochenkalender, in den man Trainingspläne einträgt, darunter „Training planen“ (eigene Pläne).
  „Training starten“ öffnet nach Tag und Uhrzeit das richtige Training mit den Übungen. Ein Plan gilt länger,
  seine Trainings werden auf die Woche verteilt.

Annahmen (von Claude, änderbar):
- Der Wochenplan wiederholt sich jede Woche (höchstens 28 Termine, Uhrzeit freiwillig). Ein Termin hat einen festen
  Trainingstag oder läuft „im Wechsel“.
- Erledigt ist ein Termin durch ein Training desselben Plans (und bei festem Tag desselben Tags), jedes Training deckt
  höchstens einen. Zuerst zählt dasselbe Datum, sonst der nächste offene Termin derselben Woche (Vorziehen und
  Nachholen, bei Gleichstand der frühere), angezeigt mit „am Mo“. Verpasste Termine werden nur gedimmt.
- „Woche planen“: stehen schon andere normale Pläne in der Woche, wählt man „Dazu eintragen“ (Vorgabe, aktiver Plan
  bleibt) oder „Bisherige ersetzen“. Sonst wird der Plan der aktive. Sanfte Pläne kommen nur dazu. Ohne geänderte
  Wochentage bleiben die Termine, wie sie sind.
- Die Woche ist seit Version 12 eine eigene Unterseite; am Desktop (ab 1100 px) ein Kalender mit 7 Spalten, darunter
  eine Liste.
- Vorlagen stehen zugeklappt unter „Freies Training“, das leere Training seit Version 12 unter „Lieber etwas anderes?“.
- Der Wochenplan ist in Export und Import. Ältere Backups behalten die Termine auf fertige Pläne.
- Level-up: je Konto und Browser zählt das höchste gesehene Level, Ab- und Anhaken wiederholt nichts.

## Umfang Version 10: Fitnessprofil und Trainingsauswahl
Vom Nutzer festgelegt:
- Netzdiagramm (Fünfeck) wie in einer Fitness-App: Körper, Cardio, Ausdauer, Beweglichkeit, Kraft, oben der Durchschnitt.
  Immer Startwert und aktueller Stand. Die Startwerte kommen aus einem kleinen Quiz zur Selbsteinschätzung.
- Tractus-Training, Yoga und Mobility Training auf „Heute“ antippen, ein fertiges Training wählen und gleich starten.
- 10.000 Schritte am Tag als Ziel, sofort sichtbar.
- Dasselbe wie bei Yoga und Co. für das Plattfuß-Training: Quest antippen, Training wählen, starten, abgehakt.

Annahmen (von Claude, änderbar):
- 10 Fragen, je 2 pro Wert mit 0–4 Punkten: Start = 10 + Summe × 10. Neu machen ersetzt den Start, der Fortschritt zählt
  ab dann neu.
- Aktueller Wert = Start + (100 − Start) × (1 − e^(−Punkte/100)), nur aus Einträgen ab dem Startdatum, nie unter dem Start.
  Punkte je Tag höchstens 1: Kraft aus Sätzen (15 = voll), Beweglichkeit aus sanften Sätzen (8 = voll) oder
  Yoga-/Mobility-/Dehn-Quest, Ausdauer aus Ausdauer-Quest, Cardio aus Schritten (0,4) und Ausdauer-Quest (0,6), Körper
  aus Kraft (0,5), Schritten (0,25) und Wasserziel (0,25). Quests werden am Namen erkannt.
- Eine Spielwertung, keine medizinische Messung. Privat, in Export (Version 9) und Import; ältere Backups lassen das
  Profil stehen.
- Die Auswahl gibt es bei Wochen-Quests mit „yoga“, „mobil“/„dehn“/„stretch“ „tractus“/„läuferknie“, „plattfuß“/„fußgewölbe“/„fußtraining“ (auch mit „ss“), „balance“/„gleichgewicht“
  oder „haltung“ (allein oder als Kopf-, Körper-, Sitzhaltung)/„nackentraining“ oder „hohlkreuz“/„beckenkipp“ im Namen. Das
  Training startet für heute; Speichern hakt die Quest für das Datum des Trainings ab. Von Hand geht weiterhin.
- „Plattfuß-Training“ bekommen alle Konten, 1× pro Woche, löschbar. Backups vor Version 9 bekommen sie beim Import dazu.
- Konten, deren Schritte-Quest erst später begonnen hätte, bekommen sie ab dem Tag des Updates.

## Umfang Version 11: „Heute“ neu
Vom Nutzer festgelegt:
- „Heute“ nach den vom Nutzer freigegebenen Mockups neu umsetzen (Trainingskarte oben, Streak-Karte, Umschalter
  Heute | Woche, Kalender, neues Quest-Formular).

Annahmen (von Claude, änderbar):
- Reihenfolge am Handy: Tageskopf, Trainingskarte, Quiz-Karte (nur auf dem heutigen Tag), Streak, Level, Umschalter, Quests. Erledigte Karten bleiben
  grün an ihrem Platz. Ab 1100 px stehen Tages- und Wochen-Quests nebeneinander, ab 900 px links die Trainingskarte.
- Tab „Heute“ und Logo springen immer zu heute. Vergangene Tage sind golden markiert und bieten „Nachtragen“.
- Tipps ändern sofort die Karte und werden der Reihe nach gebucht; XP, Level und Streak kommen kurz danach vom Server.
- Ab zwei täglichen Supplements eine gemeinsame Karte. Schritte aus Withings zeigen −/+ erst nach „±“.
- Kalender: Tage mit Training und Tage mit allen Tages-Quests (`GET /api/month`).
- Quest-Bild wählbar (`art`: Wasser, Supplement, Lesen, Meditieren, Schritte), sonst passend zum Namen, Unbekanntes als
  Stern. In Export und Import ab Version 10.

## Umfang Version 12: Training schnell starten
Vom Nutzer festgelegt:
- Reiter „Training“ nach den freigegebenen Mockups neu: die heutige Einheit mit wenigen Klicks starten.

Annahmen (von Claude, änderbar):
- Oben die Wochenzeile, darunter die heutige Einheit mit Übungsliste und Startleiste („Starten“, „Zu zweit“). Ein Tipp auf
  eine Übung startet dort. Verlauf und Woche sind Unterseiten, „Freies Training“ bleibt zugeklappt. Am Desktop (ab 1100 px)
  drei Spalten ohne die Figur-Spalte.
- Ohne Plan wird „Ganzkörper Gym“ (Er/Sie) vorgeschlagen.
- Varianten je Ort: fertige Pläne mit gleichem Typ, gleicher Zielperson und gleichen Trainingstagen an Gym, Zuhause, Büro,
  nur wenn je Ort eindeutig. Gym/Zuhause/Büro tauscht die Einheit, nicht den Wochenplan. Ein Training deckt auch den Termin
  einer Variante.
- Vorschläge (`tips` in `/api/plans`) aus den letzten Sätzen, genaue Regeln seit Version 13 dort. Mehr Gewicht heißt 2,5 kg
  ab 20 kg, sonst 1 kg, zuhause oder ohne Gewicht der Rat zur schwereren Ausführung. Keine Steigerung bei sanften Übungen,
  unterstützten Maschinen und Übungen auf Zeit.
  Vorschläge nehmen zuerst Trainings derselben Art (Plan mit Ort Zuhause oder nicht). Gibt es zuhause noch keins dieser
  Übung und lag mehr als 10 kg auf, wird auf 10 kg gekappt und nicht gesteigert.
- Im laufenden Training gilt ein Satz als erledigt, sobald Wiederholungen eingetragen sind. Der Haken übernimmt den grauen
  Vorschlag, beim Speichern wird ein leeres Gewicht eines erledigten Satzes ebenfalls damit gefüllt. Haken oder Eintragen
  startet die Pause.
- „Beenden“ zeigt erst den Abschluss (Name, Datum, leere Übungen, Core anhängen, Speichern).

## Umfang Version 13: einheitlicher Stil, Fortschritt neu
Vom Nutzer festgelegt:
- Einheitlichkeit ist sehr wichtig, der vorhandene Stil von „Heute“ und „Training“ bleibt. Die Punkte aus
  `docs/ui-probleme.md` so umsetzen, wie in den Mockups gezeigt und beschrieben, nicht nur die Fehler.
- Die Figur links ist am Desktop auf allen Seiten gleich groß und sitzt gleich hoch (`--hero` in `style.css`).

Annahmen (von Claude, änderbar):
- Farben: Orange = jetzt dran, antippen, das bist du. Grün = erledigt, Tag zählt. Creme = ausgewählt und Tastaturfokus.
  Gold = nur Rekord und Platz 1. Rot = löschen, verwerfen, Fehler. Schilder haben nur einen Rand.
- Seitentitel immer breit und in Großbuchstaben, Anton nur auf Bildern, Listennamen normal und fett.
- Bestleistung ist auch gleiches Gewicht mit mehr Wiederholungen. Beim Abhaken eines neuen Rekords gibt es einen kurzen
  Goldmoment über dem Übungsbild. Beim Bearbeiten werden nur wirklich neue Rekorde gemeldet.
- Vorschläge im Training gehen vom Arbeitsgewicht aus (höchstes, mit dem ein Satz das untere Ziel erreicht, sonst das höchste),
  je Zielbereich getrennt. Gescheiterte schwerere Sätze und Aufwärmsätze davor fallen weg, leichtere danach bleiben. Mehr
  Gewicht gibt es erst, wenn alle geplanten Sätze am oberen Ziel sind, vorher „1 Wiederholung mehr“ oder „alle Sätze
  schaffen“, nach 28 Tagen Pause nie. Ein eingetipptes Gewicht gilt für die nächsten Sätze nur, wenn es mindestens 75 % des
  Vorschlags ist oder zweimal hintereinander eingetragen wurde.
- Übungen auf Zeit haben eine Stoppuhr für den ersten offenen Satz, sie übersteht einen Reload.
- „Heute“: Die Regel für die Streak bleibt, die Karte nennt, was fehlt. Der Zähler zählt Karten, die Supplements sind eine.
  Wochen-Quests zeigen, an welchem Tag sie geschafft wurden.
- „Training“ zeigt nach dem Speichern „Heute erledigt“ und getrennt davon das nächste Training.
- Fortschritt hat die Bereiche Überblick, Körper und Übungen (am Desktop drei Spalten), dazu genau drei Meilensteine: 100 Trainings,
  1 Jahr dabei, Level 40. Das Fitnessprofil zeigt den Verlauf je Monat und sinkt weiterhin nie.
- Konto-Symbol in der Kopfzeile: Figur, Withings, Export/Import, Hilfe, Abmelden (`account.js`).
- Verlauf nach Monaten, Pausen ab 28 Tagen sind sichtbar. Bestenliste mit „Letzte Woche“, kein Monats-Tab.
- Pläne: oben der eigene oder ein passender Plan, Filter auf Person und Ort vorbelegt und eingeklappt.

## Umfang Version 14: Ton und Seiten
Vom Nutzer festgelegt:
- Ton, wenn die Haltezeit einer Übung abgelaufen ist (vor allem Mobility und Yoga).
- Übungen auf Zeit „je Seite“: jede Seite ist ein eigener Satz mit eigener Zeit und Pause (2 × je Seite = 4 Sätze).

Annahmen (von Claude, änderbar):
- Ton am oberen Zielwert. Sanfte Übungen tragen die Zeit dann selbst ein, Plank und Co. läuft weiter. Ein kurzer Ton
  auch am Ende der Pause, nur bei Übungen auf Zeit.
- Übungen mit Wiederholungen bleiben „je Seite“ in einem Satz. Gespeichert werden einfach die Sätze.
- Web-Grenzen: Der Ton braucht den Tipp auf „▶ Start“ und ein entsperrtes Handy (die App hält den Bildschirm an). Damit er
  trotz Stummschalter kommt, kann laufende Musik anhalten.

## Umfang Version 15: Balance und Haltung
Vom Nutzer festgelegt:
- Recherche zu Balance und vorgeschobenem Kopf bzw. schlechter Haltung aus seriösen Quellen, je eine wöchentliche
  Aufgabe mit Übungen.

Annahmen (von Claude, änderbar):
- „Balance-Training“ und „Haltungs-Training“ bekommen alle Konten, 1× pro Woche, löschbar. Auswahl wie beim
  Plattfuß-Training, erkannt am Namen.
- Die Bereiche `balance` und `posture` sind sanft (keine Rekorde, keine Einstiegsphase). 20 neue Übungen, 6 Pläne.
- Studien nutzten meist 2–3 Trainings pro Woche, das steht im Hinweistext. Der Kopfwinkel aus einem Foto ist keine
  Diagnose, die App misst nichts.
- Backups vor Version 11 bekommen beide Quests beim Import dazu.

## Umfang Version 16: Hohlkreuz
Vom Nutzer festgelegt:
- Eine wöchentliche Aufgabe, die das Hohlkreuz etwas wegtrainiert.

Annahmen (von Claude, änderbar):
- „Hohlkreuz-Training“ bekommen alle Konten, 1× pro Woche, löschbar. Auswahl am Namen erkannt.
- Eigener sanfter Plantyp `lordosis` mit 3 Plänen, damit Auswahl und Hinweistext getrennt von der Haltung sind. Die 3 neuen
  Übungen stehen im Bereich `posture`, einen Übungsbereich `lordosis` gibt es nicht. Kräftigung von Bauch und Po kommt aus
  dem vorhandenen Katalog.
- Der Hinweistext sagt offen: Ein leichtes Hohlkreuz ist normal, die Studienlage ist gemischt, Bauchfett verschwindet dadurch nicht.
- Backups vor Version 12 bekommen die Quest beim Import dazu.
- Später vom Nutzer dazu: „Protein-Shake“ als tägliches Supplement (5 XP) für alle Konten, bei bestehenden erst ab dem Tag
  des Updates. Wer schon eine Quest mit „Protein“ im Namen hat, bekommt keine zweite; Backups vor Version 13 ebenso.

## Spielregeln
- XP wird immer aus den Einträgen **berechnet**, nie gespeichert. So gibt es keine doppelten XP durch An- und Abhaken.
- Erledigte Quest: 20 XP, Supplements (Kreatin, Omega 3, D3, B12, Protein-Shake, Eisen) nur 5 XP. Workout: 50 XP + 5 XP je Satz mit Wiederholungen > 0, höchstens 200 XP pro Tag aus Training.
- Wochen-Quest: 50 XP, sobald das Wochenziel erreicht ist, einmal pro Woche und auf den Tag gebucht, an dem es erreicht wurde.
  Sie zählt als eine erledigte Quest (Disziplin), ist aber für die Tages-Streak egal.
- Von Level n zu n+1 braucht es 100 × n XP, Start bei Level 1.
- Werte: Stärke = Anzahl Sätze, Disziplin = erledigte Quests, Konstanz = längste Streak.
- Ein Tag zählt für die Streak, wenn ein Workout gespeichert wurde oder alle Quests des Tages erledigt sind.
  Ein noch offener heutiger Tag bricht die Streak nicht.
- Bestleistung = höchstes Gewicht einer Übung, bei gleichem Gewicht die meisten Wiederholungen. Der allererste Eintrag zählt nicht als Rekord.
  Unterstützte Maschinen und sanfte Übungen (Mobility, Yoga, Faszienrolle, Füße, Balance, Haltung) haben keine Bestleistungen.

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
