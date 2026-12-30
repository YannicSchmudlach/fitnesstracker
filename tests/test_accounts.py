import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import pytest
from conftest import PASSWORD, client, register

from app import auth, db, logic, reset_password
from app.main import app

REAL_DEFAULTS = logic.DEFAULT_QUESTS
REAL_SCRYPT = auth.SCRYPT_N, auth.SCRYPT_R, auth.SCRYPT_P  # vor dem Herunterdrehen gemerkt
T = "2026-12-28"  # Montag der KW 53
JSON = {"content-type": "application/json"}
SETS = [{"name": "Kniebeugen", "sets": [{"weight": 100, "reps": 5}]}]


def login(api, name="Held", password=PASSWORD):
    return api.post("/api/login", json={"name": name, "password": password})


def workout(api, date=T, today=T, **extra):
    return api.post("/api/workouts", json={"date": date, "today": today, "name": "Legs", "exercises": SETS, **extra})


def day(api, date, today):
    return api.get("/api/day", params={"date": date, "today": today}).json()


def tick(api, quest_id, date, today, delta=1):
    return api.post("/api/entries", json={"quest_id": quest_id, "date": date, "today": today, "delta": delta})


def progress(api, today):
    return api.get("/api/progress", params={"today": today}).json()


def server_date(monkeypatch, day):
    monkeypatch.setattr(logic, "utc_today", lambda: date.fromisoformat(day))


def weekly(api, target, today):
    body = {"name": "Mobility Training", "kind": "check", "period": "week", "target": target, "today": today}
    return api.put("/api/quests/3", json=body)


def test_week_quest_over_new_year(api, monkeypatch):
    today = "2027-01-03"  # Sonntag derselben Woche
    server_date(monkeypatch, today)
    quest = weekly(api, 2, T).json()["id"]
    tick(api, quest, "2026-12-29", today)
    assert progress(api, today)["level"]["xp"] == 0
    tick(api, quest, "2027-01-02", today), tick(api, quest, "2027-01-03", today)
    result = progress(api, today)
    assert result["level"]["xp"] == 50 and result["stats"]["discipline"] == 1
    assert result["streak"] == 0 and result["stats"]["consistency"] == 0  # zählt nicht für die Streak
    assert day(api, "2027-01-01", today)["weekly"][0]["count"] == 3
    # gebucht auf den Tag, an dem das Ziel erreicht wurde: 2027-01-02, also in dieser Kalenderwoche
    board = api.get("/api/leaderboard", params={"today": today}).json()
    assert board["week"][0]["xp"] == 50
    assert api.get("/api/leaderboard", params={"today": "2027-01-04"}).json()["week"][0]["xp"] == 0


def test_week_goal_change_applies_to_whole_week(api):
    last, today = "2026-12-22", "2026-12-30"
    tick(api, 3, last, today), tick(api, 3, T, today)
    assert progress(api, today)["level"]["xp"] == 100
    new_id = weekly(api, 2, today).json()["id"]
    assert new_id != 3
    assert progress(api, today)["level"]["xp"] == 50  # alte Woche bleibt, neue braucht 2
    tick(api, new_id, today, today)
    assert progress(api, today)["level"]["xp"] == 100
    assert day(api, last, today)["weekly"][0]["target"] == 1
    assert day(api, T, today)["weekly"][0] | {"target": 2, "count": 2} == day(api, T, today)["weekly"][0]


@pytest.mark.parametrize("change", [{"target": 0}, {"target": 8}, {"target": 1.5}, {"kind": "amount", "steps": [1]}])
def test_bad_week_quest(api, change):
    body = {"name": "x", "kind": "check", "period": "week", "target": 2, "today": T} | change
    assert api.post("/api/quests", json=body).status_code == 422


def test_removed_week_tick_removes_xp(api):
    tick(api, 3, T, T)
    assert progress(api, T)["level"]["xp"] == 50
    tick(api, 3, T, T, -1)
    assert progress(api, T)["level"]["xp"] == 0


