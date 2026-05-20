# Project plan

High-level delivery in ten parts. Each part has a checklist, testing requirements, and success criteria. Do not start the next part until the current part's success criteria are met and the user has approved where noted.

## Global standards

### Testing policy

| Layer | Tool | Minimum bar |
|-------|------|-------------|
| Frontend unit | Vitest + Testing Library | **80%** line/statement coverage on `frontend/src` (excluding test harness files); enforced via `vitest.config.ts` thresholds |
| Frontend integration / E2E | Playwright | Critical user paths covered; runs against dev server (later: Dockerized app) |
| Backend unit | pytest | **80%** coverage on `backend/app` (or equivalent package root); enforced in `pyproject.toml` or `pytest.ini` |
| Backend integration | pytest + httpx `TestClient` | All API routes with real SQLite in a temp DB per test session |
| AI | pytest | Connectivity smoke test plus structured-output contract tests with mocked OpenRouter when needed |

**Coverage command (frontend):** `npm run test:unit:coverage` from `frontend/`.

**Coverage command (backend, from Part 6):** `uv run pytest --cov=app --cov-fail-under=80` from `backend/`.

**Full frontend test suite:** `npm run test:all` (unit then E2E).

### Definition of done (every part)

- [ ] All checklist items for the part are complete
- [ ] New/changed code has unit tests; coverage thresholds still pass
- [ ] Integration/E2E tests added or updated for new behavior
- [ ] App runs via documented start script (Docker from Part 2 onward)
- [ ] No secrets committed; `.env` stays gitignored
- [ ] User sign-off obtained where the part explicitly requires it

### Architecture defaults (unless user overrides)

- Single origin: FastAPI serves static Next.js build at `/` and JSON API at `/api/...`
- SQLite file inside container (e.g. `/data/pm.db`) with volume mount for persistence
- Cookie-based session after login; hardcoded MVP user `user` / `password`
- Five fixed columns per board; rename only (no add/remove column)
- Card fields: `id`, `title`, `details` only
- Seed new users with demo board from `frontend/src/lib/kanban.ts` `initialData`
- OpenRouter for AI; structured output returns assistant message plus optional Kanban patch

### Color scheme (UI)

- Accent Yellow `#ecad0a`, Blue Primary `#209dd7`, Purple Secondary `#753991`, Dark Navy `#032147`, Gray Text `#888888`

---

## Part 1: Plan

**Status:** Complete (2026-05-20)

**Goal:** Executable plan and frontend documentation so agents and humans share one source of truth.

### Checklist

- [x] Enrich `docs/PLAN.md` (this file) with per-part checklists, tests, and success criteria
- [x] Create `frontend/AGENTS.md` describing existing demo code
- [x] Establish frontend unit coverage gate (80%) in `vitest.config.ts` and component/lib tests
- [x] Establish Playwright integration tests for core Kanban flows (`frontend/tests/kanban.spec.ts`)
- [x] User reviews and approves this plan before Part 2 starts

### Tests

- N/A (documentation only)
- **Verification (Part 1 close-out):** `npm run test:unit:coverage` and `npm run test:all` in `frontend/` (20 unit + 6 E2E tests passing)

### Success criteria

- [x] Plan covers all ten parts with checklists and measurable success criteria
- [x] Testing policy documents 80% unit coverage and integration/E2E expectations
- [x] `frontend/AGENTS.md` accurately describes current frontend structure and conventions
- [x] Frontend tests pass with coverage at or above 80% on included `src/` files

---

## Part 2: Scaffolding

**Status:** Complete (2026-05-20)

**Goal:** Docker image, FastAPI backend skeleton, start/stop scripts; prove static HTML + API from one process.

### Checklist

- [x] Add `Dockerfile` (multi-stage: build Next placeholder or copy static HTML, install Python deps with `uv`, run FastAPI)
- [x] Add `docker-compose.yml` (or document `docker run`) with port mapping and `.env` for `OPENROUTER_API_KEY`
- [x] Create `backend/` with FastAPI app entrypoint (e.g. `backend/app/main.py`)
- [x] Serve minimal static HTML at `/` (hello world)
- [x] Add `GET /api/health` (or similar) returning JSON
- [x] Wire static file mounting and API router in one app
- [x] Add `backend/pyproject.toml` managed by `uv`
- [x] Create `scripts/start` and `scripts/stop` for Windows, macOS, and Linux (build/run/stop container)
- [x] Update root `README.md` minimally: how to start/stop and open the app
- [x] Add `backend/AGENTS.md` describing backend layout

### Tests

