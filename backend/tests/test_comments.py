import pytest
from fastapi.testclient import TestClient


def test_list_comments_empty(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.get(f"/api/boards/{board_id}/cards/card-1/comments")
    assert resp.status_code == 200
    assert resp.json() == []


def test_add_comment(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.post(
        f"/api/boards/{board_id}/cards/card-1/comments",
        json={"content": "This is a comment"},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["content"] == "This is a comment"
    assert data["username"] == "user"
    assert data["card_id"] == "card-1"
    assert data["board_id"] == board_id


def test_add_and_list_comments(auth_client: TestClient, board_id: int) -> None:
    auth_client.post(
        f"/api/boards/{board_id}/cards/card-1/comments",
        json={"content": "First comment"},
    )
    auth_client.post(
        f"/api/boards/{board_id}/cards/card-1/comments",
        json={"content": "Second comment"},
    )
    resp = auth_client.get(f"/api/boards/{board_id}/cards/card-1/comments")
    assert resp.status_code == 200
    comments = resp.json()
    assert len(comments) == 2
    assert comments[0]["content"] == "First comment"
    assert comments[1]["content"] == "Second comment"


def test_delete_own_comment(auth_client: TestClient, board_id: int) -> None:
    add_resp = auth_client.post(
        f"/api/boards/{board_id}/cards/card-1/comments",
        json={"content": "Delete me"},
    )
    comment_id = add_resp.json()["id"]

    del_resp = auth_client.delete(
        f"/api/boards/{board_id}/cards/card-1/comments/{comment_id}"
    )
    assert del_resp.status_code == 204

    list_resp = auth_client.get(f"/api/boards/{board_id}/cards/card-1/comments")
    assert list_resp.json() == []


def test_delete_nonexistent_comment(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.delete(
        f"/api/boards/{board_id}/cards/card-1/comments/99999"
    )
    assert resp.status_code == 404


def test_comments_require_auth(client: TestClient) -> None:
    # client is unauthenticated; any board_id triggers 401 before board validation
    assert client.get("/api/boards/1/cards/card-1/comments").status_code == 401
    assert client.post(
        "/api/boards/1/cards/card-1/comments",
        json={"content": "x"},
    ).status_code == 401
    assert client.delete("/api/boards/1/cards/card-1/comments/1").status_code == 401


def test_comments_wrong_board(auth_client: TestClient) -> None:
    resp = auth_client.get("/api/boards/99999/cards/card-1/comments")
    assert resp.status_code == 404


def test_comment_content_too_long(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.post(
        f"/api/boards/{board_id}/cards/card-1/comments",
        json={"content": "x" * 2001},
    )
    assert resp.status_code == 422


def test_comments_scoped_to_card(auth_client: TestClient, board_id: int) -> None:
    auth_client.post(
        f"/api/boards/{board_id}/cards/card-1/comments",
        json={"content": "For card 1"},
    )
    resp = auth_client.get(f"/api/boards/{board_id}/cards/card-2/comments")
    assert resp.json() == []
