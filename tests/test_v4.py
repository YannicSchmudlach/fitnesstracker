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
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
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
    assert [q["name"] for q in result["quests"]] == ["Kreatin", "Wasser", "Omega 3", "Vitamin D3", "Vitamin B12", "Protein-Shake", "Schritte", "Lesen"]
    assert [q["name"] for q in result["weekly"]] == ["Mobility Training", "Ausdauertraining", "Meditieren", "Yoga", "Plattfuß-Training", "Balance-Training", "Haltungs-Training", "Hohlkreuz-Training", "Tractus-Training"]


@pytest.mark.parametrize("person", ["f", "m"])
def test_register_person(monkeypatch, person):
    monkeypatch.setattr(logic, "DEFAULT_QUESTS", DEFAULTS)
    body = {"name": "Neu", "password": "testpasswort-1", "repeat": "testpasswort-1", "person": person}
    with client() as api:
        assert api.post("/api/register", json=body).status_code == 201
        quests = day(api)["quests"]
        names = [q["name"] for q in quests]
        assert ("Eisen" in names) == (person == "f")
        assert [q["xp"] for q in quests if q["name"] == "Eisen"] == ([5] if person == "f" else [])
        assert ("Tractus-Training" in [q["name"] for q in day(api)["weekly"]]) == (person == "m")
        assert person != "f" or names[-4:] == ["Protein-Shake", "Schritte", "Eisen", "Lesen"]
        assert api.get("/api/export").json()["person"] == person
        assert api.get("/api/session").json()["user"]["person"] == person
        for wrong in ({"person": "x"}, {"person": None}):
            assert api.post("/api/register", json=body | {"name": "Zwei"} | wrong).status_code == 422
        missing = api.post("/api/register", json={k: v for k, v in body.items() if k != "person"} | {"name": "Zwei"})
        assert missing.status_code == 422 and "Er" in missing.json()["detail"]


def test_person_is_set_exactly_once(api):
    with db.connect() as con:
        con.execute("UPDATE users SET person = NULL")  # wie nach Migration 8
    settings = lambda person: api.put("/api/settings", json={"person": person}).status_code
    assert settings(None) == 409 and settings("f") == 204
    assert [settings(p) for p in ("m", "f", None)] == [409, 409, 409]
    assert api.get("/api/session").json()["user"]["person"] == "f"
    backup = api.get("/api/export").json()
    for person in ("m", None):
        assert restore(api, backup | {"person": person}).status_code == 204
    assert api.get("/api/session").json()["user"]["person"] == "f"


def test_migration_from_7(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    con.executescript(db.MIGRATION_3 + db.MIGRATION_4 + db.MIGRATION_5 + db.MIGRATION_6 + db.MIGRATION_7)
    con.execute("INSERT INTO users(id, name, name_key, password, person) VALUES(1, 'A', 'a', 'x', 'f'), (2, 'B', 'b', 'x', 'm')")
    con.execute("UPDATE quests SET user_id = 1")
    con.execute("UPDATE entries SET user_id = 1")
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) VALUES"
                "(' YOGA ', 'check', 1, '', '[]', '2000-01-01', 2, 'week'),"
                "('Gehen', 'amount', 8000, ' schritte ', '[500]', '2000-01-01', 2, 'day')")
    con.execute("INSERT INTO withings(user_id, withings_id, access, refresh, expires, since) VALUES(1, '7', 'a', 'r', 0, 5)")
    con.commit()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
    assert con.execute("SELECT person FROM users").fetchall() == [(None,), (None,)]
    assert con.execute("SELECT since, activity FROM withings").fetchall() == [(5, 0)]
    new = con.execute("SELECT user_id, name, target, unit, steps, period, created_on = date('now', '+2 hours') FROM quests "
                      "WHERE name IN ('Yoga', 'Schritte') ORDER BY user_id, name").fetchall()
    assert new == [(1, "Schritte", 10000, "Schritte", "[1000, 5000]", "day", 1),
                   (1, "Yoga", 1, "", "[]", "week", 0)]  # B hat beides schon
    assert con.execute("SELECT count(*) FROM entries").fetchone()[0] == 1


@pytest.mark.parametrize("version", [1, 2, 3, 4])
def test_old_backup_gets_yoga_and_steps(api, version):
    backup = api.get("/api/export").json()
    assert restore(api, backup | {"version": version}).status_code == 204
    added = {q["name"]: q["created_on"] for q in api.get("/api/export").json()["quests"] if q["name"] in ("Yoga", "Schritte")}
    assert added == {"Yoga": T, "Schritte": T}
    again = api.get("/api/export").json()
    assert again["version"] == 13
    assert restore(api, again | {"version": version}).status_code == 204  # schon da: nichts doppelt
    assert sum(q["name"] in ("Yoga", "Schritte") for q in api.get("/api/export").json()["quests"]) == 2
    empty = again | {"quests": [], "entries": []}
    assert restore(api, empty).status_code == 204 and api.get("/api/export").json()["quests"] == []  # ab Version 6: nichts dazu