def test_week_board_skips_last_weeks_daily_quest(api, monkeypatch):
    server_date(monkeypatch, T)
    tick(api, 1, "2026-12-27", T)  # Sonntag der Vorwoche
    board = api.get("/api/leaderboard", params={"today": T}).json()
    assert (board["week"][0]["xp"], board["total"][0]["xp"]) == (0, 5)


@pytest.mark.parametrize("today, status", [
    ("2026-12-26", 422), ("2026-12-27", 200), (T, 200), ("2026-12-29", 200), ("2026-12-30", 422),
])
def test_leaderboard_date_near_server(api, monkeypatch, today, status):
    server_date(monkeypatch, T)
    response = api.get("/api/leaderboard", params={"today": today})
    assert response.status_code == status
    assert status == 200 or "Uhr deines Geräts" in response.json()["detail"]


def slow_reads(monkeypatch):
    """Zieht das Fenster zwischen Lesen und Schreiben auf, damit sich parallele Anfragen sicher überlappen."""
    real = db.rows

    def rows(*args):
        result = real(*args)
        time.sleep(0.2)
        return result

    monkeypatch.setattr(db, "rows", rows)


def test_parallel_goal_change_keeps_one_quest(api, monkeypatch):
    water = {"name": "Wasser", "kind": "amount", "target": 4, "unit": "l", "steps": [0.25], "today": T}
    slow_reads(monkeypatch)
    with ThreadPoolExecutor(2) as pool:
        codes = sorted(pool.map(lambda _: api.put("/api/quests/2", json=water).status_code, range(2)))
    assert codes == [200, 404]
    assert [q["name"] for q in day(api, T, T)["quests"]] == ["Kreatin", "Wasser"]


@pytest.mark.parametrize("other", ["delete", "tick"])
def test_parallel_to_goal_change(api, monkeypatch, other):
    water = {"name": "Wasser", "kind": "amount", "target": 4, "unit": "l", "steps": [0.25], "today": T}
    slow_reads(monkeypatch)
    with ThreadPoolExecutor(2) as pool:
        change = pool.submit(api.put, "/api/quests/2", json=water)
        time.sleep(0.05)  # die Zieländerung liest zuerst
        if other == "delete":
            second = pool.submit(api.delete, "/api/quests/2", params={"today": T}, headers=JSON)
        else:
            second = pool.submit(tick, api, 2, T, T)
    # Die alte Quest ist ersetzt: weder wiederbelebt noch bekommt sie noch einen Haken, den niemand sieht.
    assert (change.result().status_code, second.result().status_code) == (200, 404)


def test_week_quest_keeps_daily_streak(api):
    tick(api, 1, T, T), tick(api, 2, T, T, 3)
    assert progress(api, T)["streak"] == 1


@pytest.mark.parametrize("name", ["ab", "a" * 21, "mit leer", "Неld", "<b>x</b>"])
def test_bad_names(api, name):
    assert register(client(), name).status_code == 422


def test_register_rules(api):
    other = client()
    assert register(other, "HELD").status_code == 409
    assert register(other, "Ｈｅｌｄ").status_code == 409  # Vollbreite = dieselben Buchstaben
    assert register(other, "Jörg_2-x").status_code == 201
    assert register(other, "JÖRG_2-X").status_code == 409
    short = register(other, "Neu", "geheim1")
    assert short.status_code == 422 and "geheim1" not in short.text
    for body in [
        {"name": "Neu", "password": "streng-geheim-1", "repeat": "streng-geheim-2"},
        {"name": "Neu", "password": "streng-geheim-1"},
        {"name": "Neu", "password": "streng-geheim-1" * 20, "repeat": ""},
    ]:
        response = other.post("/api/register", json=body)
        assert response.status_code == 422 and "geheim" not in response.text


def test_error_messages_are_german(api):
    name = register(client(), "ab").json()
    assert name["detail"].startswith("Nutzername:") and name["field"] == "name"
    short = register(client(), "Neu", "kurz").json()
    assert short == {"detail": "Ungültige Eingabe. Bitte prüfe deine Angaben.", "field": "password"}


