import pytest
from fastapi.testclient import TestClient

from app import auth, logic
from app.main import app

PASSWORD = "testpasswort-1"


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    """Nie die echte Datenbank, billiges scrypt, frische Bremse, nur die ersten drei Startquests."""
    monkeypatch.setenv("IRON_ARC_DB", str(tmp_path / "test.db"))
    monkeypatch.delenv("WITHINGS_CLIENT_ID", raising=False)  # aus .env: Tests sprechen nie mit Withings
    monkeypatch.delenv("WITHINGS_CLIENT_SECRET", raising=False)
    monkeypatch.setattr(auth, "SCRYPT_N", 2**4)
    monkeypatch.setattr(logic, "DEFAULT_QUESTS", logic.DEFAULT_QUESTS[:3])
    auth.ATTEMPTS.clear()


def client():
    return TestClient(app, base_url="http://localhost")


def register(api, name="Held", password=PASSWORD, person="m"):
    return api.post("/api/register", json={"name": name, "password": password, "repeat": password, "person": person})


@pytest.fixture
def api():
    """Angemeldet als erstes Konto: Quest 1 Kreatin, 2 Wasser, 3 Mobility, 4 Tractus-Training (Konto mit "Er")."""
    with client() as first:
        assert register(first).status_code == 201
        yield first
