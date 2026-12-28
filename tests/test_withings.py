"""Withings ist nachgestellt: kein Test spricht mit dem echten Dienst."""

import io
import logging
import sqlite3
import threading
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

import pytest
from conftest import client, register
from test_api import old_database

from app import db, main, withings

T = "2026-12-28"
JSON = {"content-type": "application/json"}


def at(text):
    return int(datetime.fromisoformat(text).replace(tzinfo=timezone.utc).timestamp())


def measure(when, kg, attrib=0):
    return {"grpid": at(when), "attrib": attrib, "date": at(when),
            "measures": [{"value": round(kg * 1000), "type": 1, "unit": -3}]}


class Fake:
    """Statt withings.post. pages: je Seite eine Liste von Messungen."""

    def __init__(self):
        self.pages, self.person, self.calls, self.fail, self.refreshes = [[]], 363, [], set(), 0
        self.activity, self.scope = [[]], "user.metrics"  # Schritte je Seite, erteilte Rechte (None: fehlt)

    def __call__(self, path, form, token=None):
        self.calls.append((path, dict(form), token))
        kind = form.get("grant_type") or form["action"]
        if kind in self.fail:
            raise withings.Rejected("Status 601")
        if path == "/v2/oauth2":
            self.refreshes += 1
            scope = {} if self.scope is None or kind == "refresh_token" else {"scope": self.scope}
            return scope | {"userid": self.person, "access_token": f"geheim-a{self.refreshes}",
                    "refresh_token": f"geheim-r{self.refreshes}", "expires_in": 10800}
        page = form.get("offset", 0)
        if kind == "getactivity":
            return {"activities": self.activity[page], "more": page + 1 < len(self.activity), "offset": page + 1}
        return {"updatetime": str(1000 + page), "timezone": "Europe/Berlin", "measuregrps": self.pages[page],
                "more": int(page + 1 < len(self.pages)), "offset": page + 1}


@pytest.fixture
def fake(monkeypatch):
    fake = Fake()
    monkeypatch.setenv("WITHINGS_CLIENT_ID", "kennung")
    monkeypatch.setenv("WITHINGS_CLIENT_SECRET", "geheim-s")
    monkeypatch.setattr(withings, "post", fake)
    monkeypatch.setattr(withings, "start", lambda: lambda: None)  # der Hintergrundlauf käme dazwischen
    return fake


def progress(api):
    return api.get("/api/progress", params={"today": T}).json()


def state_of(api):
    return parse_qs(urlparse(progress(api)["withings"]["url"]).query)["state"][0]


def connect(api, state=None):
    return api.post("/api/withings", json={"code": "der-code", "state": state or state_of(api)})


def stored():
    with db.connect() as con:
        return [dict(r) for r in con.execute("SELECT * FROM withings ORDER BY user_id")]


def test_connect_and_sync(fake, api):
    link = progress(api)["withings"]
    assert link["connected"] is False and link["synced"] is None
    query = parse_qs(urlparse(link["url"]).query)
    assert query["redirect_uri"] == ["http://localhost/"] and query["scope"] == ["user.metrics,user.activity"]
    api.put("/api/weights", json={"date": "2026-12-01", "today": T, "kg": 90})
    fake.pages = [
        [measure("2026-12-03T08:00", 76.04), measure("2026-12-01T06:00", 75), measure("2026-12-04T06:00", 74, attrib=1),
         measure("2026-12-05T06:00", 74, attrib=4), measure("2026-12-06T06:00", 500)],
        # zweite Seite: frühere Messung desselben Tages und eine kurz nach Mitternacht Berliner Zeit
        [measure("2026-12-03T06:00", 75.2), measure("2026-12-09T23:30", 77, attrib=2), measure("2099-01-01T06:00", 80)],
    ]
    assert connect(api).status_code == 204
    assert [(w["date"], w["kg"]) for w in progress(api)["weights"]] == [
        ("2026-12-01", 90.0), ("2026-12-03", 75.2), ("2026-12-10", 77.0)]
    assert fake.calls[0][1]["redirect_uri"] == "http://localhost/" and fake.calls[2][1]["offset"] == 1
    row = stored()[0]
    assert (row["withings_id"], row["since"], row["failed"]) == ("363", 1000, 0) and row["synced"]
    for text in (api.get("/api/export").text, str(progress(api))):
        assert "geheim" not in text and "der-code" not in text

    other = client()
    register(other, "Zwei")
    assert progress(other)["weights"] == [] and progress(other)["withings"]["connected"] is False
    taken = connect(other)
    assert taken.status_code == 409 and "Withings ab" in taken.json()["detail"]
    assert len(stored()) == 1

    assert api.delete("/api/withings", headers=JSON).status_code == 204
    assert stored() == [] and len(progress(api)["weights"]) == 3


