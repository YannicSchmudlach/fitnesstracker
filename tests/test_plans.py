import json
import re
import sqlite3
from pathlib import Path

import pytest
from conftest import PASSWORD, client, register
from test_api import old_database

from app import db, logic

T = "2026-03-20"
SETS = [{"name": "Latzug", "sets": [{"weight": 30, "reps": 10}]}]
PLAN = {"name": "Meiner", "person": "f", "days": [
    {"key": "x", "name": "X", "exercises": [{"exercise": "plank", "sets": 2, "reps": [20, 40], "rest": 30}]},
    {"key": "y", "name": "Y", "exercises": [{"name": "Dips", "figure": "crunches", "sets": 3, "reps": [8, 8], "rest": 60}]},
]}


def body(date=T, **extra):
    return {"date": date, "today": T, "name": "n", "exercises": SETS, **extra}


def plans(api, today=T):
    return api.get("/api/plans", params={"today": today}).json()


def export(api):
    return api.get("/api/export").json()


KG = re.compile(r"\d[\s-]*kg", re.I)
# Gespeicherte Trainings verweisen auf diese Schlüssel.
OLD_KEYS = {"core-kurz"} | {f"{who}-{place}-{kind}" for who, places in (
    ("duo", ("gym", "home")), ("frau", ("gym", "home")), ("mann", ("gym", "home", "buero")),
) for place in places for kind in ("ganzkoerper", "split")}


def test_plans_json_is_consistent():
    keys = [p["key"] for p in logic.PLANS["plans"]]
    assert len(set(keys)) == len(keys)
    assert len(OLD_KEYS) == 15 and OLD_KEYS <= set(keys)
    names = {p["name"] for p in logic.PLANS["plans"]}
    for plan in logic.PLANS["plans"]:
        key = plan["key"]
        assert plan["type"] in {"fullbody", "split", "push", "pull", "legs", "core", *logic.GENTLE}, key
        assert plan["for"] in {"m", "f", "duo", "all"}, key
        assert plan["place"] in {"gym", "home", "office", "any"}, key
        summary = plan.get("summary") or ""
        if plan["for"] == "all":
            assert not KG.search(summary), (key, summary)
        assert set(re.findall("„(.+?)“", summary)) <= names, (key, summary)
        needed = {"gym", "home", "office"} if plan["place"] == "any" else {plan["place"]}
        for day in plan["days"]:
            for who in ("m", "f"):
                used = [s["exercise"] or s["name"] for x in day["exercises"] for s in [x.get(who, x)]]
                assert len(set(used)) == len(used), (key, day["key"])
        assert len({d["key"] for d in plan["days"]}) == len(plan["days"])
        for day in plan["days"]:
            for x in day["exercises"]:
                for side in [x["m"], x["f"]] if plan["for"] == "duo" else [x]:
                    for exercise in filter(None, (side["exercise"], side.get("alternative"))):
                        assert needed <= set(logic.CATALOG[exercise]["places"]), (key, exercise)
                    if side.get("alternative"):  # beim Tauschen wird die Zielzahl übernommen
                        units = {logic.CATALOG[side[k]]["unit"] for k in ("exercise", "alternative") if side[k]}
                        assert len(units) == 1, (key, side["alternative"])
                    if plan["for"] == "all":
                        assert not KG.search(side.get("hint") or ""), (key, side["hint"])
                    assert 1 <= side["sets"] <= 20 and side["reps"][0] <= side["reps"][1]
        logic.PlanData.model_validate({"name": plan["name"], "days": [
            {"key": d["key"], "name": d["name"], "exercises": [
                {**(x["m"] | {"rest": x["rest"]} if plan["for"] == "duo" else x)} for x in d["exercises"]]}
            for d in plan["days"]]})


def test_catalog_is_consistent():
    names = [e["name"].casefold() for e in logic.CATALOG.values()]
    assert len(set(names)) == len(names)
    for key, e in logic.CATALOG.items():
        assert e["group"] in {"push", "pull", "legs", "core", "full", *logic.GENTLE}, key
        assert e["load"] in {"kg", "bodyweight", "optional"} and e["unit"] in {"reps", "seconds"}, key
        assert set(e["places"]) <= {"gym", "home", "office"}, key
        assert e["muscles"] and e["steps"], key
        assert (e["load"] == "bodyweight") == (not e["load_hint"]), key


