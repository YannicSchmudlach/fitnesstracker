import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor

import pytest
from conftest import client, register

from app import db, logic

T = "2026-03-02"
SETS = [{"name": "Kniebeugen", "sets": [{"weight": 61.25, "reps": 5}]}]


def day(api, date=T, today=T):
    return api.get("/api/day", params={"date": date, "today": today}).json()


def add(api, quest_id, delta, date=T, today=T):
    return api.post("/api/entries", json={"quest_id": quest_id, "date": date, "today": today, "delta": delta})


def test_quests(api):
    add(api, 1, 1), add(api, 1, 1), add(api, 2, 0.5), add(api, 2, -0.25)
    result = day(api)
    assert [q["value"] for q in result["quests"]] == [1, 0.25]
    assert result["level"]["xp"] == 5  # Kreatin ist ein Supplement
    assert add(api, 1, 1, date="2026-03-03").status_code == 422

    water = {"name": "Wasser", "kind": "amount", "target": 4, "unit": "l", "steps": [0.25], "today": T}
    add(api, 2, 3, date="2026-03-01")
    new_id = api.put("/api/quests/2", json=water).json()["id"]
    assert new_id != 2 and day(api, "2026-03-01")["quests"][1]["done"]
    assert day(api)["quests"][1] | {"value": 0.25, "target": 4} == day(api)["quests"][1]

    assert api.delete("/api/quests/1", params={"today": T}, headers={"content-type": "application/json"}).status_code == 204
    assert [q["id"] for q in day(api)["quests"]] == [new_id]
    assert day(api, "2026-03-01")["quests"][0]["name"] == "Kreatin"


def test_workouts_and_templates(api):
    body = {"date": T, "today": T, "name": "Legs", "exercises": SETS}
    first = api.post("/api/workouts", json=body).json()
    heavier = [{"name": "Kniebeugen", "sets": [{"weight": 70, "reps": 1}]}]
    second = api.post("/api/workouts", json=body | {"exercises": heavier}).json()
    assert first["records"] == [] and second["records"][0]["weight"] == 70
    assert api.put(f"/api/workouts/{first['id']}", json=body | {"name": "Beine"}).status_code == 200
    assert api.get("/api/progress", params={"today": T}).json()["stats"]["strength"] == 2
    api.delete(f"/api/workouts/{second['id']}", headers={"content-type": "application/json"})
    assert [w["name"] for w in api.get("/api/workouts").json()["workouts"]] == ["Beine"]
    assert api.post("/api/templates", json={"name": "Mein Tag", "exercises": [{"name": "Dips", "sets": 3}]}).status_code == 201


@pytest.mark.parametrize("change", [
    {"date": "2026-03-03"}, {"date": "2026-02-30"}, {"name": " "}, {"exercises": []},
    {"exercises": [{"name": "A", "sets": [{"weight": -1, "reps": 5}]}]},
    {"exercises": [{"name": "A", "sets": [{"weight": 1, "reps": 0}]}]},
    {"exercises": [{"name": "A", "sets": [{"weight": float("nan"), "reps": 5}]}]},
])
def test_invalid_workout(api, change):
    body = {"date": T, "today": T, "name": "x", "exercises": SETS} | change
    response = api.post("/api/workouts", content=json.dumps(body), headers={"content-type": "application/json"})
    assert response.status_code == 422


def test_foreign_requests(api):
    assert api.get("/api/export", headers={"host": "evil.example"}).status_code == 400
    assert api.post("/api/entries", content="{}", headers={"content-type": "text/plain"}).status_code == 415
    assert api.post("/api/entries", json={}, headers={"origin": "http://evil.example"}).status_code == 403


def without_ids(backup):
    names = {q["id"]: q["name"] for q in backup["quests"]}
    out = {k: [{f: v for f, v in row.items() if f != "id"} for row in backup[k]] for k in ("quests", "workouts", "templates")}
    out["entries"] = [(names[e["quest_id"]], e["date"], e["value"]) for e in backup["entries"]]
    return out


