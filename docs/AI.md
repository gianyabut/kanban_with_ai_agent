# AI assistant (Kanban)

## Overview

The backend calls OpenRouter to interpret user chat and optionally return an updated Kanban board. The API key stays server-side (`OPENROUTER_API_KEY` in `.env`).

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/ai/ping` | Session | Smoke test: asks the model "What is 2+2?" |
| POST | `/api/ai/chat` | Session | Chat with board context; may persist board changes |

## Chat request

```json
{
  "message": "Move Align roadmap themes to Done",
  "history": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi! How can I help with your board?" }
  ]
}
```

- `message` — latest user turn (required)
- `history` — prior user/assistant turns (optional)

## Chat response

```json
{
  "message": "Moved that card to Done.",
  "board": { "columns": [...], "cards": { ... } }
}
```

| Field | Type | Meaning |
|-------|------|---------|
| `message` | string | Assistant reply shown in the UI |
| `board` | `BoardData` or `null` | Full board after changes; `null` if no update |

When `board` is non-null, the server has already saved it to SQLite (same rules as `PUT /api/board`).

## Model output schema

The model must return JSON only:

```json
{
  "message": "string",
  "board": null
}
```

Or with a full board snapshot:

```json
{
  "message": "string",
  "board": {
    "columns": [
      { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-2"] }
    ],
    "cards": {
      "card-2": { "id": "card-2", "title": "...", "details": "..." }
    }
  }
}
```

Board shape matches `docs/schema/kanban.schema.json` and frontend `BoardData`.

## Validation

Before save, the server checks:

- Valid JSON and Pydantic schema
- Exactly five columns; column ids unchanged (`col-backlog` … `col-done`)
- Every `cardIds` entry exists in `cards`; every card appears in exactly one column
- Same rules as manual `PUT /api/board`

Malformed model output returns **400** with a safe message; the database is not modified.

## Prompt

System instructions are in `backend/app/ai_chat.py` (`SYSTEM_PROMPT`). Each request includes the current board JSON, then conversation history, then the new user message.

OpenRouter is called with `response_format: { "type": "json_object" }` and model `openai/gpt-4o-mini` (see `backend/app/openrouter.py`).

## Errors

| Status | Cause |
|--------|--------|
| 401 | Not signed in |
| 400 | Invalid model JSON or board validation failed |
| 503 | Missing/invalid API key, timeout, or upstream OpenRouter error |

## Testing

```bash
cd backend
uv run pytest tests/test_ai_chat.py
uv run pytest -m live   # optional real OpenRouter call
```
