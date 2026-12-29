"""Ganze Datenbank (alle Konten) sichern oder zurückspielen, siehe README:
python -m app.backup > datei.db   |   python -m app.backup restore < datei.db"""

import sqlite3
import sys
import tempfile
from contextlib import closing
from pathlib import Path

from app import db


def check(file: str) -> None:
    try:
        with closing(sqlite3.connect(file)) as con:
            ok = con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
            version = con.execute("PRAGMA user_version").fetchone()[0]
            con.execute("SELECT count(*) FROM quests")
    except sqlite3.DatabaseError:
        ok, version = False, 0
    if not ok or not 1 <= version <= db.VERSION:
        raise SystemExit("Das ist keine passende, unbeschädigte Iron-Arc-Datenbank. Nichts wurde geändert.")


def dump() -> bytes:
    with tempfile.TemporaryDirectory() as folder:
        file = f"{folder}/copy.db"
        db.copy(db.path(), file)
        check(file)
        return Path(file).read_bytes()


def restore(data: bytes) -> None:
    with tempfile.TemporaryDirectory() as folder:
        file = f"{folder}/copy.db"
        Path(file).write_bytes(data)
        check(file)
        if Path(db.path()).exists():
            db.copy(db.path(), f"{db.path()}.vor-restore.bak")
        db.copy(file, db.path())


if __name__ == "__main__":
    if sys.argv[1:] == ["restore"]:
        restore(sys.stdin.buffer.read())
        print("Zurückgespielt. Der Stand davor liegt im Volume als ironarc.db.vor-restore.bak.")
    elif not sys.argv[1:]:
        sys.stdout.buffer.write(dump())
    else:
        raise SystemExit("Aufruf: python -m app.backup [restore]")
