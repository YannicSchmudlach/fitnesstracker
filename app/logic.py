"""Spielregeln und Eingabeprüfung, ohne HTTP und SQL."""

import re
import unicodedata
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, model_validator

QUEST_XP, WEEK_XP, WORKOUT_XP, SET_XP, DAY_CAP = 20, 50, 50, 5, 200
MAX_VALUE = 100_000

BUILTIN_TEMPLATES = [
    {"id": key, "name": name, "builtin": True, "exercises": [{"name": e, "sets": 3} for e in exercises]}
    for key, name, exercises in [
        ("push", "Push", ["Bankdrücken", "Schulterdrücken", "Schrägbankdrücken", "Trizepsdrücken"]),
        ("pull", "Pull", ["Kreuzheben", "Klimmzüge", "Langhantelrudern", "Bizepscurls"]),
        ("legs", "Legs", ["Kniebeugen", "Beinpresse", "Rumänisches Kreuzheben", "Wadenheben"]),
    ]
]


# Jedes neue Konto startet damit.
DEFAULT_QUESTS = [
    {"name": "Kreatin", "kind": "check", "target": 1, "unit": "5 g", "steps": [], "period": "day"},
    {"name": "Wasser", "kind": "amount", "target": 3, "unit": "l", "steps": [0.25, 0.5], "period": "day"},
    {"name": "Mobility Training", "kind": "check", "target": 1, "unit": "", "steps": [], "period": "week"},
    *({"name": name, "kind": "check", "target": 1, "unit": "", "steps": [], "period": "day"}
      for name in ("Omega 3", "Vitamin D3", "Vitamin B12")),
]


def name_key(name: str) -> str:
    """Vergleichsform: ohne Groß-/Kleinschreibung und Unicode-Schreibvarianten."""
    return unicodedata.normalize("NFKC", name).strip().casefold()


def _username(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).strip()
    # Nur lateinische Buchstaben: sonst sähen in der Bestenliste zwei Namen gleich aus.
    if not re.fullmatch(r"[A-Za-z0-9À-ÖØ-öø-ÿẞ_-]{3,20}", value):
        raise ValueError("Nutzername: 3 bis 20 Zeichen (Buchstaben, Ziffern, _ und -)")
    return value


def monday(day: str) -> str:
    d = date.fromisoformat(day)
    return (d - timedelta(d.weekday())).isoformat()


def _day(value: str) -> str:
    if not re.fullmatch(r"20[0-9]{2}-[0-9]{2}-[0-9]{2}", value):
        raise ValueError("Ungültiges Datum")
    try:
        date.fromisoformat(value)
    except ValueError:
        raise ValueError("Ungültiges Datum") from None
    return value


def not_future(day: str | None, today: str) -> None:
    if day is not None and day > today:
        raise ValueError("Das Datum liegt in der Zukunft")


