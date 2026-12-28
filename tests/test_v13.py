"""Version 13: Vorschläge, Rekorde mit Wiederholungen, Vorwoche, Verlauf des Profils, Meilensteine."""

from datetime import date, timedelta

from test_plans import T, body, plans
from test_v12 import plan, workout

from app import logic


def ago(days: int) -> str:
    return (date.fromisoformat(T) - timedelta(days)).isoformat()


def squats(done, reps=(6, 10), today=T, sets=3, **extra):
    p = plan("gym", ("squats", list(reps)))[0] | extra
    return logic.tips([p], done, today)[f"squats|reps|{reps[0]}-{reps[1]}||{sets}"]


def test_warmup_sets_do_not_count():
    tip = squats(workout(("Squats", [(20, 10), (47.5, 10), (47.5, 10)], {})))
    assert tip["up"] == "sets" and max(s["weight"] for s in tip["sets"]) == 47.5


def test_one_of_three_sets_is_not_enough():
    tip = squats(workout(("Squats", [(60, 10), (60, 8), (60, 8)], {})))
    assert tip["up"] == "rep" and tip["sets"] == [{"weight": 60, "reps": 10}, {"weight": 60, "reps": 9}, {"weight": 60, "reps": 9}]
    assert squats(workout(("Squats", [(60, 10)], {})))["up"] == "sets"


def test_no_raise_after_pause():
    done = workout(("Squats", [(60, 10)] * 3, {}), date=ago(28))
    assert squats(done)["up"] == "pause" and squats(done)["sets"] == done[0]["exercises"][0]["sets"]
    assert squats(done, today=ago(1))["up"] == "kg"


def test_entry_phase_has_its_own_key():
    done = workout(("Squats", [(60, 10)] * 2, {}))
    assert squats(done)["up"] == "sets" and squats(done, sets=2)["up"] == "kg"


def test_two_ranges_stay_apart():
    p = {"key": "p", "place": "gym", "days": [
        {"key": key, "exercises": [{"exercise": "squats", "sets": 3, "reps": reps}]} for key, reps in (("a", [4, 6]), ("b", [10, 15]))]}
    done = [workout(("Squats", [(w, r)] * 3, {}), date=ago(back))[0] | {"id": i, "plan": "p", "plan_day": day}
            for i, (w, r, day, back) in enumerate(((100, 5, "a", 4), (60, 12, "b", 2)), 1)]
    tips = logic.tips([p], done, T)
    assert tips["squats|reps|4-6||3"]["last"][0]["weight"] == 100
    assert tips["squats|reps|10-15||3"]["last"][0]["weight"] == 60
    assert tips["squats|reps"]["last"][0]["weight"] == 60
    # Freies Training hat keinen bekannten Bereich und zählt für beide.
    free = workout(("Squats", [(80, 8)], {}), date=ago(1))[0] | {"id": 3}
    assert logic.tips([p], [*done, free], T)["squats|reps|4-6||3"]["last"][0]["weight"] == 80


def record(day, i, *sets):
    return workout(("Squats", list(sets), {}), date=day)[0] | {"id": i}


def test_records_count_reps():
    fresh, best, history = logic.records([record(ago(3), 1, (60, 8)), record(ago(2), 2, (60, 10)), record(ago(1), 3, (60, 10))])
    assert fresh[1] == fresh[3] == [] and fresh[2][0]["old"] == {"weight": 60, "reps": 8}
    assert next(iter(best.values()))["reps"] == 10
    assert history["Squats"]["points"][1] == {"date": ago(2), "value": 60, "reps": 10}


def test_put_reports_only_new_records(api):
    def save(day, weight, workout_id=None, key=None):
        data = body(date=day, exercises=[{"name": "Latzug", "sets": [{"weight": weight, "reps": 10}]}], key=key)
        if workout_id:
            return api.put(f"/api/workouts/{workout_id}", json=data).json()
        return api.post("/api/workouts", json=data).json()

    save(ago(3), 30)
    second = save(ago(2), 40, key="k")
    assert second["records"] and save(ago(2), 40, key="k")["records"]  # wiederholtes POST
    assert save(ago(2), 40, second["id"])["records"] == []  # unverändert gespeichert
    assert save(ago(2), 42.5, second["id"])["records"][0]["weight"] == 42.5
    save(ago(1), 50)
    assert save(ago(2), 45, second["id"])["records"] == []  # nicht mehr die Bestleistung


def test_empty_workout_message(api):
    data = body(exercises=[{"name": "Plank", "unit": "seconds", "sets": [{"weight": 0, "reps": 0}]}])
    assert api.post("/api/workouts", json=data).json()["detail"] == "Mindestens ein Satz braucht Wiederholungen oder Sekunden"


def test_progress_day_and_plans(api):
    api.post("/api/workouts", json=body(date=ago(8), plan="mann-gym-split", plan_day="push"))
    progress = api.get("/api/progress", params={"today": T}).json()
    assert [m["name"] for m in progress["milestones"]] == ["100 Trainings", "1 Jahr dabei", "Level 40"]
    assert progress["milestones"][0]["left"] == "noch 99 Trainings" and not progress["milestones"][1]["done"]
    assert plans(api)["state"]["mann-home-split"]["last"] == {"date": ago(8), "day": "push"}
    assert plans(api)["state"]["mann-gym-ganzkoerper"]["last"] is None
    api.post("/api/entries", json={"quest_id": 3, "date": T, "today": T, "delta": 1})
    day = api.get("/api/day", params={"date": T, "today": T}).json()
    assert day["weekly"][0]["days"] == [T] and day["weekly"][0]["count"] == 1
    assert api.get("/api/month", params={"month": T[:7], "today": T}).json()["first"] == ago(8)


