import hmac
import json
import logging
import os
import sqlite3
from collections import Counter
from contextlib import asynccontextmanager
from datetime import date as Date, timedelta
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import auth, db, logic, withings

MAX_BODY = 10_000_000
COOKIE = "ironarc_session"
HEADERS = {
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-cache",
}


@asynccontextmanager
async def lifespan(_):
    db.init()
    stop = withings.start()
    yield
    stop()


def hide_code(record: logging.LogRecord) -> bool:
    """Der Rücksprung von Withings trägt den Code in der Adresse: nicht ins Zugriffsprotokoll."""
    if isinstance(record.args, tuple) and len(record.args) == 5 and "code=" in str(record.args[2]):
        record.args = (*record.args[:2], record.args[2].split("?")[0], *record.args[3:])
    return True


logging.getLogger("uvicorn.access").addFilter(hide_code)


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def guard(request: Request, call_next):
    # Fremde Webseiten: application/json erzwingt einen Preflight, den wir ohne CORS nie erlauben.
    if request.method not in ("GET", "HEAD"):
        origin = request.headers.get("origin")
        if origin and origin != f"{request.url.scheme}://{request.headers.get('host')}":
            return JSONResponse({"detail": "Fremde Herkunft abgelehnt"}, 403)
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return JSONResponse({"detail": "Nur application/json"}, 415)
        length = request.headers.get("content-length", "0")
        if "transfer-encoding" in request.headers or not length.isdigit() or int(length) > MAX_BODY:
            return JSONResponse({"detail": "Anfrage zu groß"}, 413)
    response = await call_next(request)
    response.headers.update(HEADERS)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"  # nach dem Abmelden bleibt nichts im Browser
    return response


app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", os.environ.get("IRON_ARC_HOST") or "localhost"])
app.add_middleware(GZipMiddleware)


@app.exception_handler(RequestValidationError)
def invalid(_, error: RequestValidationError):
    # Die Eingabe nicht zurückspiegeln: NaN ließe sich nicht als JSON ausgeben.
    first = error.errors()[0]
    # Nur unsere eigenen Meldungen sind deutsch; die Texte von Pydantic bleiben intern.
    own = first["type"] == "value_error"
    message = first["msg"].removeprefix("Value error, ") if own else "Ungültige Eingabe. Bitte prüfe deine Angaben."
    return JSONResponse({"detail": message, "field": str(first["loc"][-1])}, 422)


@app.exception_handler(ValueError)
def rejected(_, error: ValueError):
    return JSONResponse({"detail": str(error)}, 422)


def current_user(request: Request) -> int:
    with db.connect() as con:
        user = auth.session_user(con, request.cookies.get(COOKIE))
    if not user:
        raise HTTPException(401, "Bitte melde dich an")
    return user["id"]


User = Annotated[int, Depends(current_user)]


def sign_in(con, request: Request, response: Response, user_id: int) -> None:
    response.set_cookie(
        COOKIE, auth.start_session(con, user_id), max_age=auth.SESSION_SECONDS,
        httponly=True, samesite="strict", secure=request.url.scheme == "https",
    )


@app.get("/api/session")
def get_session(request: Request):
    with db.connect() as con:
        user = auth.session_user(con, request.cookies.get(COOKIE))
        return {
            "user": user and {"name": user["name"], "first": user["id"] == 1, "person": user["person"]},
            "unclaimed": db.unclaimed(con),
        }


