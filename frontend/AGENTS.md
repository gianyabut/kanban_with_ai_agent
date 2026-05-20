# Frontend (Kanban demo)

Next.js 16 App Router application: Kanban board with auth, API persistence, and AI chat sidebar (see root `AGENTS.md` and `docs/PLAN.md`).

## Stack

- **Next.js** 16 (`app/` router), **React** 19, **TypeScript**
- **Static export** (`output: "export"` in `next.config.ts`) for FastAPI hosting in Docker
- **Tailwind CSS** v4 (`src/app/globals.css`, `@import "tailwindcss"`)
- **@dnd-kit** for drag-and-drop (`core`, `sortable`, `utilities`)
- **Vitest** + **Testing Library** for unit tests; **Playwright** for E2E

## Directory layout

```
frontend/
  src/
    app/              # Next routes and global styles
    components/       # Kanban UI
    lib/              # Board types, seed data, pure moveCard logic
    test/             # Vitest setup
  tests/              # Playwright specs (not counted in unit coverage)
  public/             # Static assets
```

### Source files

| Path | Purpose |
|------|---------|
| `src/app/page.tsx` | Home route; renders `KanbanBoard` |
| `src/app/layout.tsx` | Root layout, fonts, metadata |
| `src/app/globals.css` | Theme variables and base styles |
| `src/lib/kanban.ts` | Types, `initialData`, `moveCard`, `createId` |
| `src/components/KanbanBoard.tsx` | Board state and drag-and-drop orchestration |
| `src/components/KanbanColumn.tsx` | Single column UI |
| `src/components/KanbanCard.tsx` | Sortable card |
| `src/components/KanbanCardPreview.tsx` | Drag overlay card |
| `src/components/NewCardForm.tsx` | Add-card form per column |
| `src/test/setup.ts` | Vitest + jest-dom setup |

## Data model (`src/lib/kanban.ts`)

- **`Card`**: `{ id, title, details }`
- **`Column`**: `{ id, title, cardIds: string[] }`
- **`BoardData`**: `{ columns: Column[], cards: Record<string, Card> }`
- **`initialData`**: demo board with five columns (Backlog, Discovery, In Progress, Review, Done) and eight cards
- **`moveCard(columns, activeId, overId)`**: pure function; handles reorder within a column, move to another column, drop on column header
- **`createId(prefix)`**: generates IDs like `card-xxxxx` for new cards

**Auth:** `AuthGate` on the home page checks `GET /api/auth/me` and shows `LoginForm` or `KanbanBoard`. API client in `src/lib/api.ts` uses `credentials: "include"`. Dev server proxies `/api/*` to port 8000 (`next.config.ts` rewrites).

Board state lives in **`KanbanBoard`** via `useState(initialData)`; nothing is persisted to a server yet.

## Components

| Component | Role |
|-----------|------|
| `KanbanBoard` | Root client component: loads/saves board via API, DndContext, column grid, handlers for drag/rename/add/delete |
| `AiChatSidebar` | Right sidebar: chat history, `sendChat`, applies `board` from AI via `onBoardUpdate` |
| `AuthGate` | Session check; shows `LoginForm` or `KanbanBoard` |
| `KanbanColumn` | Droppable column, rename input, sortable card list, empty placeholder, `NewCardForm` |
| `KanbanCard` | Sortable card with title, details, Remove button |
| `KanbanCardPreview` | Drag overlay preview (used in `DragOverlay`) |
| `NewCardForm` | Collapsible add-card form; title required, details optional |

### Behavior notes

- **Columns**: exactly five, fixed IDs from seed data; titles editable inline
- **Drag**: `PointerSensor` with 6px activation distance; `kanbanCollisionDetection` in `src/lib/dnd.ts`
- **Persistence**: `fetchBoard` / `saveBoard` in `src/lib/api.ts`; full board snapshot on add/delete/drag; debounced rename (400ms)
- **Add card**: default details `"No details yet."` if empty
- **Delete**: removes card from `cards` map and from column `cardIds`

### Test IDs

