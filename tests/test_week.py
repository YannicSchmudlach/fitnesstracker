"""Wochenplan (Version 9)."""

import json
import sqlite3

import pytest
from conftest import client, register
from test_api import old_database
from test_plans import PLAN, T, export, plans

from app import db, logic

FIXED = {"weekday": 0, "time": "18:00", "plan": "mann-gym-split", "day": "push"}


def put(api, *slots, **extra):
    return api.put("/api/settings", json={"schedule": list(slots), **extra})


def slot(weekday=0, plan="mann-gym-split", day=None, time=None):
    return {"weekday": weekday, "time": time, "plan": plan, "day": day}


def restore(api, backup):
    return api.post("/api/import", params={"today": T}, json=backup)


# Woche ab Mo 28.12.2026 (über den Jahreswechsel), "heute" ist Do 31.12.
MON, TUE, WED, THU, SUN, NEXT_MON = "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-03", "2027-01-04"
PLANS = [{"key": "gk", "name": "Ganzkörper", "days": [{"key": "a", "name": "A"}, {"key": "b", "name": "B"}]},
         {"key": "ppl", "name": "Split", "days": [{"key": "push", "name": "Push"}, {"key": "pull", "name": "Pull"}]}]


def week(slots, *workouts, today=THU, next_day="b"):
    done = [{"id": n, "date": d, "plan": p, "plan_day": k, "name": k or "Frei"} for n, (d, p, k) in enumerate(workouts)]
    return logic.occurrences(slots, done, PLANS, {"gk": {"next": next_day}, "ppl": {"next": "push"}}, today)


def short(items):
    return [(o["date"][5:], o["name"], o["slot"] is not None, o["done"], o["done_on"] and o["done_on"][5:]) for o in items]


def this_week(items):
    return short(o for o in items if o["date"] <= SUN)


def test_covered_same_day():
    result = week([slot(3, "ppl", "push"), slot(3, "ppl")], (THU, "ppl", "push"))
    assert this_week(result) == [("12-31", "push", True, True, None), ("12-31", "Push", True, False, None)]
    assert result[0]["slot"]["day"] == "push"  # feste Tage zuerst


def test_done_early_and_late():
    # Montags-Training deckt den Donnerstag (vorziehen) und erscheint selbst am Montag.
    assert this_week(week([slot(3, "ppl", "pull")], (MON, "ppl", "pull"), today=TUE)) == [
        ("12-28", "pull", False, True, None), ("12-31", "pull", True, True, "12-28")]
    # Nachholen am Donnerstag.
    assert this_week(week([slot(0, "ppl", "pull")], (THU, "ppl", "pull"))) == [
        ("12-28", "pull", True, True, "12-31"), ("12-31", "pull", False, True, None)]


def test_one_workout_one_slot_nearest_earlier():
    # Di liegt gleich weit von Mo und Mi: der frühere zählt, nur einer.
    result = this_week(week([slot(0, "ppl", "pull"), slot(2, "ppl", "pull")], (TUE, "ppl", "pull")))
    assert [(d, done) for d, _, planned, done, _ in result if planned] == [("12-28", True), ("12-30", False)]
    # Erst dasselbe Datum, dann der Rest.
    result = week([slot(0, "ppl", "pull"), slot(2, "ppl", "pull")], (MON, "ppl", "pull"), (TUE, "ppl", "pull"))
    assert [(o["done"], o["done_on"]) for o in result if o["slot"] and o["date"] <= SUN] == [(True, None), (True, TUE)]


def test_fixed_day_does_not_fit():
    assert this_week(week([slot(3, "ppl", "push")], (THU, "ppl", "pull"), (MON, "gk", "a"))) == [
        ("12-28", "a", False, True, None), ("12-31", "Push", True, False, None), ("12-31", "pull", False, True, None)]


def test_rotation_over_two_weeks():
    slots = [slot(0, "gk"), slot(3, "gk"), slot(5, "gk")]
    assert [o["name"] for o in week(slots)] == ["Ganzkörper", "B", "A", "B", "A", "B"]
    # Vorgezogen: der Termin zählt nicht mehr als offen, der Wechsel geht beim nächsten weiter.
    result = week(slots, (TUE, "gk", "a"), today=WED)
    assert short(result)[:4] == [("12-28", "a", True, True, "12-29"), ("12-29", "a", False, True, None),
                                 ("12-31", "B", True, False, None), ("01-02", "A", True, False, None)]


def test_sunday_and_monday_are_different_weeks():
    result = week([slot(0, "gk"), slot(6, "ppl", "pull")], (SUN, "gk", "a"), (NEXT_MON, "ppl", "pull"), today=NEXT_MON)
    # Die Woche beginnt am 04.01.: das Sonntagstraining davor zählt nicht.
    assert [(o["date"], o["done"]) for o in result if o["plan"] == "gk"] == [(NEXT_MON, False), ("2027-01-11", False)]
    result = week([slot(0, "gk")], (SUN, "gk", "a"), today=SUN)
    assert [(o["date"], o["done"], o["done_on"]) for o in result] == [(MON, True, SUN), (SUN, True, None), (NEXT_MON, False, None)]


def test_workout_without_slot_and_unknown_plan():
    result = week([slot(0, "weg")], (TUE, None, None))
    assert result == [{"date": TUE, "slot": None, "plan": None, "day": None, "name": "Frei", "time": None,
                       "done": True, "done_on": None}]


