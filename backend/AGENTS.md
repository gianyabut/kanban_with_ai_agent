# Backend

FastAPI application that serves the web UI and JSON API from a single process (see root `AGENTS.md`).

## Layout

```
backend/
  app/
    main.py       # FastAPI app, routes, static index
  static/         # Populated by `frontend/out` (Docker build or scripts/copy-static)
  tests/
    test_main.py  # API and static route tests
  pyproject.toml  # Dependencies managed with uv
```

## Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Serves Next.js static export from `static/` (HTML + `_next/` assets) |
| GET | `/api/health` | `{"status": "ok"}` |
| POST | `/api/auth/login` | Body `{"username","password"}`; sets session cookie |
| POST | `/api/auth/logout` | Clears session |
| GET | `/api/auth/me` | `{"username"}` or 401 |
| GET | `/api/board` | Full `BoardData` JSON for session user (seeds on first access) |
| PUT | `/api/board` | Replace board from `BoardData` JSON body |
| POST | `/api/ai/ping` | OpenRouter smoke test (`{"answer": "..."}`); requires session; uses `OPENROUTER_API_KEY` |
| POST | `/api/ai/chat` | Chat with board context; body `message` + `history`; returns `message` and optional `board` (saved if present) |

## Run locally (without Docker)

```bash
cd backend
uv sync --group dev
uv run uvicorn app.main:app --reload --port 8000
```

## Tests

```bash
cd backend
uv run pytest --cov=app --cov-report=term-missing
```

Minimum **80%** coverage on `app/` (enforced in `pyproject.toml`).

## Docker

Built from repo root `Dockerfile`; `uv sync --frozen` installs production deps into `.venv` in the image.

## Auth (Part 4)

- MVP credentials: `user` / `password` (see `app/auth.py`)
- `SessionMiddleware` with `SESSION_SECRET` env var (defaults to dev secret)
- Cookie: httpOnly via Starlette session, `sameSite=lax`

## Database

- Schema and seed rules: `docs/DATABASE.md`
- API board JSON: `docs/schema/kanban.schema.json`
- SQLite path: `DATABASE_PATH` env var (default `pm.db`, Docker uses `/data/pm.db`)
- Modules: `app/db.py` (init), `app/board_store.py` (load/save), `app/seed_data.py`
- Tables created on app startup; demo board seeded when a user first accesses `/api/board`

## Conventions

- Keep routes thin; add packages under `app/routes/` as features grow
- API paths under `/api/`
- OpenRouter: `app/openrouter.py` (`complete`, `chat_completion`, `ping`); env `OPENROUTER_API_KEY` (never sent to frontend)
- AI chat: `app/ai_chat.py`, `docs/AI.md`; JSON reply `{ message, board | null }`
- Live OpenRouter tests: `uv run pytest -m live` (skipped when key missing)