- [x] `pytest`: health endpoint returns 200 and expected JSON
- [x] `pytest`: static route `/` returns HTML containing expected hello text
- [x] Docker smoke: `GET /` and `GET /api/health` on http://localhost:8000

### Success criteria

- [x] `scripts/start` brings up container; browser shows hello HTML at `/`
- [x] `curl /api/health` succeeds from host
- [x] `scripts/stop` tears down cleanly
- [x] Backend pytest suite passes with **100%** coverage on `app/` (80% gate enforced)

---

## Part 3: Add frontend to Docker build

**Status:** Complete (2026-05-20)

**Goal:** Production Next.js static export (or equivalent) built in Docker and served by FastAPI at `/`.

### Checklist

- [x] Configure Next.js for static output compatible with FastAPI static mount (`output: 'export'` or agreed approach)
- [x] Dockerfile stage: `npm ci` + `npm run build` in `frontend/`
- [x] Copy build artifacts into backend static directory
- [x] Confirm Kanban demo renders at `/` inside container
- [x] Adjust `frontend/playwright.config.ts` to support E2E against container URL (env `BASE_URL`)
- [x] Document build vs dev workflow in root README

### Tests

- [x] Existing frontend unit tests pass at **>= 80%** coverage (thresholds in `vitest.config.ts`)
- [x] Playwright: board loads, five columns, add card, move card (dev server and Docker via `BASE_URL`)
- [x] Integration: HTTP GET `/` returns 200 and Kanban heading in HTML

### Success criteria

- [x] Docker start shows full Kanban UI at `/` (same as local `npm run dev` demo)
- [x] `npm run test:all` passes in `frontend/`
- [x] No regression in drag-and-drop, rename, add, delete behaviors

---

## Part 4: Fake user sign-in

**Status:** Complete (2026-05-20)

**Goal:** Unauthenticated users see login; `user` / `password` unlocks Kanban; logout works.

### Checklist

- [x] Add login page or gate at `/` (minimal form: username, password)
- [x] Backend: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- [x] Session cookie (httpOnly, sameSite=lax; secure in production notes)
- [x] Protect Kanban page and board API routes (401 when not authenticated)
- [x] Logout control in Kanban header
- [x] Frontend stores auth state; redirects unauthenticated users to login

### Tests

- [x] Unit: login form validation, auth context/hooks
- [x] Backend integration: login success/failure, logout clears session, protected route 401/200
- [x] Playwright: unauthenticated `/` shows login; wrong password fails; correct credentials show board; logout returns to login
- [x] Maintain **>= 80%** unit coverage on touched frontend and backend packages

### Success criteria

- [x] Cannot view Kanban without valid MVP credentials
- [x] Session persists across page refresh until logout
- [x] All auth-related tests green in CI-local run (`test:all` + `pytest`)

---

## Part 5: Database modeling

**Status:** Complete (2026-05-20) — awaiting your sign-off before Part 6

**Goal:** Agreed schema for users, boards, columns, cards; documented before implementation.

### Checklist

- [x] Draft schema JSON in `docs/schema/kanban.schema.json` (or similar)
- [x] Document tables, relationships, and ID strategy in `docs/DATABASE.md`
- [x] Map schema to existing `BoardData` shape in frontend (`columns` + `cards` record)
- [x] Plan seed data per new user (copy `initialData`)
- [x] **User sign-off on schema before Part 6**

### Tests

- N/A (review artifact)

### Success criteria

- [x] Schema supports multiple users, one board per user, five columns, ordered cards
- [x] User explicitly approves `docs/DATABASE.md` and schema JSON

---

## Part 6: Backend Kanban API

**Status:** Complete (2026-05-20)

**Goal:** CRUD + move operations persisted in SQLite; DB auto-created on startup.

### Checklist

- [x] SQLite schema via stdlib `sqlite3` matching approved design
- [x] DB init on startup if file missing (`app/db.py`, lifespan in `main.py`)
- [x] `GET /api/board` — full board for session user
- [x] `PUT /api/board` — replace board state (full snapshot)
- [x] Rename column via board update (column titles in PUT payload)
- [x] Seed board on first access for user
- [x] Docker volume for `/data/pm.db`

### Tests

- [x] Unit/integration: board store, seed, move between columns
- [x] Integration: each endpoint with temp DB; 401 without session
- [x] **>= 80%** pytest coverage on backend application code (97%)

### Success criteria

- [x] API alone can load, modify, and persist a full board for `user`
- [x] pytest passes with coverage gate

---

## Part 7: Frontend + backend integration

**Goal:** Kanban UI reads/writes via API; no in-memory-only demo state.