def test_milestones_reached():
    trained = [{"date": (date(2025, 1, 1) + timedelta(i)).isoformat(), "id": i, "exercises": [
        {"name": "Latzug", "sets": [{"weight": 1, "reps": 1}] * 30}]} for i in range(400)]
    hundred, year, level = logic.milestones([], [], trained, "2026-06-01")
    assert hundred["date"] == trained[99]["date"] and year["date"] == "2026-01-01"
    assert level["done"] and level["date"] == trained[389]["date"]  # 78000 XP bei 200 je Tag


def test_last_week(api):
    api.post("/api/workouts", json=body(date=ago(7)))
    board = logic.leaderboard([("A", True, [], [], [record(ago(7), 1, (1, 1))])], T)
    assert board["last"][0]["xp"] == 55 and board["week"][0]["xp"] == 0 and board["total"][0]["xp"] == 55


def test_fitness_history():
    fitness = {"date": "2026-01-15", "start": dict.fromkeys(logic.AXES, 20)}
    done = [record(f"2026-0{m}-20", m, (10, 10)) for m in (1, 2, 3)]
    view = logic.fitness_view(fitness, [], [], done, "2026-03-25")
    assert [p["date"] for p in view["history"]] == ["2026-01-31", "2026-02-28", "2026-03-25"]
    assert view["history"][-1]["value"] == view["now"]
    assert len(logic.fitness_view(fitness | {"date": "2020-01-01"}, [], [], done, "2026-03-25")["history"]) == 24


def test_warmup_is_dropped_and_weight_rises():
    tip = squats(workout(("Squats", [(20, 12), (47.5, 12), (47.5, 12)], {})), reps=(8, 12))
    assert tip["up"] == "sets" and tip["sets"] == [{"weight": 47.5, "reps": 12}] * 3 and len(tip["last"]) == 3
    tip = squats(workout(("Squats", [(20, 12), *[(47.5, 12)] * 3], {})), reps=(8, 12))
    assert tip["up"] == "kg" and tip["sets"] == [{"weight": 50, "reps": 8}] * 3


def test_failed_attempt_is_not_the_working_weight():
    tip = squats(workout(("Squats", [(50, 3), (47.5, 12), (47.5, 12)], {})), reps=(8, 12))
    assert tip["up"] == "sets" and tip["sets"] == [{"weight": 47.5, "reps": 12}] * 3


def test_backoff_sets_stay():
    tip = squats(workout(("Squats", [(50, 10), (45, 12), (45, 12)], {})), reps=(8, 12))
    assert tip["up"] == "rep" and tip["sets"] == [{"weight": 50, "reps": 11}, *[{"weight": 45, "reps": 12}] * 2]
    tip = squats(workout(("Squats", [(50, 12), (45, 12), (45, 12)], {})), reps=(8, 12))
    assert tip["up"] == "sets" and tip["sets"] == [{"weight": 50, "reps": 12}] * 3


def test_no_set_reaches_the_target():
    tip = squats(workout(("Squats", [(40, 5), (50, 3)], {})), reps=(8, 12))
    assert tip["up"] == "rep" and tip["sets"] == [{"weight": 50, "reps": 4}]


def test_pyramid_and_bodyweight():
    tip = squats(workout(("Squats", [(40, 12), (45, 10), (50, 8)], {})), reps=(8, 12))
    assert tip["sets"] == [{"weight": 50, "reps": 9}]
    tip = squats(workout(("Squats", [(0, 12)] * 2, {})), reps=(8, 12))
    assert tip["up"] == "sets" and tip["sets"] == [{"weight": 0, "reps": 12}] * 3


def test_home_and_gym_stay_apart():
    def press(place):
        return {"key": place, "place": place, "days": [{"exercises": [{"exercise": "squats", "sets": 3, "reps": [8, 12]}]}]}

    def done(place, weight, back):
        return workout(("Squats", [(weight, 10)] * 3, {}), date=ago(back))[0] | {"id": 100 - back, "plan": place}

    def tips(*workouts):
        result = logic.tips([press("gym"), press("home")], list(workouts), T)
        return result["squats|reps|8-12||3"], result["squats|reps|8-12|home|3"]

    gym, home = tips(done("gym", 16, 2))
    assert home["up"] is None and home["sets"] == [{"weight": 10, "reps": 10}] * 3 and home["last"][0]["weight"] == 16
    assert gym["sets"][0] == {"weight": 16, "reps": 11}
    assert tips(done("gym", 10, 2))[1]["up"] == "rep"  # bis 10 kg wird normal gesteigert
    gym, home = tips(done("gym", 16, 3), done("home", 8, 1))
    assert gym["last"][0]["weight"] == 16 and home["last"][0]["weight"] == 8
    assert logic.tips([press("gym")], [done("gym", 16, 3), done("home", 8, 1)], T)["squats|reps"]["last"][0]["weight"] == 8