@app.post("/api/register", status_code=201)
def register(body: logic.Register, request: Request, response: Response):
    hashed = auth.hash_password(body.password)  # vor der Sperre, das Rechnen dauert
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # nur ein Konto kann das erste sein
        key = logic.name_key(body.name)
        if con.execute("SELECT 1 FROM users WHERE name_key = ?", (key,)).fetchone():
            raise HTTPException(409, "Dieser Name ist schon vergeben")
        user = db.insert(con, "users", {"name": body.name, "name_key": key, "password": hashed, "person": body.person})
        if con.execute("SELECT count(*) FROM users").fetchone()[0] == 1:
            for table in db.USER_TABLES:
                con.execute(f"UPDATE {table} SET user_id = ? WHERE user_id IS NULL", (user,))
        # Wer Daten aus Version 1 übernimmt, hat Kreatin und Wasser schon.
        defaults = logic.DEFAULT_QUESTS[2:] if db.rows(con, "quests", user) else logic.DEFAULT_QUESTS
        if body.person == "f":
            defaults = [*defaults[:-1], logic.IRON, defaults[-1]]  # zu den Supplements, vor "Lesen"
        if body.person == "m":
            defaults = [*defaults, logic.TRACTUS]
        for quest in defaults:
            add_default(con, user, quest)
        sign_in(con, request, response, user)
    return {"name": body.name, "first": user == 1}


def add_default(con, user: int, quest: dict, created_on: str = "2000-01-01") -> None:
    db.insert(con, "quests", {**quest, "user_id": user, "created_on": created_on, "deleted_on": None})


def add_tractus(con, user: int, created_on: str = "2000-01-01") -> None:
    live = (q["name"] for q in db.rows(con, "quests", user) if q["deleted_on"] is None)
    if logic.name_key(logic.TRACTUS["name"]) not in map(logic.name_key, live):
        add_default(con, user, logic.TRACTUS, created_on)


def check_password(request: Request, name: str, password: str) -> int | None:
    """ID des Kontos, wenn Name und Passwort stimmen. Mit Bremse gegen Durchprobieren."""
    key = logic.name_key(name)
    attempt = (request.client.host if request.client else "", key)
    auth.throttle(attempt)
    with db.connect() as con:
        user = con.execute("SELECT id, password FROM users WHERE name_key = ?", (key,)).fetchone()
    if not auth.verify_password(password, user["password"] if user else None):
        return None
    auth.ATTEMPTS.pop(attempt, None)
    return user["id"]


@app.post("/api/login", status_code=204)
def login(body: logic.Login, request: Request, response: Response):
    user = check_password(request, body.name, body.password)
    if user is None:
        raise HTTPException(401, "Name oder Passwort ist falsch")
    with db.connect() as con:
        sign_in(con, request, response, user)


@app.post("/api/logout", status_code=204)
def logout(request: Request, response: Response):
    with db.connect() as con:
        auth.end_session(con, request.cookies.get(COOKIE, ""))
    response.delete_cookie(COOKIE, httponly=True, samesite="strict")


def load(con, user: int):
    # shortcut: lädt alles eines Kontos, das reicht für Jahre; bei spürbarer Trägheit per Datum filtern.
    return db.rows(con, "quests", user), db.rows(con, "entries", user), db.rows(con, "workouts", user)


def quest_or_404(con, user: int, quest_id: int) -> dict:
    for quest in db.rows(con, "quests", user):
        if quest["id"] == quest_id and quest["deleted_on"] is None:
            return quest
    raise HTTPException(404, "Quest nicht gefunden")


def fitness_of(con, user: int) -> dict | None:
    value = con.execute("SELECT fitness FROM users WHERE id = ?", (user,)).fetchone()[0]
    return value and json.loads(value)