def test_every_exercise_has_its_own_figure():
    static = Path(logic.__file__).parent / "static"
    imported = re.findall(r"from '\./(poses-[a-z-]+\.js)'", (static / "figures.js").read_text(encoding="utf-8"))
    source = "\n".join((static / f).read_text(encoding="utf-8") for f in imported)
    drawn = re.findall(r"^  '?([a-z0-9-]+)'?: \{.*pose:", source, re.M)
    assert sorted(drawn) == sorted(logic.CATALOG)


@pytest.mark.parametrize("kind", ["fullbody", "push", "pull", "legs", "split"])
def test_plans_for_everyone(kind):
    assert any(p["for"] == "all" and p["type"] == kind for p in logic.PLANS["plans"])


def test_mobility_plans(api):
    mobility = [p for p in logic.PLANS["plans"] if p["type"] == "mobility"]
    used = {k for p in mobility for d in p["days"] for x in d["exercises"] for k in (x["exercise"], x["alternative"]) if k}
    assert mobility and {logic.CATALOG[k]["group"] for k in used} == {"mobility"}
    key = mobility[0]["key"]
    assert plans(api)["state"][key]["starter"] is False and plans(api)["care"]["mobility"]
    api.post("/api/workouts", json=body(plan=key, plan_day=mobility[0]["days"][0]["key"]))
    state = plans(api)["state"]
    assert state[key]["starter"] is False and state["mann-gym-split"]["starter"] is True


def test_gentle_plans_have_no_start_phase():
    for kind in logic.GENTLE:
        plan = {"key": "p", "type": kind, "days": [{"key": "a"}]}
        assert logic.plan_state(plan, [], T)["starter"] is False
    care = logic.PLANS["care"]
    assert set(care) == logic.GENTLE and all(c["title"] and c["text"] for c in care.values())


def test_gentle_exercises_have_no_records():
    for group in logic.GENTLE & {e["group"] for e in logic.CATALOG.values()}:
        name = next(e["name"] for e in logic.CATALOG.values() if e["group"] == group)
        workouts = [{"id": i, "date": f"2026-03-0{i}", "exercises": [{"name": name.upper(), "sets": [{"weight": i, "reps": i}]}]}
                    for i in (1, 2)]
        assert logic.records(workouts) == ({1: [], 2: []}, {}, {}), group


def test_next_day_and_start_phase(api):
    key = "mann-gym-split"
    assert plans(api)["state"][key] == {"next": "push", "starter": True, "last": None}
    api.post("/api/workouts", json=body("2026-03-07", plan=key, plan_day="pull"))  # 13 Tage her
    assert plans(api)["state"][key] == {"next": "beine", "starter": True, "last": {"date": "2026-03-07", "day": "pull"}}
    assert plans(api, "2026-03-21")["state"][key]["starter"] is False
    api.post("/api/workouts", json=body(plan=key, plan_day="beine", core="b"))
    state = plans(api)["state"]
    assert state[key]["next"] == "push" and state["core-kurz"]["next"] == "c"
    api.post("/api/workouts", json=body(plan="own-99", plan_day="x", core="zz"))
    assert [(w["plan"], w["core"]) for w in export(api)["workouts"]][-1] == (None, None)


def test_own_plans_settings_and_separation(api):
    key = api.post("/api/plans", json=PLAN).json()["key"]
    number = key.removeprefix("own-")
    assert api.put("/api/settings", json={"plan": key}).status_code == 204
    api.post("/api/workouts", json=body(plan=key, plan_day="x"))
    result = plans(api)
    assert (result["active"], result["person"], result["state"][key]["next"]) == (key, "m", "y")
    assert api.put(f"/api/plans/{number}", json=PLAN | {"name": "Neu"}).status_code == 200
    bad = PLAN | {"days": [PLAN["days"][0]] * 2}
    assert api.post("/api/plans", json=bad).status_code == 422

    other = client()
    register(other, "Zwei")
    assert key not in [p["key"] for p in plans(other)["plans"]]
    assert other.put(f"/api/plans/{number}", json=PLAN).status_code == 404
    assert other.delete(f"/api/plans/{number}", headers={"content-type": "application/json"}).status_code == 404
    assert other.put("/api/settings", json={"plan": key}).status_code == 404
    other.post("/api/workouts", json=body(plan=key, plan_day="x"))
    assert export(other)["workouts"][0]["plan"] is None

    # Backup: eigene Pläne bekommen neue IDs, alle Verweise ziehen mit.
    backup = export(api)
    assert other.post("/api/import", params={"today": T}, json=backup).status_code == 204
    copy = export(other)
    new = f"own-{copy['plans'][0]['id']}"
    assert new != key and copy["active_plan"] == copy["workouts"][0]["plan"] == new and copy["person"] == "m"
    assert export(api) == backup

    assert api.delete(f"/api/plans/{number}", headers={"content-type": "application/json"}).status_code == 204
    assert plans(api)["active"] is None and export(api)["workouts"][0]["plan"] is None


