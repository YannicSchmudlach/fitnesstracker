"""Passwörter, Sitzungen und die Bremse gegen Durchprobieren. Nur Standardbibliothek plus HTTP-Fehler."""

import hashlib
import hmac
import secrets
import threading
import time
import unicodedata

from fastapi import HTTPException

# OWASP Password Storage Cheat Sheet: N=2^16, r=8, p=2 (64 MiB). Nur Tests setzen SCRYPT_N herunter.
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**16, 8, 2
SLOTS = threading.BoundedSemaphore(2)  # höchstens 2 × 64 MiB gleichzeitig
SESSION_SECONDS = 30 * 24 * 3600
TRIES, WINDOW = 5, 60
# shortcut: Zähler liegt im Speicher eines Prozesses; bei mehreren Prozessen in die DB legen.
ATTEMPTS: dict[tuple, list[float]] = {}
LOCK = threading.Lock()


def _scrypt(password: str, salt: bytes, n: int, r: int, p: int) -> bytes:
    secret = unicodedata.normalize("NFC", password).encode("utf-8", "surrogatepass")
    if not SLOTS.acquire(timeout=5):
        raise HTTPException(503, "Gerade ist viel los. Bitte gleich noch einmal versuchen.")
    try:
        return hashlib.scrypt(secret, salt=salt, n=n, r=r, p=p, maxmem=2**27, dklen=32)
    finally:
        SLOTS.release()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = _scrypt(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P)
    return f"{SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    """Ohne Konto wird trotzdem gerechnet, damit die Antwortzeit nichts verrät."""
    if stored is None:
        _scrypt(password, b"\0" * 16, SCRYPT_N, SCRYPT_R, SCRYPT_P)
        return False
    n, r, p, salt, digest = stored.split("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt), int(n), int(r), int(p)), bytes.fromhex(digest))


def throttle(key: tuple) -> None:
    """Zählt den Versuch vor dem Prüfen; abgelehnte Anfragen verlängern die Sperre nicht."""
    now = time.monotonic()
    with LOCK:
        for old in [k for k, v in ATTEMPTS.items() if v[-1] <= now - WINDOW]:
            del ATTEMPTS[old]
        recent = [t for t in ATTEMPTS.get(key, []) if t > now - WINDOW]
        if len(recent) >= TRIES:
            raise HTTPException(429, "Zu viele Versuche. Warte eine Minute.")
        ATTEMPTS[key] = [*recent, now]


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8", "surrogatepass")).hexdigest()


def start_session(con, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    con.execute("DELETE FROM sessions WHERE expires <= ?", (int(time.time()),))
    con.execute("INSERT INTO sessions VALUES(?, ?, ?)", (_token_hash(token), user_id, int(time.time()) + SESSION_SECONDS))
    return token


def session_user(con, token: str | None):
    """Zeile (id, name, person) zur gültigen Sitzung oder None."""
    if not token:
        return None
    return con.execute(
        "SELECT users.id, users.name, users.person FROM sessions JOIN users ON users.id = sessions.user_id "
        "WHERE token_hash = ? AND expires > ?",
        (_token_hash(token), int(time.time())),
    ).fetchone()


def end_session(con, token: str) -> None:
    con.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))