@app.get("/api/day")
def get_day(user: User, date: logic.Day, today: logic.Day):
    logic.not_future(date, today)
    with db.connect() as con:
        quests, entries, workouts = load(con, user)
        profile = fitness_of(con, user)
        auto_steps = con.execute("SELECT 1 FROM withings WHERE user_id = ? AND activity = 1", (user,)).fetchone()
    counted = logic.streak_days(quests, logic.done_quests(quests, entries), workouts)
    last7 = [(Date.fromisoformat(today) - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
    values = {e["quest_id"]: e["value"] for e in entries if e["date"] == date}
    week = logic.monday(date)
    ticks = [(q["id"], day) for q, day in logic.week_ticks(quests, entries) if logic.monday(day) == week]
    active = [q for q in quests if logic.is_active(q, date)]
    return {
        **logic.summary(quests, entries, workouts, today),
        "no_fitness": profile is None,
        "last7": [{"date": d, "counts": d in counted} for d in last7],
        "counts": date in counted,
        "workouts": [{"name": w["name"], "sets": logic.set_count(w)} for w in workouts if w["date"] == date],
        "auto_steps": bool(auto_steps),
        "quests": [
            {**q, "xp": logic.quest_xp(q), "value": values.get(q["id"], 0), "done": logic.is_done(q, values.get(q["id"], 0))}
            for q in active
            if not logic.is_weekly(q)
        ],
        "weekly": [
            {**q, "xp": logic.quest_xp(q), "value": values.get(q["id"], 0), "done": values.get(q["id"], 0) >= 1,
             "count": len(days), "days": days}
            for q in active
            if logic.is_weekly(q)
            for days in [[day for quest_id, day in ticks if quest_id == q["id"]]]
        ],
    }


@app.get("/api/month")
def get_month(user: User, month: logic.Month, today: logic.Day):
    with db.connect() as con:
        quests, entries, workouts = load(con, user)
    full = logic.full_days(quests, logic.done_quests(quests, entries))
    return {
        # Erster Eintrag überhaupt, für die Monatswahl.
        "first": min([*(w["date"] for w in workouts), *(e["date"] for e in entries if e["value"] > 0)], default=today),
        "workouts": Counter(w["date"] for w in workouts if w["date"].startswith(month)),
        "months": Counter(w["date"][:7] for w in workouts),  # Zahlen in der Monatswahl
        "full": sorted(d for d in full if d.startswith(month) and d <= today),
    }


@app.post("/api/entries", status_code=204)
def add_entry(user: User, entry: logic.EntryIn):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # sonst landet der Haken auf einer gerade ersetzten Quest
        quest = next((q for q in db.rows(con, "quests", user) if q["id"] == entry.quest_id), None)
        if not quest or not logic.is_active(quest, entry.date):
            raise HTTPException(404, "Quest nicht gefunden")
        top = 1 if quest["kind"] == "check" else logic.MAX_VALUE
        con.execute(
            "INSERT INTO entries(quest_id, date, value, user_id) VALUES(?1, ?2, round(max(0, min(?3, ?4)), 3), ?5) "
            "ON CONFLICT(quest_id, date) DO UPDATE SET value = round(max(0, min(?3, value + ?4)), 3)",
            (entry.quest_id, entry.date, top, entry.delta, user),
        )


@app.post("/api/quests", status_code=201)
def create_quest(user: User, quest: logic.QuestIn):
    with db.connect() as con:
        row = {**quest.model_dump(exclude={"today"}), "created_on": quest.today, "deleted_on": None, "user_id": user}
        return {"id": db.insert(con, "quests", row)}


@app.put("/api/quests/{quest_id}")
def update_quest(user: User, quest_id: logic.Id, quest: logic.QuestIn):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # sonst legen zwei Zieländerungen zwei neue Quests an
        old = quest_or_404(con, user, quest_id)
        if (old["kind"], old["period"]) != (quest.kind, quest.period):
            raise HTTPException(422, "Die Art einer Quest kann nicht geändert werden")
        new = quest.model_dump(exclude={"today"})
        # Tagesziele gelten ab heute, Wochenziele für die ganze laufende Woche.
        start = quest.today
        if quest.period == "week":
            start, goal_changed = logic.monday(quest.today), old["target"] != quest.target
        else:
            goal_changed = quest.kind == "amount" and (old["target"], old["unit"]) != (quest.target, quest.unit)
        if goal_changed and old["created_on"] < start:
            con.execute("UPDATE quests SET deleted_on = ? WHERE id = ?", (start, quest_id))
            sort = con.execute("SELECT coalesce(sort, id) FROM quests WHERE id = ?", (quest_id,)).fetchone()[0]
            new_id = db.insert(
                con, "quests", {**new, "created_on": start, "deleted_on": None, "sort": sort, "user_id": user}
            )
            con.execute("UPDATE entries SET quest_id = ? WHERE quest_id = ? AND date >= ?", (new_id, quest_id, start))
            return {"id": new_id}
        con.execute(
            "UPDATE quests SET name = ?, target = ?, unit = ?, steps = ?, supplement = ?, art = ? WHERE id = ?",
            (quest.name, quest.target, quest.unit, json.dumps(quest.steps), quest.supplement, quest.art, quest_id),
        )
        return {"id": quest_id}


@app.delete("/api/quests/{quest_id}", status_code=204)
def delete_quest(user: User, quest_id: logic.Id, today: logic.Day):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # sonst überschreibt das Löschen eine parallele Zieländerung
        quest_or_404(con, user, quest_id)
        con.execute("UPDATE quests SET deleted_on = ? WHERE id = ?", (today, quest_id))
        con.execute("DELETE FROM entries WHERE quest_id = ? AND date >= ?", (quest_id, today))


@app.get("/api/workouts")
def get_workouts(user: User):
    with db.connect() as con:
        workouts, templates = db.rows(con, "workouts", user), db.rows(con, "templates", user)
    fresh, _, _ = logic.records(workouts)
    return {
        "workouts": [
            {**w, "records": fresh[w["id"]]}
            for w in sorted(workouts, key=lambda w: (w["date"], w["id"]), reverse=True)
        ],
        "templates": logic.BUILTIN_TEMPLATES + templates,
    }


def own_plans(con, user: int) -> set[str]:
    return {f"own-{p['id']}" for p in db.rows(con, "plans", user)}


def schedule_of(con, user: int) -> list[dict]:
    return json.loads(con.execute("SELECT schedule FROM users WHERE id = ?", (user,)).fetchone()[0])


def save_schedule(con, user: int, slots: list[dict]) -> None:
    """Nur Termine, deren Plan und Tag es für dieses Konto gibt."""
    slots = logic.known_slots(slots, logic.plan_days(db.rows(con, "plans", user)))
    con.execute("UPDATE users SET schedule = ? WHERE id = ?", (json.dumps(slots), user))


def write_workout(con, user: int, row: dict, key: str | None, workout_id: int | None = None) -> dict:
    """Innerhalb einer offenen Schreib-Transaktion."""
    row = logic.clean_refs(row, own_plans(con, user))
    edit = workout_id is not None  # PUT; ein wiederholtes POST meldet wie beim ersten Mal
    before = logic.records(db.rows(con, "workouts", user))[0].get(workout_id, []) if edit else []
    if workout_id is None and key:
        # Schon angekommen (Antwort ging verloren): dasselbe Workout mit dem neuesten Stand speichern.
        known = con.execute("SELECT id FROM workouts WHERE user_id = ? AND client_key = ?", (user, key)).fetchone()
        workout_id = known["id"] if known else None
    if workout_id is None:
        workout_id = db.insert(con, "workouts", {**row, "client_key": key, "user_id": user})
    else:
        changed = con.execute(
            "UPDATE workouts SET date = ?, name = ?, exercises = ?, plan = ?, plan_day = ?, core = ? "
            "WHERE id = ? AND user_id = ?",
            (row["date"], row["name"], json.dumps(row["exercises"]), row["plan"], row["plan_day"], row["core"],
             workout_id, user),
        ).rowcount
        if not changed:
            raise HTTPException(404, "Workout nicht gefunden")
    fresh, best, _ = logic.records(db.rows(con, "workouts", user))
    return {"id": workout_id, "records": logic.news(before, fresh[workout_id], best) if edit else fresh[workout_id]}


def save_workout(user: int, workout: logic.WorkoutIn, workout_id: int | None):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # Schlüssel prüfen und anlegen in einem Schritt
        return write_workout(con, user, logic.workout_row(workout), workout.key, workout_id)


@app.post("/api/workouts", status_code=201)
def create_workout(user: User, workout: logic.WorkoutIn):
    return save_workout(user, workout, None)


@app.put("/api/workouts/{workout_id}")
def update_workout(user: User, workout_id: logic.Id, workout: logic.WorkoutIn):
    return save_workout(user, workout, workout_id)


@app.post("/api/duo", status_code=201)
def save_duo(user: User, duo: logic.DuoIn, request: Request):
    """Beide Trainings oder keines. Der Partner bekommt keine Sitzung, die Antwort nichts über sein Konto."""
    with db.connect() as con:
        mine = con.execute("SELECT name_key FROM users WHERE id = ?", (user,)).fetchone()["name_key"]
    if logic.name_key(duo.partner.name) == mine:
        raise HTTPException(422, "Als Partner brauchst du ein anderes Konto.")
    partner = check_password(request, duo.partner.name, duo.partner.password)
    if partner is None:  # nicht 401: das hieße für den Browser, die eigene Sitzung sei abgelaufen
        raise HTTPException(403, "Name oder Passwort deines Partners ist falsch.")
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        result = write_workout(con, user, logic.workout_row(duo), duo.key)
        theirs = logic.workout_row(duo, duo.partner.exercises) | {"core": duo.partner.core}
        theirs = logic.clean_refs(theirs, set())  # eigene Pläne bleiben privat
        write_workout(con, partner, theirs, duo.key)
    return result


def delete_own(table: str, user: int, row_id: int, missing: str) -> None:
    with db.connect() as con:
        if not con.execute(f"DELETE FROM {table} WHERE id = ? AND user_id = ?", (row_id, user)).rowcount:
            raise HTTPException(404, missing)


@app.delete("/api/workouts/{workout_id}", status_code=204)
def delete_workout(user: User, workout_id: logic.Id):
    delete_own("workouts", user, workout_id, "Workout nicht gefunden")


@app.post("/api/templates", status_code=201)
def create_template(user: User, template: logic.TemplateData):
    with db.connect() as con:
        if len(db.rows(con, "templates", user)) >= 200:
            raise HTTPException(422, "Höchstens 200 eigene Vorlagen")
        return {"id": db.insert(con, "templates", {**template.model_dump(), "user_id": user})}


@app.delete("/api/templates/{template_id}", status_code=204)
def delete_template(user: User, template_id: logic.Id):
    delete_own("templates", user, template_id, "Vorlage nicht gefunden")


def redirect_uri(request: Request) -> str:
    return f"{request.url.scheme}://{request.headers.get('host')}/"


@app.get("/api/progress")
def get_progress(user: User, today: logic.Day, request: Request):
    with db.connect() as con:
        quests, entries, workouts = load(con, user)
        weights = db.rows(con, "weights", user)
        person = con.execute("SELECT person FROM users WHERE id = ?", (user,)).fetchone()[0]
        profile = fitness_of(con, user)
    _, best, history = logic.records(workouts)
    return {
        **logic.summary(quests, entries, workouts, today),
        "records": sorted(sorted(best.values(), key=lambda r: r["name"].casefold()), key=lambda r: r["date"], reverse=True),
        "milestones": logic.milestones(quests, entries, workouts, today),
        "history": history,
        "weights": weights,
        "quiz": logic.quiz(person),
        "fitness": logic.fitness_view(profile, quests, entries, workouts, today),
        "withings": withings.status(user, redirect_uri(request), request.cookies[COOKIE]),
    }


@app.put("/api/fitness")
def save_fitness(user: User, body: logic.FitnessIn):
    """Ein neues Quiz ersetzt den Startwert, der Fortschritt zählt ab diesem Tag neu."""
    profile = {"date": body.today, "start": logic.fitness_start(body.answers)}
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        if not con.execute("SELECT person FROM users WHERE id = ?", (user,)).fetchone()[0]:
            raise HTTPException(409, "Lege zuerst Er oder Sie fest.")
        con.execute("UPDATE users SET fitness = ? WHERE id = ?", (json.dumps(profile), user))
        return logic.fitness_view(profile, *load(con, user), body.today)


@app.post("/api/withings", status_code=204)
def connect_withings(user: User, body: logic.WithingsIn, request: Request):
    if not withings.config():
        raise HTTPException(404, "Withings ist nicht eingerichtet")
    expected = withings.state(request.cookies[COOKIE])
    if not hmac.compare_digest(body.state.encode("utf-8", "surrogatepass"), expected.encode()):
        raise HTTPException(403, "Diese Anmeldung bei Withings gehört nicht zu deiner Sitzung. Bitte neu verbinden.")
    try:
        withings.connect(user, body.code, redirect_uri(request))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Dieses Withings-Konto hängt schon an einem anderen Iron-Arc-Konto. "
                                 "Melde dich erst bei Withings ab und verbinde dann neu.") from None
    except withings.WithingsError:
        raise HTTPException(502, "Withings hat die Verbindung nicht angenommen. Bitte noch einmal verbinden.") from None


@app.delete("/api/withings", status_code=204)
def disconnect_withings(user: User):
    with db.connect() as con:
        con.execute("DELETE FROM withings WHERE user_id = ?", (user,))


@app.put("/api/weights", status_code=204)
def save_weight(user: User, weight: logic.WeightIn):
    with db.connect() as con:
        con.execute(
            "INSERT INTO weights(user_id, date, kg) VALUES(?, ?, ?) ON CONFLICT(user_id, date) DO UPDATE SET kg = excluded.kg",
            (user, weight.date, weight.kg),
        )


@app.delete("/api/weights/{date}", status_code=204)
def delete_weight(user: User, date: logic.Day):
    with db.connect() as con:
        if not con.execute("DELETE FROM weights WHERE user_id = ? AND date = ?", (user, date)).rowcount:
            raise HTTPException(404, "Eintrag nicht gefunden")


@app.get("/api/leaderboard")
def get_leaderboard(user: User, today: logic.Day):
    # shortcut: rechnet bei jedem Aufruf alles neu; ab etwa 100 Konten mit Jahren an Daten XP je Tag zwischenspeichern.
    logic.near_server_date(today)
    with db.connect() as con:
        users = con.execute("SELECT id, name FROM users").fetchall()
        quests, entries, workouts = (db.rows_by_user(con, t) for t in ("quests", "entries", "workouts"))
    return logic.leaderboard(
        [(u["name"], u["id"] == user, quests.get(u["id"], []), entries.get(u["id"], []), workouts.get(u["id"], []))
         for u in users],
        today,
    )


@app.get("/api/exercises")
def get_exercises(user: User):
    return {k: {f: v for f, v in e.items() if f != "figure"} for k, e in logic.CATALOG.items()}


@app.get("/api/plans")
def get_plans(user: User, today: logic.Day):
    with db.connect() as con:
        own = db.rows(con, "plans", user)
        workouts = db.rows(con, "workouts", user)
        me = con.execute("SELECT plan, person FROM users WHERE id = ?", (user,)).fetchone()
        # Termine auf verschwundene Pläne oder Tage würden sonst jedes Speichern blockieren.
        schedule = logic.known_slots(schedule_of(con, user), logic.plan_days(own))
    plans = logic.PLANS["plans"] + [
        {"key": f"own-{p['id']}", "id": p["id"], "own": True, "name": p["name"], "for": p["person"], "days": p["days"]}
        for p in own
    ]
    state = {p["key"]: logic.plan_state(p, workouts, today) for p in plans}
    return {
        **{k: logic.PLANS[k] for k in ("note", "warmup", "progression", "care")},
        "plans": plans,
        "state": state,
        "core": logic.CORE["key"],
        "active": me["plan"],
        "person": me["person"],
        "schedule": schedule,
        "week": logic.occurrences(schedule, workouts, plans, state, today),
        "variants": logic.VARIANTS,
        "tips": logic.tips(plans, workouts, today),
    }


@app.put("/api/settings", status_code=204)
def update_settings(user: User, settings: logic.Settings):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        values = settings.model_dump(exclude_unset=True)
        if values.get("plan") and values["plan"] not in logic.BUILTIN_PLANS.keys() | own_plans(con, user):
            raise HTTPException(404, "Plan nicht gefunden")
        if "person" in values and (
            values["person"] is None or con.execute("SELECT person FROM users WHERE id = ?", (user,)).fetchone()[0]
        ):
            raise HTTPException(409, "Dein Geschlecht ist schon festgelegt und lässt sich nicht ändern.")
        if settings.schedule is not None:
            slots = [s.model_dump() for s in settings.schedule]  # values ließe nicht gesetzte Felder weg
            if logic.known_slots(slots, logic.plan_days(db.rows(con, "plans", user))) != slots:
                raise HTTPException(404, "Plan oder Trainingstag nicht gefunden")
            values["schedule"] = json.dumps(slots)
        for column, value in values.items():  # nur die Feldnamen des Modells
            con.execute(f"UPDATE users SET {column} = ? WHERE id = ?", (value, user))
        if values.get("person") == "m":  # oben geprüft: nur beim ersten Festlegen
            add_tractus(con, user)


@app.post("/api/plans", status_code=201)
def create_plan(user: User, plan: logic.PlanData):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        if len(own_plans(con, user)) >= 50:
            raise HTTPException(422, "Höchstens 50 eigene Pläne")
        return {"key": f"own-{db.insert(con, 'plans', {**plan.model_dump(), 'user_id': user})}"}


@app.put("/api/plans/{plan_id}")
def update_plan(user: User, plan_id: logic.Id, plan: logic.PlanData):
    data = plan.model_dump()
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        changed = con.execute(
            "UPDATE plans SET name = ?, person = ?, days = ? WHERE id = ? AND user_id = ?",
            (plan.name, plan.person, json.dumps(data["days"]), plan_id, user),
        ).rowcount
        if not changed:
            raise HTTPException(404, "Plan nicht gefunden")
        save_schedule(con, user, schedule_of(con, user))  # Termine auf entfernte Tage fallen weg
    return {"key": f"own-{plan_id}"}


@app.delete("/api/plans/{plan_id}", status_code=204)
def delete_plan(user: User, plan_id: logic.Id):
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        if not con.execute("DELETE FROM plans WHERE id = ? AND user_id = ?", (plan_id, user)).rowcount:
            raise HTTPException(404, "Plan nicht gefunden")
        # SQLite vergibt die höchste ID neu: keine Verweise stehen lassen.
        con.execute("UPDATE workouts SET plan = NULL, plan_day = NULL WHERE user_id = ? AND plan = ?", (user, f"own-{plan_id}"))
        con.execute("UPDATE users SET plan = NULL WHERE id = ? AND plan = ?", (user, f"own-{plan_id}"))
        save_schedule(con, user, schedule_of(con, user))


@app.get("/api/export")
def export(user: User, response: Response):
    response.headers["Content-Disposition"] = "attachment"  # Dateiname mit Datum kommt vom Link
    with db.connect() as con:
        me = con.execute("SELECT plan, person FROM users WHERE id = ?", (user,)).fetchone()
        head = {"app": "iron-arc", "version": 13, "active_plan": me["plan"], "person": me["person"],
                "fitness": fitness_of(con, user)}
        return head | {"schedule": schedule_of(con, user)} | {
            table: db.rows(con, table, user) for table in (*db.USER_TABLES, "weights")
        }


@app.post("/api/import", status_code=204)
def import_backup(user: User, backup: logic.Backup, today: logic.Day):
    logic.check_backup(backup, today)
    data = backup.model_dump()
    with db.connect() as con:
        for table in ("entries", "quests", "workouts", "templates", "plans"):
            con.execute(f"DELETE FROM {table} WHERE user_id = ?", (user,))
        # IDs aus der Datei könnten anderen Konten gehören: neu vergeben und Verweise umschreiben.
        ids = {}
        for sort, quest in enumerate(data["quests"]):  # Reihenfolge der Datei behalten
            old = quest.pop("id")
            if backup.version < 4:
                quest["supplement"] = quest["name"].casefold() in logic.SUPPLEMENT_NAMES
            ids[old] = db.insert(con, "quests", {**quest, "sort": sort, "user_id": user})
        for entry in data["entries"]:
            db.insert(con, "entries", {**entry, "quest_id": ids[entry["quest_id"]], "user_id": user})
        plans = {f"own-{p.pop('id')}": f"own-{db.insert(con, 'plans', {**p, 'user_id': user})}" for p in data["plans"]}
        for workout, row in zip(backup.workouts, data["workouts"]):
            row.update(logic.workout_row(workout))
            del row["id"]
            row["plan"] = plans.get(row["plan"], None if str(row["plan"]).startswith("own-") else row["plan"])
            db.insert(con, "workouts", {**logic.clean_refs(row, set(plans.values())), "user_id": user})
        for row in data["templates"]:
            del row["id"]
            db.insert(con, "templates", {**row, "user_id": user})
        if data["weights"] is not None:  # ältere Backups lassen die Gewichte stehen
            con.execute("DELETE FROM weights WHERE user_id = ?", (user,))
            for row in data["weights"]:
                db.insert(con, "weights", {**row, "user_id": user})
            # Die Datei kann ältere Gewichte haben: der nächste Abgleich holt alles und füllt fehlende Tage.
            con.execute("UPDATE withings SET since = 0 WHERE user_id = ?", (user,))
        active = plans.get(backup.active_plan, backup.active_plan if backup.active_plan in logic.BUILTIN_PLANS else None)
        con.execute("UPDATE users SET plan = ? WHERE id = ?", (active, user))
        if data["schedule"] is None:  # ältere Backups: Termine auf eigene Pläne fallen weg, deren IDs sind neu
            slots = [s for s in schedule_of(con, user) if not s["plan"].startswith("own-")]
        else:
            slots = [
                s | {"plan": plans.get(s["plan"], s["plan"])}
                for s in data["schedule"]
                if s["plan"] in plans or not s["plan"].startswith("own-")
            ]
        save_schedule(con, user, slots)
        if data["fitness"]:  # ohne (ältere Backups) bleibt das vorhandene Profil
            con.execute("UPDATE users SET fitness = ? WHERE id = ?", (json.dumps(data["fitness"]), user))
        # Alte Backups kennen keine Wochen-Quests.
        if backup.version == 1 and not any(q["period"] == "week" for q in data["quests"]):
            add_default(con, user, logic.DEFAULT_QUESTS[2])
        # Später dazugekommene Quests soll jedes Konto behalten: Ausdauer ab Version 4, Yoga und Schritte ab 5,
        # Tractus-Training (nur Konten mit "Er") ab 6, Plattfuß-Training ab 9,
        # Balance- und Haltungs-Training ab 11, Hohlkreuz-Training ab 12, Protein-Shake ab 13.
        live = [q for q in data["quests"] if q["deleted_on"] is None]
        names = {q["name"].casefold() for q in live}
        if backup.version < 4 and "ausdauertraining" not in names:
            add_default(con, user, logic.ENDURANCE)
        if backup.version < 5:
            if "yoga" not in names:
                add_default(con, user, logic.YOGA, today)
            if not any(map(logic.is_steps, live)):
                add_default(con, user, logic.STEPS, today)
        if backup.version < 6 and con.execute("SELECT person FROM users WHERE id = ?", (user,)).fetchone()[0] == "m":
            add_tractus(con, user, today)
        for since, quest in ((9, logic.FEET), (11, logic.BALANCE), (11, logic.POSTURE), (12, logic.LORDOSIS)):
            if backup.version < since and logic.name_key(quest["name"]) not in names:
                add_default(con, user, quest, today)
        if backup.version < 13 and not any("protein" in name for name in names):
            add_default(con, user, logic.PROTEIN, today)


app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True))
