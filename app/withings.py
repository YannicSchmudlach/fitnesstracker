"""Anbindung an Withings: Zustimmung, Tokens und Abgleich der Gewichte und Schritte. Tokens, Codes und Secret werden nie geloggt."""

import hashlib
import hmac
import http.client
import json
import logging
import os
import threading
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

from app import db, logic

AUTHORIZE = "https://account.withings.com/oauth2_user/authorize2"
API = "https://wbsapi.withings.net"
SCOPE = "user.metrics,user.activity"
STEP_DAYS = 7
TIMEOUT = 10
INTERVAL = 15 * 60
MAX_PAGES = 100
log = logging.getLogger("uvicorn.error")
# Je Konto nur ein Abgleich: jeder Refresh macht das alte Token ungültig.
LOCKS: dict[int, threading.Lock] = {}


class WithingsError(Exception):
    pass


class Rejected(WithingsError):
    """Withings hat geantwortet, aber abgelehnt (status != 0)."""


def config() -> tuple[str, str] | None:
    pair = os.environ.get("WITHINGS_CLIENT_ID"), os.environ.get("WITHINGS_CLIENT_SECRET")
    return pair if all(pair) else None


def state(session: str) -> str:
    """An die Sitzung gebunden, ohne etwas zu speichern."""
    return hmac.new(config()[1].encode(), f"withings-state:{session}".encode(), hashlib.sha256).hexdigest()


def status(user: int, redirect_uri: str, session: str) -> dict | None:
    if not config():
        return None
    query = {"response_type": "code", "client_id": config()[0], "scope": SCOPE,
             "redirect_uri": redirect_uri, "state": state(session)}
    with db.connect() as con:
        link = con.execute("SELECT synced, failed, activity FROM withings WHERE user_id = ?", (user,)).fetchone()
    return {"url": f"{AUTHORIZE}?{urlencode(query)}", "connected": bool(link),
            "synced": link["synced"] if link else None, "failed": bool(link and link["failed"]),
            "activity": bool(link and link["activity"])}


def post(path: str, form: dict, token: str | None = None) -> dict:
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    try:
        request = urllib.request.Request(API + path, urlencode(form).encode(), headers)
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            data = json.load(response)
        code = data["status"]
        if code == 0:
            return data["body"]
    except (OSError, http.client.HTTPException, ValueError, KeyError, TypeError):
        raise WithingsError("Keine gültige Antwort") from None
    raise Rejected(f"Status {code}")


def _tokens(**grant) -> tuple[dict, tuple[str, str, int]]:
    client_id, secret = config()
    body = post("/v2/oauth2", {"action": "requesttoken", "client_id": client_id, "client_secret": secret, **grant})
    try:
        return body, (body["access_token"], body["refresh_token"], int(time.time()) + int(body["expires_in"]))
    except (KeyError, ValueError, TypeError):
        raise WithingsError("Keine gültige Antwort") from None


def connect(user: int, code: str, redirect_uri: str) -> None:
    """sqlite3.IntegrityError: diese Withings-Person hängt schon an einem anderen Konto."""
    with LOCKS.setdefault(user, threading.Lock()):
        body, tokens = _tokens(grant_type="authorization_code", code=code, redirect_uri=redirect_uri)
        if "userid" not in body:
            raise WithingsError("Keine gültige Antwort")
        # Die Person kann einzelne Rechte abwählen; ohne Angabe gelten die angefragten.
        activity = "user.activity" in str(body.get("scope", SCOPE)).replace(" ", "").split(",")
        with db.connect() as con:
            con.execute(
                "INSERT INTO withings(user_id, withings_id, access, refresh, expires, activity) VALUES(?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(user_id) DO UPDATE SET withings_id = excluded.withings_id, access = excluded.access, "
                "refresh = excluded.refresh, expires = excluded.expires, activity = excluded.activity, "
                "since = 0, synced = NULL, failed = 0",
                (user, str(body["userid"]), *tokens, activity),
            )
        _sync(user)


def sync(user: int) -> None:
    with LOCKS.setdefault(user, threading.Lock()):
        _sync(user)


def _sync(user: int) -> None:
    """Nur mit gehaltener Sperre. Während eines HTTP-Aufrufs ist keine Transaktion offen."""
    with db.connect() as con:
        link = con.execute("SELECT * FROM withings WHERE user_id = ?", (user,)).fetchone()
    if not link:
        return
    same = (user, link["withings_id"])  # inzwischen getrennt oder neu verbunden: nichts schreiben
    try:
        access = link["access"]
        if link["expires"] <= time.time() + 60:
            _, tokens = _tokens(grant_type="refresh_token", refresh_token=link["refresh"])
            with db.connect() as con:  # sofort sichern, das alte Refresh-Token gilt nicht mehr
                con.execute("UPDATE withings SET access = ?, refresh = ?, expires = ? "
                            "WHERE user_id = ? AND withings_id = ?", (*tokens, *same))
            access = tokens[0]
        try:
            weights, since = _measurements(access, link["since"])
            with db.connect() as con:
                con.execute("BEGIN IMMEDIATE")
                if con.execute("UPDATE withings SET since = ?, synced = ?, failed = 0 WHERE user_id = ? AND withings_id = ?",
                               (since, int(time.time()), *same)).rowcount:
                    # Vorhandenes bleibt: Handeinträge und die erste Messung des Tages zählen.
                    con.executemany("INSERT INTO weights(user_id, date, kg) VALUES(?, ?, ?) ON CONFLICT DO NOTHING",
                                    [(user, day, kg) for day, kg in weights])
        finally:  # unabhängig: ein Fehler bei den Gewichten hält die Schritte nicht auf und umgekehrt
            if link["activity"]:
                _save_steps(same, _steps(access))
    except Exception as error:
        reason = str(error) if isinstance(error, WithingsError) else type(error).__name__
        log.warning("Withings-Abgleich für Konto %s fehlgeschlagen: %s", user, reason)
        with db.connect() as con:  # abgelehnt: beim nächsten Lauf das Token erneuern
            con.execute("UPDATE withings SET failed = 1, expires = CASE WHEN ? THEN 0 ELSE expires END "
                        "WHERE user_id = ? AND withings_id = ?", (isinstance(error, Rejected), *same))