def test_password_storage_and_cookie(api):
    assert REAL_SCRYPT == (2**16, 8, 2)
    response = login(api)
    cookie = response.headers["set-cookie"].lower()
    assert response.status_code == 204 and "httponly" in cookie and "samesite=strict" in cookie
    assert "path=/" in cookie and "secure" not in cookie
    https = client()
    https.base_url = "https://localhost"
    assert "secure" in login(https).headers["set-cookie"].lower()
    token = api.cookies["ironarc_session"]
    with db.connect() as con:
        assert PASSWORD not in con.execute("SELECT password FROM users").fetchone()[0]
        assert token not in [r[0] for r in con.execute("SELECT token_hash FROM sessions")]
    export = api.get("/api/export").text
    assert token not in export and "password" not in export and "user_id" not in export


def test_login_message_and_throttle(api, monkeypatch):
    wrong, unknown = login(api, password="falsch-falsch"), login(api, "Niemand", "falsch-falsch")
    assert wrong.status_code == unknown.status_code == 401 and wrong.json() == unknown.json()
    for _ in range(4):
        assert login(api, "held", "falsch-falsch").status_code == 401
    assert login(api).status_code == 429
    assert register(client(), "Zwei").status_code == 201 and login(client(), "Zwei").status_code == 204
    later = time.monotonic() + auth.WINDOW + 1
    monkeypatch.setattr(auth.time, "monotonic", lambda: later)
    assert login(api).status_code == 204  # die Sperre läuft von selbst ab


def test_logout_and_expiry(api, monkeypatch):
    token = api.cookies["ironarc_session"]
    assert api.post("/api/logout", headers=JSON).status_code == 204
    replay = {"cookie": f"ironarc_session={token}"}
    assert client().get("/api/export", headers=replay).status_code == 401
    login(api)
    # Von Hand geschickt: der Cookie-Speicher des Testclients würde das abgelaufene Cookie selbst weglassen.
    replay = {"cookie": f"ironarc_session={api.cookies['ironarc_session']}"}
    assert client().get("/api/export", headers=replay).status_code == 200
    later = time.time() + auth.SESSION_SECONDS + 1
    monkeypatch.setattr(auth.time, "time", lambda: later)
    assert client().get("/api/export", headers=replay).status_code == 401


def test_every_data_route_needs_a_session(api):
    public = {"/api/session", "/api/register", "/api/login", "/api/logout"}
    anonymous = client()
    checked = 0
    for route in app.routes:
        path = getattr(route, "path", "")
        if path.startswith("/api/") and path not in public:
            for method in route.methods:
                url = path.replace("{quest_id}", "1").replace("{workout_id}", "1").replace("{template_id}", "1").replace("{plan_id}", "1")
                response = anonymous.request(method, url, headers=JSON, content="{}")
                assert response.status_code == 401, (method, path)
                checked += 1
    assert checked >= 13
    assert anonymous.post("/api/login", content="{}", headers={"content-type": "text/plain"}).status_code == 415
    assert anonymous.post("/api/register", json={}, headers={"origin": "http://evil.example"}).status_code == 403


def test_accounts_are_separate(api):
    tick(api, 1, T, T)
    mine = workout(api, key="abc").json()["id"]
    template = api.post("/api/templates", json={"name": "Meine", "exercises": [{"name": "Dips", "sets": 3}]}).json()["id"]
    before = api.get("/api/export").json()

    other = client()
    register(other, "Zwei")
    export = other.get("/api/export").json()
    assert export["entries"] == export["workouts"] == export["templates"] == []
    assert not {q["id"] for q in export["quests"]} & {1, 2, 3}
    assert day(other, T, T)["level"]["xp"] == 0 and progress(other, T)["records"] == []
    assert [t["name"] for t in other.get("/api/workouts").json()["templates"]] == ["Push", "Pull", "Legs"]
    quest = {"name": "Fremd", "kind": "check", "today": T}
    body = {"date": T, "today": T, "name": "x", "exercises": SETS}
    assert tick(other, 1, T, T).status_code == 404
    assert other.put("/api/quests/1", json=quest).status_code == 404
    assert other.delete("/api/quests/1", params={"today": T}, headers=JSON).status_code == 404
    assert other.put(f"/api/workouts/{mine}", json=body).status_code == 404
    assert other.delete(f"/api/workouts/{mine}", headers=JSON).status_code == 404
    assert other.delete(f"/api/templates/{template}", headers=JSON).status_code == 404
    assert workout(other, key="abc").json()["id"] != mine  # Schlüssel gilt je Konto

    # Ein fremdes Backup bringt nur Kopien mit, die IDs werden neu vergeben.
    assert other.post("/api/import", params={"today": T}, json=before).status_code == 204
    copy = other.get("/api/export").json()
    ids = {q["id"] for q in copy["quests"]}
    assert not ids & {q["id"] for q in before["quests"]} and copy["entries"][0]["quest_id"] in ids
    assert copy["workouts"][0]["id"] != mine and api.get("/api/export").json() == before