def test_import_roundtrip_and_rollback(api, monkeypatch):
    add(api, 1, 1)
    api.post("/api/workouts", json={"date": T, "today": T, "name": "Legs", "exercises": SETS})
    backup = api.get("/api/export").json()
    post = lambda data: api.post("/api/import", params={"today": T}, json=data)
    assert post(backup).status_code == 204
    assert without_ids(api.get("/api/export").json()) == without_ids(backup)
    backup = api.get("/api/export").json()

    orphan = backup | {"entries": [{"quest_id": 99, "date": T, "value": 1}]}
    assert post(orphan).status_code == 422
    assert post(backup | {"version": 11}).status_code == 422

    real = db.insert

    def failing(con, table, row):
        if table == "workouts":
            raise ValueError("kaputt")
        return real(con, table, row)

    monkeypatch.setattr(db, "insert", failing)
    assert post(backup | {"entries": []}).status_code == 422
    assert api.get("/api/export").json() == backup


def workout(date, sets, today="2026-12-26", **extra):
    exercises = [{"name": "Kniebeugen", "sets": [{"weight": 100, "reps": 5}] * sets}]
    return {"date": date, "today": today, "name": "Legs", "exercises": exercises, **extra}


def test_calculation_example(api):
    today = "2026-12-26"
    for quest_id, delta, d in [(1, 1, 20), (2, 3, 20), (1, 1, 22), (1, 1, 24), (2, 3, 24), (1, 1, 26)]:
        add(api, quest_id, delta, f"2026-12-{d}", today)
    for d, sets in [(21, 2), (23, 20), (23, 20), (25, 1), (26, 1)]:
        assert api.post("/api/workouts", json=workout(f"2026-12-{d}", sets)).status_code == 201
    result = api.get("/api/progress", params={"today": today}).json()
    assert result["level"] == {"level": 3, "xp": 430, "into": 130, "need": 300}
    assert result["streak"] == 4
    assert result["stats"] == {"strength": 44, "discipline": 6, "consistency": 4}
    later = api.get("/api/progress", params={"today": "2026-12-29"}).json()
    assert (later["streak"], later["stats"]["consistency"]) == (0, 4)


def test_retry_with_same_key_saves_once(api):
    first = api.post("/api/workouts", json=workout(T, 1, T, key="abc")).json()
    again = api.post("/api/workouts", json=workout(T, 3, T, key="abc")).json()
    assert first["id"] == again["id"]
    stored = api.get("/api/export").json()["workouts"]
    assert len(stored) == 1 and len(stored[0]["exercises"][0]["sets"]) == 3
    assert "key" not in stored[0] and "client_key" not in stored[0]
    api.post("/api/workouts", json=workout(T, 1, T))
    api.post("/api/workouts", json=workout(T, 1, T, key="def"))
    assert len(api.get("/api/export").json()["workouts"]) == 3


def test_quest_keeps_place_after_goal_change(api):
    water = {"name": "Wasser", "kind": "amount", "target": 4, "unit": "l", "steps": [0.25], "today": T}
    api.post("/api/quests", json={"name": "Dehnen", "kind": "check", "today": T})
    api.put("/api/quests/2", json=water)
    names = lambda: [q["name"] for q in day(api)["quests"]]
    assert names() == ["Kreatin", "Wasser", "Dehnen"]
    backup = api.get("/api/export").json()
    assert api.post("/api/import", params={"today": T}, json=backup).status_code == 204
    api.post("/api/quests", json={"name": "Neu", "kind": "check", "today": T})
    assert names() == ["Kreatin", "Wasser", "Dehnen", "Neu"]


def test_limits(api):
    add(api, 2, -5), add(api, 2, 0.5), add(api, 2, -5)
    assert day(api)["quests"][1]["value"] == 0
    kind = {"name": "x", "kind": "amount", "target": 1, "steps": [1], "today": T}
    assert api.put("/api/quests/1", json=kind).status_code == 422
    huge = 10**30
    body = {"content-type": "application/json"}
    assert api.put(f"/api/quests/{huge}", json=kind).status_code == 422
    assert api.delete(f"/api/quests/{huge}", params={"today": T}, headers=body).status_code == 422
    assert api.put(f"/api/workouts/{huge}", json=workout(T, 1, T)).status_code == 422
    assert api.delete(f"/api/workouts/{huge}", headers=body).status_code == 422
    assert api.delete(f"/api/templates/{huge}", headers=body).status_code == 422
    assert api.get("/api/export").headers["content-disposition"] == "attachment"


