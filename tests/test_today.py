"""Version 11: „Heute“ neu (Tagesstand, Monatskalender, Quest-Bild)."""

from datetime import date, timedelta

from app import db
from tests.conftest import client, register

T = "2026-03-10"
Y = "2026-03-09"
SETS = [{"name": "Kniebeuge", "sets": [{"weight": 40.0, "reps": 8}, {"weight": 40.0, "reps": 0}]}]


def day(api, on=T):
    return api.get("/api/day", params={"date": on, "today": T}).json()


def tick(api, quest_id, delta, on):
    assert api.post("/api/entries", json={"quest_id": quest_id, "date": on, "today": T, "delta": delta}).status_code == 204


def train(api, on):
    assert api.post("/api/workouts", json={"date": on, "today": T, "name": "Beine", "exercises": SETS}).status_code == 201


def month(api, value="2026-03"):
    return api.get("/api/month", params={"month": value, "today": T})


def quest(api, **extra):
    return {"name": "Obst", "kind": "check", "today": T, **extra}


def test_day_has_last7_counts_and_workouts(api):
    train(api, T)
    tick(api, 1, 1, Y)
    tick(api, 2, 3, Y)
    tick(api, 1, 1, "2026-03-08")
    data = day(api)
    assert [d["date"] for d in data["last7"]] == [(date(2026, 3, 4) + timedelta(i)).isoformat() for i in range(7)]
    assert [d["counts"] for d in data["last7"]] == [False] * 5 + [True, True]
    assert data["counts"] and data["workouts"] == [{"name": "Beine", "sets": 1}]
    assert day(api, Y)["counts"] and day(api, Y)["workouts"] == []
    assert not day(api, "2026-03-08")["counts"]


def test_weekly_quests_carry_value(api):
    """Der Browser rechnet den Tipp sofort vor, dafür braucht er den Stand des Tages."""
    assert day(api)["weekly"][0]["value"] == 0
    tick(api, 3, 1, T)
    assert day(api)["weekly"][0]["value"] == 1


def test_month(api):
    train(api, T)
    train(api, T)
    train(api, "2026-02-27")
    tick(api, 1, 1, Y)
    tick(api, 2, 3, Y)
    tick(api, 1, 1, "2026-03-08")
    months = {"2026-02": 1, "2026-03": 2}  # alle Monate, egal welcher gefragt ist
    assert month(api).json() == {"first": "2026-02-27", "workouts": {T: 2}, "months": months, "full": [Y]}
    assert month(api, "2026-02").json() == {"first": "2026-02-27", "workouts": {"2026-02-27": 1}, "months": months, "full": []}
    assert month(api, "2026-04").json() == {"first": "2026-02-27", "workouts": {}, "months": months, "full": []}
    # Ein Haken mit späterem Datum (Uhr verstellt) zählt nicht.
    assert api.get("/api/month", params={"month": "2026-03", "today": "2026-03-08"}).json()["full"] == []
    for wrong in ("2026-3", "2026-13", "2026-03-01", "x", ""):
        assert month(api, wrong).status_code == 422
    with client() as other:
        register(other, "Zweite")
        assert month(other).json() == {"first": T, "workouts": {}, "months": {}, "full": []}
    with client() as guest:
        assert month(guest).status_code == 401


def test_art_is_saved_changed_and_backed_up(api):
    made = api.post("/api/quests", json=quest(api, art="read")).json()["id"]
    art = lambda: next(q["art"] for q in day(api)["quests"] if q["name"] == "Obst")
    assert art() == "read"
    assert api.put(f"/api/quests/{made}", json=quest(api, art="water")).status_code == 200
    assert art() == "water"
    assert api.post("/api/quests", json=quest(api, art="<svg>")).status_code == 422

    amount = quest(api, name="Saft", kind="amount", target=2, unit="l", steps=[1])
    old = api.post("/api/quests", json={**amount, "today": Y}).json()["id"]
    changed = api.put(f"/api/quests/{old}", json={**amount, "target": 3, "art": "creatine"}).json()["id"]
    assert changed != old and next(q["art"] for q in day(api)["quests"] if q["id"] == changed) == "creatine"

    backup = api.get("/api/export").json()
    assert backup["version"] == 10
    restore = lambda data: api.post("/api/import", params={"today": T}, json=data).status_code
    assert restore(backup) == 204 and art() == "water"
    for row in backup["quests"]:
        del row["art"]
    assert restore(backup | {"version": 9}) == 204 and art() == ""


def test_auto_steps_needs_connection_with_activity(api):
    assert day(api)["auto_steps"] is False
    with db.connect() as con:
        con.execute("INSERT INTO withings(user_id, withings_id, access, refresh, expires) VALUES(1, 'w', 'a', 'r', 0)")
    assert day(api)["auto_steps"] is False
    with db.connect() as con:
        con.execute("UPDATE withings SET activity = 1")
    assert day(api)["auto_steps"] is True