def _pages(path: str, form: dict, access: str, key: str) -> tuple[dict, list]:
    """Erste Antwort und die Zeilen aller Seiten."""
    rows, first, offset = [], None, {}
    for _ in range(MAX_PAGES):
        body = post(path, form | offset, access)
        first = first or body
        rows += body[key]
        if not body.get("more"):
            return first, rows
        offset = {"offset": body["offset"]}
    raise WithingsError("Zu viele Seiten")


def _steps(access: str) -> dict[str, int]:
    """Schritte je Tag der letzten Tage, bei mehreren Zeilen der höchste Wert."""
    now = datetime.now(timezone.utc).date()
    form = {"action": "getactivity", "data_fields": "steps",
            "startdateymd": (now - timedelta(STEP_DAYS - 1)).isoformat(),
            "enddateymd": (now + timedelta(1)).isoformat()}  # östlich von UTC ist schon morgen
    days: dict[str, int] = {}
    for row in _pages("/v2/measure", form, access, "activities")[1]:
        try:
            data = logic.StepsData(date=row["date"], steps=row["steps"])
            if data.date > datetime.now(ZoneInfo(row["timezone"])).date().isoformat():
                continue
        except (KeyError, TypeError, ValueError):
            continue
        days[data.date] = max(days.get(data.date, 0), min(data.steps, logic.MAX_VALUE))
    return days


def _save_steps(same: tuple[int, str], days: dict[str, int]) -> None:
    """In alle Schritte-Quests des Tages. Ein höherer Wert von Hand bleibt."""
    user = same[0]
    with db.connect() as con:
        con.execute("BEGIN IMMEDIATE")
        if not con.execute("SELECT 1 FROM withings WHERE user_id = ? AND withings_id = ?", same).fetchone():
            return
        quests = [q for q in db.rows(con, "quests", user) if logic.is_steps(q)]
        con.executemany(
            "INSERT INTO entries(quest_id, date, value, user_id) VALUES(?, ?, ?, ?) "
            "ON CONFLICT(quest_id, date) DO UPDATE SET value = max(value, excluded.value)",
            [(q["id"], day, steps, user) for day, steps in days.items() for q in quests if logic.is_active(q, day)])


def _measurements(access: str, since: int) -> tuple[list[tuple[str, float]], int]:
    """Gewichte als (Tag, kg) nach Messzeit und der Stand für den nächsten Abruf."""
    form = {"action": "getmeas", "meastypes": 1, "category": 1, "lastupdate": since}
    first, groups = _pages("/measure", form, access, "measuregrps")
    zone = ZoneInfo(first["timezone"])
    today = datetime.now(zone).date().isoformat()
    weights = []
    for group in sorted(groups, key=lambda g: g["date"]):
        day = datetime.fromtimestamp(group["date"], zone).date().isoformat()
        if group["attrib"] in (1, 4) or day > today:  # mehrdeutig oder beim Anlegen des Kontos geschätzt
            continue
        for measure in group["measures"]:
            if measure["type"] == 1:
                try:
                    kg = logic.WeightData(date=day, kg=measure["value"] * 10.0 ** measure["unit"]).kg
                except ValueError:  # außerhalb dessen, was die App annimmt
                    continue
                weights.append((day, kg))
    return weights, int(first["updatetime"])


def sync_all(stop: threading.Event) -> None:
    try:
        with db.connect() as con:
            users = [row[0] for row in con.execute("SELECT user_id FROM withings")]
    except Exception as error:
        return log.warning("Withings-Abgleich nicht möglich: %s", type(error).__name__)
    for user in users:
        if stop.is_set():
            return
        try:
            sync(user)
        except Exception as error:
            log.warning("Withings-Abgleich für Konto %s fehlgeschlagen: %s", user, type(error).__name__)


def _loop(stop: threading.Event) -> None:
    while not stop.is_set():
        sync_all(stop)
        stop.wait(INTERVAL)


def start():
    """Startet den Hintergrundlauf und gibt die Funktion zum Beenden zurück."""
    if not config():
        return lambda: None
    stop = threading.Event()
    thread = threading.Thread(target=_loop, args=(stop,), daemon=True)
    thread.start()

    def end():
        stop.set()
        thread.join(TIMEOUT + 2)  # einen laufenden Refresh noch speichern; docker stop wartet 20 s (compose.yaml)

    return end
