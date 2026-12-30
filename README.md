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

<img src="docs/desktop.webp" alt="Tagesansicht am Desktop: links das heutige Training, daneben Tages- und Wochen-Quests, Streak und Level">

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
| Neue Version einspielen | `sh update.sh`, siehe [Updates](#updates-ohne-datenverlust) |
| Protokoll ansehen | `docker compose logs -f` |
| Stoppen | `docker compose down` |

> [!WARNING]
> `docker compose down -v` löscht auch das Volume und damit **alle Konten und Einträge**.

## Einblicke

| Heute | Training | Geführtes Training |
|:---:|:---:|:---:|
| <img src="docs/heute.webp" width="240" alt="Tagesansicht auf dem Handy mit heutigem Training, Streak, Level und Quests"> | <img src="docs/training.webp" width="240" alt="Trainingsseite: Wochenzeile, heutige Einheit mit Übungen und der Knopf Starten"> | <img src="docs/uebung.webp" width="240" alt="Bankdrücken als Anime-Zeichnung mit letztem Mal, Bestleistung, Vorschlag und Sätzen zum Abhaken"> |
| **Fitnessprofil** | **Körpergewicht** | **Bestenliste** |
| <img src="docs/fortschritt.webp" width="240" alt="Level und Fitnessprofil als Fünfeck mit Startwert und heutigem Stand"> | <img src="docs/gewicht.webp" width="240" alt="Körpergewicht über drei Monate als Kurve"> | <img src="docs/bestenliste.webp" width="240" alt="Bestenliste mit drei Spielern nach XP"> |

<sub>Alle Namen und Werte auf den Bildern sind erfunden.</sub>

## Funktionen

### 🔥 Heute
- **Alles auf einen Blick:** das heutige Training, deine Streak mit dem, was heute noch fehlt, dein Level und deine Quests.
- **Täglich:** Wasser in Litern, 10.000 Schritte, Kreatin, Omega 3, Vitamin D3, Vitamin B12, Protein-Shake und Lesen sind schon angelegt.
  Eisen kommt dazu, wenn du beim Registrieren „Sie“ wählst. Er oder Sie legst du dort einmal fest, es bestimmt deine Figur.
- **Wöchentlich:** Mobility Training, Yoga, Plattfuß-Training, Balance-Training, Haltungs-Training, Hohlkreuz-Training, Ausdauertraining (2×) und Meditieren.
  Bei „Er“ kommt Tractus-Training dazu.
- **Gleich loslegen:** Yoga, Mobility, Tractus-, Plattfuß-, Balance-, Haltungs- oder Hohlkreuz-Training antippen und ein fertiges Training wählen.
  Speicherst du es, ist die Quest abgehakt.
- **Eigene Quests** anlegen, bearbeiten und löschen, zum Abhaken oder mit Menge, täglich oder wöchentlich, mit eigenem Bild.
- **Kalender:** zeigt, an welchen Tagen du trainiert oder alle Tages-Quests geschafft hast. Vergangene Tage kannst du nachtragen.

### 🏋️ Training
- **Mit einem Tipp starten:** Oben steht die Einheit, die heute dran ist. Gibt es sie auch für zuhause oder das Büro,
  wechselst du den Ort direkt dort. Ohne eigenen Plan schlägt die App dir ein Training vor.
- **Geführtes Training:** eine Übung nach der anderen, mit animierter Zeichnung, Ziel, deinen letzten Werten und deiner
  Bestleistung. Ein Haken übernimmt den Vorschlag und startet die Pause. Übungen auf Zeit haben eine Stoppuhr mit Ton am Ende
  der Haltezeit, und jede Seite ist ein eigener Satz. Das iPhone muss dafür entsperrt bleiben (die App hält den Bildschirm
  an); laufende Musik kann durch den Ton anhalten.
- **Vorschläge zum Steigern:** erst mehr Wiederholungen, dann mehr Gewicht, passend zu deinen letzten Sätzen.
- **Zu zweit:** zwei Personen, ein Gerät, satzweise abwechselnd. Gespeichert wird in beide Konten.
- **Deine Woche:** Trainings auf Wochentage legen, mit Uhrzeit, wenn du willst. „Im Wechsel“ nimmt immer den nächsten
  Trainingstag. Vorgezogen oder nachgeholt zählt in derselben Woche auch.
- **68 fertige Pläne** für Gym, Zuhause und Büro: Ganzkörper, Push, Pull, Beine, Split, Core, Mobility, Yoga, Faszienrolle,
  Füße, Balance, Haltung und Hohlkreuz. Oder einen eigenen bauen, leer oder als Kopie.
- **433 Übungen** (Gym, Calisthenics, Kettlebell, Mobility, Yoga, Faszienrolle, Übungen gegen Plattfuß, Balance, Haltung),
  jede mit eigener
  animierter Zeichnung, Anleitung und typischem Fehler.
- **Freies Training:** leer starten oder aus einer eigenen Vorlage.
- **Verlauf:** alle Trainings nach Monaten, zum Ansehen, Bearbeiten und Löschen.

### 📈 Fortschritt
- **Überblick:** Level, XP, Meilensteine und dein Fitnessprofil. 10 kurze Fragen ergeben den Startwert für Körper, Cardio,
  Ausdauer, Beweglichkeit und Kraft. Ein Fünfeck zeigt Start und heutigen Stand, deine Einträge lassen ihn wachsen.
  Das ist eine Spielwertung, keine Messung.
- **Körper:** dein Körpergewicht als Kurve, von einem Monat bis „Alles“.
- **Übungen:** Gewicht und Wiederholungen je Übung als Kurve und deine Bestleistungen (keine bei Mobility, Yoga,
  Faszienrolle, Füßen, Balance und Haltung).
- Ein neues Level und neue Bestleistungen werden mit einer Animation gefeiert.

### 🏆 Bestenliste
- Diese Woche, letzte Woche und gesamt. Andere sehen nur Name, Level, XP und Streak,
  **nie** deine Trainings, Quests oder dein Körpergewicht.

### 👤 Konto
- Das Symbol oben rechts öffnet Withings, Backup, eine kurze Hilfe zu den Begriffen und die Abmeldung.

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
- **Bestleistung** ist mehr Gewicht als bisher oder gleiches Gewicht mit mehr Wiederholungen. Der erste Eintrag zählt nicht.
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
4. Jede Person meldet sich in Iron Arc an und verbindet über das Konto-Symbol oben rechts ihr eigenes
   Withings-Konto. Am selben Gerät vorher bei Withings abmelden.

> [!NOTE]
> Withings-Konten ab Mitte Oktober 2026 brauchen für diese Anbindung Withings+.

## Daten sichern

Alles liegt in einer SQLite-Datenbank im Docker-Volume und übersteht Neustarts und Updates.

- **Eigenes Konto:** über das Konto-Symbol oben rechts als JSON-Datei exportieren und wieder importieren.
  Der Import ersetzt die Daten des Kontos.
- **Alle Konten:** die ganze Datenbank in den aktuellen Ordner kopieren:

```bash
docker compose exec web python -c "import sqlite3; sqlite3.connect('/data/ironarc.db').backup(sqlite3.connect('/tmp/backup.db'))"
docker compose cp web:/tmp/backup.db ./backup.db
```

### Updates ohne Datenverlust

```bash
sh update.sh
```

Das Skript holt die neue Version, baut sie, legt eine geprüfte Kopie der ganzen Datenbank in den Ordner `backups/` und
schaltet erst dann um. Scheitert ein Schritt davor, läuft die bisherige Version weiter. Startet die neue Version nicht,
zeigt es die Befehle, mit denen du zum alten Stand und den alten Daten zurückkommst.

Zusätzlich sichert die App selbst vor jedem Umbau der Datenbank eine Kopie im Volume (`ironarc.db.v<nummer>.bak`).

**Eine Sicherung zurückspielen** (ersetzt alle Konten, der Stand davor bleibt als `ironarc.db.vor-restore.bak` im Volume):

```bash
docker compose stop
docker run --rm -i -v fitnesstracker_data:/data fitnesstracker-web python -m app.backup restore < backups/<datei>.db
docker compose up -d
```

> [!TIP]
> `backups/` liegt auf derselben SD-Karte. Kopiere ab und zu eine Datei auf ein anderes Gerät. Sie enthält alle Konten,
> also nicht weitergeben.

**Passwort vergessen?** E-Mail-Adressen gibt es nicht, deshalb setzt du es im Container neu:

```bash
docker compose exec web python -m app.reset_password <name>
```

## Auf einem Raspberry Pi

Läuft auf einem 64-Bit-System mit [Docker](https://docs.docker.com/engine/install/debian/). Damit Handy und Tablet auch
unterwegs drankommen, ohne den Router zu öffnen, startet ein kleiner [Tailscale](https://tailscale.com/)-Container mit.
Iron Arc bekommt so einen eigenen Namen mit HTTPS, nur für deine Geräte. Andere Dienste auf dem Pi stört das nicht.

**1. In der [Tailscale-Verwaltung](https://login.tailscale.com/admin/dns)** unter „DNS“ MagicDNS und HTTPS einschalten. Dort
steht auch der Name deines Tailnets (`<tailnet>.ts.net`). „iron-arc“ steht danach in einem öffentlichen
Zertifikatsverzeichnis, die App bleibt trotzdem nur für deine Geräte erreichbar.

**2. Iron Arc starten:**

```bash
cd /opt
sudo git clone https://github.com/YannicSchmudlach/fitnesstracker.git && cd fitnesstracker
echo "COMPOSE_PROFILES=tailscale" | sudo tee -a .env
echo "IRON_ARC_HOST=iron-arc.<tailnet>.ts.net" | sudo tee -a .env
sudo docker compose up --build -d
```

**3. Einmal anmelden:** Den neuesten Link aus dem Protokoll im Browser öffnen und bestätigen.

```bash
sudo docker compose logs tailscale | grep login.tailscale.com
```

**4. In der Verwaltung** unter „Machines“ bei `iron-arc` „Disable key expiry“ wählen. Sonst fällt der Zugang nach
180 Tagen aus.

**5. Auf dem Handy** die Tailscale-App installieren, anmelden und `https://iron-arc.<tailnet>.ts.net` öffnen. Der erste
Aufruf dauert etwas, weil das Zertifikat erst geholt wird. Einer zweiten Person gibst du bei `iron-arc` mit „Share“ nur
Iron Arc frei, nicht den ganzen Pi.

Nach einem Neustart des Pi läuft alles von selbst wieder an. Updates: `sudo sh update.sh`. `IRON_ARC_HOST` ist der Name,
unter dem du die App aufrufst, jeden anderen lehnt sie ab. Funnel nicht einschalten: Das stellt die App offen ins Internet.

**Vom PC umziehen:** am PC über das Konto-Symbol exportieren, auf dem Pi ein Konto anlegen und die Datei dort importieren.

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
├── backup.py          Datenbank sichern und zurückspielen
├── plans.json         Übungen und Trainingspläne
└── static/            Oberfläche: HTML, CSS, JavaScript und SVG-Zeichnungen
tests/                 pytest
docs/                  Bilder für diese README, Notizen zur Oberfläche
```

Entscheidungen und Regeln des Projekts stehen in [CLAUDE.md](CLAUDE.md).

## Hinweise

Die Trainingspläne sind allgemeine Vorschläge und keine medizinische Beratung. Bei Schmerzen, Vorerkrankungen oder
Fragen zu Supplements hilft eine Ärztin oder ein Arzt.
