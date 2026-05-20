# Project Management MVP

Kanban board with AI assistant. See `AGENTS.md` and `docs/PLAN.md` for scope and delivery plan.

## Prerequisites

- Docker Desktop (or Docker Engine + Compose)
- `.env` in project root with `OPENROUTER_API_KEY=your-key` (loaded by Docker and local API)

## Start and stop (Docker, recommended)

| Platform | Start | Stop |
|----------|-------|------|
| Windows | `scripts\start.bat` or `scripts\start.ps1` | `scripts\stop.bat` or `scripts\stop.ps1` |
| macOS / Linux | `scripts/start.sh` | `scripts/stop.sh` |

Builds the Next.js Kanban UI and FastAPI backend into one image. Open http://localhost:8000

Health API: http://localhost:8000/api/health

Board data persists in SQLite (`/data/pm.db` in Docker). After login, `GET /api/board` returns the Kanban JSON; `PUT /api/board` saves changes.

## Development workflows

### Frontend only (hot reload)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

### Full stack via Docker

Uses static export (`output: "export"` in `frontend/next.config.ts`) served by FastAPI.

```bash
scripts/start.ps1   # Windows
# scripts/start.sh  # Mac/Linux
```

### Copy static export into backend (local API testing)

After changing the frontend, sync the build into `backend/static/`:

| Platform | Command |
|----------|---------|
| Windows | `scripts\copy-static.ps1` |
| macOS / Linux | `scripts/copy-static.sh` |

Then run the backend locally:

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

## Tests

### Frontend (unit + E2E against dev server)

```bash
cd frontend
npm install
npm run test:unit:coverage
npm run test:all
```

### Frontend E2E against Docker (rebuild and start app first)

```powershell
# PowerShell
$env:E2E_DOCKER='1'; npm run test:e2e
```

```bash
# Mac/Linux
E2E_DOCKER=1 npm run test:e2e
```

Default `npm run test:e2e` uses Next dev on port 3000 with API on 8000 (`dev:stack`).

### Backend

```bash
cd backend
uv sync --group dev
scripts/copy-static.ps1   # or copy-static.sh, so / serves Kanban in tests
uv run pytest --cov=app --cov-report=term-missing
```

Without a static copy, backend tests skip the index HTML check.

### OpenRouter smoke test (Part 8)

With `.env` containing `OPENROUTER_API_KEY`, sign in and call:

```bash
curl -X POST http://localhost:8000/api/ai/ping -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  --cookie-jar cookies.txt
```

Or after login via browser session, use DevTools or:

```powershell
# Login then ping (PowerShell, after scripts\start.ps1)
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest -Uri http://localhost:8000/api/auth/login -Method POST -WebSession $s -ContentType "application/json" -Body '{"username":"user","password":"password"}'
(Invoke-WebRequest -Uri http://localhost:8000/api/ai/ping -Method POST -WebSession $s).Content
```

Live pytest (optional): `cd backend && uv run pytest -m live`

### AI chat sidebar (Part 10)

After login at http://localhost:3000, the **Board helper** panel on the right accepts chat messages. When the assistant returns an updated board, the Kanban columns refresh without a full page reload.

Restart `npm run dev:stack` after UI changes so Next picks up the latest components.

### AI chat API (Part 9)

After login, `POST /api/ai/chat` with `{"message": "...", "history": []}`. See `docs/AI.md` for request/response schema. Board changes are persisted when the model returns a full `board` object.
