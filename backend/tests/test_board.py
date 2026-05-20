from fastapi.testclient import TestClient

from app.db import connect
from app.board_store import ensure_board, load_board, save_board
from app.schemas import BoardData


def test_get_board_seeds_demo_data(auth_client: TestClient) -> None:
    response = auth_client.get("/api/board")
    assert response.status_code == 200
    data = response.json()
    assert len(data["columns"]) == 5
    assert data["columns"][0]["id"] == "col-backlog"
    assert "card-1" in data["cards"]
    assert data["cards"]["card-1"]["title"] == "Align roadmap themes"


def test_get_board_persists_after_reload(auth_client: TestClient) -> None:
    first = auth_client.get("/api/board").json()
    second = auth_client.get("/api/board").json()
    assert first == second


def test_put_board_updates_titles(auth_client: TestClient) -> None:
    board = auth_client.get("/api/board").json()
    board["columns"][0]["title"] = "Ideas"
    board["cards"]["card-1"]["title"] = "Updated card"

    response = auth_client.put("/api/board", json=board)
    assert response.status_code == 200
    updated = response.json()
    assert updated["columns"][0]["title"] == "Ideas"
    assert updated["cards"]["card-1"]["title"] == "Updated card"

    reloaded = auth_client.get("/api/board").json()
    assert reloaded["columns"][0]["title"] == "Ideas"


def test_put_board_rejects_invalid_payload(auth_client: TestClient) -> None:
    response = auth_client.put("/api/board", json={"columns": [], "cards": {}})
    assert response.status_code == 400


def test_board_requires_auth(client: TestClient) -> None:
    assert client.get("/api/board").status_code == 401
    assert client.put("/api/board", json={"columns": [], "cards": {}}).status_code == 401


def test_save_board_move_card_between_columns() -> None:
    with connect() as conn:
        ensure_board(conn, "user")
        board = load_board(conn, "user")
        payload = board.model_dump()
        backlog = next(c for c in payload["columns"] if c["id"] == "col-backlog")
        review = next(c for c in payload["columns"] if c["id"] == "col-review")
        card_id = backlog["cardIds"].pop(0)
        review["cardIds"].insert(0, card_id)

        save_board(conn, "user", BoardData.model_validate(payload))
        reloaded = load_board(conn, "user")
        review_col = next(c for c in reloaded.columns if c.id == "col-review")
        assert card_id in review_col.cardIds
