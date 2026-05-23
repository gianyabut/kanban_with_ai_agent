"""Tests for board activity log."""
import pytest
from fastapi.testclient import TestClient

from app.main import app


def new_client() -> TestClient:
    return TestClient(app)


def register_and_login(username: str, password: str = "Password1!") -> TestClient:
    c = new_client()
    c.post("/api/auth/register", json={"username": username, "password": password})
    return c


@pytest.fixture
def auth_client() -> TestClient:
    c = new_client()
    c.post("/api/auth/login", json={"username": "user", "password": "password"})
    return c


@pytest.fixture
def board_id(auth_client: TestClient) -> int:
    boards = auth_client.get("/api/boards").json()
    return boards[0]["id"]


def test_activity_empty_initially(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.get(f"/api/boards/{board_id}/activity")
    assert resp.status_code == 200
    assert resp.json() == []


def test_activity_requires_auth(board_id: int) -> None:
    c = new_client()
    resp = c.get(f"/api/boards/{board_id}/activity")
    assert resp.status_code == 401


def test_activity_column_added(auth_client: TestClient, board_id: int) -> None:
    auth_client.post(f"/api/boards/{board_id}/columns", json={"title": "Sprint 1"})
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    assert len(activity) == 1
    entry = activity[0]
    assert entry["action"] == "column_added"
    assert entry["target_type"] == "column"
    assert entry["target_name"] == "Sprint 1"
    assert entry["username"] == "user"
    assert entry["board_id"] == board_id


def test_activity_column_deleted(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    col_id = board["columns"][0]["id"]
    auth_client.delete(f"/api/boards/{board_id}/columns/{col_id}")
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    assert any(e["action"] == "column_deleted" for e in activity)
    deleted = next(e for e in activity if e["action"] == "column_deleted")
    assert deleted["target_id"] == col_id


def test_activity_column_renamed(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    col_id = board["columns"][0]["id"]
    auth_client.patch(f"/api/boards/{board_id}/columns/{col_id}", json={"title": "New Name"})
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    assert any(e["action"] == "column_renamed" and e["target_name"] == "New Name" for e in activity)


def test_activity_board_renamed(auth_client: TestClient, board_id: int) -> None:
    auth_client.patch(f"/api/boards/{board_id}/name", json={"name": "My Renamed Board"})
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    assert any(e["action"] == "board_renamed" and e["target_name"] == "My Renamed Board" for e in activity)


def test_activity_member_added(auth_client: TestClient, board_id: int) -> None:
    register_and_login("member_alice")
    auth_client.post(f"/api/boards/{board_id}/members", json={"username": "member_alice"})
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    assert any(e["action"] == "member_added" and e["target_name"] == "member_alice" for e in activity)


def test_activity_member_removed(auth_client: TestClient, board_id: int) -> None:
    register_and_login("member_bob")
    auth_client.post(f"/api/boards/{board_id}/members", json={"username": "member_bob"})
    auth_client.delete(f"/api/boards/{board_id}/members/member_bob")
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    assert any(e["action"] == "member_removed" and e["target_name"] == "member_bob" for e in activity)


def test_activity_ordered_newest_first(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    col_id = board["columns"][0]["id"]
    auth_client.patch(f"/api/boards/{board_id}/columns/{col_id}", json={"title": "First"})
    auth_client.patch(f"/api/boards/{board_id}/name", json={"name": "Second"})
    activity = auth_client.get(f"/api/boards/{board_id}/activity").json()
    # Most recent (board_renamed) should be first
    assert activity[0]["action"] == "board_renamed"
    assert activity[1]["action"] == "column_renamed"


def test_activity_not_visible_to_non_member(auth_client: TestClient, board_id: int) -> None:
    other = register_and_login("other_user_activity")
    resp = other.get(f"/api/boards/{board_id}/activity")
    assert resp.status_code == 404


def test_activity_visible_to_member(auth_client: TestClient, board_id: int) -> None:
    register_and_login("viewer_activity")
    auth_client.post(f"/api/boards/{board_id}/members", json={"username": "viewer_activity"})
    viewer = new_client()
    viewer.post("/api/auth/login", json={"username": "viewer_activity", "password": "Password1!"})
    resp = viewer.get(f"/api/boards/{board_id}/activity")
    assert resp.status_code == 200
