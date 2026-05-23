from fastapi.testclient import TestClient

from app.db import connect
from app.board_store import ensure_first_board, load_board, save_board
from app.schemas import BoardData


def test_list_boards_seeds_demo_data(auth_client: TestClient) -> None:
    response = auth_client.get("/api/boards")
    assert response.status_code == 200
    boards = response.json()
    assert len(boards) == 1
    assert boards[0]["name"] == "My Board"
    assert boards[0]["card_count"] == 8


def test_get_board_data(auth_client: TestClient, board_id: int) -> None:
    response = auth_client.get(f"/api/boards/{board_id}")
    assert response.status_code == 200
    data = response.json()
    assert len(data["columns"]) == 5
    assert data["columns"][0]["id"] == "col-backlog"
    assert "card-1" in data["cards"]
    assert data["cards"]["card-1"]["title"] == "Align roadmap themes"


def test_get_board_persists_after_reload(auth_client: TestClient, board_id: int) -> None:
    first = auth_client.get(f"/api/boards/{board_id}").json()
    second = auth_client.get(f"/api/boards/{board_id}").json()
    assert first == second


def test_put_board_updates_titles(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["columns"][0]["title"] = "Ideas"
    board["cards"]["card-1"]["title"] = "Updated card"

    response = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert response.status_code == 200
    updated = response.json()
    assert updated["columns"][0]["title"] == "Ideas"
    assert updated["cards"]["card-1"]["title"] == "Updated card"

    reloaded = auth_client.get(f"/api/boards/{board_id}").json()
    assert reloaded["columns"][0]["title"] == "Ideas"


def test_put_board_rejects_invalid_payload(auth_client: TestClient, board_id: int) -> None:
    response = auth_client.put(f"/api/boards/{board_id}", json={"columns": [], "cards": {}})
    assert response.status_code == 400


def test_board_requires_auth(client: TestClient) -> None:
    assert client.get("/api/boards").status_code == 401
    assert client.post("/api/boards", json={"name": "x"}).status_code == 401


def test_create_board(auth_client: TestClient, board_id: int) -> None:
    # board_id fixture already triggered auto-seed; now create a second board.
    resp = auth_client.post("/api/boards", json={"name": "Sprint 1"})
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "Sprint 1"
    assert "id" in data

    boards = auth_client.get("/api/boards").json()
    assert len(boards) == 2


def test_delete_board(auth_client: TestClient, board_id: int) -> None:
    # Create a second board to delete.
    new_id = auth_client.post("/api/boards", json={"name": "Temp"}).json()["id"]
    assert auth_client.delete(f"/api/boards/{new_id}").status_code == 204

    boards = auth_client.get("/api/boards").json()
    assert not any(b["id"] == new_id for b in boards)


def test_rename_board(auth_client: TestClient, board_id: int) -> None:
    resp = auth_client.patch(f"/api/boards/{board_id}/name", json={"name": "Renamed"})
    assert resp.status_code == 200
    assert resp.json()["name"] == "Renamed"


def test_cannot_access_other_users_board(client: TestClient) -> None:
    # Register two users.
    client.post("/api/auth/register", json={"username": "user1", "password": "pass1234"})
    b1 = client.get("/api/boards").json()[0]["id"]

    client.post("/api/auth/logout")
    client.post("/api/auth/register", json={"username": "user2", "password": "pass1234"})

    # user2 should get 404 when accessing user1's board.
    assert client.get(f"/api/boards/{b1}").status_code == 404
    assert client.put(f"/api/boards/{b1}", json={"columns": [], "cards": {}}).status_code in (400, 404)
    assert client.delete(f"/api/boards/{b1}").status_code == 404


def test_card_assignee_persisted(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["cards"]["card-1"]["assignee"] = "user"
    resp = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert resp.status_code == 200
    assert resp.json()["cards"]["card-1"]["assignee"] == "user"

    reloaded = auth_client.get(f"/api/boards/{board_id}").json()
    assert reloaded["cards"]["card-1"]["assignee"] == "user"


def test_card_assignee_clearable(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["cards"]["card-1"]["assignee"] = "user"
    auth_client.put(f"/api/boards/{board_id}", json=board)

    board["cards"]["card-1"]["assignee"] = None
    resp = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert resp.json()["cards"]["card-1"]["assignee"] is None


def test_save_board_move_card_between_columns() -> None:
    with connect() as conn:
        board_id = ensure_first_board(conn, "user")
        board = load_board(conn, board_id)
        payload = board.model_dump()
        backlog = next(c for c in payload["columns"] if c["id"] == "col-backlog")
        review = next(c for c in payload["columns"] if c["id"] == "col-review")
        card_id = backlog["cardIds"].pop(0)
        review["cardIds"].insert(0, card_id)

        save_board(conn, "user", board_id, BoardData.model_validate(payload))
        reloaded = load_board(conn, board_id)
        review_col = next(c for c in reloaded.columns if c.id == "col-review")
        assert card_id in review_col.cardIds


def test_card_labels_persisted(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["cards"]["card-1"]["labels"] = ["bug", "urgent"]
    resp = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert resp.status_code == 200
    assert resp.json()["cards"]["card-1"]["labels"] == ["bug", "urgent"]

    reloaded = auth_client.get(f"/api/boards/{board_id}").json()
    assert reloaded["cards"]["card-1"]["labels"] == ["bug", "urgent"]


def test_card_labels_default_empty(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    assert board["cards"]["card-1"]["labels"] == []


def test_card_labels_clearable(auth_client: TestClient, board_id: int) -> None:
    board = auth_client.get(f"/api/boards/{board_id}").json()
    board["cards"]["card-1"]["labels"] = ["feature"]
    auth_client.put(f"/api/boards/{board_id}", json=board)

    board["cards"]["card-1"]["labels"] = []
    resp = auth_client.put(f"/api/boards/{board_id}", json=board)
    assert resp.json()["cards"]["card-1"]["labels"] == []
