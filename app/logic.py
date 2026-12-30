"""Spielregeln und Eingabeprüfung, ohne HTTP und SQL."""

import json
import math
import re
import unicodedata
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, model_validator

QUEST_XP, WEEK_XP, SUPPLEMENT_XP, WORKOUT_XP, SET_XP, DAY_CAP = 20, 50, 5, 50, 5, 200
MAX_VALUE = 100_000

BUILTIN_TEMPLATES = [
    {"id": key, "name": name, "builtin": True, "exercises": [{"name": e, "sets": 3} for e in exercises]}
    for key, name, exercises in [
        ("push", "Push", ["Bankdrücken", "Schulterdrücken", "Schrägbankdrücken", "Trizepsdrücken"]),
        ("pull", "Pull", ["Kreuzheben", "Klimmzüge", "Langhantelrudern", "Bizepscurls"]),
        ("legs", "Legs", ["Kniebeugen", "Beinpresse", "Rumänisches Kreuzheben", "Wadenheben"]),
    ]
]


PLANS = json.loads(Path(__file__).with_name("plans.json").read_text("utf-8"))
CATALOG = PLANS["exercises"]
GENTLE = {"mobility", "yoga", "roller", "feet", "balance", "posture", "lordosis"}  # Bereiche und Plantypen ohne Bewertung und Einstiegsphase
# Weder Rekord noch Verlauf: Unterstützungsgewicht (mehr ist leichter) und die sanften Bereiche.
UNRANKED = {e["name"].casefold() for e in CATALOG.values() if e.get("assisted") or e["group"] in GENTLE}
BUILTIN_PLANS = {p["key"]: p for p in PLANS["plans"]}
CORE = next(p for p in PLANS["plans"] if p["type"] == "core")
CORE_DAYS = {d["key"] for d in CORE["days"]}
START_DAYS = 14  # Einstiegsphase: Woche 1 und 2 ab dem ersten gespeicherten Training mit dem Plan
PAUSE_DAYS = 28  # nach so langer Pause beginnt sie neu
HOME_KG = 10  # zuhause gibt es nur zwei Hanteln à 10 kg
PLACES = {"gym", "home", "office"}


def _variants(plans: list[dict]) -> dict[str, dict[str, str]]:
    """Derselbe Plan an einem anderen Ort: gleicher Typ, gleiche Zielperson, gleiche Trainingstage."""
    groups: dict[tuple, list] = {}
    for p in plans:
        if p["place"] in PLACES:
            groups.setdefault((p["type"], p["for"], tuple(d["key"] for d in p["days"])), []).append(p)
    result = {}
    for group in groups.values():
        by_place = {p["place"]: p["key"] for p in group}
        if 1 < len(by_place) == len(group):  # zwei Pläne am selben Ort: nicht eindeutig
            result.update({p["key"]: by_place for p in group})
    return result


VARIANTS = _variants(PLANS["plans"])


def variant_keys(key: str | None) -> set:
    return {key, *VARIANTS.get(key, {}).values()}


def plan_state(plan: dict, workouts: list, today: str) -> dict:
    """Nächster Tag (nach dem zuletzt trainierten) und ob die Einstiegsphase noch läuft."""
    keys = variant_keys(plan["key"])  # sonst wiederholte sich Tag A beim Ortswechsel
    uses = [(w["date"], w["id"], w.get("plan_day")) for w in workouts if w.get("plan") in keys]
    if plan["key"] == CORE["key"]:  # auch an ein anderes Training angehängt
        uses += [(w["date"], w["id"], w["core"]) for w in workouts if w.get("core")]
    uses.sort(key=lambda u: u[:2])
    days = [d["key"] for d in plan["days"]]
    last = uses[-1][2] if uses else None
    now = date.fromisoformat(today)
    begin = previous = None
    for used, *_ in uses:
        used = date.fromisoformat(used)
        if previous is None or (used - previous).days >= PAUSE_DAYS:
            begin = used
        previous = used
    starter = previous is None or (now - previous).days >= PAUSE_DAYS or (now - begin).days < START_DAYS
    return {
        "next": days[(days.index(last) + 1) % len(days)] if last in days else days[0],
        "last": {"date": uses[-1][0], "day": last} if uses else None,
        "starter": starter and not plan.get("own") and plan.get("type") not in GENTLE,
    }


def _check(name: str, period: str = "day", target: int = 1, unit: str = "", **extra) -> dict:
    return {"name": name, "kind": "check", "target": target, "unit": unit, "steps": [], "period": period, **extra}