def test_supplement_xp_and_backup(api, monkeypatch):
    monkeypatch.setattr(logic, "utc_today", lambda: logic.date.fromisoformat(T))
    new = {"name": "Zink", "kind": "check", "period": "week", "target": 1, "today": T, "supplement": True}
    zinc = api.post("/api/quests", json=new).json()["id"]
    for quest_id, delta in [(1, 1), (2, 3), (zinc, 1), (3, 1)]:
        api.post("/api/entries", json={"quest_id": quest_id, "date": T, "today": T, "delta": delta})
    result = day(api)
    assert [q["xp"] for q in result["quests"] + result["weekly"]] == [5, 20, 50, 50, 5]
    assert result["level"]["xp"] == 5 + 20 + 50 + 5
    board = api.get("/api/leaderboard", params={"today": T}).json()
    assert board["week"][0]["xp"] == board["total"][0]["xp"] == 80

    # Zieländerung legt eine neue Zeile an: das Merkmal bleibt.
    new_id = api.put(f"/api/quests/{zinc}", json=new | {"target": 2}).json()["id"]
    backup = api.get("/api/export").json()
    assert backup["version"] == 13 and '"xp"' not in api.get("/api/export").text
    assert [q["supplement"] for q in backup["quests"]] == [True, False, False, False, True]
    assert day(api)["weekly"][-1]["supplement"] is True and new_id == zinc  # erst diese Woche angelegt
    assert api.put(f"/api/quests/{new_id}", json=new | {"target": 2, "supplement": False}).status_code == 200
    assert day(api)["weekly"][-1]["xp"] == 50
    assert restore(api, backup).status_code == 204
    assert [q["supplement"] for q in api.get("/api/export").json()["quests"]] == [True, False, False, False, True]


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
    assert [q["name"] for q in day(api)["weekly"]] == ["Mobility Training", "Tractus-Training", "Ausdauertraining", "Yoga", "Plattfuß-Training", "Balance-Training", "Haltungs-Training", "Hohlkreuz-Training"]
    assert [q["xp"] for q in day(api)["quests"]] == [5, 20, 5, 20, 5]  # Kreatin, Wasser, Eisen, Schritte, Protein-Shake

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


def tractus(api):
    return [q for q in api.get("/api/export").json()["quests"] if q["name"].strip().casefold() == "tractus-training"]


@pytest.mark.parametrize("person, has, count", [("m", False, 1), ("m", True, 1), ("f", False, 0)])
def test_tractus_when_person_is_chosen(api, person, has, count):
    with db.connect() as con:
        con.execute("UPDATE users SET person = NULL")  # wie nach Migration 8
        con.execute("DELETE FROM quests WHERE name = 'Tractus-Training'")
        if has:
            con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) "
                        "VALUES(' TRACTUS-training ', 'check', 1, '', '[]', '2000-01-01', 1, 'week')")
    assert api.put("/api/settings", json={"person": person}).status_code == 204
    assert api.put("/api/settings", json={"person": "m"}).status_code == 409
    assert len(tractus(api)) == count


def test_migration_to_9(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    con.executescript(db.MIGRATION_3 + db.MIGRATION_4 + db.MIGRATION_5 + db.MIGRATION_6 + db.MIGRATION_7 + db.MIGRATION_8)
    con.execute("INSERT INTO users(id, name, name_key, password, person) VALUES"
                "(1, 'A', 'a', 'x', 'm'), (2, 'B', 'b', 'x', 'f'), (3, 'C', 'c', 'x', NULL), (4, 'D', 'd', 'x', 'm')")
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) VALUES"
                "(' tractus-TRAINING ', 'check', 1, '', '[]', '2000-01-01', 4, 'week')")
    con.commit()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
    assert con.execute("SELECT user_id, name, period, target FROM quests WHERE lower(trim(name)) = 'tractus-training' "
                       "ORDER BY user_id").fetchall() == [(1, "Tractus-Training", "week", 1), (4, " tractus-TRAINING ", "week", 1)]


@pytest.mark.parametrize("version", [1, 2, 3, 4, 5])
@pytest.mark.parametrize("person", ["m", "f"])
def test_old_backup_gets_tractus(api, version, person):
    with db.connect() as con:
        con.execute("UPDATE users SET person = ?", (person,))
    backup = api.get("/api/export").json() | {"version": version, "quests": [], "entries": [],
                                              "person": "f" if person == "m" else "m"}  # es zählt das Konto
    assert restore(api, backup).status_code == 204
    assert [q["created_on"] for q in tractus(api)] == ([T] if person == "m" else [])
    again = api.get("/api/export").json() | {"version": version}
    assert restore(api, again).status_code == 204  # schon da: nichts doppelt
    assert len(tractus(api)) == (person == "m")
