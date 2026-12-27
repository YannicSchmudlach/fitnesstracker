import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import db, logic

MAX_BODY = 10_000_000
HEADERS = {
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-cache",
}


@asynccontextmanager
async def lifespan(_):
    db.init()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def guard(request: Request, call_next):
    # Fremde Webseiten: application/json erzwingt einen Preflight, den wir ohne CORS nie erlauben.
    if request.method not in ("GET", "HEAD"):
        origin = request.headers.get("origin")
        if origin and origin != f"http://{request.headers.get('host')}":
            return JSONResponse({"detail": "Fremde Herkunft abgelehnt"}, 403)
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return JSONResponse({"detail": "Nur application/json"}, 415)
        length = request.headers.get("content-length", "0")
        if "transfer-encoding" in request.headers or not length.isdigit() or int(length) > MAX_BODY:
            return JSONResponse({"detail": "Anfrage zu groß"}, 413)
    response = await call_next(request)
    response.headers.update(HEADERS)
    return response


app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


@app.exception_handler(RequestValidationError)
def invalid(_, error: RequestValidationError):
    # Die Eingabe nicht zurückspiegeln: NaN ließe sich nicht als JSON ausgeben.
    first = error.errors()[0]
    field = ".".join(str(p) for p in first["loc"][1:])
    message = first["msg"].removeprefix("Value error, ")
    return JSONResponse({"detail": f"Ungültige Eingabe{f' ({field})' if field else ''}: {message}"}, 422)


@app.exception_handler(ValueError)
def rejected(_, error: ValueError):
    return JSONResponse({"detail": str(error)}, 422)


def load(con):
    # shortcut: lädt immer alles, für einen Nutzer reicht das; bei spürbarer Trägheit per Datum filtern.
    return db.rows(con, "quests"), db.rows(con, "entries"), db.rows(con, "workouts")


def quest_or_404(con, quest_id: int) -> dict:
    for quest in db.rows(con, "quests"):
        if quest["id"] == quest_id and quest["deleted_on"] is None:
            return quest
    raise HTTPException(404, "Quest nicht gefunden")


@app.get("/api/day")
def get_day(date: logic.Day, today: logic.Day):
    logic.not_future(date, today)
    with db.connect() as con:
        quests, entries, workouts = load(con)
    values = {e["quest_id"]: e["value"] for e in entries if e["date"] == date}
    return {
        **logic.summary(quests, entries, workouts, today),
        "quests": [
            {**q, "value": values.get(q["id"], 0), "done": logic.is_done(q, values.get(q["id"], 0))}
            for q in quests
            if logic.is_active(q, date)
        ],
    }


@app.post("/api/entries", status_code=204)
def add_entry(entry: logic.EntryIn):
    with db.connect() as con:
        quest = next((q for q in db.rows(con, "quests") if q["id"] == entry.quest_id), None)
        if not quest or not logic.is_active(quest, entry.date):
            raise HTTPException(404, "Quest nicht gefunden")
        top = 1 if quest["kind"] == "check" else logic.MAX_VALUE
        con.execute(
            "INSERT INTO entries VALUES(?1, ?2, round(max(0, min(?3, ?4)), 3)) "
            "ON CONFLICT(quest_id, date) DO UPDATE SET value = round(max(0, min(?3, value + ?4)), 3)",
            (entry.quest_id, entry.date, top, entry.delta),
        )


@app.post("/api/quests", status_code=201)
def create_quest(quest: logic.QuestIn):
    with db.connect() as con:
        row = {**quest.model_dump(exclude={"today"}), "created_on": quest.today, "deleted_on": None}
        return {"id": db.insert(con, "quests", row)}


@app.put("/api/quests/{quest_id}")
def update_quest(quest_id: logic.Id, quest: logic.QuestIn):
    with db.connect() as con:
        old = quest_or_404(con, quest_id)
        if old["kind"] != quest.kind:
            raise HTTPException(422, "Die Art einer Quest kann nicht geändert werden")
        new = quest.model_dump(exclude={"today"})
        goal_changed = quest.kind == "amount" and (old["target"], old["unit"]) != (quest.target, quest.unit)
        if goal_changed and old["created_on"] < quest.today:
            # Neues Ziel gilt ab heute, alte Tage behalten ihr altes Ziel.
            con.execute("UPDATE quests SET deleted_on = ? WHERE id = ?", (quest.today, quest_id))
            sort = con.execute("SELECT coalesce(sort, id) FROM quests WHERE id = ?", (quest_id,)).fetchone()[0]
            new_id = db.insert(con, "quests", {**new, "created_on": quest.today, "deleted_on": None, "sort": sort})
            con.execute("UPDATE entries SET quest_id = ? WHERE quest_id = ? AND date >= ?", (new_id, quest_id, quest.today))
            return {"id": new_id}
        con.execute(
            "UPDATE quests SET name = ?, target = ?, unit = ?, steps = ? WHERE id = ?",
            (quest.name, quest.target, quest.unit, json.dumps(quest.steps), quest_id),
        )
        return {"id": quest_id}


