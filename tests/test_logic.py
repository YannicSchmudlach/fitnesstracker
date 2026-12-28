import pytest

from app import logic


def quest(id=1, target=1, created="2000-01-01", deleted=None):
    return {"id": id, "target": target, "created_on": created, "deleted_on": deleted}


def workout(id, date, *sets, name="Bankdrücken"):
    sets = [{"weight": w, "reps": r} for w, r in sets]
    return {"id": id, "date": date, "name": "Push", "exercises": [{"name": name, "sets": sets}]}


def test_xp_and_daily_cap():
    assert logic.total_xp(set(), [workout(1, "2026-01-01", (50, 5), (50, 0))]) == 55
    big = [workout(i, "2026-01-01", *[(50, 5)] * 20) for i in (1, 2)]
    assert logic.total_xp({(1, "2026-01-01")}, big) == 200 + 20
    entries = [{"quest_id": 1, "date": "2026-01-01", "value": 2.999}]
    assert logic.done_quests([quest(target=3)], entries) == set()


@pytest.mark.parametrize("xp, level, into", [(0, 1, 0), (99, 1, 99), (100, 2, 0), (299, 2, 199), (300, 3, 0)])
def test_level_borders(xp, level, into):
    info = logic.level_info(xp)
    assert (info["level"], info["into"], info["need"]) == (level, into, level * 100)


def test_streak_open_today():
    days = {"2026-03-01", "2026-03-02"}
    assert logic.streaks(days, "2026-03-03") == (2, 2)
    assert logic.streaks(days | {"2026-03-03"}, "2026-03-03") == (3, 3)
    assert logic.streaks(days, "2026-03-04") == (0, 2)


def test_streak_month_change_and_deleted_quest():
    quests = [quest(1), quest(2, deleted="2026-02-01")]
    done = {(1, "2026-01-31"), (2, "2026-01-31"), (1, "2026-02-01")}
    days = logic.streak_days(quests, done, [])
    assert logic.streaks(days, "2026-02-01") == (2, 2)
    assert logic.streak_days(quests, {(1, "2026-01-31")}, []) == set()


def test_assisted_exercises_have_no_records():
    name = "Klimmzugmaschine (unterstützt)"
    workouts = [{"id": i, "date": f"2026-03-0{i}", "exercises": [{"name": n, "sets": [{"weight": w, "reps": 5}]}]}
                for i, (n, w) in enumerate([(name, 20), (name.upper(), 40)], 1)]
    assert logic.records(workouts) == ({1: [], 2: []}, {}, {})


def test_records():
    fresh, best, history = logic.records([
        workout(1, "2026-01-01", (60, 5)),
        workout(2, "2026-01-02", (62.5, 3), (80, 0), name="bankdrücken"),
        workout(3, "2026-01-03", (62.5, 8)),
    ])
    assert fresh[1] == []
    assert fresh[2] == [{"name": "bankdrücken", "weight": 62.5, "reps": 3, "unit": "reps", "old": {"weight": 60, "reps": 5}}]
    assert fresh[3][0]["reps"] == 8  # gleiches Gewicht, mehr Wiederholungen
    assert best["bankdrücken", "reps"]["weight"] == 62.5
    assert len(next(iter(history.values()))["points"]) == 3
