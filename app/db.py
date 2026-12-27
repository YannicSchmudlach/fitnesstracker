import json
import os
import sqlite3
from contextlib import contextmanager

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
JSON_COLUMNS = ("steps", "exercises")
INTERNAL_COLUMNS = ("client_key", "sort")  # weder in der API noch im Backup


@contextmanager
def connect():
    """Eine Verbindung je Anfrage; alles darin läuft in einer Transaktion."""
    con = sqlite3.connect(os.environ.get("IRON_ARC_DB", "/data/ironarc.db"), timeout=10)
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
        if version < 2:
            con.executescript(f"BEGIN;{'' if version else SCHEMA}{MIGRATION_2}COMMIT;")


def rows(con, table: str) -> list[dict]:
    """table kommt nur aus dem eigenen Code, nie aus einer Anfrage."""
    order = {"entries": "date, quest_id", "quests": "coalesce(sort, id), id"}.get(table, "id")
    return [
        {k: json.loads(v) if k in JSON_COLUMNS else v for k, v in dict(r).items() if k not in INTERNAL_COLUMNS}
        for r in con.execute(f"SELECT * FROM {table} ORDER BY {order}")
    ]


def insert(con, table: str, row: dict) -> int:
    """table und Spaltennamen kommen aus den geprüften Modellen (extra="forbid")."""
    values = [json.dumps(v) if k in JSON_COLUMNS else v for k, v in row.items()]
    marks = ",".join("?" * len(row))
    return con.execute(f"INSERT INTO {table}({','.join(row)}) VALUES({marks})", values).lastrowid