def test_api_delivers_week_without_unknown_slots(api):
    put(api, FIXED)
    with db.connect() as con:
        con.execute("UPDATE users SET schedule = ?", (json.dumps([FIXED, slot(plan="weg")]),))
    result = plans(api)
    assert result["schedule"] == [FIXED]
    assert [(o["date"], o["plan"], o["done"]) for o in result["week"]] == [
        (date, "mann-gym-split", False) for date in (result["week"][0]["date"], result["week"][1]["date"])]


def test_migration_9_to_10(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    for n in range(3, 10):
        con.executescript(getattr(db, f"MIGRATION_{n}"))
    con.execute("INSERT INTO users(name, name_key, password) VALUES('Alt', 'alt', 'x')")
    con.commit()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 14
    assert json.loads(con.execute("SELECT schedule FROM users").fetchone()[0]) == []


def test_set_and_read_sorted(api):
    assert plans(api)["schedule"] == []
    late, early, untimed = slot(2, time="19:00"), slot(2, day="pull", time="07:00"), slot(2, day="push")
    # plan und schedule zusammen; weggelassene time/day werden null
    assert put(api, untimed, late, early, {"weekday": 0, "plan": "mann-gym-split"}, plan="mann-gym-split").status_code == 204
    result = plans(api)
    assert result["schedule"] == [slot(0), early, late, untimed] and result["active"] == "mann-gym-split"
    assert api.put("/api/settings", json={"plan": None}).status_code == 204
    assert len(plans(api)["schedule"]) == 4


@pytest.mark.parametrize("slots, status", [
    ([slot(time="24:00")], 422), ([slot(time="7:00")], 422), ([slot(weekday=7)], 422), ([slot(weekday=-1)], 422),
    ([slot(), slot(time="08:00")], 422), ([slot(n % 7, day=str(n)) for n in range(29)], 422),
    ([slot(plan="nix")], 404), ([slot(plan="own-99")], 404), ([slot(day="nix")], 404), (None, 422),
])
def test_bad_schedule_changes_nothing(api, slots, status):
    put(api, FIXED)
    response = api.put("/api/settings", json={"schedule": slots, "plan": "mann-gym-split"})
    assert response.status_code == status
    result = plans(api)
    assert result["schedule"] == [FIXED] and result["active"] is None


def test_duplicate_message(api):
    assert "schon im Plan" in put(api, slot(), slot()).json()["detail"]


def test_own_plan_change_and_delete(api):
    key = api.post("/api/plans", json=PLAN).json()["key"]
    number = key.removeprefix("own-")
    assert put(api, slot(0, key, "x"), slot(1, key, "y"), slot(2, key), FIXED).status_code == 204
    assert api.put(f"/api/plans/{number}", json=PLAN | {"days": PLAN["days"][:1]}).status_code == 200
    assert [s["day"] for s in plans(api)["schedule"] if s["plan"] == key] == ["x", None]
    assert api.delete(f"/api/plans/{number}", headers={"content-type": "application/json"}).status_code == 204
    assert plans(api)["schedule"] == [FIXED]


def test_backup_rewrites_own_plans_and_separates_accounts(api):
    key = api.post("/api/plans", json=PLAN).json()["key"]
    put(api, slot(1, key, "y"), FIXED)
    backup = export(api)
    assert backup["version"] == 11 and len(backup["schedule"]) == 2

    other = client()
    register(other, "Zwei")
    assert put(other, slot(1, key, "y")).status_code == 404 and plans(other)["schedule"] == []
    assert restore(other, backup).status_code == 204
    new = f"own-{export(other)['plans'][0]['id']}"
    assert new != key and plans(other)["schedule"] == [FIXED, slot(1, new, "y")]
    assert plans(api)["schedule"] == [FIXED, slot(1, key, "y")]

    unknown = backup | {"schedule": [slot(plan="own-12345"), slot(plan="nix"), slot(day="nix"), FIXED | {"weekday": 3}]}
    assert restore(api, unknown).status_code == 204
    assert plans(api)["schedule"] == [FIXED | {"weekday": 3}]


def test_old_backup_keeps_builtin_slots(api):
    key = api.post("/api/plans", json=PLAN).json()["key"]
    put(api, slot(1, key, "y"), FIXED)
    old = {k: v for k, v in export(api).items() if k != "schedule"} | {"version": 6}
    assert restore(api, old).status_code == 204
    assert plans(api)["schedule"] == [FIXED]


def test_variant_workout_covers_slot():
    home = "mann-home-split"
    variant = [{"key": k, "name": k, "days": [{"key": "push", "name": "Push"}]} for k in ("mann-gym-split", home)]
    done = [{"id": 1, "date": THU, "plan": home, "plan_day": "push", "name": "Push"}]
    state = {p["key"]: {"next": "push"} for p in variant}
    result = logic.occurrences([slot(3, "mann-gym-split", "push")], done, variant, state, THU)
    assert [(o["done"], o["slot"] is not None) for o in result if o["date"] <= SUN] == [(True, True)]
    # Gleiches Datum: der exakt gleiche Plan geht vor.
    both = done + [{"id": 2, "date": THU, "plan": "mann-gym-split", "plan_day": "push", "name": "Gym"}]
    result = logic.occurrences([slot(3, "mann-gym-split", "push")], both, variant, state, THU)
    assert [(o["name"], o["slot"] is not None) for o in result if o["date"] <= SUN] == [("Gym", True), ("Push", False)]