def test_state_is_bound_to_session(fake, api):
    other = client()
    register(other, "Zwei")
    for state in ("falsch", "ü", state_of(other)):
        assert connect(api, state).status_code == 403
    assert fake.calls == [] and stored() == []
    assert client().post("/api/withings", json={"code": "x", "state": "y"}).status_code == 401


def test_errors_and_token_rotation(fake, api):
    fake.fail = {"authorization_code"}
    assert connect(api).status_code == 502 and stored() == []
    fake.fail = {"getmeas"}
    assert connect(api).status_code == 204  # verbunden, nur der erste Abgleich klappt nicht
    assert progress(api)["withings"]["failed"] is True and stored()[0]["expires"] == 0

    withings.sync(1)  # Token erneuern, danach scheitert getmeas wieder: das neue Token ist trotzdem gesichert
    assert fake.calls[-2][1]["refresh_token"] == "geheim-r1" and stored()[0]["refresh"] == "geheim-r2"
    fake.fail = set()
    fake.pages = [[measure("2026-12-02T06:00", 80)]]
    withings.sync(1)
    assert fake.calls[-2][1]["refresh_token"] == "geheim-r2" and fake.calls[-1][2] == "geheim-a3"
    assert progress(api)["withings"]["failed"] is False and progress(api)["weights"][0]["kg"] == 80
    withings.sync(1)
    assert fake.calls[-1][1]["lastupdate"] == 1000 and fake.refreshes == 3  # gültiges Token bleibt

    assert connect(api).status_code == 204  # neu verbinden: wieder alles holen
    assert fake.calls[-1][1]["lastupdate"] == 0


