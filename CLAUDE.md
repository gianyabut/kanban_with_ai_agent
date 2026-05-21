# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture

**Single-origin monolith**: FastAPI serves both the JSON API (`/api/*`) and the Next.js static export (copied to `backend/static/` at build time). In production, one process on port 8000 handles everything. In development, Next.js dev server runs on port 3000 and proxies API calls to FastAPI on port 8000.

```
pm/
  frontend/   # Next.js 16, React 19, Tailwind v4, @dnd-kit, Vitest, Playwright
  backend/    # FastAPI, Python 3.12, SQLite, uv
  docs/       # Schema docs and AI integration details
  scripts/    # Docker start/stop and copy-static helpers
  Dockerfile  # Multi-stage: frontend build → backend build → runtime image
```

MVP constraints: single hardcoded user (`user`/`password`), one board per user, five fixed columns (IDs never change), cards have `id`, `title`, `details` only.

## Commands

### Frontend (`cd frontend`)

```bash
npm install
npm run dev              # Next.js dev server on port 3000 (no backend)
npm run dev:stack        # Starts FastAPI (8000) + Next.js (3000) concurrently
npm run build            # Next.js static export to frontend/out/
npm run lint
npm run test:unit        # Vitest, single run
npm run test:unit:watch  # Vitest watch mode
npm run test:unit:coverage  # With coverage (80% threshold enforced)
npm run test:e2e         # Playwright — starts dev:stack automatically
E2E_REUSE_SERVER=1 npm run test:e2e  # Reuse already-running dev server
```

### Backend (`cd backend`)

```bash
uv sync --group dev
uv run uvicorn app.main:app --reload --port 8000
uv run pytest --cov=app --cov-report=term-missing  # 80% coverage enforced
uv run pytest tests/test_ai_chat.py -v             # Single test file
uv run pytest -m live   # Live OpenRouter tests (needs OPENROUTER_API_KEY)
```

### Docker (from repo root)

```bash
scripts/start.ps1   # Windows — build image, run on port 8000
scripts/start.sh    # macOS/Linux
scripts/stop.ps1 / scripts/stop.sh
```

## Frontend key files

| File | Purpose |
|------|---------|
| `src/lib/kanban.ts` | Core types (`BoardData`, `Column`, `Card`), `moveCard()`, `createId()` |
| `src/lib/api.ts` | All `fetch` calls; every request uses `credentials: "include"` |
| `src/lib/dnd.ts` | Custom `@dnd-kit` collision detection for kanban drop targeting |
| `src/components/AuthGate.tsx` | Root component; manages auth state (`loading\|login\|authed`) |
| `src/components/KanbanBoard.tsx` | All board state; loads on mount via `GET /api/board`, saves on every mutation |
| `src/components/AiChatSidebar.tsx` | Collapsible right-panel chat; sends full history each message |

**State flow**: `AuthGate` owns auth state → renders `KanbanBoard` with `username`. `KanbanBoard` owns `BoardData` state and passes `applyBoardFromAi` to `AiChatSidebar`. When the AI returns a non-null `board`, `applyBoardFromAi` updates local state (the backend already persisted it server-side — no extra save needed).

**Coverage gate**: 80% lines/statements/functions/branches enforced in `vitest.config.ts`. `src/app/**` is excluded from coverage.

## Backend key files

| File | Purpose |
|------|---------|
| `app/main.py` | FastAPI app, `SessionMiddleware`, static mount, router registration |
| `app/auth.py` | MVP credentials (`user`/`password`), `CurrentUser` dependency |
| `app/db.py` | SQLite schema (`users`, `boards`, `columns`, `cards`), `init_db()` |
| `app/board_store.py` | `load_board()`, `save_board()` (delete-all-cards + re-insert), `ensure_board()` |
| `app/schemas.py` | Pydantic `BoardData`, `Column`, `Card` models |
| `app/ai_chat.py` | `run_chat()`: builds prompt, calls OpenRouter, parses + validates JSON reply |
| `app/openrouter.py` | Thin httpx wrapper; default model `openai/gpt-4o-mini`; injects client for tests |
| `app/routes/` | Thin handlers only: `auth.py`, `board.py`, `ai.py` |

### API routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | no | `{"status": "ok"}` |
| POST | `/api/auth/login` | no | Sets session cookie |
| POST | `/api/auth/logout` | no | Clears session |
| GET | `/api/auth/me` | no | `{"username"}` or 401 |
| GET | `/api/board` | yes | Full `BoardData`; seeds demo board on first access |
| PUT | `/api/board` | yes | Full board replace (validates 5 columns, card refs) |
| POST | `/api/ai/ping` | yes | OpenRouter smoke test |
| POST | `/api/ai/chat` | yes | Chat with board context; saves board if AI returns one |

### Database

SQLite with foreign keys on. Tables: `users`, `boards` (one per user), `columns` (text PK, position-ordered), `cards` (text PK, position-ordered within column). Schema created at startup; demo board seeded on first `GET /api/board`. Path: `DATABASE_PATH` env var (default `pm.db`; Docker uses `/data/pm.db`).

`save_board()` deletes all cards for the board then re-inserts — full replacement, not a diff.

## AI chat contract

AI always returns JSON `{"message": string, "board": BoardData | null}`. When `board` is non-null:
- Must contain exactly 5 columns with the fixed IDs: `col-backlog`, `col-discovery`, `col-progress`, `col-review`, `col-done`
- Every card in `cards` must appear in exactly one column's `cardIds`; no card in two columns
- Invalid responses → 400, no DB mutation

System prompt is in `app/ai_chat.py` (`SYSTEM_PROMPT`). The route (`app/routes/ai.py`) handles persistence: `run_chat()` only validates, it does not save.

## Environment variables

| Variable | Default | Notes |
|----------|---------|-------|
| `SESSION_SECRET` | `dev-session-secret-change-in-production` | Change in production |
| `DATABASE_PATH` | `pm.db` | Docker uses `/data/pm.db` |
| `OPENROUTER_API_KEY` | _(none)_ | Required for AI features |

Place in `.env` at repo root; `app/config.py` loads it via `python-dotenv`.

## E2E tests

Playwright targets `http://127.0.0.1:3000` (Next.js dev) by default, spinning up `dev:stack` automatically. Set `E2E_DOCKER=1` to run against an already-running Docker container on port 8000. Tests use `data-testid` attributes for selectors.

## Reference docs

- `docs/AI.md` — AI chat design and validation rules
- `docs/DATABASE.md` — full schema narrative
- `backend/AGENTS.md` — backend conventions and route table
- `frontend/AGENTS.md` — frontend conventions
