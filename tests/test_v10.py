import json
import sqlite3

import pytest

from app import db, logic
from conftest import client, register
from test_api import old_database

T = "2026-12-28"
MID = [2] * 10  # alle Werte starten bei 50
SETS = lambda name, n: {"name": name, "sets": [{"weight": 0, "reps": 5}] * n}


def quiz(api, answers=MID, today=T):
    return api.put("/api/fitness", json={"answers": answers, "today": today})


def profile(api, today=T):
    return api.get("/api/progress", params={"today": today}).json()["fitness"]


def quest(name, **extra):
    return {"id": extra.pop("id", 1), "name": name, "kind": "check", "target": 1, "unit": "", "steps": [],
            "period": "day", "created_on": "2000-01-01", "deleted_on": None, **extra}


def test_migration_10_to_11(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    for n in range(3, 11):
        con.executescript(getattr(db, f"MIGRATION_{n}"))
    con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x')")
    insert = ("INSERT INTO quests(name, kind, target, unit, steps, created_on, deleted_on, user_id) "
              "VALUES(?, 'amount', 1, ?, '[1]', date('now', ?), ?, 1)")
    for row in (("neu", " Schritte ", "+3 day", None), ("alt", "schritte", "-9 day", None),
                ("weg", "Schritte", "+3 day", "2000-01-01"), ("km", "km", "+3 day", None)):
        con.execute(insert, row)
    con.commit()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
    assert con.execute("SELECT fitness FROM users").fetchone() == (None,)
    rows = dict(con.execute("SELECT name, CAST(julianday(created_on) - julianday(date('now', '+2 hours')) AS INT) "
                            "FROM quests WHERE name IN ('neu', 'alt', 'weg', 'km')"))
    assert rows["neu"] == 0 and rows["alt"] <= -9 and rows["weg"] >= 2 and rows["km"] >= 2


def test_quiz_scores_and_person():
    assert logic.fitness_start([0] * 10) == dict.fromkeys(logic.AXES, 10)
    assert logic.fitness_start([4] * 10) == dict.fromkeys(logic.AXES, 90)
    assert logic.fitness_start([4, 4, 3, 1, 0, 1, 2, 2, 0, 0]) == {
        "body": 90, "cardio": 50, "endurance": 20, "flexibility": 50, "strength": 10}
    assert [q["axis"] for q in logic.quiz("m")] == [a for a in logic.AXES for _ in range(2)]
    assert all(len(q["answers"]) == 5 for p in ("m", "f") for q in logic.quiz(p))
    assert logic.quiz("m")[8]["answers"][4] == "mehr als 25" and logic.quiz("f")[8]["answers"][4] == "mehr als 15"


@pytest.mark.parametrize("answers", [[2] * 9, [2] * 11, [5] + [2] * 9, [-1] + [2] * 9, ["2"] * 10, [2.5] * 10, [True] * 10])
def test_bad_answers(api, answers):
    assert quiz(api, answers).status_code == 422 and profile(api) is None


def test_quiz_saves_profile(api):
    assert api.get("/api/day", params={"date": T, "today": T}).json()["no_fitness"] is True
    result = quiz(api)
    assert result.status_code == 200 and result.json() == profile(api)
    assert result.json()["date"] == T and result.json()["start"] == result.json()["now"] == 50
    assert [a["name"] for a in result.json()["axes"]] == ["Körper", "Cardio", "Ausdauer", "Beweglichkeit", "Kraft"]
    assert api.get("/api/day", params={"date": T, "today": T}).json()["no_fitness"] is False
    with db.connect() as con:
        con.execute("UPDATE users SET person = NULL")
    assert quiz(api).status_code == 409


def test_points_per_axis_and_daily_cap():
    steps = quest("Schritte", id=2, kind="amount", target=10000, unit="Schritte")
    water = quest("Wasser", id=3, kind="amount", target=3, unit="l")
    quests = [quest("Ausdauertraining", period="week", target=2), steps, water, quest("Yoga", id=4, period="week")]
    entries = [{"quest_id": 1, "date": T, "value": 1}, {"quest_id": 2, "date": T, "value": 5000},
               {"quest_id": 3, "date": T, "value": 3}]
    gentle = next(e["name"] for e in logic.CATALOG.values() if e["group"] == "yoga")
    workouts = [{"date": T, "exercises": [SETS("Bankdrücken", 10), SETS("Eigene Übung", 20), SETS(gentle, 4)]}]
    points = logic.fitness_points(T, quests, entries, workouts)
    assert points == {"strength": 1, "flexibility": 0.5, "endurance": 1, "cardio": pytest.approx(0.8),
                      "body": pytest.approx(0.875)}
    # Yoga-Quest und sanfte Sätze werden nicht addiert
    ticked = logic.fitness_points(T, quests, entries + [{"quest_id": 4, "date": T, "value": 1}], workouts)
    assert ticked["flexibility"] == 1
    # vor dem Startdatum zählt nichts, halb volles Wasser auch nicht
    assert set(logic.fitness_points("2026-12-29", quests, entries, workouts).values()) == {0}
    half = [{"quest_id": 3, "date": T, "value": 2}]
    assert logic.fitness_points(T, quests, half, [])["body"] == 0


def test_now_never_below_start_nor_above_100():
    start = {"date": T, "start": dict.fromkeys(logic.AXES, 90) | {"strength": 10}}
    assert [a["now"] for a in logic.fitness_view(start, [], [], [], T)["axes"]] == [90, 90, 90, 90, 10]
    workouts = [{"date": f"2027-{m:02}-{d:02}", "exercises": [SETS("A", 40)]} for m in range(1, 13) for d in range(1, 29)]
    view = logic.fitness_view(start, [], [], workouts[:100], T)
    assert view["axes"][4] == {"key": "strength", "name": "Kraft", "start": 10, "now": 67}  # 100 Punkte: 63 % des Wegs
    many = logic.fitness_view(start, [], [], [w | {"date": f"{y}{w['date'][4:]}"} for y in range(2027, 2047) for w in workouts], T)
    assert all(a["start"] <= a["now"] <= 100 for a in many["axes"]) and many["axes"][4]["now"] == 100
    assert logic.fitness_view(None, [], [], [], T) is None


def test_private_and_separate(api):
    quiz(api, [4] * 10)
    board = api.get("/api/leaderboard", params={"today": logic.utc_today().isoformat()})
    assert "fitness" not in board.text and '"start"' not in board.text
    other = client()
    register(other, "Zwei", person="f")
    assert profile(other) is None and api.get("/api/export").json()["fitness"]["start"]["body"] == 90
    assert other.get("/api/export").json()["fitness"] is None


def test_backup(api):
    quiz(api)
    backup = api.get("/api/export").json()
    assert backup["version"] == 13 and backup["fitness"] == {"date": T, "start": dict.fromkeys(logic.AXES, 50)}
    restore = lambda data: api.post("/api/import", params={"today": T}, json=data)
    for bad in ({"date": "2026-12-29"}, {"date": "2026-13-01"}, {"start": backup["fitness"]["start"] | {"body": 101}},
                {"start": {"body": 1}}):
        assert restore(backup | {"fitness": backup["fitness"] | bad}).status_code == 422
    old = {k: v for k, v in backup.items() if k != "fitness"} | {"version": 7}
    quiz(api, [4] * 10)
    assert restore(old).status_code == 204 and profile(api)["start"] == 90  # ältere Backups lassen es stehen
    assert restore(backup).status_code == 204 and profile(api)["start"] == 50


def test_tractus_has_three_days():
    days = logic.BUILTIN_PLANS["alle-home-roller-tractus"]["days"]
    assert [(d["key"], d["minutes"], len(d["exercises"])) for d in days] == [("a", 23, 7), ("b", 9, 5), ("c", 17, 5)]
    assert all(x["exercise"] in logic.CATALOG for d in days for x in d["exercises"])


@pytest.mark.parametrize("name", ["Laufen", "Lauftraining", "Dauerlauf", "Lauf", "10 km Lauf", "Schwimmen", "Rad fahren",
                                  "Radtour", "Radfahren", "Joggen", "Ausdauertraining"])
def test_endurance_names(name):
    assert logic.ENDURANCE_NAME.search(name)


@pytest.mark.parametrize("name", ["Ablauf", "Ablaufplan", "Nicht verlaufen", "Radieschen essen", "Gerade sitzen", "Lesen"])
def test_no_endurance_names(name):
    assert not logic.ENDURANCE_NAME.search(name)


@pytest.mark.parametrize("unit", ["l", "L", "Liter", " liter "])
def test_water_units(unit):
    water = quest("Wasser", kind="amount", target=3, unit=unit)
    assert logic.fitness_points(T, [water], [{"quest_id": 1, "date": T, "value": 3}], [])["body"] == 0.25


def test_points_after_rename_delete_and_new_target(api):
    yesterday = "2026-12-27"
    tick = lambda i, date, delta: api.post("/api/entries", json={"quest_id": i, "date": date, "today": T, "delta": delta})
    new = lambda **data: api.post("/api/quests", json={**data, "today": T}).json()["id"]
    run = new(name="Ausdauertraining", kind="check", target=2, period="week")
    steps = new(name="Schritte", kind="amount", target=10000, unit="Schritte", steps=[1000])
    old_steps = steps
    with db.connect() as con:
        con.execute("UPDATE quests SET created_on = '2000-01-01'")
    for date in (yesterday, T):
        assert tick(run, date, 1).is_success
    assert tick(steps, yesterday, 5000).is_success
    edit = {"name": "Joggen", "kind": "check", "target": 2, "period": "week", "today": T}
    run = api.put(f"/api/quests/{run}", json=edit).json()["id"]
    assert api.delete(f"/api/quests/{run}", params={"today": T}, headers={"content-type": "application/json"}).is_success
    goal = {"name": "Schritte", "kind": "amount", "target": 5000, "unit": "Schritte", "steps": [1000], "today": T}
    steps = api.put(f"/api/quests/{steps}", json=goal).json()["id"]
    assert steps != old_steps and tick(steps, T, 5000).is_success
    with db.connect() as con:
        data = [db.rows(con, table, 1) for table in ("quests", "entries", "workouts")]
    points = logic.fitness_points("2026-12-01", *data)
    # gestern zählt trotz Löschen; gestern halb (altes Ziel 10.000), heute voll (neues Ziel 5.000)
    assert points["endurance"] == 1 and points["cardio"] == pytest.approx(0.6 + 0.4 * 1.5)


def test_migration_11_to_12(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    for n in range(3, 12):
        con.executescript(getattr(db, f"MIGRATION_{n}"))
    con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x'), (2, 'B', 'b', 'x')")
    con.execute("INSERT INTO quests(name, kind, target, unit, steps, created_on, user_id, period) VALUES"
                "(' PLATTFUß-training ', 'check', 3, '', '[]', '2000-01-01', 2, 'week')")
    con.commit()
    before = con.execute("SELECT * FROM quests ORDER BY id").fetchall()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
    after = con.execute("SELECT * FROM quests ORDER BY id").fetchall()
    assert [row[:len(before[0])] for row in after[:len(before)]] == before and len(after) == len(before) + 9  # dazu Balance, Haltung, Hohlkreuz und Protein-Shake
    assert con.execute("SELECT user_id, name, period, target, created_on FROM quests WHERE name = 'Plattfuß-Training'").fetchall() == [(
        1, "Plattfuß-Training", "week", 1, "2000-01-01")]


def test_version_8_backup_gets_feet(api):
    old = api.get("/api/export").json() | {"version": 8}
    feet = lambda: [q["created_on"] for q in api.get("/api/export").json()["quests"] if q["name"] == "Plattfuß-Training"]
    restore = lambda data: api.post("/api/import", params={"today": T}, json=data)
    assert restore(old).status_code == 204 and feet() == [T]
    again = api.get("/api/export").json()
    assert restore(again | {"version": 8}).status_code == 204 and feet() == [T]  # schon da: nichts doppelt
    assert restore(old | {"version": 9}).status_code == 204 and feet() == []  # dort gelöscht bleibt gelöscht
