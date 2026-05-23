import pytest
from fastapi.testclient import TestClient

from app.db import connect
from app.board_store import ensure_first_board, load_board


def test_add_column(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.post(f"/api/boards/{board_id}/columns", json={"title": "QA"})
    assert resp.status_code == 201
    data = resp.json()
    titles = [c["title"] for c in data["columns"]]
    assert "QA" in titles


def test_delete_column(auth_client: TestClient, board_id: int) -> None:
    # Add a column to delete (can't delete the last one).
    add_resp = auth_client.post(f"/api/boards/{board_id}/columns", json={"title": "Temp"})
    assert add_resp.status_code == 201
    temp_id = next(c["id"] for c in add_resp.json()["columns"] if c["title"] == "Temp")

    del_resp = auth_client.delete(f"/api/boards/{board_id}/columns/{temp_id}")
    assert del_resp.status_code == 200
    titles = [c["title"] for c in del_resp.json()["columns"]]
    assert "Temp" not in titles


def test_cannot_delete_last_column(auth_client: TestClient, board_id: int) -> None:
    # Delete all but one column.
    board = auth_client.get(f"/api/boards/{board_id}").json()
    cols = board["columns"]
    for col in cols[1:]:  # keep the first
        auth_client.delete(f"/api/boards/{board_id}/columns/{col['id']}")

    remaining = auth_client.get(f"/api/boards/{board_id}").json()
    assert len(remaining["columns"]) == 1
    last_id = remaining["columns"][0]["id"]
    resp = auth_client.delete(f"/api/boards/{board_id}/columns/{last_id}")
    assert resp.status_code == 400


def test_rename_column_via_patch(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    col_id = board["columns"][0]["id"]
    resp = auth_client.patch(
        f"/api/boards/{board_id}/columns/{col_id}", json={"title": "Ideas"}
    )
    assert resp.status_code == 200
    first_col = resp.json()["columns"][0]
    assert first_col["title"] == "Ideas"


def test_card_priority_and_due_date(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["cards"]["card-1"]["priority"] = "high"
    board["cards"]["card-1"]["due_date"] = "2026-06-01"
    resp = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert resp.status_code == 200
    saved = resp.json()
    assert saved["cards"]["card-1"]["priority"] == "high"
    assert saved["cards"]["card-1"]["due_date"] == "2026-06-01"

    reloaded = auth_client.get(f"/api/boards/{board_id}").json()
    assert reloaded["cards"]["card-1"]["priority"] == "high"
    assert reloaded["cards"]["card-1"]["due_date"] == "2026-06-01"


def test_invalid_priority_rejected(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["cards"]["card-1"]["priority"] = "urgent"
    resp = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert resp.status_code == 400


def test_column_requires_auth(client: TestClient) -> None:
    assert client.post("/api/boards/1/columns", json={"title": "x"}).status_code == 401
    assert client.delete("/api/boards/1/columns/col-backlog").status_code == 401