- Columns: `data-testid="column-{columnId}"` (e.g. `column-col-backlog`)
- Drop zones: `data-testid="drop-{columnId}"` (e.g. `drop-col-done`)
- Cards: `data-testid="card-{cardId}"` (e.g. `card-card-1`)

## App entry

- `src/app/page.tsx` renders `<AuthGate />` (authenticated users see `KanbanBoard`)
- `src/app/layout.tsx` sets fonts (Space Grotesk display, Manrope body) and metadata

## Styling

CSS variables in `globals.css` match project palette:

- `--accent-yellow`, `--primary-blue`, `--secondary-purple`, `--navy-dark`, `--gray-text`
- Utility classes use `var(--...)` and Tailwind arbitrary values

Prefer existing variable names when adding UI (including future login and AI sidebar).

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Next dev server (port 3000) |
| `npm run dev:stack` | Uvicorn API :8000 + Next :3000 (E2E default) |
| `npm run build` | Static export to `out/` |
| `npm run test:e2e:docker` | Playwright against Docker (`BASE_URL` or `E2E_DOCKER=1`) |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:unit:coverage` | Unit tests with 80% coverage gate |
| `npm run test:e2e` | Playwright (starts dev server via config) |
| `npm run test:all` | Unit then E2E |

## Testing requirements

- **Unit coverage**: minimum **80%** lines/statements/functions/branches on `src/**` (see `vitest.config.ts` `coverage.include` / `exclude`)
- **Unit tests** live beside source: `*.test.ts`, `*.test.tsx`
- **E2E** in `tests/*.spec.ts`; use `data-testid` and roles for stable selectors
- Mock `fetch` in unit tests for `src/lib/api.ts` and `KanbanBoard`; E2E covers login and board persistence

### Current test files

| File | Covers |
|------|--------|
| `src/lib/kanban.test.ts` | `moveCard`, `createId`, edge cases |
| `src/lib/api.test.ts` | Auth and board API client |
| `src/lib/dnd.test.ts` | Drop target resolution |
| `src/components/KanbanBoard.test.tsx` | Columns, rename, add/remove card (mocked API) |
| `src/components/AuthGate.test.tsx` | Login gate |
| `src/components/LoginForm.test.tsx` | Sign-in form |
| `src/components/KanbanColumn.test.tsx` | Empty state, rename callback |
| `src/components/KanbanCard.test.tsx` | Render, delete (use `fireEvent` for Remove; dnd-kit captures pointer on article) |
| `src/components/NewCardForm.test.tsx` | Submit, empty title, cancel |
| `src/components/KanbanCardPreview.test.tsx` | Overlay render |
| `tests/auth.spec.ts` | E2E: login, session, logout |
| `tests/kanban.spec.ts` | E2E: load, add, rename, remove, cancel, drag between columns |
| `tests/persist.spec.ts` | E2E: add/rename/move/delete survive reload |
| `tests/ai-chat.spec.ts` | E2E: sidebar chat (mocked `/api/ai/chat`), board updates in UI |
| `tests/helpers/dnd.ts` | Mouse drag helper targeting drop zones |

Wrap `KanbanCard` / `KanbanColumn` in `<DndContext>` in unit tests when using sortable/droppable hooks.

Default `npm run test:e2e` starts a fresh `dev:stack` (set `E2E_REUSE_SERVER=1` to reuse an already-running stack).

Last verified: `npm run test:unit:coverage` (~90% on included `src/` files), `npm run test:e2e` (19 tests).

## Conventions for agents

1. Keep Kanban domain logic in `src/lib/kanban.ts` when it is pure; keep UI in components
2. New features should extend `BoardData` only after schema sign-off in Part 5
3. Match existing patterns: `"use client"` only where needed, `@/` path alias, no emojis
4. Board state: `useState` in `KanbanBoard`, synced via `GET`/`PUT /api/board`
5. Run `npm run test:unit:coverage` before finishing frontend tasks

## Related docs

- Root requirements: `../AGENTS.md`
- Delivery plan: `../docs/PLAN.md`
