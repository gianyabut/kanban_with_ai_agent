import pytest
from fastapi.testclient import TestClient

from app.auth import create_user
from app.db import connect


def test_login_success_and_me(auth_client: TestClient) -> None:
    me = auth_client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json() == {"username": "user"}


def test_login_invalid_credentials(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "wrong"},
    )
    assert response.status_code == 401


def test_login_unknown_user(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "nobody", "password": "password"},
    )
    assert response.status_code == 401


def test_me_without_session_returns_401(client: TestClient) -> None:
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_logout_clears_session(auth_client: TestClient) -> None:
    assert auth_client.get("/api/auth/me").status_code == 200

    logout = auth_client.post("/api/auth/logout")
    assert logout.status_code == 200
    assert logout.json() == {"status": "ok"}

    assert auth_client.get("/api/auth/me").status_code == 401


def test_register_creates_user_and_logs_in(client: TestClient) -> None:
    resp = client.post(
        "/api/auth/register",
        json={"username": "alice", "password": "securepass1"},
    )
    assert resp.status_code == 201
    assert resp.json() == {"username": "alice"}

    # Should now be logged in.
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["username"] == "alice"


def test_register_duplicate_username(client: TestClient) -> None:
    client.post("/api/auth/register", json={"username": "bob", "password": "securepass1"})
    resp = client.post("/api/auth/register", json={"username": "bob", "password": "other1234"})
    assert resp.status_code == 409


def test_register_short_password(client: TestClient) -> None:
    resp = client.post(
        "/api/auth/register",
        json={"username": "eve", "password": "short"},
    )
    assert resp.status_code == 422


def test_register_invalid_username_chars(client: TestClient) -> None:
    resp = client.post(
        "/api/auth/register",
        json={"username": "bad user!", "password": "securepass1"},
    )
    assert resp.status_code == 422


def test_login_after_register(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={"username": "charlie", "password": "mypassword1"},
    )
    client.post("/api/auth/logout")

    resp = client.post(
        "/api/auth/login",
        json={"username": "charlie", "password": "mypassword1"},
    )
    assert resp.status_code == 200
    assert resp.json()["username"] == "charlie"