def test_old_backup_still_imports(api):
    old = {
        "app": "iron-arc", "version": 1, "templates": [], "workouts": [],
        "quests": [{"id": 1, "name": "Kreatin", "kind": "check", "target": 1.0, "unit": "5 g", "steps": [],
                    "created_on": "2000-01-01", "deleted_on": None}],
        "entries": [{"quest_id": 1, "date": T, "value": 1}],
    }
    assert api.post("/api/import", params={"today": T}, json=old).status_code == 204
    result = day(api, T, T)
    assert result["quests"][0]["done"] and result["quests"][0]["xp"] == 5
    assert [q["name"] for q in result["weekly"]] == ["Mobility Training", "Ausdauertraining", "Yoga", "Tractus-Training", "Plattfuß-Training", "Balance-Training", "Haltungs-Training", "Hohlkreuz-Training"]


def test_leaderboard(api, monkeypatch):
    server_date(monkeypatch, T)
    other, idle = client(), client()
    register(other, "Zwei"), register(idle, "abel")
    workout(api), workout(other)
    workout(other, "2026-12-27", T)  # letzte Woche
    workout(idle, "2026-12-30", "2026-12-30")  # aus Sicht von heute in der Zukunft
    board = api.get("/api/leaderboard", params={"today": T}).json()
    assert [(r["name"], r["xp"], r["rank"]) for r in board["week"]] == [("Held", 55, 1), ("Zwei", 55, 1), ("abel", 0, 3)]
    assert [(r["name"], r["xp"], r["streak"], r["me"]) for r in board["total"]] == [
        ("Zwei", 110, 2, False), ("Held", 55, 1, True), ("abel", 0, 0, False)]
    assert set(board["total"][0]) == {"name", "level", "xp", "streak", "me", "rank"}


def test_reset_password(api):
    reset_password.reset("HELD", "neues-passwort")
    assert api.get("/api/export").status_code == 401
    assert login(api).status_code == 401 and login(api, password="neues-passwort").status_code == 204
    with pytest.raises(SystemExit):
        reset_password.reset("Niemand", "neues-passwort")


def test_new_accounts_get_supplements(monkeypatch):
    monkeypatch.setattr(logic, "DEFAULT_QUESTS", REAL_DEFAULTS)
    with client() as first:
        with db.connect() as con:  # Daten aus Version 1, die das erste Konto übernimmt
            for quest in REAL_DEFAULTS[:2]:
                db.insert(con, "quests", {**quest, "created_on": "2000-01-01"})
        for name in ("Held", "Zweiter"):
            assert register(first, name).status_code == 201
            result = day(first, T, T)
            names = [q["name"] for q in result["quests"]]
            assert names == ["Kreatin", "Wasser", "Omega 3", "Vitamin D3", "Vitamin B12", "Protein-Shake", "Schritte", "Lesen"]
            assert [q["name"] for q in result["weekly"]] == ["Mobility Training", "Ausdauertraining", "Meditieren", "Yoga", "Plattfuß-Training", "Balance-Training", "Haltungs-Training", "Hohlkreuz-Training", "Tractus-Training"]
