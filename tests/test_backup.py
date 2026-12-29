"""Updates dürfen keine Daten verlieren: Sicherung vor jedem Umbau, Sichern und Zurückspielen."""
import sqlite3

import pytest

from app import backup, db


def names(file):
    con = sqlite3.connect(file)
    out = con.execute("PRAGMA user_version").fetchone()[0], [r[0] for r in con.execute("SELECT name FROM quests ORDER BY id")]
    con.close()
    return out


def test_every_old_version_updates_and_keeps_a_copy(tmp_path, monkeypatch):
    for version in range(1, db.VERSION):
        file = tmp_path / f"alt{version}.db"
        con = sqlite3.connect(file)
        con.executescript(db.SCHEMA)
        for n in range(2, version + 1):
            con.executescript(getattr(db, f"MIGRATION_{n}"))
        con.execute("INSERT INTO workouts(date, name, exercises) VALUES('2026-01-01', 'Push', '[]')")
        con.execute("INSERT INTO entries(quest_id, date, value) VALUES(2, '2026-01-01', 2.5)")
        con.commit()
        con.close()
        old = names(file)
        monkeypatch.setenv("IRON_ARC_DB", str(file))
        db.init()
        db.init()
        assert names(f"{file}.v{version}.bak") == old
        con = sqlite3.connect(file)
        assert con.execute("PRAGMA user_version").fetchone()[0] == db.VERSION
        assert con.execute("SELECT date, name FROM workouts").fetchall() == [("2026-01-01", "Push")]
        assert con.execute("SELECT quest_id, value FROM entries").fetchall() == [(2, 2.5)]
        con.close()


def test_failed_update_changes_nothing(tmp_path, monkeypatch):
    file = tmp_path / "alt.db"
    con = sqlite3.connect(file)
    con.executescript(db.SCHEMA)
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(file))
    monkeypatch.setattr(db, "MIGRATION_13", "ALTER TABLE quests ADD COLUMN art TEXT; SELECT * FROM gibtsnicht;")
    with pytest.raises(sqlite3.OperationalError):
        db.init()
    assert names(file) == (1, ["Kreatin", "Wasser"])


def test_newer_database_is_refused(tmp_path, monkeypatch):
    file = tmp_path / "neu.db"
    con = sqlite3.connect(file)
    con.execute(f"PRAGMA user_version = {db.VERSION + 1}")
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(file))
    with pytest.raises(RuntimeError, match="neueren"):
        db.init()


def test_dump_and_restore(api):
    saved = backup.dump()
    before = api.get("/api/export").json()
    with db.connect() as con:
        con.execute("DELETE FROM entries")
        con.execute("UPDATE quests SET name = 'kaputt'")
    backup.restore(saved)
    assert api.get("/api/export").json() == before
    assert "kaputt" in names(f"{db.path()}.vor-restore.bak")[1]
    for bad in (b"", b"kein sqlite", saved[: len(saved) // 2]):
        with pytest.raises(SystemExit):
            backup.restore(bad)
    assert api.get("/api/export").json() == before


def test_dump_without_database_creates_nothing(tmp_path, monkeypatch):
    monkeypatch.setenv("IRON_ARC_DB", str(tmp_path / "fehlt.db"))
    with pytest.raises(sqlite3.OperationalError):
        backup.dump()
    assert not (tmp_path / "fehlt.db").exists()
