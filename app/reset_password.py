"""Passwort zurücksetzen: docker compose exec web python -m app.reset_password <name>"""

import sys
from getpass import getpass

from app import auth, db, logic


def reset(name: str, password: str) -> None:
    if not 8 <= len(password) <= 128:
        raise SystemExit("Das Passwort braucht 8 bis 128 Zeichen.")
    hashed = auth.hash_password(password)
    with db.connect() as con:
        user = con.execute("SELECT id FROM users WHERE name_key = ?", (logic.name_key(name),)).fetchone()
        if not user:
            raise SystemExit("Konto nicht gefunden.")
        con.execute("UPDATE users SET password = ? WHERE id = ?", (hashed, user["id"]))
        con.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Aufruf: python -m app.reset_password <name>")
    first = getpass("Neues Passwort: ")
    if getpass("Wiederholen: ") != first:
        raise SystemExit("Die Passwörter stimmen nicht überein.")
    reset(sys.argv[1], first)
    print("Passwort geändert, alle Sitzungen abgemeldet.")
