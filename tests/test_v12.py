"""Varianten je Ort und Vorschläge (Version 12)."""

from conftest import client, register
from test_plans import T, body, plans

from app import logic


def test_variant_groups():
    groups = {tuple(sorted(v.values())) for v in logic.VARIANTS.values()}
    assert groups == {
        tuple(sorted(f"{who}-{place}-{kind}" for place in places))
        for who, places in (("mann", ("gym", "home", "buero")), ("frau", ("gym", "home")), ("duo", ("gym", "home")))
        for kind in ("ganzkoerper", "split")
    }
    assert logic.VARIANTS["mann-gym-split"]["office"] == "mann-buero-split"
    assert not any(k.startswith("alle-") for k in logic.VARIANTS)


def test_next_day_across_variants(api):
    api.post("/api/workouts", json=body(plan="mann-home-split", plan_day="push"))
    state = plans(api)["state"]
    assert state["mann-gym-split"] == state["mann-home-split"] == {"next": "pull", "starter": True, "last": {"date": T, "day": "push"}}
    assert state["mann-gym-ganzkoerper"]["next"] == "a"


def workout(*sets, date=T):
    return [{"date": date, "id": 1, "exercises": [{"name": n, "sets": [{"weight": w, "reps": r} for w, r in s], **extra}
                                                  for n, s, extra in sets]}]


def plan(place, *exercises):
    return [{"place": place, "days": [{"exercises": [
        {"exercise": key, "sets": 3, "reps": reps} for key, reps in exercises]}]}]


def test_tips():
    done = workout(("Squats", [(57.5, 10), (57.5, 10), (57.5, 10), (50, 10), (40, 0)], {}), ("Plank", [(0, 45)], {"unit": "seconds"}),
                   ("Crunches", [(0, 15)] * 3, {}), ("Katze-Kuh", [(0, 12)], {}), ("Latzug", [(10, 12)] * 3, {}), ("Eigene", [(5, 5)], {}))
    exercises = (("squats", [6, 10]), ("plank", [20, 45]), ("crunches", [10, 15]), ("katze-kuh", [8, 12]), ("latzug", [8, 12]))
    result = logic.tips(plan("gym", *exercises), done, T)
    squats = result["squats|reps|6-10||3"]
    assert squats["up"] == "kg" and squats["sets"] == [{"weight": 60, "reps": 6}] * 3 + [{"weight": 50, "reps": 10}] and len(squats["last"]) == 4
    assert squats["best"] == {"weight": 57.5, "reps": 10} and squats["date"] == T
    assert result["latzug|reps|8-12||3"]["sets"] == [{"weight": 11, "reps": 8}] * 3  # unter 20 kg in 1-kg-Schritten
    assert result["crunches|reps|10-15||3"]["up"] == "reps"
    assert result["plank|seconds|20-45||3"]["up"] is None  # auf Zeit
    assert result["katze-kuh|reps|8-12||3"]["up"] is None and result["katze-kuh|reps|8-12||3"]["best"] is None  # sanft
    # Trainiert, aber in keinem Plan: nur der schlichte Schlüssel, ohne Steigerung.
    assert result["eigene|reps"]["up"] is None and result["squats|reps"]["sets"] == squats["last"]
    at_home = plan("home", *exercises)[0] | {"key": "h"}  # dort trainiert, sonst würde auf 10 kg gekappt
    home = logic.tips([at_home], [done[0] | {"plan": "h"}], T)["squats|reps|6-10|home|3"]
    assert home["up"] == "reps" and home["sets"] == home["last"][:4]
    assert "squats|reps|8-12||3" not in result and logic.tips(plan("gym", *exercises), [], T) == {}


def test_tips_best_counts_later_reps():
    done = workout(("Squats", [(57.5, 6)], {}), date="2026-01-01") + workout(("Squats", [(57.5, 10)], {}), date="2026-01-02")
    assert logic.tips([], done, T)["squats|reps"]["best"] == {"weight": 57.5, "reps": 10}


def test_tips_only_own_data(api):
    api.post("/api/workouts", json=body())
    result = plans(api)
    assert result["tips"]["latzug|reps"]["last"] == [{"weight": 30, "reps": 10}] and result["variants"] == logic.VARIANTS
    with client() as other:
        register(other, "Zwei")
        assert plans(other)["tips"] == {}