def duo_body(name="Zwei", password=PASSWORD, key="k1", **extra):
    partner = {"name": name, "password": password, "exercises": [{"name": "Latzug", "sets": [{"weight": 15, "reps": 9}]}]}
    return body(key=key, partner=partner, **extra)


@pytest.fixture
def partner(api):
    other = client()
    register(other, "Zwei")
    return other


def test_duo_saves_both_once(api, partner):
    own = api.post("/api/plans", json=PLAN).json()["key"]
    partner.post("/api/workouts", json=body(exercises=[{"name": "Latzug", "sets": [{"weight": 99, "reps": 1}]}]))
    session = api.cookies["ironarc_session"]
    for _ in range(2):  # zweiter Versuch nach verlorener Antwort
        response = api.post("/api/duo", json=duo_body(plan=own, plan_day="x"))
        assert response.status_code == 201 and response.json().keys() == {"id", "records"}
        assert response.json()["records"] == [] and "set-cookie" not in response.headers
    assert api.cookies["ironarc_session"] == session
    mine, theirs = export(api)["workouts"], export(partner)["workouts"]
    assert len(mine) == 1 and len(theirs) == 2 and mine[0]["plan"] == own and theirs[1]["plan"] is None
    assert theirs[1]["exercises"][0]["sets"] == [{"weight": 15, "reps": 9}]
    api.post("/api/duo", json=duo_body(key="k2", plan="duo-gym-split", plan_day="push"))
    assert export(partner)["workouts"][-1]["plan"] == "duo-gym-split"


def test_duo_guest_then_both(api, partner):
    api.post("/api/workouts", json=body(key="k1"))  # als Gast
    assert export(partner)["workouts"] == []
    api.post("/api/duo", json=duo_body())
    assert len(export(api)["workouts"]) == len(export(partner)["workouts"]) == 1


def test_duo_rejects(api, partner, monkeypatch):
    wrong = api.post("/api/duo", json=duo_body(password="falsch-falsch"))
    assert wrong.status_code == 403 and "falsch-falsch" not in wrong.text
    assert api.post("/api/duo", json=duo_body("HELD")).status_code == 422
    assert api.post("/api/duo", json=duo_body(key=None)).status_code == 422
    real = db.insert

    def failing(con, table, row):
        if table == "workouts" and row["user_id"] == 2:
            raise ValueError("kaputt")
        return real(con, table, row)

    monkeypatch.setattr(db, "insert", failing)
    assert api.post("/api/duo", json=duo_body()).status_code == 422
    monkeypatch.setattr(db, "insert", real)
    assert export(api)["workouts"] == export(partner)["workouts"] == []
    for _ in range(5):
        api.post("/api/duo", json=duo_body(password="falsch-falsch"))
    assert api.post("/api/duo", json=duo_body()).status_code == 429
    assert client().post("/api/login", json={"name": "Zwei", "password": PASSWORD}).status_code == 429  # dieselbe Bremse


def test_bodyweight_and_seconds_records(api):
    def save(date, *exercises):
        return api.post("/api/workouts", json=body(date, exercises=[
            {"name": n, "sets": [{"weight": w, "reps": r}], **({"unit": u} if u else {})} for n, w, r, u in exercises])).json()

    save("2026-03-01", ("Crunches", 0, 10, None), ("Plank", 0, 30, "seconds"), ("Latzug", 30, 8, None))
    fresh = save("2026-03-02", ("Crunches", 0, 12, None), ("Plank", 0, 45, "seconds"), ("Latzug", 30, 12, None))["records"]
    assert [(r["name"], r["reps"], r["unit"]) for r in fresh] == [("Crunches", 12, "reps"), ("Plank", 45, "seconds"), ("Latzug", 12, "reps")]
    history = api.get("/api/progress", params={"today": T}).json()["history"]
    assert history["Plank"] == {"kind": "seconds", "points": [{"date": "2026-03-01", "value": 30, "reps": 30}, {"date": "2026-03-02", "value": 45, "reps": 45}]}
    assert history["Latzug"]["kind"] == "kg" and history["Crunches"]["kind"] == "reps"
    backup = export(api)
    assert [e.get("unit") for e in backup["workouts"][0]["exercises"]] == [None, "seconds", None]
    assert api.post("/api/import", params={"today": T}, json=backup).status_code == 204
    assert export(api)["workouts"][0]["exercises"] == backup["workouts"][0]["exercises"]