@pytest.mark.parametrize("change", [
    {"workouts": [{"id": 1, "date": "2026-03-03", "name": "x", "exercises": SETS}]},
    {"workouts": [{"id": 1, "date": T, "name": "x", "exercises": SETS}] * 2},
    {"entries": [{"quest_id": 1, "date": "2026-03-03", "value": 1}]},
    {"templates": [{"id": 1, "name": "x", "exercises": [{"name": "A", "sets": 1}]}] * 2},
])
def test_bad_import(api, change):
    backup = api.get("/api/export").json()
    assert api.post("/api/import", params={"today": T}, json=backup | change).status_code == 422
    assert api.get("/api/export").json() == backup


def old_database(path, version=1):
    """Stand user_version 1 oder 2 mit je einem Eintrag."""
    con = sqlite3.connect(path)
    con.executescript(db.SCHEMA)
    if version == 2:
        con.executescript(db.MIGRATION_2)
    con.execute("INSERT INTO workouts(id, date, name, exercises) VALUES(7, ?, 'Alt', ?)", (T, json.dumps(SETS)))
    con.execute("INSERT INTO entries VALUES(1, ?, 1)", (T,))
    con.commit()
    return con


@pytest.mark.parametrize("version", [1, 2])
def test_first_account_takes_over_old_data(tmp_path, monkeypatch, version):
    path = tmp_path / "old.db"
    old_database(path, version).close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    for _ in range(2):  # zweiter Start: nichts zu tun
        with client() as api:
            pass
    assert sqlite3.connect(path).execute("PRAGMA user_version").fetchone()[0] == 13
    assert api.get("/api/session").json() == {"user": None, "unclaimed": True}
    second = client()
    with ThreadPoolExecutor(2) as pool:  # gleichzeitig: nur eines darf die Daten bekommen
        assert [r.status_code for r in pool.map(register, [api, second], ["Eins", "Zwei"])] == [201, 201]
    backups = [c.get("/api/export").json() for c in (api, second)]
    old, new = sorted(backups, key=lambda b: not b["workouts"])
    assert [w["name"] for w in old["workouts"]] == ["Alt"] and new["workouts"] == [] and new["entries"] == []
    assert old["entries"] == [{"quest_id": 1, "date": T, "value": 1}]
    for backup in backups:
        assert [q["name"] for q in backup["quests"]] == ["Kreatin", "Wasser", "Mobility Training", "Tractus-Training"]
    assert api.get("/api/session").json()["unclaimed"] is False


def test_fresh_install_has_nothing_to_claim():
    with client() as api:
        assert api.get("/api/session").json() == {"user": None, "unclaimed": False}


@pytest.mark.parametrize("version", [1, 2])
def test_failed_migration_changes_nothing(tmp_path, monkeypatch, version):
    path = tmp_path / "old.db"
    old_database(path, version).close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    monkeypatch.setattr(db, "MIGRATION_3", db.MIGRATION_3 + "SELECT * FROM gibt_es_nicht;")
    with pytest.raises(sqlite3.OperationalError):
        db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == version
    assert "user_id" not in [c[1] for c in con.execute("PRAGMA table_info(workouts)")]
    assert ("client_key" in [c[1] for c in con.execute("PRAGMA table_info(workouts)")]) == (version == 2)


def test_catalog_is_separate_and_compressed(api):
    response = api.get("/api/exercises")
    assert response.headers["content-encoding"] == "gzip" and response.headers["cache-control"] == "no-store"
    assert set(response.json()) == set(logic.CATALOG) and "figure" not in next(iter(response.json().values()))
    assert "exercises" not in api.get("/api/plans", params={"today": T}).json()
    with client() as anonymous:
        assert anonymous.get("/api/exercises").status_code == 401
    page = api.get("/style.css")
    assert page.headers["content-encoding"] == "gzip" and page.headers["x-content-type-options"] == "nosniff"
    assert api.get("/style.css", headers={"if-none-match": page.headers["etag"]}).status_code == 304
