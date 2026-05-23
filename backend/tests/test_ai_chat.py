import json
import os
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.ai_chat import (
    AiChatError,
    ChatMessage,
    extract_json,
    parse_ai_reply,
    run_chat,
    validate_ai_board,
)
from app.board_store import ensure_first_board, load_board, save_board
from app.db import connect
from app.schemas import BoardData


def test_extract_json_strips_markdown_fence() -> None:
    raw = '```json\n{"message": "ok", "board": null}\n```'
    assert extract_json(raw) == {"message": "ok", "board": None}


def test_parse_ai_reply_valid() -> None:
    payload = parse_ai_reply('{"message": "Done", "board": null}')
    assert payload.message == "Done"
    assert payload.board is None


def test_parse_ai_reply_invalid_json() -> None:
    with pytest.raises(AiChatError, match="invalid JSON"):
        parse_ai_reply("not json")


def test_parse_ai_reply_invalid_schema() -> None:
    with pytest.raises(AiChatError, match="schema"):
        parse_ai_reply('{"message": 1, "board": null}')


def test_validate_ai_board_rejects_wrong_column_ids(sample_board: BoardData) -> None:
    original_ids = {col.id for col in sample_board.columns}
    payload = sample_board.model_dump()
    payload["columns"][0]["id"] = "col-wrong"
    board = BoardData.model_validate(payload)
    with pytest.raises(AiChatError, match="Column ids"):
        validate_ai_board(board, allowed_column_ids=original_ids)


def test_validate_ai_board_rejects_orphan_card(sample_board: BoardData) -> None:
    payload = sample_board.model_dump()
    payload["cards"]["card-orphan"] = {
        "id": "card-orphan",
        "title": "Orphan",
        "details": "x",
    }
    board = BoardData.model_validate(payload)
    with pytest.raises(AiChatError, match="not placed"):
        validate_ai_board(board)


@pytest.fixture
def sample_board() -> BoardData:
    return BoardData(
        columns=[
            {"id": "col-backlog", "title": "Backlog", "cardIds": ["card-1"]},
            {"id": "col-discovery", "title": "Discovery", "cardIds": []},
            {"id": "col-progress", "title": "In Progress", "cardIds": []},
            {"id": "col-review", "title": "Review", "cardIds": []},
            {"id": "col-done", "title": "Done", "cardIds": []},
        ],
        cards={
            "card-1": {
                "id": "card-1",
                "title": "Align roadmap themes",
                "details": "Draft quarterly themes.",
            }
        },
    )


def _move_card_to_done_json() -> str:
    board = {
        "columns": [
            {"id": "col-backlog", "title": "Backlog", "cardIds": []},
            {"id": "col-discovery", "title": "Discovery", "cardIds": []},
            {"id": "col-progress", "title": "In Progress", "cardIds": []},
            {"id": "col-review", "title": "Review", "cardIds": []},
            {"id": "col-done", "title": "Done", "cardIds": ["card-1"]},
        ],
        "cards": {
            "card-1": {
                "id": "card-1",
                "title": "Align roadmap themes",
                "details": "Draft quarterly themes with impact statements and metrics.",
            }
        },
    }
    return json.dumps({"message": "Moved card-1 to Done.", "board": board})