@pytest.mark.parametrize("version", [1, 2])
def test_old_backup_versions(api, version):
    old = {k: v for k, v in export(api).items() if k not in ("plans", "active_plan", "person")} | {"version": version}
    old["workouts"] = [{"id": 1, "date": T, "name": "alt", "exercises": SETS}]
    api.post("/api/plans", json=PLAN)
    assert api.post("/api/import", params={"today": T}, json=old).status_code == 204
    assert export(api)["plans"] == [] and export(api)["workouts"][0]["plan"] is None


def version3(path):
    con = old_database(path, 2)
    con.executescript(db.MIGRATION_3)
    con.close()


@pytest.mark.parametrize("version", [1, 2, 3])
def test_migration_to_4(tmp_path, monkeypatch, version):
    path = tmp_path / "old.db"
    version3(path) if version == 3 else old_database(path, version).close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 16
    assert con.execute("SELECT name, plan FROM workouts").fetchall() == [("Alt", None)]
    assert json.loads(con.execute("SELECT exercises FROM workouts").fetchone()[0])[0]["name"] == "Kniebeugen"


def test_failed_migration_4_changes_nothing(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    version3(path)
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    monkeypatch.setattr(db, "MIGRATION_4", db.MIGRATION_4 + "SELECT * FROM gibt_es_nicht;")
    with pytest.raises(sqlite3.OperationalError):
        db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 3
    assert "plan" not in [c[1] for c in con.execute("PRAGMA table_info(workouts)")]


def lift(weight):
    return [{"name": "Latzug", "sets": [{"weight": weight, "reps": 5}]}]


def test_duo_answer_has_no_partner_records(api, partner):
    api.post("/api/workouts", json=body("2026-03-01", exercises=lift(50)))
    partner.post("/api/workouts", json=body("2026-03-01", exercises=lift(10)))
    duo = duo_body()  # Partner 15 kg: ein Rekord für ihn, keiner für mich (30 kg)
    assert api.post("/api/duo", json=duo).json()["records"] == []
    assert partner.get("/api/workouts").json()["workouts"][0]["records"][0]["weight"] == 15


def test_duo_core_per_person(api, partner):
    duo = duo_body(plan="duo-gym-split", plan_day="push", core="b")  # Partner hat keinen Core eingetragen
    assert api.post("/api/duo", json=duo).status_code == 201
    assert (export(api)["workouts"][0]["core"], export(partner)["workouts"][0]["core"]) == ("b", None)


def test_start_phase_restarts_after_pause(api):
    key = "mann-gym-split"
    starter = lambda today: plans(api, today)["state"][key]["starter"]
    train = lambda day: api.post("/api/workouts", json=body(day, plan=key, plan_day="push"))
    for day in ("2026-01-01", "2026-01-10", "2026-01-20"):
        train(day)
    assert starter("2026-01-14") and not starter("2026-01-15")  # ab dem ersten Training
    assert not starter("2026-02-16") and starter("2026-02-17")  # 27 bzw. 28 Tage Pause
    train("2026-02-17")
    assert starter("2026-03-02") and not starter("2026-03-03")


def test_own_plans_have_no_start_phase(api):
    key = api.post("/api/plans", json=PLAN).json()["key"]
    assert plans(api)["state"][key]["starter"] is False


def test_next_day_follows_date_not_entry_order(api):
    key = "mann-gym-split"
    api.post("/api/workouts", json=body("2026-03-10", plan=key, plan_day="pull"))
    api.post("/api/workouts", json=body("2026-03-05", plan=key, plan_day="push"))  # nachgetragen
    assert plans(api)["state"][key]["next"] == "beine"


def test_plan_limit(api):
    for _ in range(50):
        assert api.post("/api/plans", json=PLAN).status_code == 201
    assert api.post("/api/plans", json=PLAN).status_code == 422
