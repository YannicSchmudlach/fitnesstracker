import json
import os
import sqlite3
from contextlib import closing, contextmanager

SCHEMA = """
CREATE TABLE quests(id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, target REAL NOT NULL,
  unit TEXT NOT NULL, steps TEXT NOT NULL, created_on TEXT NOT NULL, deleted_on TEXT);
CREATE TABLE entries(quest_id INTEGER NOT NULL REFERENCES quests(id), date TEXT NOT NULL, value REAL NOT NULL,
  PRIMARY KEY(quest_id, date));
CREATE TABLE workouts(id INTEGER PRIMARY KEY, date TEXT NOT NULL, name TEXT NOT NULL, exercises TEXT NOT NULL);
CREATE TABLE templates(id INTEGER PRIMARY KEY, name TEXT NOT NULL, exercises TEXT NOT NULL);
INSERT INTO quests VALUES(1, 'Kreatin', 'check', 1, '5 g', '[]', '2000-01-01', NULL);
INSERT INTO quests VALUES(2, 'Wasser', 'amount', 3, 'l', '[0.25, 0.5]', '2000-01-01', NULL);
PRAGMA user_version = 1;
"""
# client_key: ein erneutes Speichern legt nichts doppelt an. sort: Platz einer Quest nach Zieländerung.
MIGRATION_2 = """
ALTER TABLE workouts ADD COLUMN client_key TEXT;
CREATE UNIQUE INDEX workouts_client_key ON workouts(client_key);
ALTER TABLE quests ADD COLUMN sort INTEGER;
PRAGMA user_version = 2;
"""
# Konten. Daten aus Version 1 haben user_id NULL, bis das erste Konto sie übernimmt.
USER_TABLES = ("quests", "entries", "workouts", "templates", "plans")
MIGRATION_3 = """
CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, password TEXT NOT NULL);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL);
ALTER TABLE quests ADD COLUMN user_id INTEGER REFERENCES users(id);
ALTER TABLE quests ADD COLUMN period TEXT NOT NULL DEFAULT 'day';
ALTER TABLE entries ADD COLUMN user_id INTEGER REFERENCES users(id);
ALTER TABLE workouts ADD COLUMN user_id INTEGER REFERENCES users(id);
ALTER TABLE templates ADD COLUMN user_id INTEGER REFERENCES users(id);
DROP INDEX workouts_client_key;
CREATE UNIQUE INDEX workouts_client_key ON workouts(user_id, client_key);
CREATE INDEX quests_user ON quests(user_id);
CREATE INDEX entries_user ON entries(user_id);
CREATE INDEX templates_user ON templates(user_id);
PRAGMA user_version = 3;
"""
# Trainingspläne. plan ist ein Schlüssel aus plans.json oder "own-<id>".
MIGRATION_4 = """
CREATE TABLE plans(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), name TEXT NOT NULL, person TEXT,
  days TEXT NOT NULL);
CREATE INDEX plans_user ON plans(user_id);
ALTER TABLE workouts ADD COLUMN plan TEXT;
ALTER TABLE workouts ADD COLUMN plan_day TEXT;
ALTER TABLE workouts ADD COLUMN core TEXT;
ALTER TABLE users ADD COLUMN plan TEXT;
ALTER TABLE users ADD COLUMN person TEXT;
PRAGMA user_version = 4;
"""
# Supplements, Körpergewicht und die Wochen-Quest "Ausdauertraining" für alle vorhandenen Konten.
MIGRATION_5 = """
ALTER TABLE quests ADD COLUMN supplement INTEGER NOT NULL DEFAULT 0;
UPDATE quests SET supplement = 1
  WHERE lower(trim(name)) IN ('kreatin', 'omega 3', 'vitamin d3', 'vitamin b12', 'eisen');
CREATE TABLE weights(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, date TEXT NOT NULL,
  kg REAL NOT NULL, PRIMARY KEY(user_id, date));
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Ausdauertraining', 'check', 2, '', '[]', '2000-01-01', id, 'week' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL
      AND lower(trim(q.name)) = 'ausdauertraining');
PRAGMA user_version = 5;
"""
# "Lesen" für alle vorhandenen Konten, erst ab heute: sonst bräche die neue Tages-Quest frühere Streaks.
MIGRATION_6 = """
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Lesen', 'check', 1, '', '[]', date('now'), id, 'day' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL AND lower(trim(q.name)) = 'lesen');
PRAGMA user_version = 6;
"""
# Verbindung zu Withings, eine je Konto. Die Tokens verlassen die Datenbank nur Richtung Withings.
MIGRATION_7 = """
CREATE TABLE withings(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  withings_id TEXT NOT NULL UNIQUE, access TEXT NOT NULL, refresh TEXT NOT NULL, expires INTEGER NOT NULL,
  since INTEGER NOT NULL DEFAULT 0, synced INTEGER, failed INTEGER NOT NULL DEFAULT 0);
PRAGMA user_version = 7;
"""
# Yoga für alle, Schritte erst ab morgen: date('now') ist UTC, und weder ein erledigter Tag noch der Vortag soll die Streak verlieren.
# Das Geschlecht wird neu gefragt: es ließ sich versehentlich umschalten.
MIGRATION_8 = """
ALTER TABLE withings ADD COLUMN activity INTEGER NOT NULL DEFAULT 0;
UPDATE users SET person = NULL;
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Yoga', 'check', 1, '', '[]', '2000-01-01', id, 'week' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL AND lower(trim(q.name)) = 'yoga');
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Schritte', 'amount', 10000, 'Schritte', '[1000, 5000]', date('now', '+1 day'), id, 'day' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL AND q.kind = 'amount'
      AND lower(trim(q.unit)) = 'schritte');
PRAGMA user_version = 8;
"""
# Konten ohne Er/Sie fehlen hier: sie bekommen die Quest, wenn sie "Er" festlegen.
MIGRATION_9 = """
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Tractus-Training', 'check', 1, '', '[]', '2000-01-01', id, 'week' FROM users WHERE person = 'm' AND NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL AND lower(trim(q.name)) = 'tractus-training');
PRAGMA user_version = 9;
"""
# Wochenplan: wiederkehrende Termine eines Kontos als JSON-Liste.
MIGRATION_10 = """
ALTER TABLE users ADD COLUMN schedule TEXT NOT NULL DEFAULT '[]';
PRAGMA user_version = 10;
"""
# Fitnessprofil (JSON). Schritte zählen ab heute: +2 Stunden, so liegt der Tag nie vor dem deutschen Heute.
MIGRATION_11 = """
ALTER TABLE users ADD COLUMN fitness TEXT;
UPDATE quests SET created_on = date('now', '+2 hours') WHERE deleted_on IS NULL AND kind = 'amount'
  AND lower(trim(unit)) = 'schritte' AND created_on > date('now', '+2 hours');
PRAGMA user_version = 11;
"""
# "Plattfuß-Training" für alle Konten. lower() kennt nur ASCII, das "ß" steht deshalb schon klein da.
MIGRATION_12 = """
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Plattfuß-Training', 'check', 1, '', '[]', '2000-01-01', id, 'week' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL
      AND lower(trim(q.name)) IN ('plattfuß-training', 'plattfuss-training'));
PRAGMA user_version = 12;
"""
# Selbst gewähltes Bild einer Quest, leer = passend zum Namen.
MIGRATION_13 = """
ALTER TABLE quests ADD COLUMN art TEXT NOT NULL DEFAULT '';
PRAGMA user_version = 13;
"""
# "Balance-Training" und "Haltungs-Training" für alle Konten.
MIGRATION_14 = """
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Balance-Training', 'check', 1, '', '[]', '2000-01-01', id, 'week' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL
      AND lower(trim(q.name)) = 'balance-training');
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Haltungs-Training', 'check', 1, '', '[]', '2000-01-01', id, 'week' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL
      AND lower(trim(q.name)) = 'haltungs-training');
PRAGMA user_version = 14;
"""
# "Hohlkreuz-Training" für alle Konten.
MIGRATION_15 = """
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period)
  SELECT 'Hohlkreuz-Training', 'check', 1, '', '[]', '2000-01-01', id, 'week' FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL
      AND lower(trim(q.name)) = 'hohlkreuz-training');
PRAGMA user_version = 15;
"""
# "Protein-Shake" als tägliches Supplement, erst ab heute (+2 Stunden wie oben): sonst bräche es frühere Streaks.
MIGRATION_16 = """
INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period, supplement)
  SELECT 'Protein-Shake', 'check', 1, '', '[]', date('now', '+2 hours'), id, 'day', 1 FROM users WHERE NOT EXISTS (
    SELECT 1 FROM quests q WHERE q.user_id = users.id AND q.deleted_on IS NULL AND q.name LIKE '%protein%');
PRAGMA user_version = 16;
"""
VERSION = 16
JSON_COLUMNS = ("steps", "exercises", "days")
INTERNAL_COLUMNS = ("client_key", "sort", "user_id")  # weder in der API noch im Backup


