import sqlite3

import pytest

from app import db
from test_api import old_database

T = "2026-12-28"
NEW = ["Balance-Training", "Haltungs-Training", "Hohlkreuz-Training"]


@pytest.mark.parametrize("start", [13, 14])
def test_migration_to_15(tmp_path, monkeypatch, start):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    for n in range(3, 14):
        con.executescript(getattr(db, f"MIGRATION_{n}"))
    con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x'), (2, 'B', 'b', 'x')")
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) VALUES"
                "(' BALANCE-training ', 'check', 3, '', '[]', '2000-01-01', 2, 'week')")
    if start == 14:
        con.executescript(db.MIGRATION_14)
    con.commit()
    select = lambda c: (c.execute("SELECT * FROM quests ORDER BY id").fetchall(),
                        c.execute("SELECT * FROM entries ORDER BY quest_id, date").fetchall(),
                        c.execute("SELECT * FROM workouts ORDER BY id").fetchall())
    quests, *rest = select(con)
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
    after, *after_rest = select(con)
    assert after[:len(quests)] == quests and after_rest == rest
    added = con.execute("SELECT user_id, name, period, target, created_on FROM quests WHERE id > ? AND period = 'week' ORDER BY user_id, name",
                        (quests[-1][0],)).fetchall()
    assert added == [(u, n, "week", 1, "2000-01-01") for u in (1, 2) for n in (NEW if start == 13 else NEW[2:]) if (u, n) != (2, NEW[0])]


@pytest.mark.parametrize("version, added", [(10, NEW), (11, NEW[2:]), (12, [])])
def test_old_backup_gets_new_quests(api, version, added):
    new = lambda: [(q["name"], q["created_on"]) for q in api.get("/api/export").json()["quests"] if q["name"] in NEW]
    restore = lambda data: api.post("/api/import", params={"today": T}, json=data | {"version": version})
    assert restore(api.get("/api/export").json()).status_code == 204 and new() == [(n, T) for n in added]
    assert restore(api.get("/api/export").json()).status_code == 204 and len(new()) == len(added)  # schon da: nichts doppelt


def test_protein_shake_starts_today(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    for n in range(3, 16):
        con.executescript(getattr(db, f"MIGRATION_{n}"))
        if n == 3:
            con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x'), (2, 'B', 'b', 'x')")
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) VALUES"
                "('PROTEIN shake', 'check', 1, '', '[]', '2000-01-01', 2, 'day')")
    con.commit()
    before = con.execute("SELECT * FROM quests ORDER BY id").fetchall()
    today = con.execute("SELECT date('now', '+2 hours')").fetchone()[0]
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("SELECT * FROM quests ORDER BY id").fetchall()[:len(before)] == before
    # Konto 2 hat schon eine eigene Protein-Quest
    assert con.execute("SELECT user_id, name, period, target, supplement, created_on FROM quests WHERE id > ?",
                       (before[-1][0],)).fetchall() == [(1, "Protein-Shake", "day", 1, 1, today)]


@pytest.mark.parametrize("version, name, count", [(12, "Lesen", 1), (12, "Mein Proteinshake", 1), (13, "Lesen", 0)])
def test_old_backup_gets_protein_once(api, version, name, count):
    data = api.get("/api/export").json()
    data["quests"][0]["name"] = name
    assert api.post("/api/import", params={"today": T}, json=data | {"version": version}).status_code == 204
    found = [q for q in api.get("/api/export").json()["quests"] if "protein" in q["name"].lower()]
    assert len(found) == count and all(q["supplement"] for q in found if q["name"] == "Protein-Shake")
