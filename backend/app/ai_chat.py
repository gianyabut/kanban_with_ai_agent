import json
from typing import Any, Literal

import httpx
from pydantic import BaseModel, ValidationError

from app.openrouter import OpenRouterError, chat_completion
from app.schemas import BoardData
from app.board_store import validate_board_payload

SYSTEM_PROMPT = """You are a Kanban board assistant. The user's board has a set of columns and cards.
You may rename columns, add cards, edit card title/details/priority/due_date, move cards between columns, or delete cards by omitting them from cardIds.

Respond with JSON only (no markdown), matching this schema:
{
  "message": "short reply to the user",
  "board": null | { "columns": [...], "cards": { ... } }
}

Column schema: { "id": string, "title": string, "cardIds": [string] }
Card schema: { "id": string, "title": string, "details": string, "priority": "none"|"low"|"medium"|"high", "due_date": null|"YYYY-MM-DD" }

Rules:
- Set "board" to null when no board change is needed (questions, clarifications).
- When changing the board, return the FULL board state (all columns, all cards).
- Do NOT change column ids; only titles and card layout/content may change.
- Card ids: use existing ids when editing/moving; new cards use pattern card-<random alphanum>.
- Each card id appears in exactly one column's cardIds list.
- All card ids in cards map must appear in exactly one column's cardIds.
- priority defaults to "none" if not specified."""


class AiChatError(Exception):
    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AiReplyPayload(BaseModel):
    message: str
    board: BoardData | None = None


class ChatResult(BaseModel):
    message: str
    board: BoardData | None = None


def extract_json(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.split("\n")
        cleaned = "\n".join(
            lines[1:-1] if lines and lines[-1].strip() == "```" else lines[1:]
        )
    return json.loads(cleaned)


def parse_ai_reply(raw: str) -> AiReplyPayload:
    try:
        data = extract_json(raw)
    except json.JSONDecodeError as exc:
        raise AiChatError("Model returned invalid JSON") from exc
    try:
        return AiReplyPayload.model_validate(data)
    except ValidationError as exc:
        raise AiChatError("Model response did not match expected schema") from exc


def validate_ai_board(board: BoardData, allowed_column_ids: set[str] | None = None) -> None:
    try:
        validate_board_payload(board)
    except ValueError as exc:
        raise AiChatError(str(exc)) from exc

    if allowed_column_ids is not None:
        column_ids = {column.id for column in board.columns}
        if column_ids != allowed_column_ids:
            raise AiChatError("Column ids must not change")

    referenced: set[str] = set()
    for column in board.columns:
        for card_id in column.cardIds:
            if card_id in referenced:
                raise AiChatError(f"Card {card_id} appears in more than one column")
            referenced.add(card_id)

    for card_id in board.cards:
        if card_id not in referenced:
            raise AiChatError(f"Card {card_id} is not placed in any column")


def run_chat(
    *,
    board: BoardData,
    message: str,
    history: list[ChatMessage],
    client: httpx.Client | None = None,
) -> ChatResult:
    board_json = board.model_dump()
    messages: list[dict[str, str]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Current board JSON:\n{json.dumps(board_json)}",
        },
    ]
    for item in history:
        messages.append({"role": item.role, "content": item.content})
    messages.append({"role": "user", "content": message})

    try:
        raw = chat_completion(messages, json_mode=True, client=client)
    except OpenRouterError as exc:
        raise AiChatError(exc.message, status_code=exc.status_code) from exc

    reply = parse_ai_reply(raw)
    if reply.board is None:
        return ChatResult(message=reply.message, board=None)

    allowed_ids = {column.id for column in board.columns}
    validate_ai_board(reply.board, allowed_ids)
    return ChatResult(message=reply.message, board=reply.board)
