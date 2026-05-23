"""Tests for admin panel routes."""
import pytest
from fastapi.testclient import TestClient

from app.main import app


def new_client() -> TestClient:
    return TestClient(app)


def register_and_login(username: str, password: str = "Password1!") -> TestClient:
    c = new_client()
    c.post("/api/auth/register", json={"username": username, "password": password})
    return c  # register auto-logs-in


@pytest.fixture
def admin_client() -> TestClient:
    c = new_client()
    c.post("/api/auth/login", json={"username": "user", "password": "password"})
    return c


def test_list_users_as_admin(admin_client: TestClient) -> None:
    resp = admin_client.get("/api/admin/users")
    assert resp.status_code == 200
    users = resp.json()
    assert any(u["username"] == "user" for u in users)
    assert any(u["is_admin"] for u in users)


def test_list_users_non_admin_forbidden(admin_client: TestClient) -> None:
    alice = register_and_login("alice")
    resp = alice.get("/api/admin/users")
    assert resp.status_code == 403


def test_list_users_unauthenticated() -> None:
    c = new_client()
    resp = c.get("/api/admin/users")
    assert resp.status_code == 401


def test_toggle_admin_on(admin_client: TestClient) -> None:
    register_and_login("bob")

    resp = admin_client.patch("/api/admin/users/bob", json={"is_admin": True})
    assert resp.status_code == 200
    assert resp.json()["is_admin"] is True

    # Verify persistence
    users = admin_client.get("/api/admin/users").json()
    bob = next(u for u in users if u["username"] == "bob")
    assert bob["is_admin"] is True


def test_toggle_admin_off(admin_client: TestClient) -> None:
    register_and_login("carol")
    admin_client.patch("/api/admin/users/carol", json={"is_admin": True})
    resp = admin_client.patch("/api/admin/users/carol", json={"is_admin": False})
    assert resp.status_code == 200
    assert resp.json()["is_admin"] is False


def test_cannot_change_own_admin_status(admin_client: TestClient) -> None:
    resp = admin_client.patch("/api/admin/users/user", json={"is_admin": False})
    assert resp.status_code == 400


def test_patch_nonexistent_user(admin_client: TestClient) -> None:
    resp = admin_client.patch("/api/admin/users/ghost", json={"is_admin": True})
    assert resp.status_code == 404


def test_delete_user(admin_client: TestClient) -> None:
    register_and_login("dave")

    resp = admin_client.delete("/api/admin/users/dave")
    assert resp.status_code == 204

    users = admin_client.get("/api/admin/users").json()
    assert not any(u["username"] == "dave" for u in users)


def test_cannot_delete_self(admin_client: TestClient) -> None:
    resp = admin_client.delete("/api/admin/users/user")
    assert resp.status_code == 400


def test_delete_nonexistent_user(admin_client: TestClient) -> None:
    resp = admin_client.delete("/api/admin/users/ghost")
    assert resp.status_code == 404


def test_delete_user_removes_their_boards(admin_client: TestClient) -> None:
    eve = register_and_login("eve")
    # Eve's boards should be auto-created
    boards_before = eve.get("/api/boards").json()
    assert len(boards_before) >= 1
    eve_board_id = boards_before[0]["id"]

    admin_client.delete("/api/admin/users/eve")

    # The board should be gone (cascade delete)
    resp = admin_client.get(f"/api/boards/{eve_board_id}")
    assert resp.status_code == 404


def test_non_admin_cannot_delete_user(admin_client: TestClient) -> None:
    register_and_login("frank")
    non_admin = register_and_login("grace")

    resp = non_admin.delete("/api/admin/users/frank")
    assert resp.status_code == 403


def test_admin_user_included_in_list(admin_client: TestClient) -> None:
    users = admin_client.get("/api/admin/users").json()
    admin_user = next(u for u in users if u["username"] == "user")
    assert admin_user["is_admin"] is True
    assert "created_at" in admin_user