def test_run_chat_applies_board_update(sample_board: BoardData, monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")

    from app import ai_chat as ai_chat_module

    monkeypatch.setattr(
        ai_chat_module,
        "chat_completion",
        lambda *args, **kwargs: _move_card_to_done_json(),
    )

    result = run_chat(
        board=sample_board,
        message="Move card-1 to Done",
        history=[],
    )
    assert "Done" in result.message
    assert result.board is not None
    done = next(c for c in result.board.columns if c.id == "col-done")
    assert "card-1" in done.cardIds


def test_ai_chat_updates_db(auth_client: TestClient, board_id: int, monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")

    from app.routes import ai as ai_routes

    def fake_run_chat(**kwargs):
        from app.ai_chat import ChatResult
        from app.schemas import BoardData as BD

        board = BD.model_validate(json.loads(_move_card_to_done_json())["board"])
        return ChatResult(message="Moved card-1 to Done.", board=board)

    monkeypatch.setattr(ai_routes, "run_chat", fake_run_chat)

    before = auth_client.get(f"/api/boards/{board_id}").json()
    assert "card-1" in before["columns"][0]["cardIds"]

    response = auth_client.post(
        "/api/ai/chat",
        json={"board_id": board_id, "message": "Move card-1 to Done", "history": []},
    )
    assert response.status_code == 200
    data = response.json()
    assert "Done" in data["message"]
    done_col = next(c for c in data["board"]["columns"] if c["id"] == "col-done")
    assert "card-1" in done_col["cardIds"]

    reloaded = auth_client.get(f"/api/boards/{board_id}").json()
    done_reloaded = next(c for c in reloaded["columns"] if c["id"] == "col-done")
    assert "card-1" in done_reloaded["cardIds"]


def test_ai_chat_invalid_model_does_not_corrupt_db(
    auth_client: TestClient, board_id: int, monkeypatch
) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")

    from app.routes import ai as ai_routes

    def raise_invalid(**kwargs):
        raise AiChatError("Model returned invalid JSON")

    monkeypatch.setattr(ai_routes, "run_chat", raise_invalid)

    snapshot = auth_client.get(f"/api/boards/{board_id}").json()
    response = auth_client.post(
        "/api/ai/chat",
        json={"board_id": board_id, "message": "break things", "history": []},
    )
    assert response.status_code == 400
    assert auth_client.get(f"/api/boards/{board_id}").json() == snapshot


def test_ai_chat_requires_auth(client: TestClient) -> None:
    response = client.post("/api/ai/chat", json={"board_id": 1, "message": "hi"})
    assert response.status_code == 401


def test_ai_chat_rate_limit(auth_client: TestClient, board_id: int, monkeypatch) -> None:
    from app.routes import ai as ai_routes
    from app.ratelimit import ai_limiter
    from app.ai_chat import ChatResult

    call_count = 0

    def counting_check(key: str) -> None:
        nonlocal call_count
        call_count += 1
        if call_count > 2:
            raise ValueError(f"Rate limit exceeded: max 2 requests per 60s")

    monkeypatch.setattr(ai_limiter, "check", counting_check)
    monkeypatch.setattr(
        ai_routes,
        "run_chat",
        lambda **kwargs: ChatResult(message="ok", board=None),
    )
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")

    for _ in range(2):
        r = auth_client.post(
            "/api/ai/chat",
            json={"board_id": board_id, "message": "hi", "history": []},
        )
        assert r.status_code == 200

    r = auth_client.post(
        "/api/ai/chat",
        json={"board_id": board_id, "message": "hi", "history": []},
    )
    assert r.status_code == 429
    assert "too many requests" in r.json()["detail"].lower()


def test_save_board_move_via_store_matches_ai_flow() -> None:
    with connect() as conn:
        board_id = ensure_first_board(conn, "user")
        board = load_board(conn, board_id)
        payload = board.model_dump()
        backlog = next(c for c in payload["columns"] if c["id"] == "col-backlog")
        done = next(c for c in payload["columns"] if c["id"] == "col-done")
        card_id = "card-1"
        if card_id in backlog["cardIds"]:
            backlog["cardIds"].remove(card_id)
        done["cardIds"].insert(0, card_id)

        save_board(conn, "user", board_id, BoardData.model_validate(payload))
        reloaded = load_board(conn, board_id)
        done_col = next(c for c in reloaded.columns if c.id == "col-done")
        assert card_id in done_col.cardIds


@pytest.mark.live
def test_chat_live() -> None:
    if not os.environ.get("OPENROUTER_API_KEY", "").strip():
        pytest.skip("OPENROUTER_API_KEY not set")

    board = BoardData(
        columns=[
            {"id": "col-backlog", "title": "Backlog", "cardIds": ["card-1"]},
            {"id": "col-discovery", "title": "Discovery", "cardIds": []},
            {"id": "col-progress", "title": "In Progress", "cardIds": []},
            {"id": "col-review", "title": "Review", "cardIds": []},
            {"id": "col-done", "title": "Done", "cardIds": []},
        ],
        cards={
            "card-1": {
                "id": "card-1",
                "title": "Test",
                "details": "Move me",
            }
        },
    )
    result = run_chat(board=board, message="Reply with board null and a short greeting.", history=[])
    assert result.message