@app.delete("/api/quests/{quest_id}", status_code=204)
def delete_quest(quest_id: logic.Id, today: logic.Day):
    with db.connect() as con:
        quest_or_404(con, quest_id)
        con.execute("UPDATE quests SET deleted_on = ? WHERE id = ?", (today, quest_id))
        con.execute("DELETE FROM entries WHERE quest_id = ? AND date >= ?", (quest_id, today))


@app.get("/api/workouts")
def get_workouts():
    with db.connect() as con:
        workouts, templates = db.rows(con, "workouts"), db.rows(con, "templates")
    fresh, _, _ = logic.records(workouts)
    return {
        "workouts": [
            {**w, "records": fresh[w["id"]]}
            for w in sorted(workouts, key=lambda w: (w["date"], w["id"]), reverse=True)
        ],
        "templates": logic.BUILTIN_TEMPLATES + templates,
    }


def save_workout(workout: logic.WorkoutIn, workout_id: int | None):
    row = workout.model_dump(exclude={"today", "key"})
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")  # Schlüssel prüfen und anlegen in einem Schritt
        if workout_id is None and workout.key:
            # Schon angekommen (Antwort ging verloren): dasselbe Workout mit dem neuesten Stand speichern.
            known = con.execute("SELECT id FROM workouts WHERE client_key = ?", (workout.key,)).fetchone()
            workout_id = known["id"] if known else None
        if workout_id is None:
            workout_id = db.insert(con, "workouts", {**row, "client_key": workout.key})
        else:
            changed = con.execute(
                "UPDATE workouts SET date = ?, name = ?, exercises = ? WHERE id = ?",
                (workout.date, workout.name, json.dumps(row["exercises"]), workout_id),
            ).rowcount
            if not changed:
                raise HTTPException(404, "Workout nicht gefunden")
        fresh, _, _ = logic.records(db.rows(con, "workouts"))
    return {"id": workout_id, "records": fresh[workout_id]}


@app.post("/api/workouts", status_code=201)
def create_workout(workout: logic.WorkoutIn):
    return save_workout(workout, None)


@app.put("/api/workouts/{workout_id}")
def update_workout(workout_id: logic.Id, workout: logic.WorkoutIn):
    return save_workout(workout, workout_id)


@app.delete("/api/workouts/{workout_id}", status_code=204)
def delete_workout(workout_id: logic.Id):
    with db.connect() as con:
        con.execute("DELETE FROM workouts WHERE id = ?", (workout_id,))


@app.post("/api/templates", status_code=201)
def create_template(template: logic.TemplateData):
    with db.connect() as con:
        if len(db.rows(con, "templates")) >= 200:
            raise HTTPException(422, "Höchstens 200 eigene Vorlagen")
        return {"id": db.insert(con, "templates", template.model_dump())}


@app.delete("/api/templates/{template_id}", status_code=204)
def delete_template(template_id: logic.Id):
    with db.connect() as con:
        con.execute("DELETE FROM templates WHERE id = ?", (template_id,))


@app.get("/api/progress")
def get_progress(today: logic.Day):
    with db.connect() as con:
        quests, entries, workouts = load(con)
    _, best, history = logic.records(workouts)
    return {
        **logic.summary(quests, entries, workouts, today),
        "records": sorted(best.values(), key=lambda r: r["name"].casefold()),
        "history": history,
    }


@app.get("/api/export")
def export(response: Response):
    response.headers["Content-Disposition"] = "attachment"  # Dateiname mit Datum kommt vom Link
    with db.connect() as con:
        return {"app": "iron-arc", "version": 1} | {
            table: db.rows(con, table) for table in ("quests", "entries", "workouts", "templates")
        }


@app.post("/api/import", status_code=204)
def import_backup(backup: logic.Backup, today: logic.Day):
    logic.check_backup(backup, today)
    data = backup.model_dump()
    data["quests"] = [{**q, "sort": i} for i, q in enumerate(data["quests"])]  # Reihenfolge der Datei behalten
    with db.connect() as con:
        for table in ("entries", "quests", "workouts", "templates"):
            con.execute(f"DELETE FROM {table}")
        for table in ("quests", "entries", "workouts", "templates"):
            for row in data[table]:
                db.insert(con, table, row)


app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True))
