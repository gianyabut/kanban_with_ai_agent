from fastapi.testclient import TestClient


def test_get_profile(auth_client: TestClient) -> None:
    resp = auth_client.get("/api/users/me")
    assert resp.status_code == 200
    data = resp.json()
    assert data["username"] == "user"
    assert isinstance(data["is_admin"], bool)


def test_profile_requires_auth(client: TestClient) -> None:
    assert client.get("/api/users/me").status_code == 401


def test_change_password_success(auth_client: TestClient) -> None:
    resp = auth_client.post(
        "/api/users/me/password",
        json={"current_password": "password", "new_password": "newpassword1"},
    )
    assert resp.status_code == 204

    # Old password should now fail.
    from app.db import connect
    from app.auth import authenticate
    with connect() as conn:
        assert not authenticate(conn, "user", "password")
        assert authenticate(conn, "user", "newpassword1")


def test_change_password_wrong_current(auth_client: TestClient) -> None:
    resp = auth_client.post(
        "/api/users/me/password",
        json={"current_password": "wrongpassword", "new_password": "newpassword1"},
    )
    assert resp.status_code == 401


def test_change_password_too_short(auth_client: TestClient) -> None:
    resp = auth_client.post(
        "/api/users/me/password",
        json={"current_password": "password", "new_password": "short"},
    )
    assert resp.status_code == 422


def test_change_password_requires_auth(client: TestClient) -> None:
    resp = client.post(
        "/api/users/me/password",
        json={"current_password": "password", "new_password": "newpassword1"},
    )
    assert resp.status_code == 401
