import sqlite3

from app import db
from test_api import old_database

T = "2026-12-28"
NEW = ["Balance-Training", "Haltungs-Training"]


def test_migration_13_to_14(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    for n in range(3, 14):
        con.executescript(getattr(db, f"MIGRATION_{n}"))
    con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x'), (2, 'B', 'b', 'x')")
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) VALUES"
                "(' BALANCE-training ', 'check', 3, '', '[]', '2000-01-01', 2, 'week')")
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
    assert con.execute("PRAGMA user_version").fetchone()[0] == 14
    after, *after_rest = select(con)
    assert after[:len(quests)] == quests and after_rest == rest
    added = con.execute("SELECT user_id, name, period, target, created_on FROM quests WHERE id > ? ORDER BY user_id, name",
                        (quests[-1][0],)).fetchall()
    assert added == [(u, n, "week", 1, "2000-01-01") for u, n in ((1, NEW[0]), (1, NEW[1]), (2, NEW[1]))]


def test_version_10_backup_gets_both(api):
    old = api.get("/api/export").json() | {"version": 10}
    new = lambda: [(q["name"], q["created_on"]) for q in api.get("/api/export").json()["quests"] if q["name"] in NEW]
    restore = lambda data: api.post("/api/import", params={"today": T}, json=data)
    assert restore(old).status_code == 204 and new() == [(n, T) for n in NEW]
    again = api.get("/api/export").json()
    assert restore(again | {"version": 10}).status_code == 204 and len(new()) == 2  # schon da: nichts doppelt
    assert restore(old | {"version": 11}).status_code == 204 and new() == []  # dort gelöscht bleibt gelöscht