def test_parallel_syncs_refresh_only_once(fake, api, monkeypatch):
    connect(api)
    with db.connect() as con:
        con.execute("UPDATE withings SET expires = 0")

    def slow(path, form, token=None):
        if path == "/v2/oauth2":
            time.sleep(0.3)  # ohne Sperre käme der zweite Lauf hier auch an
        return fake(path, form, token)

    monkeypatch.setattr(withings, "post", slow)
    threads = [threading.Thread(target=withings.sync, args=(1,)) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(5)
    assert fake.refreshes == 2  # Verbinden und genau ein Erneuern


@pytest.mark.parametrize("meanwhile", ["DELETE FROM withings", "UPDATE withings SET withings_id = '999'"])
def test_disconnected_or_reconnected_during_fetch(fake, api, monkeypatch, meanwhile):
    connect(api)
    fake.pages = [[measure("2026-12-02T06:00", 80)]]
    after = []

    def interrupted(path, form, token=None):
        body = fake(path, form, token)
        with db.connect() as con:
            con.execute(meanwhile)
        after.extend(stored())
        return body

    monkeypatch.setattr(withings, "post", interrupted)
    withings.sync(1)
    assert progress(api)["weights"] == [] and stored() == after


def test_token_is_renewed_shortly_before_expiry(fake, api):
    connect(api)
    with db.connect() as con:
        con.execute("UPDATE withings SET expires = ?", (int(time.time()) + 30,))
    withings.sync(1)
    assert fake.refreshes == 2


def answer(monkeypatch, reply):
    """Ersetzt urlopen und gibt die gesendeten Anfragen zurück."""
    sent = []

    def urlopen(request, timeout):
        sent.append(request)
        if isinstance(reply, Exception):
            raise reply
        return io.BytesIO(reply)

    monkeypatch.setattr(urllib.request, "urlopen", urlopen)
    return sent


def test_post_sends_token_and_returns_body(monkeypatch):
    sent = answer(monkeypatch, b'{"status": 0, "body": {"a": 1}}')
    assert withings.post("/measure", {"action": "getmeas"}, "marke") == {"a": 1}
    assert sent[0].get_header("Authorization") == "Bearer marke" and sent[0].data == b"action=getmeas"


@pytest.mark.parametrize("reply, error", [
    (b'{"status": 601}', withings.Rejected),
    (b"<html>", withings.WithingsError),
    (OSError(), withings.WithingsError),
])
def test_post_errors(monkeypatch, reply, error):
    answer(monkeypatch, reply)
    with pytest.raises(withings.WithingsError) as caught:
        withings.post("/measure", {})
    assert caught.type is error


def test_import_fetches_everything_again(fake, api):
    fake.pages = [[measure("2026-12-02T06:00", 80)]]
    connect(api)
    backup = api.get("/api/export").json()
    backup["weights"] = []
    assert api.post("/api/import", params={"today": T}, json=backup).status_code == 204
    withings.sync(1)
    assert fake.calls[-1][1]["lastupdate"] == 0 and progress(api)["weights"][0]["kg"] == 80


def test_one_failing_account_does_not_stop_the_others(fake, api, monkeypatch):
    other = client()
    register(other, "Zwei")
    connect(api)
    fake.person = 364
    connect(other)
    seen = []

    def sync(user):
        seen.append(user)
        raise RuntimeError

    monkeypatch.setattr(withings, "sync", sync)
    withings.sync_all(threading.Event())
    assert seen == [1, 2]


def test_background_runs_and_stops(monkeypatch):
    ran = threading.Event()
    monkeypatch.setenv("WITHINGS_CLIENT_ID", "kennung")
    monkeypatch.setenv("WITHINGS_CLIENT_SECRET", "geheim-s")
    monkeypatch.setattr(withings, "sync_all", lambda stop: ran.set())
    before = threading.active_count()
    with client():
        assert ran.wait(2)
    assert threading.active_count() <= before


def test_without_config_nothing(api):
    assert progress(api)["withings"] is None
    assert api.post("/api/withings", json={"code": "x", "state": "y"}).status_code == 404


def test_code_stays_out_of_access_log():
    record = logging.LogRecord("uvicorn.access", 20, "", 0, '%s - "%s %s HTTP/%s" %d',
                               ("1.2.3.4", "GET", "/?code=abc&state=def", "1.1", 200), None)
    assert logging.getLogger("uvicorn.access").filter(record) and "abc" not in record.getMessage()


def row(date, steps, zone="Europe/Berlin"):
    return {"date": date, "timezone": zone, "steps": steps, "is_tracker": False, "brand": 18}


def ago(days):
    return (datetime.now(timezone.utc).date() - timedelta(days)).isoformat()


def add_quest(api, name="Schritte", target=10000, unit="Schritte", since="2000-01-01"):
    body = {"name": name, "kind": "amount", "target": target, "unit": unit, "steps": [1000], "today": since}
    return api.post("/api/quests", json=body).json()["id"]


def values(api, quest):
    return {e["date"]: e["value"] for e in api.get("/api/export").json()["entries"] if e["quest_id"] == quest}


def test_steps(fake, api):
    fake.scope = "user.metrics,user.activity"
    walk, other, gone = add_quest(api), add_quest(api, "Gehen", 5000, " SCHRITTE "), add_quest(api, "Alt")
    late = add_quest(api, "Neu", since=ago(1))
    api.delete(f"/api/quests/{gone}", params={"today": ago(2)}, headers=JSON)
    api.post("/api/entries", json={"quest_id": walk, "date": ago(2), "today": ago(0), "delta": 9000})
    api.post("/api/entries", json={"quest_id": walk, "date": ago(1), "today": ago(0), "delta": 100})
    fake.activity = [
        [row(ago(2), 4000), row(ago(1), 3000), row(ago(3), 0), row(ago(4), -5), row("gestern", 5), row("2099-01-01", 5)],
        [row(ago(1), 8423), row(ago(1), 12), row(ago(5), 10**9), row(ago(6), 7, "Nirgendwo/Stadt"),
         {"date": ago(6), "timezone": "Europe/Berlin"}, row(ago(6), "7")],
    ]
    assert connect(api).status_code == 204
    assert progress(api)["withings"] | {"url": ""} == {
        "url": "", "connected": True, "synced": stored()[0]["synced"], "failed": False, "activity": True}
    assert values(api, walk) == {ago(2): 9000, ago(1): 8423, ago(5): 100_000}
    assert values(api, other) == {ago(2): 4000, ago(1): 8423, ago(5): 100_000}
    assert values(api, gone) == {ago(5): 100_000}  # nur an Tagen, an denen sie lief
    assert values(api, late) == {ago(1): 8423}
    assert values(api, 2) == {}  # Wasser bleibt
    sent = [form for _, form, _ in fake.calls if form.get("action") == "getactivity"]
    assert sent[0]["data_fields"] == "steps" and sent[1]["offset"] == 1
    assert (sent[0]["startdateymd"], sent[0]["enddateymd"]) == (ago(6), ago(-1))

    fake.activity = [[row(ago(1), 50)]]  # nie verkleinern
    withings.sync(1)
    assert values(api, walk)[ago(1)] == 8423


@pytest.mark.parametrize("scope, granted", [("user.metrics", False), ("user.metrics, user.activity", True), (None, True)])
def test_steps_need_the_permission(fake, api, scope, granted):
    fake.scope = scope
    connect(api)
    assert any(form.get("action") == "getactivity" for _, form, _ in fake.calls) is granted
    with db.connect() as con:
        con.execute("UPDATE withings SET expires = 0")
    withings.sync(1)  # beim Erneuern bleibt das Recht, wie es war
    assert progress(api)["withings"]["activity"] is granted


def test_failing_steps_keep_the_weights(fake, api):
    fake.scope, fake.fail = "user.metrics,user.activity", {"getactivity"}
    fake.pages = [[measure("2026-12-02T06:00", 80)]]
    assert connect(api).status_code == 204
    assert progress(api)["weights"][0]["kg"] == 80 and progress(api)["withings"]["failed"] is True
    assert stored()[0]["since"] == 1000


def test_failing_weights_keep_the_steps(fake, api):
    fake.scope, fake.fail = "user.metrics,user.activity", {"getmeas"}
    walk = add_quest(api)
    fake.activity = [[row(ago(1), 500)]]
    assert connect(api).status_code == 204
    assert values(api, walk) == {ago(1): 500} and progress(api)["withings"]["failed"] is True
    assert stored()[0]["since"] == 0


def test_disconnected_during_step_fetch(fake, api, monkeypatch):
    fake.scope = "user.metrics,user.activity"
    walk = add_quest(api)
    connect(api)
    fake.activity = [[row(ago(1), 500)]]

    def interrupted(path, form, token=None):
        body = fake(path, form, token)
        if form.get("action") == "getactivity":
            with db.connect() as con:
                con.execute("DELETE FROM withings")
        return body

    monkeypatch.setattr(withings, "post", interrupted)
    withings.sync(1)
    assert values(api, walk) == {}


def test_migration_from_6(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = old_database(path, 2)
    con.executescript(db.MIGRATION_3 + db.MIGRATION_4 + db.MIGRATION_5 + db.MIGRATION_6)
    con.execute("INSERT INTO users(id, name, name_key, password) VALUES(1, 'A', 'a', 'x')")
    con.execute("INSERT INTO weights VALUES(1, ?, 80)", (T,))
    con.commit()
    con.close()
    monkeypatch.setenv("IRON_ARC_DB", str(path))
    db.init()
    db.init()
    con = sqlite3.connect(path)
    assert con.execute("PRAGMA user_version").fetchone()[0] == 10
    assert con.execute("SELECT * FROM weights").fetchall() == [(1, T, 80.0)]
    con.execute("PRAGMA foreign_keys = ON")
    con.execute("INSERT INTO withings(user_id, withings_id, access, refresh, expires) VALUES(1, '1', 'a', 'r', 0)")
    con.executescript("DELETE FROM entries; DELETE FROM quests;")  # Migration 8 legt Yoga und Schritte an, die auf das Konto zeigen
    con.execute("DELETE FROM users WHERE id = 1")
    assert con.execute("SELECT count(*) FROM withings").fetchone()[0] == 0
