from fastapi.testclient import TestClient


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


def test_me_without_session_returns_401(client: TestClient) -> None:
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_logout_clears_session(auth_client: TestClient) -> None:
    assert auth_client.get("/api/auth/me").status_code == 200

    logout = auth_client.post("/api/auth/logout")
    assert logout.status_code == 200
    assert logout.json() == {"status": "ok"}

    assert auth_client.get("/api/auth/me").status_code == 401
