"""Tests for board sharing / membership feature."""
import pytest
from fastapi.testclient import TestClient

from app.main import app


def new_client() -> TestClient:
    return TestClient(app)


def register_and_login(username: str, password: str = "Password1!") -> TestClient:
    c = new_client()
    r = c.post("/api/auth/register", json={"username": username, "password": password})
    assert r.status_code == 201, r.text
    return c  # register auto-logs-in


@pytest.fixture
def owner_client() -> TestClient:
    c = new_client()
    c.post("/api/auth/login", json={"username": "user", "password": "password"})
    return c


@pytest.fixture
def owner_board_id(owner_client: TestClient) -> int:
    resp = owner_client.get("/api/boards")
    assert resp.status_code == 200
    return resp.json()[0]["id"]


def test_list_members_shows_owner(owner_client: TestClient, owner_board_id: int) -> None:
    resp = owner_client.get(f"/api/boards/{owner_board_id}/members")
    assert resp.status_code == 200
    members = resp.json()
    assert any(m["username"] == "user" and m["role"] == "owner" for m in members)


def test_add_member(owner_client: TestClient, owner_board_id: int) -> None:
    alice = register_and_login("alice")
    _ = alice  # register creates alice in the DB; that's all we need here

    resp = owner_client.post(
        f"/api/boards/{owner_board_id}/members",
        json={"username": "alice"},
    )
    assert resp.status_code == 201
    assert resp.json()["username"] == "alice"
    assert resp.json()["role"] == "editor"

    members = owner_client.get(f"/api/boards/{owner_board_id}/members").json()
    assert any(m["username"] == "alice" for m in members)


def test_member_sees_shared_board(owner_client: TestClient, owner_board_id: int) -> None:
    alice = register_and_login("alice")

    alice_boards = alice.get("/api/boards").json()
    assert not any(b["id"] == owner_board_id for b in alice_boards)

    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "alice"})

    alice_boards = alice.get("/api/boards").json()
    assert any(b["id"] == owner_board_id and b["role"] == "editor" for b in alice_boards)


def test_member_can_read_board(owner_client: TestClient, owner_board_id: int) -> None:
    bob = register_and_login("bob")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "bob"})

    resp = bob.get(f"/api/boards/{owner_board_id}")
    assert resp.status_code == 200
    assert "columns" in resp.json()


def test_member_can_write_board(owner_client: TestClient, owner_board_id: int) -> None:
    carol = register_and_login("carol")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "carol"})

    board = owner_client.get(f"/api/boards/{owner_board_id}").json()
    board["cards"][list(board["cards"].keys())[0]]["title"] = "Edited by Carol"
    resp = carol.put(f"/api/boards/{owner_board_id}", json=board)
    assert resp.status_code == 200


def test_non_member_cannot_read_board(owner_board_id: int) -> None:
    dave = register_and_login("dave")
    resp = dave.get(f"/api/boards/{owner_board_id}")
    assert resp.status_code == 404


def test_member_cannot_delete_board(owner_client: TestClient, owner_board_id: int) -> None:
    eve = register_and_login("eve")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "eve"})

    resp = eve.delete(f"/api/boards/{owner_board_id}")
    assert resp.status_code == 404


def test_remove_member_by_owner(owner_client: TestClient, owner_board_id: int) -> None:
    register_and_login("frank")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "frank"})

    resp = owner_client.delete(f"/api/boards/{owner_board_id}/members/frank")
    assert resp.status_code == 204

    members = owner_client.get(f"/api/boards/{owner_board_id}/members").json()
    assert not any(m["username"] == "frank" for m in members)


def test_member_can_leave(owner_client: TestClient, owner_board_id: int) -> None:
    grace = register_and_login("grace")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "grace"})

    resp = grace.delete(f"/api/boards/{owner_board_id}/members/grace")
    assert resp.status_code == 204

    boards = grace.get("/api/boards").json()
    assert not any(b["id"] == owner_board_id for b in boards)


def test_member_cannot_remove_other_member(owner_client: TestClient, owner_board_id: int) -> None:
    henry = register_and_login("henry")
    register_and_login("iris")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "henry"})
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "iris"})

    resp = henry.delete(f"/api/boards/{owner_board_id}/members/iris")
    assert resp.status_code == 403


def test_add_member_nonexistent_user(owner_client: TestClient, owner_board_id: int) -> None:
    resp = owner_client.post(
        f"/api/boards/{owner_board_id}/members",
        json={"username": "ghost"},
    )
    assert resp.status_code == 404


def test_cannot_add_owner_as_member(owner_client: TestClient, owner_board_id: int) -> None:
    resp = owner_client.post(
        f"/api/boards/{owner_board_id}/members",
        json={"username": "user"},
    )
    assert resp.status_code == 400


def test_board_role_in_board_list(owner_client: TestClient, owner_board_id: int) -> None:
    boards = owner_client.get("/api/boards").json()
    owner_board = next(b for b in boards if b["id"] == owner_board_id)
    assert owner_board["role"] == "owner"


def test_remove_nonexistent_member(owner_client: TestClient, owner_board_id: int) -> None:
    register_and_login("zeta")
    # Never added zeta as a member
    resp = owner_client.delete(f"/api/boards/{owner_board_id}/members/zeta")
    assert resp.status_code == 404


def test_member_can_add_comment(owner_client: TestClient, owner_board_id: int) -> None:
    jake = register_and_login("jake")
    owner_client.post(f"/api/boards/{owner_board_id}/members", json={"username": "jake"})

    board = owner_client.get(f"/api/boards/{owner_board_id}").json()
    card_id = list(board["cards"].keys())[0]

    resp = jake.post(
        f"/api/boards/{owner_board_id}/cards/{card_id}/comments",
        json={"content": "Shared user comment"},
    )
    assert resp.status_code == 201
    assert resp.json()["username"] == "jake"


def test_members_require_auth(client: TestClient, owner_board_id: int) -> None:
    # Using the unauthenticated fixture client (no session)
    fresh = new_client()
    assert fresh.get(f"/api/boards/{owner_board_id}/members").status_code == 401
    assert fresh.post(
        f"/api/boards/{owner_board_id}/members",
        json={"username": "x"},
    ).status_code == 401
    assert fresh.delete(f"/api/boards/{owner_board_id}/members/x").status_code == 401
