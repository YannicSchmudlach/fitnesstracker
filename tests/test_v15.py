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
    assert con.execute("PRAGMA user_version").fetchone()[0] == 15
    after, *after_rest = select(con)
    assert after[:len(quests)] == quests and after_rest == rest
    added = con.execute("SELECT user_id, name, period, target, created_on FROM quests WHERE id > ? ORDER BY user_id, name",
                        (quests[-1][0],)).fetchall()
    assert added == [(u, n, "week", 1, "2000-01-01") for u in (1, 2) for n in (NEW if start == 13 else NEW[2:]) if (u, n) != (2, NEW[0])]


@pytest.mark.parametrize("version, added", [(10, NEW), (11, NEW[2:]), (12, [])])
def test_old_backup_gets_new_quests(api, version, added):
    new = lambda: [(q["name"], q["created_on"]) for q in api.get("/api/export").json()["quests"] if q["name"] in NEW]
    restore = lambda data: api.post("/api/import", params={"today": T}, json=data | {"version": version})
    assert restore(api.get("/api/export").json()).status_code == 204 and new() == [(n, T) for n in added]
    assert restore(api.get("/api/export").json()).status_code == 204 and len(new()) == len(added)  # schon da: nichts doppelt