Day = Annotated[str, AfterValidator(_day)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Amount = Annotated[float, Field(gt=0, le=MAX_VALUE)]
Id = Annotated[int, Field(ge=1, le=1_000_000_000)]


class Model(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)


class Set(Model):
    weight: float = Field(ge=0, le=1000)
    reps: int = Field(ge=0, le=1000)


class Exercise(Model):
    name: Name
    sets: list[Set] = Field(min_length=1, max_length=50)


class WorkoutData(Model):
    date: Day
    name: Name
    exercises: list[Exercise] = Field(min_length=1, max_length=40)

    @model_validator(mode="after")
    def some_reps(self):
        if not any(s.reps for e in self.exercises for s in e.sets):
            raise ValueError("Mindestens ein Satz braucht Wiederholungen")
        return self


class TemplateExercise(Model):
    name: Name
    sets: int = Field(ge=1, le=50)


class TemplateData(Model):
    name: Name
    exercises: list[TemplateExercise] = Field(min_length=1, max_length=40)


class QuestData(Model):
    name: Name
    kind: Literal["check", "amount"]
    target: Amount = 1
    unit: str = Field("", max_length=12)  # bei Ja/Nein-Quests ein Hinweis wie "5 g"
    steps: list[Amount] = Field(default_factory=list, max_length=2)
    period: Literal["day", "week"] = "day"

    @model_validator(mode="after")
    def fit_kind(self):
        if self.period == "week":
            if self.kind != "check" or self.target not in range(1, 8):
                raise ValueError("Wochen-Quests sind Abhak-Quests mit 1 bis 7 Mal pro Woche")
            self.steps = []
        elif self.kind == "check":
            self.target, self.steps = 1.0, []
        elif not self.steps:
            raise ValueError("Mengen-Quests brauchen eine Schrittweite")
        return self


class Register(Model):
    name: Annotated[str, Field(max_length=100), AfterValidator(_username)]
    password: str = Field(min_length=8, max_length=128)
    repeat: str = Field(max_length=128)

    @model_validator(mode="after")
    def same(self):
        if self.password != self.repeat:
            raise ValueError("Die Passwörter stimmen nicht überein")
        return self


class Login(Model):
    name: str = Field(max_length=100)
    password: str = Field(min_length=1, max_length=128)


class WorkoutIn(WorkoutData):
    today: Day
    key: str | None = Field(None, min_length=1, max_length=64)  # vom Browser je Entwurf erzeugt

    @model_validator(mode="after")
    def past(self):
        not_future(self.date, self.today)
        return self


class QuestIn(QuestData):
    today: Day


class EntryIn(Model):
    quest_id: Id
    date: Day
    today: Day
    delta: float = Field(ge=-MAX_VALUE, le=MAX_VALUE)

    @model_validator(mode="after")
    def past(self):
        not_future(self.date, self.today)
        return self


class BackupQuest(QuestData):
    id: Id
    created_on: Day
    deleted_on: Day | None


class BackupEntry(Model):
    quest_id: Id
    date: Day
    value: float = Field(ge=0, le=MAX_VALUE)


class BackupWorkout(WorkoutData):
    id: Id


class BackupTemplate(TemplateData):
    id: Id


class Backup(Model):
    app: Literal["iron-arc"]
    version: Literal[1, 2]
    quests: list[BackupQuest] = Field(max_length=1000)
    entries: list[BackupEntry] = Field(max_length=100_000)
    workouts: list[BackupWorkout] = Field(max_length=20_000)
    templates: list[BackupTemplate] = Field(max_length=200)


def check_backup(backup: Backup, today: str) -> None:
    """Prüft, was das Schema nicht kann: eindeutige IDs, Verweise, keine Zukunft."""
    for label, rows in (("Quest", backup.quests), ("Workout", backup.workouts), ("Vorlage", backup.templates)):
        if len({r.id for r in rows}) != len(rows):
            raise ValueError(f"{label}-ID doppelt vorhanden")
    keys = {(e.quest_id, e.date) for e in backup.entries}
    if len(keys) != len(backup.entries):
        raise ValueError("Eintrag doppelt vorhanden")
    if {quest_id for quest_id, _ in keys} - {q.id for q in backup.quests}:
        raise ValueError("Eintrag verweist auf eine unbekannte Quest")
    for row in [*backup.entries, *backup.workouts]:
        not_future(row.date, today)
    for quest in backup.quests:
        not_future(quest.created_on, today)
        not_future(quest.deleted_on, today)


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def near_server_date(today: str) -> None:
    """Andere dürfen nicht per freiem Datum durch den Tagesverlauf blättern. Jede Zeitzone liegt höchstens 1 Tag daneben."""
    if abs((date.fromisoformat(today) - utc_today()).days) > 1:
        raise ValueError("Das Datum passt nicht zum Server. Prüfe die Uhr deines Geräts.")


def is_active(quest: dict, day: str) -> bool:
    return quest["created_on"] <= day and (quest["deleted_on"] is None or day < quest["deleted_on"])


def is_done(quest: dict, value: float) -> bool:
    return value >= quest["target"] - 1e-9


def is_weekly(quest: dict) -> bool:
    return quest.get("period") == "week"


def done_quests(quests: list, entries: list) -> set[tuple[int, str]]:
    """Erledigte Tages-Quests."""
    by_id = {q["id"]: q for q in quests if not is_weekly(q)}
    return {
        (e["quest_id"], e["date"])
        for e in entries
        if (q := by_id.get(e["quest_id"])) and is_active(q, e["date"]) and is_done(q, e["value"])
    }


def week_ticks(quests: list, entries: list) -> list[tuple[dict, str]]:
    """Haken der Wochen-Quests, nach Datum sortiert."""
    by_id = {q["id"]: q for q in quests if is_weekly(q)}
    return sorted(
        (
            (q, e["date"])
            for e in entries
            if (q := by_id.get(e["quest_id"])) and e["value"] >= 1 and is_active(q, e["date"])
        ),
        key=lambda tick: tick[1],
    )


def reached_weeks(quests: list, entries: list) -> set[tuple[int, str]]:
    """Je erreichtem Wochenziel (Quest, Tag, an dem es erreicht wurde)."""
    count: Counter = Counter()
    reached = set()
    for quest, day in week_ticks(quests, entries):
        week = quest["id"], monday(day)
        count[week] += 1
        if count[week] == quest["target"]:
            reached.add((quest["id"], day))
    return reached


def set_count(workout: dict) -> int:
    return sum(1 for e in workout["exercises"] for s in e["sets"] if s["reps"] > 0)


def total_xp(done: set, workouts: list, weeks: set = frozenset()) -> int:
    per_day: dict[str, int] = {}
    for w in workouts:
        per_day[w["date"]] = per_day.get(w["date"], 0) + WORKOUT_XP + SET_XP * set_count(w)
    return QUEST_XP * len(done) + WEEK_XP * len(weeks) + sum(min(DAY_CAP, xp) for xp in per_day.values())


def level_info(xp: int) -> dict:
    level, rest = 1, xp
    while rest >= 100 * level:
        rest -= 100 * level
        level += 1
    return {"level": level, "xp": xp, "into": rest, "need": 100 * level}


def streak_days(quests: list, done: set, workouts: list) -> set[str]:
    days = {w["date"] for w in workouts}
    quests = [q for q in quests if not is_weekly(q)]
    for day in {d for _, d in done}:
        if all((q["id"], day) in done for q in quests if is_active(q, day)):
            days.add(day)
    return days


def streaks(days: set[str], today: str) -> tuple[int, int]:
    """(aktuelle, längste) Streak. Ein noch offener heutiger Tag bricht nichts."""
    past = sorted(date.fromisoformat(d) for d in days if d <= today)
    best = run = 0
    previous = None
    for day in past:
        run = run + 1 if previous and day - previous == timedelta(1) else 1
        best, previous = max(best, run), day
    alive = previous and (date.fromisoformat(today) - previous).days <= 1
    return (run if alive else 0), best


def records(workouts: list) -> tuple[dict, dict, dict]:
    """(neue Rekorde je Workout-ID, Bestleistung je Übung, Gewichtsverlauf je Übung)."""
    fresh, best, history = {}, {}, {}
    for w in sorted(workouts, key=lambda w: (w["date"], w["id"])):
        tops: dict[str, tuple] = {}
        for exercise in w["exercises"]:
            for s in exercise["sets"]:
                key = exercise["name"].casefold()
                if s["reps"] > 0 and (key not in tops or (s["weight"], s["reps"]) > tops[key][:2]):
                    tops[key] = (s["weight"], s["reps"], exercise["name"])
        fresh[w["id"]] = []
        for key, (weight, reps, name) in tops.items():
            if key in best and weight > best[key]["weight"]:
                fresh[w["id"]].append({"name": name, "weight": weight})
            if key not in best or weight > best[key]["weight"]:
                best[key] = {"name": name, "weight": weight, "reps": reps, "date": w["date"]}
            points = history.setdefault(key, {})
            points[w["date"]] = max(weight, points.get(w["date"], 0))
    named = {best[k]["name"]: [{"date": d, "weight": v} for d, v in p.items()] for k, p in history.items()}
    return fresh, best, named


def summary(quests: list, entries: list, workouts: list, today: str) -> dict:
    done, weeks = done_quests(quests, entries), reached_weeks(quests, entries)
    streak, best_streak = streaks(streak_days(quests, done, workouts), today)
    return {
        "level": level_info(total_xp(done, workouts, weeks)),
        "streak": streak,
        "stats": {
            "strength": sum(set_count(w) for w in workouts),
            "discipline": len(done) + len(weeks),
            "consistency": best_streak,
        },
    }


def _ranked(rows: list[dict], key: str) -> list[dict]:
    """Gleiche XP = gleicher Platz."""
    out = sorted(
        ({"name": r["name"], "level": r["level"], "streak": r["streak"], "me": r["me"], "xp": r[key]} for r in rows),
        key=lambda r: (-r["xp"], r["name"].casefold()),
    )
    for i, row in enumerate(out):
        row["rank"] = out[i - 1]["rank"] if i and out[i - 1]["xp"] == row["xp"] else i + 1
    return out


def leaderboard(players: list[tuple], today: str) -> dict:
    """players: (Name, ist_ich, Quests, Einträge, Workouts). Zukünftige Einträge zählen nicht."""
    start = monday(today)
    rows = []
    for name, me, quests, entries, workouts in players:
        entries = [e for e in entries if e["date"] <= today]
        workouts = [w for w in workouts if w["date"] <= today]
        done, weeks = done_quests(quests, entries), reached_weeks(quests, entries)
        total = total_xp(done, workouts, weeks)
        week = total_xp(
            {d for d in done if d[1] >= start},
            [w for w in workouts if w["date"] >= start],
            {d for d in weeks if d[1] >= start},
        )
        streak, _ = streaks(streak_days(quests, done, workouts), today)
        rows.append({"name": name, "me": me, "level": level_info(total)["level"], "streak": streak, "week": week, "total": total})
    return {"week": _ranked(rows, "week"), "total": _ranked(rows, "total")}