### Checklist

- [x] API client module in `frontend/src/lib/api.ts` (or similar)
- [x] Load board on mount; optimistic or pessimistic updates per simplicity
- [x] Wire rename, add, delete, drag-end to API calls
- [x] Loading and error states (minimal UI)
- [x] Remove reliance on `initialData` except as fallback/seed reference

### Tests

- [x] Unit: API client with mocked `fetch`
- [x] Unit: Kanban state hooks reducers
- [x] Playwright: full flow against Docker — login, edit card, refresh page, state persists
- [x] Playwright: drag card, reload, card still in new column
- [x] Backend integration tests still pass
- [x] **>= 80%** frontend unit coverage maintained

### Success criteria

- Two browser refreshes show same board state from SQLite
- E2E suite covers persist-after-reload for at least add, rename, move, delete
- No console errors on happy path

---

## Part 8: AI connectivity

**Goal:** Backend can call OpenRouter; verified with trivial prompt.

### Checklist

- [x] Load `OPENROUTER_API_KEY` from environment
- [x] OpenRouter client module in backend
- [x] `POST /api/ai/ping` or test-only route returning model response to "What is 2+2?"
- [x] Timeouts and clear error when key missing/invalid
- [x] Do not expose API key to frontend

### Tests

- [x] Integration with mocked HTTP: expected request shape to OpenRouter
- [x] Optional live test skipped in CI (`pytest -m live`) when key present runs real call
- [x] Assert response contains "4" for 2+2 smoke test (live)

### Success criteria

- With valid `.env`, smoke test returns sensible answer
- Without key, API returns structured error (503/500) without crash
- pytest passes (mocked by default)

---

## Part 9: AI structured Kanban updates

**Goal:** Chat endpoint sends board JSON + history; model returns structured reply + optional board patch.

### Checklist

- [x] Define JSON schema for AI response: `{ "message": string, "board": BoardData | null }` or patch format
- [x] `POST /api/ai/chat` — body: user message + conversation history
- [x] Server loads current board for user, includes in prompt
- [x] Apply board update when model returns valid patch; validate against schema
- [x] Reject malformed model output with safe error to client
- [x] Document prompt and schema in `docs/AI.md`

### Tests

- [x] Unit: schema validation, patch application on sample boards
- [x] Integration: mocked OpenRouter returns fixed JSON; board updates in DB
- [x] Integration: invalid model JSON does not corrupt DB
- [x] **>= 80%** coverage on AI module and chat route

### Success criteria

- Mocked test: "Move card X to Done" results in correct DB state
- User message and assistant message returned to client
- Live test optional with real OpenRouter

---

## Part 10: AI chat sidebar UI

**Goal:** Sidebar chat widget; assistant can update Kanban; UI refreshes after AI-driven changes.

### Checklist

- [x] Sidebar component (toggle or resizable); matches design system colors
- [x] Message list, input, send; show loading while waiting
- [x] Call `POST /api/ai/chat`; append messages to history
- [x] On response with board update, refetch board or apply returned board
- [x] Auto-refresh Kanban without full page reload
- [x] Accessible labels and keyboard send (Enter)

### Tests

- [x] Unit: sidebar state, message rendering, error display
- [x] Playwright: open sidebar, send message (mock API or test double if needed)
- [x] Playwright: after mocked AI board change, column/card visible on board
- [x] **>= 80%** unit coverage on new UI code

### Success criteria

- User can chat in sidebar while viewing board
- When AI returns a board update, Kanban reflects it within same session without manual refresh
- Full `test:all` + `pytest` green in Docker environment

---

## Appendix: Suggested test file map

| Area | Location |
|------|----------|
| Kanban pure logic | `frontend/src/lib/kanban.test.ts` |
| Components | `frontend/src/components/*.test.tsx` |
| E2E | `frontend/tests/*.spec.ts` |
| Backend unit/integration | `backend/tests/` |
| Auth E2E | `frontend/tests/auth.spec.ts` (Part 4) |
| AI E2E | `frontend/tests/ai-chat.spec.ts` (Part 10) |

## Appendix: Part approval log

| Part | Approved by user | Date |
|------|------------------|------|
| 1 | Yes (proceed with Part 1) | 2026-05-20 |
| 2 | Yes (proceed) | 2026-05-20 |
| 3 | Yes (proceed) | 2026-05-20 |
| 4 | Yes (proceed) | 2026-05-20 |
| 5 | Approved | 2026-05-20 |
| 6 | Yes (approved) | 2026-05-20 |
| 7 | | |
| 8 | | |
| 9 | | |
| 10 | | |
