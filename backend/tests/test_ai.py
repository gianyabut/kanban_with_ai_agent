import os
from unittest.mock import MagicMock

import httpx
import pytest
from fastapi.testclient import TestClient

from app.openrouter import (
    OPENROUTER_URL,
    MissingApiKeyError,
    OpenRouterError,
    complete,
    ping,
)


def _mock_response(
    *,
    status_code: int = 200,
    json_data: dict | None = None,
    is_success: bool = True,
) -> MagicMock:
    response = MagicMock()
    response.status_code = status_code
    response.is_success = is_success
    response.json.return_value = json_data or {
        "choices": [{"message": {"content": "4"}}]
    }
    return response


def test_complete_missing_api_key(monkeypatch) -> None:
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    with pytest.raises(MissingApiKeyError):
        complete("hello")


def test_complete_success(monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")
    mock_client = MagicMock()
    mock_client.post.return_value = _mock_response()

    answer = complete("What is 2+2?", client=mock_client)

    assert answer == "4"
    mock_client.post.assert_called_once()
    call = mock_client.post.call_args
    assert call.args[0] == OPENROUTER_URL
    assert call.kwargs["headers"]["Authorization"] == "Bearer sk-test"
    assert call.kwargs["json"]["messages"][0]["content"] == "What is 2+2?"
    assert call.kwargs["json"]["model"] == "openai/gpt-4o-mini"


def test_complete_invalid_api_key(monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-bad")
    mock_client = MagicMock()
    mock_client.post.return_value = _mock_response(status_code=401, is_success=False)

    with pytest.raises(OpenRouterError, match="Invalid"):
        complete("hi", client=mock_client)


def test_complete_upstream_error(monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")
    mock_client = MagicMock()
    mock_client.post.return_value = _mock_response(status_code=500, is_success=False)

    with pytest.raises(OpenRouterError, match="failed"):
        complete("hi", client=mock_client)


def test_complete_timeout(monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")
    mock_client = MagicMock()
    mock_client.post.side_effect = httpx.TimeoutException("timed out")

    with pytest.raises(OpenRouterError, match="timed out"):
        complete("hi", client=mock_client)


def test_ping_uses_smoke_prompt(monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")
    mock_client = MagicMock()
    mock_client.post.return_value = _mock_response()

    ping(client=mock_client)

    prompt = mock_client.post.call_args.kwargs["json"]["messages"][0]["content"]
    assert "2+2" in prompt


def test_ai_ping_requires_auth(client: TestClient) -> None:
    response = client.post("/api/ai/ping")
    assert response.status_code == 401


def test_ai_ping_without_api_key(auth_client: TestClient, monkeypatch) -> None:
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    response = auth_client.post("/api/ai/ping")
    assert response.status_code == 503
    assert response.json()["detail"] == "OpenRouter API key is not configured"


def test_ai_ping_success(auth_client: TestClient, monkeypatch) -> None:
    monkeypatch.setenv("OPENROUTER_API_KEY", "sk-test")
    mock_client = MagicMock()
    mock_client.post.return_value = _mock_response()

    from app.routes import ai as ai_routes

    monkeypatch.setattr(ai_routes, "ping", lambda: "4")

    response = auth_client.post("/api/ai/ping")
    assert response.status_code == 200
    assert response.json() == {"answer": "4"}


def test_ai_ping_openrouter_error(auth_client: TestClient, monkeypatch) -> None:
    from app.routes import ai as ai_routes
    from app.openrouter import OpenRouterError

    monkeypatch.setattr(
        ai_routes,
        "ping",
        lambda: (_ for _ in ()).throw(OpenRouterError("Invalid OpenRouter API key", 503)),
    )

    response = auth_client.post("/api/ai/ping")
    assert response.status_code == 503
    assert response.json()["detail"] == "Invalid OpenRouter API key"


@pytest.mark.live
def test_ping_live() -> None:
    if not os.environ.get("OPENROUTER_API_KEY", "").strip():
        pytest.skip("OPENROUTER_API_KEY not set")

    answer = ping()
    assert "4" in answer