def path() -> str:
    return os.environ.get("IRON_ARC_DB", "/data/ironarc.db")


def copy(source: str, target: str) -> None:
    """Vollständige Kopie, auch während die App läuft. Fehlt die Quelle, gibt es einen Fehler statt einer leeren Datei."""
    with closing(sqlite3.connect(f"file:{source}?mode=ro", uri=True)) as a, closing(sqlite3.connect(target, timeout=10)) as b:
        a.execute("PRAGMA user_version")
        a.backup(b)


@contextmanager
def connect():
    """Eine Verbindung je Anfrage; alles darin läuft in einer Transaktion."""
    con = sqlite3.connect(path(), timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        with con:
            yield con
    finally:
        con.close()


def init():
    with connect() as con:
        version = con.execute("PRAGMA user_version").fetchone()[0]
        if version > VERSION:
            raise RuntimeError("Die Datenbank stammt aus einer neueren Version von Iron Arc. Bitte die App aktualisieren.")
        if version < VERSION:
            if version:
                copy(path(), f"{path()}.v{version}.bak")  # Netz für jedes Update, auch ohne update.sh
            steps = (SCHEMA if version < 1 else "") + (MIGRATION_2 if version < 2 else "")
            steps += (MIGRATION_3 if version < 3 else "") + (MIGRATION_4 if version < 4 else "")
            steps += (MIGRATION_5 if version < 5 else "") + (MIGRATION_6 if version < 6 else "")
            steps += (MIGRATION_7 if version < 7 else "") + (MIGRATION_8 if version < 8 else "")
            steps += (MIGRATION_9 if version < 9 else "") + (MIGRATION_10 if version < 10 else "")
            steps += (MIGRATION_11 if version < 11 else "") + (MIGRATION_12 if version < 12 else "")
            steps += (MIGRATION_13 if version < 13 else "") + (MIGRATION_14 if version < 14 else "")
            steps += (MIGRATION_15 if version < 15 else "") + MIGRATION_16
            # Eine leere Installation hat nichts zu übernehmen: die Startquests bekommt jedes Konto selbst.
            fresh = "" if version else "DELETE FROM quests;"
            con.executescript(f"BEGIN IMMEDIATE;{steps}{fresh}COMMIT;")


def _plain(row) -> dict:
    out = {k: json.loads(v) if k in JSON_COLUMNS else v for k, v in dict(row).items() if k not in INTERNAL_COLUMNS}
    if "supplement" in out:
        out["supplement"] = bool(out["supplement"])  # SQLite kennt nur 0/1, die Modelle sind strict
    return out


ORDER = {"entries": "date, quest_id", "quests": "coalesce(sort, id), id", "weights": "date"}


def rows(con, table: str, user_id: int) -> list[dict]:
    """Nur die Zeilen dieses Kontos. table kommt nur aus dem eigenen Code, nie aus einer Anfrage."""
    query = f"SELECT * FROM {table} WHERE user_id = ? ORDER BY {ORDER.get(table, 'id')}"
    return [_plain(r) for r in con.execute(query, (user_id,))]


def rows_by_user(con, table: str) -> dict[int, list[dict]]:
    """Alle Konten auf einmal, für die Bestenliste."""
    grouped: dict[int, list[dict]] = {}
    for row in con.execute(f"SELECT * FROM {table} WHERE user_id IS NOT NULL ORDER BY {ORDER.get(table, 'id')}"):
        grouped.setdefault(row["user_id"], []).append(_plain(row))
    return grouped


def unclaimed(con) -> bool:
    """Gibt es Daten aus Version 1, die auf das erste Konto warten?"""
    if con.execute("SELECT 1 FROM users").fetchone():
        return False
    return any(con.execute(f"SELECT 1 FROM {table}").fetchone() for table in USER_TABLES)


def insert(con, table: str, row: dict) -> int:
    """table und Spaltennamen kommen aus den geprüften Modellen (extra="forbid")."""
    values = [json.dumps(v) if k in JSON_COLUMNS else v for k, v in row.items()]
    marks = ",".join("?" * len(row))
    return con.execute(f"INSERT INTO {table}({','.join(row)}) VALUES({marks})", values).lastrowid