ENDURANCE = _check("Ausdauertraining", "week", 2)
IRON = _check("Eisen", supplement=True)  # nur für "f"
YOGA = _check("Yoga", "week")
TRACTUS = _check("Tractus-Training", "week")  # nur für "m"
FEET = _check("Plattfuß-Training", "week")
BALANCE = _check("Balance-Training", "week")
POSTURE = _check("Haltungs-Training", "week")
LORDOSIS = _check("Hohlkreuz-Training", "week")
PROTEIN = _check("Protein-Shake", supplement=True)
STEPS = {"name": "Schritte", "kind": "amount", "target": 10000, "unit": "Schritte", "steps": [1000, 5000], "period": "day"}
SUPPLEMENT_NAMES = {"kreatin", "omega 3", "vitamin d3", "vitamin b12", "eisen"}  # für Backups ohne das Merkmal
# Jedes neue Konto startet damit.
DEFAULT_QUESTS = [
    _check("Kreatin", unit="5 g", supplement=True),
    {"name": "Wasser", "kind": "amount", "target": 3, "unit": "l", "steps": [0.25, 0.5], "period": "day"},
    _check("Mobility Training", "week"),
    ENDURANCE,
    *(_check(name, supplement=True) for name in ("Omega 3", "Vitamin D3", "Vitamin B12")),
    PROTEIN,
    _check("Meditieren", "week"),
    YOGA,
    FEET,
    BALANCE,
    POSTURE,
    LORDOSIS,
    STEPS,
    _check("Lesen"),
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


def _month(value: str) -> str:
    _day(f"{value}-01")
    return value


Day = Annotated[str, AfterValidator(_day)]
Month = Annotated[str, AfterValidator(_month)]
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
    unit: Literal["reps", "seconds"] = "reps"  # "seconds": reps sind Sekunden


def _some_reps(exercises: list[Exercise]) -> None:
    if not any(s.reps for e in exercises for s in e.sets):
        raise ValueError("Mindestens ein Satz braucht Wiederholungen oder Sekunden")


Key = Annotated[str, Field(min_length=1, max_length=40)]


class WorkoutData(Model):
    date: Day
    name: Name
    exercises: list[Exercise] = Field(min_length=1, max_length=40)
    plan: Key | None = None
    plan_day: Key | None = None
    core: Key | None = None  # angehängter Core-Tag

    @model_validator(mode="after")
    def some_reps(self):
        _some_reps(self.exercises)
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
    supplement: bool = False
    art: Literal["", "water", "creatine", "read", "meditate", "steps"] = ""  # Bild; "" = passend zum Namen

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


Person = Literal["m", "f"]


class Register(Model):
    name: Annotated[str, Field(max_length=100), AfterValidator(_username)]
    password: str = Field(min_length=8, max_length=128)
    repeat: str = Field(max_length=128)
    person: Person | None = None

    @model_validator(mode="after")
    def same(self):
        if not self.person:
            raise ValueError("Bitte wähle „Er“ oder „Sie“ aus.")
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


class Partner(Model):
    name: str = Field(max_length=100)
    password: str = Field(min_length=1, max_length=128)
    exercises: list[Exercise] = Field(min_length=1, max_length=40)
    core: Key | None = None  # je Person: nur wer den Core-Tag trainiert hat

    @model_validator(mode="after")
    def some_reps(self):
        _some_reps(self.exercises)
        return self


class DuoIn(WorkoutIn):
    key: str = Field(min_length=1, max_length=64)  # ohne ihn legte ein zweiter Versuch doppelt an
    partner: Partner


def _catalog_key(value: str) -> str:
    if value not in CATALOG:
        raise ValueError("Unbekannte Übung")
    return value


CatalogKey = Annotated[str, AfterValidator(_catalog_key)]


class PlanExercise(Model):
    exercise: CatalogKey | None = None  # aus dem Katalog, sonst frei benannt
    name: str = Field("", max_length=60)
    figure: CatalogKey | None = None  # Bild für eine frei benannte Übung
    sets: int = Field(ge=1, le=20)
    reps: list[Annotated[int, Field(ge=1, le=1000)]] = Field(min_length=2, max_length=2)
    rest: int = Field(ge=0, le=900)
    hint: str = Field("", max_length=300)
    optional: bool = False
    alternative: CatalogKey | None = None

    @model_validator(mode="after")
    def fits(self):
        if not (self.exercise or self.name.strip()):
            raise ValueError("Eine Übung hat noch keinen Namen")
        if self.reps[0] > self.reps[1]:
            raise ValueError("Wiederholungen: die erste Zahl darf nicht größer sein als die zweite")
        return self


class PlanDay(Model):
    key: Key
    name: Name
    exercises: list[PlanExercise] = Field(min_length=1, max_length=40)


class PlanData(Model):
    name: Name
    person: Person | None = None
    days: list[PlanDay] = Field(min_length=1, max_length=7)

    @model_validator(mode="after")
    def unique_days(self):
        if len({d.key for d in self.days}) != len(self.days):
            raise ValueError("Jeder Tag braucht einen eigenen Schlüssel")
        return self


def _time(value: str) -> str:
    if not re.fullmatch(r"([01][0-9]|2[0-3]):[0-5][0-9]", value):
        raise ValueError("Ungültige Uhrzeit")
    return value


class Slot(Model):
    """Ein Termin im Wochenplan."""

    weekday: int = Field(ge=0, le=6)  # 0 = Montag
    time: Annotated[str, AfterValidator(_time)] | None = None
    plan: Key
    day: Key | None = None  # ohne: im Wechsel, immer der nächste Tag des Plans


def _schedule(slots: list[Slot]) -> list[Slot]:
    if len({(s.weekday, s.plan, s.day) for s in slots}) != len(slots):
        raise ValueError("Dieses Training steht an dem Wochentag schon im Plan.")
    return sorted(slots, key=lambda s: (s.weekday, s.time or "99"))  # ohne Uhrzeit zuletzt


Schedule = Annotated[list[Slot], Field(max_length=28), AfterValidator(_schedule)]


def plan_days(own: list[dict]) -> dict[str, set[str]]:
    """Alle Pläne eines Kontos (fertige und eigene) mit ihren Tagen."""
    plans = [*BUILTIN_PLANS.values(), *({**p, "key": f"own-{p['id']}"} for p in own)]
    return {p["key"]: {d["key"] for d in p["days"]} for p in plans}


def known_slots(slots: list[dict], days: dict[str, set[str]]) -> list[dict]:
    """Termine mit unbekanntem Plan oder Tag fallen weg."""
    return [s for s in slots if s["plan"] in days and (s["day"] is None or s["day"] in days[s["plan"]])]


def occurrences(slots: list[dict], workouts: list[dict], plans: list[dict], state: dict, today: str) -> list[dict]:
    """Termine und Trainings dieser und der nächsten Woche (Mo–So), nach Tag geordnet.

    slots: nach Wochentag und Uhrzeit sortiert, wie Schedule sie liefert.
    """
    now = date.fromisoformat(today)
    monday = now - timedelta(days=now.weekday())
    by_key = {p["key"]: p for p in plans}
    turns = Counter()  # je Plan: wie viele offene Wechsel-Termine schon einen Tag haben
    result = []
    for start in (monday, monday + timedelta(days=7)):
        dates = [(start + timedelta(days=i)).isoformat() for i in range(7)]
        free = sorted((w for w in workouts if w["date"] in dates), key=lambda w: (w["date"], w["id"]))
        planned = [(d, s) for i, d in enumerate(dates) for s in slots if s["weekday"] == i and s["plan"] in by_key]
        covered = {}  # Index in planned -> Training; jedes Training deckt höchstens einen Termin

        def fits(i, workout):
            slot = planned[i][1]
            return (i not in covered and workout.get("plan") in variant_keys(slot["plan"])
                    and slot["day"] in (None, workout.get("plan_day")))

        # Erst am selben Datum: der exakt gleiche Plan vor seinen Varianten, feste Tage zuerst.
        for exact in (True, False):
            for i in sorted(range(len(planned)), key=lambda i: planned[i][1]["day"] is None):
                match = next((w for w in free if w["date"] == planned[i][0] and fits(i, w)
                              and (not exact or w.get("plan") == planned[i][1]["plan"])), None)
                if match:
                    covered[i] = match
                    free.remove(match)
        # Vorziehen und Nachholen: der zeitlich nächste offene Termin der Woche, bei Gleichstand der frühere.
        for w in free:
            day = date.fromisoformat(w["date"])
            near = [i for i in range(len(planned)) if fits(i, w)]
            if near:
                covered[min(near, key=lambda i: (abs(date.fromisoformat(planned[i][0]) - day), planned[i][0],
                                                 planned[i][1]["day"] is None))] = w
        items = []
        for i, (when, slot) in enumerate(planned):
            plan, workout = by_key[slot["plan"]], covered.get(i)
            names = {d["key"]: d["name"] for d in plan["days"]}
            key = slot["day"] or state[plan["key"]]["next"]
            if not workout and not slot["day"] and when >= today:
                keys = list(names)
                key = keys[(keys.index(key) + turns[plan["key"]]) % len(keys)]
                turns[plan["key"]] += 1
            # Vergangene offene Wechsel-Termine haben keinen bestimmten Tag.
            name = workout["name"] if workout else plan["name"] if not slot["day"] and when < today else names[key]
            items.append({"date": when, "slot": slot, "plan": plan["key"], "day": key, "name": name, "time": slot["time"],
                          "done": bool(workout), "done_on": workout["date"] if workout and workout["date"] != when else None})
        # Trainings ohne Termin am selben Datum erscheinen an ihrem Tag.
        items += [{"date": w["date"], "slot": None, "plan": w.get("plan"), "day": w.get("plan_day"), "name": w["name"],
                   "time": None, "done": True, "done_on": None} for w in free]
        result += sorted(items, key=lambda o: o["date"])
    return result


class Settings(Model):
    plan: Key | None = None
    person: Person | None = None
    schedule: Schedule | None = None

    @model_validator(mode="after")
    def no_null_schedule(self):
        if "schedule" in self.model_fields_set and self.schedule is None:
            raise ValueError("Der Wochenplan fehlt")
        return self


def workout_row(workout: WorkoutData, exercises: list[Exercise] | None = None) -> dict:
    """Spalten eines Trainings. Die Einheit wird nur gespeichert, wenn sie von Wiederholungen abweicht."""
    row = workout.model_dump(include={"date", "name", "exercises", "plan", "plan_day", "core"})
    if exercises is not None:
        row["exercises"] = [e.model_dump() for e in exercises]
    for exercise in row["exercises"]:
        if exercise["unit"] == "reps":
            del exercise["unit"]
    return row


def clean_refs(row: dict, own: set[str]) -> dict:
    """Verweise auf unbekannte oder fremde Pläne fallen weg."""
    if row["plan"] not in BUILTIN_PLANS and row["plan"] not in own:
        row["plan"] = row["plan_day"] = None
    if row["core"] not in CORE_DAYS:
        row["core"] = None
    return row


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


def _tenth(value: float) -> float:
    return round(value, 1)


class WeightData(Model):
    date: Day
    kg: Annotated[float, Field(ge=20, le=400), AfterValidator(_tenth)]


class WeightIn(WeightData):
    today: Day

    @model_validator(mode="after")
    def past(self):
        not_future(self.date, self.today)
        return self


class StepsData(Model):
    """Ein Tag aus Withings."""

    date: Day
    steps: int = Field(gt=0)


class WithingsIn(Model):
    code: str = Field(min_length=1, max_length=500)
    state: str = Field(min_length=1, max_length=200)


# Fitnessprofil: die Startwerte aus dem Quiz, darüber wächst mit den Einträgen der aktuelle Stand.
AXES = {"body": "Körper", "cardio": "Cardio", "endurance": "Ausdauer", "flexibility": "Beweglichkeit", "strength": "Kraft"}
OFTEN = ["nie", "selten", "1× pro Woche", "2× pro Woche", "3× oder öfter"]
QUIZ = [  # je 2 Fragen pro Wert, Antworten von 0 bis 4 Punkten
    ("body", "Wie fit fühlst du dich gerade in deinem Körper?", ["gar nicht", "wenig", "geht so", "gut", "sehr gut"]),
    ("body", "Wie ausgewogen isst du im Alltag?",
     ["selten", "manchmal", "etwa die Hälfte der Tage", "meistens", "fast immer"]),
    ("cardio", "Du gehst zügig drei Stockwerke hoch. Wie geht es dir oben?",
     ["Ich brauche unterwegs eine Pause", "Stark außer Atem", "Außer Atem, aber schnell erholt", "Leicht außer Atem",
      "Kaum etwas gemerkt"]),
    ("cardio", "Wie viele Schritte gehst du an einem normalen Tag?",
     ["unter 3.000", "3.000–5.000", "5.000–8.000", "8.000–10.000", "über 10.000"]),
    ("endurance", "Wie lange kannst du am Stück locker joggen?",
     ["gar nicht", "bis 5 Minuten", "bis 15 Minuten", "bis 30 Minuten", "länger als 30 Minuten"]),
    ("endurance", "Wie oft machst du Ausdauersport wie Joggen, Radfahren oder Schwimmen?", OFTEN),
    ("flexibility", "Vorbeuge mit gestreckten Beinen: Wie weit kommen deine Hände?",
     ["bis zu den Knien", "bis zum Schienbein", "bis zu den Knöcheln", "Fingerspitzen am Boden", "Handflächen am Boden"]),
    ("flexibility", "Tiefe Hocke mit den Fersen am Boden: Wie klappt das?",
     ["gar nicht", "nur mit Festhalten", "ein paar Sekunden", "etwa eine halbe Minute", "bequem auch länger"]),
    ("strength", "Wie viele saubere Liegestütze schaffst du am Stück?",
     {"m": ["keinen", "1–5", "6–12", "13–25", "mehr als 25"], "f": ["keinen", "1–3", "4–8", "9–15", "mehr als 15"]}),
    ("strength", "Wie regelmäßig hast du im letzten halben Jahr Krafttraining gemacht?", ["gar nicht", *OFTEN[1:]]),
]
FULL_SETS, FULL_GENTLE_SETS = 15, 8  # so viele Sätze an einem Tag geben den vollen Punkt
GROWTH = 100  # nach so vielen Punkten sind 63 % des Wegs vom Start zu 100 geschafft
CARDIO_STEPS, CARDIO_QUEST = 0.4, 0.6
BODY_STRENGTH, BODY_STEPS, BODY_WATER = 0.5, 0.25, 0.25
STRETCH_NAME = re.compile("yoga|mobil|dehn|stretch", re.I)
ENDURANCE_NAME = re.compile(
    r"ausdauer|cardio|kardio|jogg|radfahr|schwimm|\brad fahr|\bradtour|\b(lauf|laufen|lauftraining|dauerlauf)\b", re.I)
GENTLE_NAMES = {e["name"].casefold() for e in CATALOG.values() if e["group"] in GENTLE}


def quiz(person: str | None) -> list[dict]:
    return [{"axis": axis, "question": q, "answers": a[person or "m"] if isinstance(a, dict) else a} for axis, q, a in QUIZ]


class FitnessIn(Model):
    answers: list[Annotated[int, Field(ge=0, le=4)]] = Field(min_length=len(QUIZ), max_length=len(QUIZ))
    today: Day


Score = Annotated[int, Field(ge=0, le=100)]


class FitnessStart(Model):
    body: Score
    cardio: Score
    endurance: Score
    flexibility: Score
    strength: Score


class FitnessData(Model):
    date: Day
    start: FitnessStart


def fitness_start(answers: list[int]) -> dict:
    return {axis: 10 + 10 * sum(a for (of, _, _), a in zip(QUIZ, answers) if of == axis) for axis in AXES}


def fitness_points(since: str, quests: list, entries: list, workouts: list) -> dict[str, float]:
    """Punkte je Wert aus allen Tagen ab dem Start, je Tag höchstens 1."""
    by_id = {q["id"]: q for q in quests}
    days: dict[str, dict] = {}

    def day(date_: str) -> dict:
        return days.setdefault(date_, {"sets": 0, "gentle": 0, "steps": 0, "water": 0, "stretch": 0, "endurance": 0})

    for w in workouts:
        if w["date"] >= since:
            for exercise in w["exercises"]:
                kind = "gentle" if exercise["name"].casefold() in GENTLE_NAMES else "sets"
                day(w["date"])[kind] += sum(1 for s in exercise["sets"] if s["reps"] > 0)
    for e in entries:
        q = by_id.get(e["quest_id"])
        if not q or e["date"] < since or not is_active(q, e["date"]):
            continue
        d, value = day(e["date"]), e["value"]
        done = value >= 1 if is_weekly(q) else is_done(q, value)
        if is_steps(q):
            d["steps"] = max(d["steps"], min(1, value / q["target"]))
        if done and q["kind"] == "amount" and q["unit"].strip().casefold() in ("l", "liter"):
            d["water"] = 1
        if done and STRETCH_NAME.search(q["name"]):
            d["stretch"] = 1
        if done and ENDURANCE_NAME.search(q["name"]):
            d["endurance"] = 1
    points = dict.fromkeys(AXES, 0.0)
    for d in days.values():
        strength = min(1, d["sets"] / FULL_SETS)
        points["strength"] += strength
        points["flexibility"] += max(min(1, d["gentle"] / FULL_GENTLE_SETS), d["stretch"])
        points["endurance"] += d["endurance"]
        points["cardio"] += CARDIO_STEPS * d["steps"] + CARDIO_QUEST * d["endurance"]
        points["body"] += BODY_STRENGTH * strength + BODY_STEPS * d["steps"] + BODY_WATER * d["water"]
    return points


def _axes(fitness: dict, quests: list, entries: list, workouts: list) -> list[dict]:
    points = fitness_points(fitness["date"], quests, entries, workouts)
    axes = []
    for key, name in AXES.items():
        start = fitness["start"][key]
        now = round(start + (100 - start) * (1 - math.exp(-points[key] / GROWTH)))
        axes.append({"key": key, "name": name, "start": start, "now": now})
    return axes


def _average(axes: list[dict], key: str) -> int:
    return round(sum(a[key] for a in axes) / len(axes))


def fitness_view(fitness: dict | None, quests: list, entries: list, workouts: list, today: str) -> dict | None:
    if not fitness:
        return None
    axes = _axes(fitness, quests, entries, workouts)
    now = _average(axes, "now")
    # Durchschnitt je Monatsende seit dem Start, der letzte Punkt ist heute; höchstens 24 Monate.
    ends, month = [], date.fromisoformat(fitness["date"]).replace(day=1)
    while month.isoformat() <= today:
        month = (month + timedelta(31)).replace(day=1)
        ends.append((month - timedelta(1)).isoformat())
    history = [
        {"date": end, "value": _average(_axes(fitness, quests, [e for e in entries if e["date"] <= end],
                                              [w for w in workouts if w["date"] <= end]), "now")}
        for end in ends[-24:-1]
    ]
    return {"date": fitness["date"], "axes": axes, "start": _average(axes, "start"), "now": now,
            "history": [*history, {"date": today, "value": now}]}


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


class BackupPlan(PlanData):
    id: Id


class Backup(Model):
    app: Literal["iron-arc"]
    version: Literal[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
    weights: list[WeightData] | None = Field(None, max_length=40_000)  # fehlt vor Version 4
    plans: list[BackupPlan] = Field(default_factory=list, max_length=50)
    active_plan: Key | None = None
    schedule: Schedule | None = None  # fehlt vor Version 7
    person: Person | None = None
    fitness: FitnessData | None = None  # fehlt vor Version 8
    quests: list[BackupQuest] = Field(max_length=1000)
    entries: list[BackupEntry] = Field(max_length=100_000)
    workouts: list[BackupWorkout] = Field(max_length=20_000)
    templates: list[BackupTemplate] = Field(max_length=200)


def check_backup(backup: Backup, today: str) -> None:
    """Prüft, was das Schema nicht kann: eindeutige IDs, Verweise, keine Zukunft."""
    for label, rows in (("Quest", backup.quests), ("Workout", backup.workouts), ("Vorlage", backup.templates),
                        ("Plan", backup.plans)):
        if len({r.id for r in rows}) != len(rows):
            raise ValueError(f"{label}-ID doppelt vorhanden")
    keys = {(e.quest_id, e.date) for e in backup.entries}
    if len(keys) != len(backup.entries):
        raise ValueError("Eintrag doppelt vorhanden")
    if {quest_id for quest_id, _ in keys} - {q.id for q in backup.quests}:
        raise ValueError("Eintrag verweist auf eine unbekannte Quest")
    weights = backup.weights or []
    if len({w.date for w in weights}) != len(weights):
        raise ValueError("Gewicht für einen Tag doppelt vorhanden")
    for row in [*backup.entries, *backup.workouts, *weights]:
        not_future(row.date, today)
    for quest in backup.quests:
        not_future(quest.created_on, today)
        not_future(quest.deleted_on, today)
    if backup.fitness:
        not_future(backup.fitness.date, today)


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def near_server_date(today: str) -> None:
    """Andere dürfen nicht per freiem Datum durch den Tagesverlauf blättern. Jede Zeitzone liegt höchstens 1 Tag daneben."""
    if abs((date.fromisoformat(today) - utc_today()).days) > 1:
        raise ValueError("Das Datum passt nicht zum Server. Prüfe die Uhr deines Geräts.")


def is_active(quest: dict, day: str) -> bool:
    return quest["created_on"] <= day and (quest["deleted_on"] is None or day < quest["deleted_on"])


def is_steps(quest: dict) -> bool:
    """Am Merkmal erkannt, nicht am Namen: übersteht Umbenennen, Zieländerung und Neuanlegen."""
    return quest["kind"] == "amount" and quest["unit"].strip().casefold() == "schritte"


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


def quest_xp(quest: dict) -> int:
    if quest.get("supplement"):
        return SUPPLEMENT_XP
    return WEEK_XP if is_weekly(quest) else QUEST_XP


def total_xp(done: set, workouts: list, weeks: set = frozenset(), quests: list = ()) -> int:
    supplements = {q["id"] for q in quests if q.get("supplement")}
    per_day: dict[str, int] = {}
    for w in workouts:
        per_day[w["date"]] = per_day.get(w["date"], 0) + WORKOUT_XP + SET_XP * set_count(w)
    quest_points = sum(
        SUPPLEMENT_XP if quest_id in supplements else full
        for ticks, full in ((done, QUEST_XP), (weeks, WEEK_XP))
        for quest_id, _ in ticks
    )
    return quest_points + sum(min(DAY_CAP, xp) for xp in per_day.values())


def level_info(xp: int) -> dict:
    level, rest = 1, xp
    while rest >= 100 * level:
        rest -= 100 * level
        level += 1
    return {"level": level, "xp": xp, "into": rest, "need": 100 * level}


def full_days(quests: list, done: set) -> set[str]:
    """Tage, an denen alle aktiven Tages-Quests erledigt sind (mindestens eine)."""
    quests = [q for q in quests if not is_weekly(q)]
    return {
        day for day in {d for _, d in done}
        if all((q["id"], day) in done for q in quests if is_active(q, day))
    }


def streak_days(quests: list, done: set, workouts: list) -> set[str]:
    return {w["date"] for w in workouts} | full_days(quests, done)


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
    """(neue Rekorde je Workout-ID, Bestleistung je Übung, Verlauf je Übung).

    Rekord ist mehr Gewicht oder gleiches Gewicht mit mehr Wiederholungen bzw. Sekunden.
    Übungen aus UNRANKED zählen nicht.
    """
    fresh, best, days = {}, {}, {}
    for w in sorted(workouts, key=lambda w: (w["date"], w["id"])):
        tops: dict[tuple, tuple] = {}
        for exercise in w["exercises"]:
            key = exercise["name"].casefold(), exercise.get("unit", "reps")
            if key[0] in UNRANKED:
                continue
            for s in exercise["sets"]:
                if s["reps"] > 0 and (key not in tops or (s["weight"], s["reps"]) > tops[key][:2]):
                    tops[key] = (s["weight"], s["reps"], exercise["name"])
        fresh[w["id"]] = []
        for key, (weight, reps, name) in tops.items():
            old = best.get(key)
            new = old and (weight, reps) > (old["weight"], old["reps"])
            if new:
                fresh[w["id"]].append({"name": name, "weight": weight, "reps": reps, "unit": key[1],
                                       "old": {"weight": old["weight"], "reps": old["reps"]}})
            if not old or new:
                best[key] = {"name": name, "weight": weight, "reps": reps, "date": w["date"], "unit": key[1]}
            points = days.setdefault(key, {})
            points[w["date"]] = max((weight, reps), points.get(w["date"], (0, 0)))
    history = {}
    for key, points in days.items():
        weighted, label = best[key]["weight"] > 0, best[key]["name"]
        if label in history:  # derselbe Name einmal auf Zeit, einmal mit Wiederholungen
            label += " (Sekunden)" if key[1] == "seconds" else " (Wdh.)"
        history[label] = {
            "kind": "kg" if weighted else key[1],
            "points": [{"date": d, "value": v[0] if weighted else v[1], "reps": v[1]} for d, v in points.items()],
        }
    return fresh, best, history


def news(before: list, after: list, best: dict) -> list[dict]:
    """Beim Bearbeiten: nur Rekorde, die vorher nicht gemeldet waren und noch die Bestleistung sind."""
    def mark(r: dict) -> tuple:
        return r["name"].casefold(), r["unit"], r["weight"], r["reps"]

    seen = {mark(r) for r in before}
    current = {mark(r) for r in best.values()}
    return [r for r in after if mark(r) not in seen and mark(r) in current]


MILESTONE_WORKOUTS, MILESTONE_LEVEL = 100, 40


def milestones(quests: list, entries: list, workouts: list, today: str) -> list[dict]:
    """Drei feste Ziele. left sagt, was noch fehlt."""
    done, weeks = done_quests(quests, entries), reached_weeks(quests, entries)
    trained = sorted(w["date"] for w in workouts)

    def row(name: str, day: str | None, left: str) -> dict:
        return {"name": name, "done": day is not None, "date": day, "left": "" if day else left}

    def count(n: int, one: str, many: str) -> str:
        return f"noch {n} {one if n == 1 else many}"

    hundred = trained[MILESTONE_WORKOUTS - 1] if len(trained) >= MILESTONE_WORKOUTS else None

    first = min([*trained, *(d for _, d in done), *(d for _, d in week_ticks(quests, entries))], default=None)
    start = date.fromisoformat(min(first or today, today))
    try:
        year = start.replace(year=start.year + 1)
    except ValueError:  # 29. Februar
        year = date(start.year + 1, 3, 1)
    rest = (year - date.fromisoformat(today)).days

    # XP sind je Tag unabhängig (Deckel pro Tag), also Tag für Tag aufsummieren.
    need = sum(100 * level for level in range(1, MILESTONE_LEVEL))
    xp, reached = 0, None
    for day in sorted({*trained, *(d for _, d in done), *(d for _, d in weeks)}):
        xp += total_xp({x for x in done if x[1] == day}, [w for w in workouts if w["date"] == day],
                       {x for x in weeks if x[1] == day}, quests)
        if xp >= need:
            reached = day
            break
    return [
        row("100 Trainings", hundred, count(MILESTONE_WORKOUTS - len(trained), "Training", "Trainings")),
        row("1 Jahr dabei", year.isoformat() if first and rest <= 0 else None, count(rest, "Tag", "Tage")),
        row(f"Level {MILESTONE_LEVEL}", reached,
            count(MILESTONE_LEVEL - level_info(total_xp(done, workouts, weeks, quests))["level"], "Level", "Level")),
    ]


BY_NAME = {e["name"].casefold(): e for e in CATALOG.values()}


def _planned(day: dict):
    """(Name, Einheit, Katalogeintrag, Planübung) je Übung eines Trainingstags, mit beiden Duo-Seiten und Alternativen."""
    for x in day["exercises"]:
        for side in [x["m"], x["f"]] if "m" in x else [x]:
            for catalog_key in [side.get("exercise"), side.get("alternative")]:
                info = CATALOG.get(catalog_key) if catalog_key else BY_NAME.get(side.get("name", "").casefold())
                name = (info["name"] if info else side.get("name", "")).casefold()
                unit = info["unit"] if catalog_key and info else "reps"  # wie im Browser: frei benannt zählt Wdh.
                if name:
                    yield name, unit, info, side


def tips(plans: list[dict], workouts: list, today: str) -> dict[str, dict]:
    """Letzte Werte und Vorschlag je Übung. Schlüssel "name|einheit" und, für Planübungen, "…|von-bis|home|sätze"."""
    ranges: dict[tuple, set] = {}  # (Plan, Tag, Name, Einheit) -> Zielbereiche
    for plan in plans:
        for d in plan["days"]:
            for name, unit, _, side in _planned(d):
                ranges.setdefault((plan.get("key"), d.get("key"), name, unit), set()).add(tuple(side["reps"]))
    homes = {p["key"] for p in plans if p.get("place") == "home" and "key" in p}
    past: dict[tuple, list] = {}  # je Übung (Datum, Sätze, Zielbereiche, zuhause?), ältestes zuerst
    best: dict[tuple, tuple] = {}  # (Gewicht, Wiederholungen)
    for w in sorted(workouts, key=lambda w: (w["date"], w["id"])):
        here: dict[tuple, list] = {}
        for e in w["exercises"]:
            sets = [{"weight": s["weight"], "reps": s["reps"]} for s in e["sets"] if s["reps"] > 0]
            if sets:
                here.setdefault((e["name"].casefold(), e.get("unit", "reps")), []).extend(sets)
        for key, sets in here.items():
            target = (ranges.get((w.get("plan"), w.get("plan_day"), *key), set())
                      | ranges.get((CORE["key"], w.get("core"), *key), set()))
            past.setdefault(key, []).append((w["date"], sets, target, w.get("plan") in homes))
            if key[0] not in UNRANKED:
                best[key] = max(best.get(key, (0, 0)), *((s["weight"], s["reps"]) for s in sets))

    def entry(key: tuple, target: tuple | None = None, at_home: bool | None = None) -> dict:
        # Zuhause und Gym nicht mischen, solange es Trainings derselben Art gibt.
        rows = [p for p in past[key] if p[3] == at_home] or past[key]
        # Das neueste Training mit diesem oder unbekanntem Zielbereich: leichte und schwere Tage nicht mischen.
        fits = [p for p in rows if target is None or not p[2] or target in p[2]]
        day, sets, *_ = (fits or rows)[-1]
        top = best.get(key)
        return {"date": day, "last": sets, "best": top and {"weight": top[0], "reps": top[1]},
                "up": None, "sets": sets}

    result = {f"{name}|{unit}": entry((name, unit)) for name, unit in past}
    for plan in plans:
        home = "home" if plan.get("place") == "home" else ""
        starter = not plan.get("own") and plan.get("type") not in GENTLE
        for d in plan["days"]:
            for name, unit, info, side in _planned(d):
                if (name, unit) not in past:
                    continue
                lo, hi = side["reps"]
                # In der Einstiegsphase ein Satz weniger, wie fewer() in guided.js.
                for need in {side["sets"], max(1, side["sets"] - 1) if starter else side["sets"]}:
                    key = f"{name}|{unit}|{lo}-{hi}|{home}|{need}"
                    if key in result:
                        continue
                    tip = entry((name, unit), (lo, hi), bool(home))
                    if (home and not any(p[3] for p in past[name, unit])
                            and any(s["weight"] > HOME_KG for s in tip["last"])):
                        result[key] = tip | {"sets": [{**s, "weight": min(s["weight"], HOME_KG)} for s in tip["last"]]}
                    else:
                        result[key] = _raise(tip, name, unit, info, lo, hi, need, home, today)
    return result


def _raise(tip: dict, name: str, unit: str, info: dict | None, lo: int, hi: int, need: int, home: str, today: str) -> dict:
    """Vorschlag aus dem Arbeitsgewicht: das höchste, mit dem ein Satz lo erreicht hat.

    Schwerere Sätze (gescheiterte Versuche) und leichtere davor (Aufwärmen) fallen weg, leichtere danach bleiben.

    up: "kg" mehr Gewicht, "reps" schwerer ausführen, "rep" eine Wiederholung mehr, "sets" erst alle Sätze schaffen,
    "pause" nach langer Pause nicht steigern.
    """
    if unit != "reps" or name in UNRANKED:
        return tip
    if (date.fromisoformat(today) - date.fromisoformat(tip["date"])).days >= PAUSE_DAYS:
        return tip | {"up": "pause"}
    top = max(s["weight"] for s in [s for s in tip["last"] if s["reps"] >= lo] or tip["last"])
    first = next(i for i, s in enumerate(tip["last"]) if s["weight"] == top)
    sets = [s for s in tip["last"][first:] if s["weight"] <= top]
    heavy = [s for s in sets if s["weight"] == top]
    more = top > 0 and bool(info) and info["load"] == "kg" and not home  # gibt es mehr Gewicht?
    tip = tip | {"need": need, "more": more, "sets": sets}
    if any(s["reps"] < hi for s in heavy):
        return tip | {"up": "rep", "sets": [{**s, "reps": s["reps"] + 1} if s["weight"] == top and s["reps"] < hi else s
                                            for s in sets]}
    if len(heavy) < need:
        return tip | {"up": "sets", "sets": [{"weight": top, "reps": hi}] * need}
    if more:
        # shortcut: feste Stufen; Hanteln und Maschinen können andere haben, dann je Gerät hinterlegen
        weight = round(top + (2.5 if top >= 20 else 1), 2)
        return tip | {"up": "kg", "sets": [{"weight": weight, "reps": lo} if s["weight"] == top else s for s in sets]}
    return tip | {"up": "reps"}


def summary(quests: list, entries: list, workouts: list, today: str) -> dict:
    done, weeks = done_quests(quests, entries), reached_weeks(quests, entries)
    streak, best_streak = streaks(streak_days(quests, done, workouts), today)
    return {
        "level": level_info(total_xp(done, workouts, weeks, quests)),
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
    before = (date.fromisoformat(start) - timedelta(7)).isoformat()
    rows = []
    for name, me, quests, entries, workouts in players:
        entries = [e for e in entries if e["date"] <= today]
        workouts = [w for w in workouts if w["date"] <= today]
        done, weeks = done_quests(quests, entries), reached_weeks(quests, entries)
        total = total_xp(done, workouts, weeks, quests)
        week, last = (
            total_xp(
                {d for d in done if lo <= d[1] < hi},
                [w for w in workouts if lo <= w["date"] < hi],
                {d for d in weeks if lo <= d[1] < hi},
                quests,
            )
            for lo, hi in ((start, "9999"), (before, start))
        )
        streak, _ = streaks(streak_days(quests, done, workouts), today)
        rows.append({"name": name, "me": me, "level": level_info(total)["level"], "streak": streak, "week": week,
                     "last": last, "total": total})
    return {key: _ranked(rows, key) for key in ("week", "last", "total")}
