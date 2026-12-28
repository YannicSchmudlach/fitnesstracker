import sqlite3

import pytest
from conftest import client, register
from test_api import old_database

from app import db, logic

T = "2026-12-28"  # Montag
DEFAULTS = logic.DEFAULT_QUESTS  # vor dem Kürzen in conftest
JSON = {"content-type": "application/json"}


def day(api):
    return api.get("/api/day", params={"date": T, "today": T}).json()


def weights(api):
    return api.get("/api/progress", params={"today": T}).json()["weights"]


def weigh(api, kg, date=T):
    return api.put("/api/weights", json={"date": date, "today": T, "kg": kg})


def restore(api, backup):
    return api.post("/api/import", params={"today": T}, json=backup)


@pytest.mark.parametrize("version", [1, 2, 3, 4])
def test_migration_to_5(tmp_path, monkeypatch, version):
    path = tmp_path / "old.db"
    con = old_database(path, min(version, 2))
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on) VALUES"
                "('Eisen', 'check', 1, '', '[]', '2000-01-01')")
    if version >= 3:
        con.executescript(db.MIGRATION_3 + (db.MIGRATION_4 if version == 4 else ""))
        con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x'), (2, 'B', 'b', 'x')")
        con.execute("UPDATE quests SET user_id = 1")
        con.execute("UPDATE entries SET user_id = 1")
        con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, deleted_on, user_id, period) VALUES"
                    "('OMEGA 3', 'check', 1, '', '[]', '2000-01-01', '2001-01-01', 1, 'day'),"
                    "('ausdauertraining', 'check', 1, '', '[]', '2000-01-01', NULL, 2, 'week'),"
                    "('Ausdauertraining', 'check', 2, '', '[]', '2000-01-01', '2001-01-01', 1, 'week')")
    con.commit()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 6
    reading = con.execute("SELECT user_id, created_on = date('now') FROM quests WHERE name = 'Lesen' ORDER BY user_id").fetchall()
    assert reading == ([(1, 1), (2, 1)] if version >= 3 else [])  # erst ab heute, frühere Streaks bleiben
    flags = dict(con.execute("SELECT name, supplement FROM quests"))
    assert flags["Kreatin"] == 1 and flags["Eisen"] == 1 and flags["Wasser"] == 0
    assert con.execute("SELECT count(*) FROM entries").fetchone()[0] == 1
    assert con.execute("SELECT count(*) FROM workouts").fetchone()[0] == 1
    endurance = con.execute("SELECT user_id, target, period FROM quests WHERE lower(name) = 'ausdauertraining' AND deleted_on IS NULL ORDER BY user_id").fetchall()
    if version < 3:
        assert endurance == []  # noch keine Konten: das erste bekommt sie beim Registrieren
    else:
        assert flags["OMEGA 3"] == 1
        assert endurance == [(1, 2, "week"), (2, 1, "week")]


def test_first_account_takes_over_and_gets_endurance(tmp_path, monkeypatch):
    monkeypatch.setattr(logic, "DEFAULT_QUESTS", DEFAULTS)
    path = tmp_path / "old.db"
    old_database(path).close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    with client() as api:
        assert register(api).status_code == 201
        result = day(api)
    assert [q["name"] for q in result["quests"]] == ["Kreatin", "Wasser", "Omega 3", "Vitamin D3", "Vitamin B12", "Lesen"]
    assert [q["name"] for q in result["weekly"]] == ["Mobility Training", "Ausdauertraining", "Meditieren"]


@pytest.mark.parametrize("person", ["f", "m", None])
def test_register_person(monkeypatch, person):
    monkeypatch.setattr(logic, "DEFAULT_QUESTS", DEFAULTS)
    body = {"name": "Neu", "password": "testpasswort-1", "repeat": "testpasswort-1", "person": person}
    with client() as api:
        assert api.post("/api/register", json=body).status_code == 201
        quests = day(api)["quests"]
        names = [q["name"] for q in quests]
        assert ("Eisen" in names) == (person == "f")
        assert [q["xp"] for q in quests if q["name"] == "Eisen"] == ([5] if person == "f" else [])
        assert person != "f" or names[-3:] == ["Vitamin B12", "Eisen", "Lesen"]
        assert api.get("/api/export").json()["person"] == person
        assert api.get("/api/session").json()["user"]["person"] == person
        assert api.post("/api/register", json=body | {"name": "Zwei", "person": "x"}).status_code == 422


