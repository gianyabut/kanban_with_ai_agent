import httpx

from app.config import get_openrouter_api_key

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
DEFAULT_MODEL = "openai/gpt-4o-mini"
TIMEOUT_SECONDS = 30.0
PING_PROMPT = "What is 2+2? Reply with only the numeric answer."


class OpenRouterError(Exception):
    def __init__(self, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class MissingApiKeyError(OpenRouterError):
    def __init__(self) -> None:
        super().__init__("OpenRouter API key is not configured", 503)


def _request_completion(
    body: dict,
    *,
    client: httpx.Client | None = None,
) -> str:
    api_key = get_openrouter_api_key()
    if not api_key:
        raise MissingApiKeyError()

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    owns_client = client is None
    http = client or httpx.Client(timeout=TIMEOUT_SECONDS)
    try:
        response = http.post(OPENROUTER_URL, headers=headers, json=body)
        if response.status_code == 401:
            raise OpenRouterError("Invalid OpenRouter API key", 503)
        if not response.is_success:
            raise OpenRouterError(
                f"OpenRouter request failed ({response.status_code})",
                503,
            )
        data = response.json()
        return str(data["choices"][0]["message"]["content"])
    except httpx.TimeoutException as exc:
        raise OpenRouterError("OpenRouter request timed out", 503) from exc
    finally:
        if owns_client:
            http.close()


def complete(
    prompt: str,
    *,
    model: str = DEFAULT_MODEL,
    client: httpx.Client | None = None,
) -> str:
    return _request_completion(
        {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
        },
        client=client,
    )


def chat_completion(
    messages: list[dict[str, str]],
    *,
    model: str = DEFAULT_MODEL,
    json_mode: bool = False,
    client: httpx.Client | None = None,
) -> str:
    body: dict = {"model": model, "messages": messages}
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    return _request_completion(body, client=client)


def ping(client: httpx.Client | None = None) -> str:
    return complete(PING_PROMPT, client=client)
