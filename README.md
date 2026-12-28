<div align="center">

<img src="app/static/logo.svg" width="88" alt="Iron-Arc-Logo: Bogen mit Hantel und Blitz">

# IRON ARC

**Mach dein Training zum Game.**

Gym-Tracker und Gewohnheiten im Anime-RPG-Stil. Selbst gehostet, deine Daten bleiben bei dir.

![Python 3.13](https://img.shields.io/badge/Python-3.13-ff6a00?style=flat-square&labelColor=1a1713)
![FastAPI](https://img.shields.io/badge/FastAPI-SQLite-ff6a00?style=flat-square&labelColor=1a1713)
![Docker](https://img.shields.io/badge/Docker-Compose-ff6a00?style=flat-square&labelColor=1a1713)
![Frontend](https://img.shields.io/badge/Frontend-ohne_Framework-ff6a00?style=flat-square&labelColor=1a1713)

[Schnellstart](#schnellstart) · [Funktionen](#funktionen) · [Spielregeln](#spielregeln) · [Daten sichern](#daten-sichern) · [Entwicklung](#entwicklung)

<img src="docs/desktop.webp" alt="Tagesansicht am Desktop: Level 9, XP-Balken und die offenen Quests Wasser, Vitamin B12 und Lesen">

</div>

## Schnellstart

Du brauchst nur [Docker](https://docs.docker.com/get-started/get-docker/) mit Docker Compose.

```bash
git clone https://github.com/YannicSchmudlach/fitnesstracker.git
cd fitnesstracker
docker compose up --build -d
```

Dann <http://localhost:5173> öffnen und ein Konto anlegen. Fertig.

| Was | Befehl |
|---|---|
| Neue Version einspielen | `git pull`, dann `docker compose up --build -d` |
| Protokoll ansehen | `docker compose logs -f` |
| Stoppen | `docker compose down` |

> [!WARNING]
> `docker compose down -v` löscht auch das Volume und damit **alle Konten und Einträge**.

## Einblicke

| Heute | Geführtes Training | Körpergewicht | Bestenliste |
|:---:|:---:|:---:|:---:|
| <img src="docs/heute.webp" width="200" alt="Tagesansicht auf dem Handy mit Streak, Level und Quest-Karten"> | <img src="docs/uebung.webp" width="200" alt="Geführtes Training: Bankdrücken als Anime-Zeichnung mit Ziel und Eingabefeldern"> | <img src="docs/gewicht.webp" width="200" alt="Verlauf des Körpergewichts über drei Monate als Kurve"> | <img src="docs/bestenliste.webp" width="200" alt="Bestenliste mit drei Spielern nach XP"> |

<sub>Alle Namen und Werte auf den Bildern sind erfunden.</sub>

## Funktionen

### 🔥 Quests
- **Täglich:** Wasser in Litern, 10.000 Schritte, Kreatin, Omega 3, Vitamin D3, Vitamin B12 und Lesen sind schon angelegt.
  Eisen kommt dazu, wenn du beim Registrieren „Sie“ wählst. Er oder Sie legst du dort einmal fest, es bestimmt deine Figur.
- **Wöchentlich:** Mobility Training, Yoga, Plattfuß-Training, Ausdauertraining (2×) und Meditieren.
  Bei „Er“ kommt Tractus-Training dazu.
- **Gleich loslegen:** Auf „Heute“ Yoga, Mobility, Tractus- oder Plattfuß-Training antippen und ein fertiges Training wählen.
  Speicherst du es, ist die Quest abgehakt.
- Eigene Quests anlegen, bearbeiten und löschen, zum Abhaken oder mit Menge.

### 🏋️ Training
- **Heute loslegen:** Die Karte oben startet das Training, das heute und zu dieser Zeit dran ist, auf Wunsch im Gym,
  zuhause oder im Büro. Beim Training füllt ein Haken den Vorschlag ein und startet die Pause.
- **Deine Woche:** Trainings auf Wochentage legen, mit Uhrzeit, wenn du willst. Erledigte Termine werden grün, auch vorgezogen oder nachgeholt in derselben Woche. „Im Wechsel“ nimmt immer den nächsten
  Trainingstag. Mehrere Pläne passen in eine Woche.
- **Freies Training:** ohne Plan, leer oder aus einer Vorlage (zugeklappt unten auf der Trainingsseite).
- **Fertige Pläne** für Gym, Zuhause und Büro: Ganzkörper, Push, Pull, Beine, Split, Core, Mobility, Yoga, Faszienrolle und Füße.
- **Großer Übungskatalog** (Gym, Calisthenics, Kettlebell, Mobility, Yoga, Faszienrolle, Übungen gegen Plattfuß), jede Übung
  mit eigener animierter Zeichnung, Anleitung und typischem Fehler.
- **Geführtes Training:** eine Übung nach der anderen, mit Ziel, Pause und deinen letzten Werten.
- **Duo-Workout:** zwei Personen, ein Gerät, satzweise abwechselnd. Gespeichert wird in beide Konten.
- Eigene Pläne bauen oder einen fertigen kopieren und anpassen.

### 📈 Fortschritt
- **Fitnessprofil:** 10 kurze Fragen ergeben deinen Startwert für Körper, Cardio, Ausdauer, Beweglichkeit und Kraft.
  Ein Fünfeck zeigt Start und heutigen Stand, deine Einträge lassen ihn wachsen. Eine Spielwertung, keine Messung.
- Level-up mit Animation, sobald du ein neues Level erreichst.
- Level, XP, Streak und Bestleistungen (keine bei Mobility, Yoga, Faszienrolle und Füßen).
- Gewichtsverlauf je Übung und dein Körpergewicht als Kurve, von einem Monat bis „Alles“.

### 🏆 Bestenliste
- Diese Woche und gesamt. Andere sehen nur Name, Level, XP und Streak,
  **nie** deine Trainings, Quests oder dein Körpergewicht.

## Spielregeln

| Aktion | XP |
|---|---:|
| Tages-Quest erledigt | 20 |
| Supplement genommen | 5 |
| Wochen-Quest geschafft | 50 |
| Workout gespeichert | 50 + 5 je Satz |

- Training bringt höchstens **200 XP pro Tag**.
- Von Level *n* zum nächsten brauchst du **100 × *n* XP**.
- Ein Tag zählt für die **Streak**, wenn du trainiert oder alle Tages-Quests erledigt hast.
- XP werden immer aus deinen Einträgen berechnet. Doppelt abhaken bringt also nichts.

## Withings

Optional: Die App holt Gewicht und Schritte alle 15 Minuten selbst von Withings.

- **Gewicht:** Pro Tag zählt die erste Messung, vorhandene Werte werden nie überschrieben.
- **Schritte:** füllen Mengen-Quests mit der Einheit „Schritte“, ein höherer Wert von Hand bleibt. Die Waage zählt keine
  Schritte: Dafür brauchst du eine Withings-Uhr oder du verknüpfst in der Withings-App die Schrittzählung deines Handys
  (Apple Health, Health Connect oder Samsung Health). Wer schon verbunden war, tippt einmal auf „Neu verbinden“.

1. Im [Withings-Entwicklerportal](https://developer.withings.com/dashboard/) eine App anlegen. Callback-URL ist die
   Adresse, unter der du Iron Arc aufrufst, mit `/` am Ende, z. B. `https://<rechnername>.<tailnet>.ts.net/`.
   Sie muss HTTPS und einen echten Namen haben (kein `localhost`, keine IP-Adresse).
2. Client-ID und Secret in `.env` eintragen:

   ```bash
   WITHINGS_CLIENT_ID=...
   WITHINGS_CLIENT_SECRET=...
   ```

3. `docker compose up --build -d`
4. Jede Person meldet sich in Iron Arc an und verbindet unter *Fortschritt* ihr eigenes Withings-Konto. Am selben
   Gerät vorher bei Withings abmelden.

> [!NOTE]
> Withings-Konten ab Mitte Oktober 2026 brauchen für diese Anbindung Withings+.

## Daten sichern

Alles liegt in einer SQLite-Datenbank im Docker-Volume und übersteht Neustarts und Updates.

- **Eigenes Konto:** unter *Fortschritt* als JSON exportieren und wieder importieren.
  Der Import ersetzt die Daten des Kontos.
- **Alle Konten:** die ganze Datenbank in den aktuellen Ordner kopieren:

```bash
docker compose exec web python -c "import sqlite3; sqlite3.connect('/data/ironarc.db').backup(sqlite3.connect('/tmp/backup.db'))"
docker compose cp web:/tmp/backup.db ./backup.db
```

**Passwort vergessen?** E-Mail-Adressen gibt es nicht, deshalb setzt du es im Container neu:

```bash
docker compose exec web python -m app.reset_password <name>
```

## Auf einem Raspberry Pi

Läuft auf einem 64-Bit-System mit Docker. Damit Handy und Tablet auch unterwegs drankommen, ohne den Router zu öffnen,
stellt [Tailscale](https://tailscale.com/) die App per HTTPS nur für deine eigenen Geräte bereit:

```bash
git clone https://github.com/YannicSchmudlach/fitnesstracker.git && cd fitnesstracker
echo "IRON_ARC_HOST=<rechnername>.<tailnet>.ts.net" > .env
docker compose up --build -d
sudo tailscale serve --bg 5173
```

`IRON_ARC_HOST` ist der Name, unter dem du die App aufrufst. Jeden anderen lehnt sie ab.

## Sicherheit

- Der Port hängt nur an `127.0.0.1`. Andere Geräte erreichen die App erst über einen HTTPS-Proxy wie Tailscale.
- Wer die Seite erreicht, kann sich registrieren. Stelle sie deshalb nicht offen ins Internet.
- Passwörter werden nur als scrypt-Hash gespeichert, Sitzungs-Token nur gehasht.
- Die Schriften lädt der Browser von Google Fonts. Ohne Internet nimmt er eine Systemschrift.

## Entwicklung

Python-Pakete verwaltet [uv](https://docs.astral.sh/uv/), und zwar im Container. Lokal muss nichts installiert sein.

```bash
docker compose run --rm --no-deps web uv run pytest
```

Die Tests nutzen eine temporäre Datenbank und fassen deine Daten nicht an. Nach Änderungen am Code baut
`docker compose up --build -d` die App neu.

```text
app/
├── main.py            HTTP-Schnittstelle (FastAPI)
├── logic.py           Spielregeln und Eingabeprüfung
├── db.py              SQLite und Migrationen
├── auth.py            Passwörter und Sitzungen
├── withings.py        Abgleich mit Withings
├── reset_password.py  Passwort neu setzen
├── plans.json         Übungen und Trainingspläne
└── static/            Oberfläche: HTML, CSS, JavaScript und SVG-Zeichnungen
tests/                 pytest
docs/                  Bilder für diese README
```

Entscheidungen und Regeln des Projekts stehen in [CLAUDE.md](CLAUDE.md).

## Hinweise

Die Trainingspläne sind allgemeine Vorschläge und keine medizinische Beratung. Bei Schmerzen, Vorerkrankungen oder
Fragen zu Supplements hilft eine Ärztin oder ein Arzt.