def test_supplement_xp_and_backup(api, monkeypatch):
    monkeypatch.setattr(logic, "utc_today", lambda: logic.date.fromisoformat(T))
    new = {"name": "Zink", "kind": "check", "period": "week", "target": 1, "today": T, "supplement": True}
    zinc = api.post("/api/quests", json=new).json()["id"]
    for quest_id, delta in [(1, 1), (2, 3), (zinc, 1), (3, 1)]:
        api.post("/api/entries", json={"quest_id": quest_id, "date": T, "today": T, "delta": delta})
    result = day(api)
    assert [q["xp"] for q in result["quests"] + result["weekly"]] == [5, 20, 50, 5]
    assert result["level"]["xp"] == 5 + 20 + 50 + 5
    board = api.get("/api/leaderboard", params={"today": T}).json()
    assert board["week"][0]["xp"] == board["total"][0]["xp"] == 80

    # Zieländerung legt eine neue Zeile an: das Merkmal bleibt.
    new_id = api.put(f"/api/quests/{zinc}", json=new | {"target": 2}).json()["id"]
    backup = api.get("/api/export").json()
    assert backup["version"] == 4 and '"xp"' not in api.get("/api/export").text
    assert [q["supplement"] for q in backup["quests"]] == [True, False, False, True]
    assert day(api)["weekly"][-1]["supplement"] is True and new_id == zinc  # erst diese Woche angelegt
    assert api.put(f"/api/quests/{new_id}", json=new | {"target": 2, "supplement": False}).status_code == 200
    assert day(api)["weekly"][-1]["xp"] == 50
    assert restore(api, backup).status_code == 204
    assert [q["supplement"] for q in api.get("/api/export").json()["quests"]] == [True, False, False, True]


def test_goal_change_keeps_supplement(api):
    body = {"name": "Pulver", "kind": "amount", "target": 1, "unit": "g", "steps": [1], "today": "2026-12-01", "supplement": True}
    old = api.post("/api/quests", json=body).json()["id"]
    new = api.put(f"/api/quests/{old}", json=body | {"target": 2, "today": T}).json()["id"]
    assert new != old and day(api)["quests"][-1]["xp"] == 5


def test_weights(api):
    assert weights(api) == []
    assert weigh(api, 76).status_code == 204 and weigh(api, 75.44).status_code == 204
    assert weigh(api, 77.0, "2026-01-02").status_code == 204
    assert weights(api) == [{"date": "2026-01-02", "kg": 77.0}, {"date": T, "kg": 75.4}]
    for kg, date in [(19.9, T), (400.1, T), ("70", T), (70, "2026-12-29"), (70, "2026-02-30")]:
        assert weigh(api, kg, date).status_code == 422, (kg, date)
    assert day(api)["level"]["xp"] == 0

    other = client()
    register(other, "Zwei")
    assert weights(other) == []
    assert other.delete(f"/api/weights/{T}", headers=JSON).status_code == 404
    assert other.get("/api/export").json()["weights"] == []
    board = other.get("/api/leaderboard", params={"today": logic.utc_today().isoformat()}).text
    assert "kg" not in board and "75.4" not in board and "weight" not in board

    assert api.delete(f"/api/weights/{T}", headers=JSON).status_code == 204
    assert api.delete(f"/api/weights/{T}", headers=JSON).status_code == 404
    assert [w["date"] for w in weights(api)] == ["2026-01-02"]


def test_weights_in_backup(api):
    weigh(api, 76, "2026-12-01")
    iron = {"name": "Eisen", "kind": "check", "period": "day", "target": 1, "today": T}
    assert api.post("/api/quests", json=iron).status_code < 300
    backup = api.get("/api/export").json()
    weigh(api, 75)
    assert restore(api, backup).status_code == 204
    assert weights(api) == [{"date": "2026-12-01", "kg": 76.0}]

    old = {k: v for k, v in backup.items() if k != "weights"} | {"version": 3}
    old["quests"] = [{k: v for k, v in q.items() if k != "supplement"} for q in old["quests"]]
    assert restore(api, old).status_code == 204
    assert weights(api) == [{"date": "2026-12-01", "kg": 76.0}]
    assert [q["name"] for q in day(api)["weekly"]] == ["Mobility Training", "Ausdauertraining"]
    assert [q["xp"] for q in day(api)["quests"]] == [5, 20, 5]  # Kreatin, Wasser, Eisen

    twice = [{"date": T, "kg": 70.0}] * 2
    future = [{"date": "2026-12-29", "kg": 70.0}]
    for bad in (twice, future):
        assert restore(api, backup | {"weights": bad}).status_code == 422
    assert weights(api) == [{"date": "2026-12-01", "kg": 76.0}]


def test_import_keeps_other_accounts_weights(api):
    other = client()
    register(other, "Zwei")
    weigh(api, 76)
    weigh(other, 60)
    backup = api.get("/api/export").json()
    assert restore(api, backup | {"weights": [{"date": "2026-12-01", "kg": 80.0}]}).status_code == 204
    assert weights(api) == [{"date": "2026-12-01", "kg": 80.0}]
    assert weights(other) == [{"date": T, "kg": 60.0}]


@pytest.mark.parametrize("version", [1, 2, 3])
def test_old_backup_replaces_deleted_endurance(api, version):
    backup = api.get("/api/export").json()
    del backup["weights"]
    gone = backup["quests"][2] | {"id": 99, "name": "Ausdauertraining", "deleted_on": "2001-01-01"}
    backup["quests"].append(gone)
    assert restore(api, backup | {"version": version}).status_code == 204
    quests = api.get("/api/export").json()["quests"]
    endurance = [q["deleted_on"] for q in quests if q["name"] == "Ausdauertraining"]
    assert sorted(endurance, key=str) == ["2001-01-01", None]
