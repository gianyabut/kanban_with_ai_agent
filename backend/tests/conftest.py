import pytest
from fastapi.testclient import TestClient

from app.db import init_db
from app.main import app
from app.ratelimit import ai_limiter


@pytest.fixture(autouse=True)
def isolated_database(tmp_path, monkeypatch):
    ai_limiter.reset()
    db_file = tmp_path / "test.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    init_db(str(db_file))
    yield


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def auth_client(client: TestClient) -> TestClient:
    """TestClient that has completed a successful login as the MVP user."""
    response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "password"},
    )
    assert response.status_code == 200
    return client


@pytest.fixture
def board_id(auth_client: TestClient) -> int:
    """Id of the auto-created board for the MVP user."""
    response = auth_client.get("/api/boards")
    assert response.status_code == 200
    boards = response.json()
    assert len(boards) >= 1
    return boards[0]["id"]
