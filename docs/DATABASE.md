# Database design (SQLite)

Part 5 deliverable. The MVP stores Kanban state in a local SQLite file (default `/data/pm.db` in Docker, created on first backend startup in Part 6).

## Goals

- Support **multiple users** in the schema (MVP still authenticates only `user` / `password` in code)
- **One board per user**
- **Five fixed columns** per board (rename title only; no add/remove column in MVP)
- **Ordered cards** per column (matches drag-and-drop in the UI)
- API JSON shape matches existing frontend `BoardData` (`frontend/src/lib/kanban.ts`)

## Entity relationship

```mermaid
erDiagram
  users ||--o| boards : owns
  boards ||--|{ columns : has
  boards ||--|{ cards : has
  columns ||--|{ cards : contains

  users {
    int id PK
    string username UK
    datetime created_at
  }
  boards {
    int id PK
    int user_id UK_FK
    datetime created_at
  }
  columns {
    string id PK
    int board_id FK
    string title
    int position
  }
  cards {
    string id PK
    int board_id FK
    string column_id FK
    string title
    string details
    int position
  }
```

## Tables

### `users`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT |
| `username` | TEXT | NOT NULL UNIQUE |
| `created_at` | TEXT | NOT NULL DEFAULT `datetime('now')` |

MVP auth remains hardcoded in `backend/app/auth.py`. The `users` row exists so boards can reference a real user id. On first DB init, seed `username = 'user'`.

Password hashing is out of scope for MVP; add a `password_hash` column later when auth moves to the database.

### `boards`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT |
| `user_id` | INTEGER | NOT NULL UNIQUE, REFERENCES `users(id)` |
| `created_at` | TEXT | NOT NULL DEFAULT `datetime('now')` |

`UNIQUE(user_id)` enforces one board per user.

### `columns`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | TEXT | PRIMARY KEY |
| `board_id` | INTEGER | NOT NULL, REFERENCES `boards(id)` ON DELETE CASCADE |
| `title` | TEXT | NOT NULL |
| `position` | INTEGER | NOT NULL |

- Exactly **five** rows per board, `position` 0–4 (left to right).
- `id` is a stable string (`col-backlog`, `col-discovery`, …) so seed data and the frontend stay aligned.
- `UNIQUE(board_id, position)` recommended.

### `cards`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | TEXT | PRIMARY KEY |
| `board_id` | INTEGER | NOT NULL, REFERENCES `boards(id)` ON DELETE CASCADE |
| `column_id` | TEXT | NOT NULL, REFERENCES `columns(id)` ON DELETE CASCADE |
| `title` | TEXT | NOT NULL |
| `details` | TEXT | NOT NULL DEFAULT `''` |
| `position` | INTEGER | NOT NULL |

- `position` is the index within the column (0 = top). Reorder = update positions (or rewrite column membership in one transaction).
- `board_id` is denormalized for simple “all cards for this board” queries.
- `UNIQUE(column_id, position)` recommended.

## ID strategy

| Entity | Format | Examples | New rows |
|--------|--------|----------|----------|
| User | Integer PK | `1` | Auto on insert |
| Board | Integer PK | `1` | Auto when user first gets a board |
| Column | `col-{slug}` | `col-backlog`, `col-done` | Fixed set at seed only |
| Card | `card-{suffix}` | `card-1`, `card-x7k2ab` | `createId("card")` in frontend; same pattern in backend |

Card suffix: random base-36 + timestamp base-36 (see `createId` in `frontend/src/lib/kanban.ts`).

## Mapping: database to API / UI (`BoardData`)

The API returns the same JSON the UI already uses:

```json
{
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-1", "card-2"] }
  ],
  "cards": {
    "card-1": { "id": "card-1", "title": "...", "details": "..." }
  }
}
```

**Load board**

1. `SELECT * FROM columns WHERE board_id = ? ORDER BY position`
2. `SELECT * FROM cards WHERE board_id = ? ORDER BY column_id, position`
3. Build `cardIds` per column from ordered card rows
4. Build `cards` map keyed by card id

**Save full board (simplest MVP)**

Replace all cards for the board in a transaction from the JSON payload (Part 6 may use full `PUT` or granular PATCH; both target this shape).

**Move card**

Update `column_id` and `position` for the moved card; renumber `position` in source and target columns as needed. Logic can reuse `moveCard()` in `frontend/src/lib/kanban.ts` on the JSON snapshot, then persist.

## Seed data

When a user has no board (first login after DB init):

1. Insert `boards` row for `user_id`
2. Insert five `columns` from template below (ids and titles from `initialData` in `kanban.ts`)
3. Insert all `cards` with `column_id` and `position` derived from each column’s `cardIds` order

### Column template (fixed)

| position | id | default title |
|----------|-----|----------------|
| 0 | `col-backlog` | Backlog |
| 1 | `col-discovery` | Discovery |
| 2 | `col-progress` | In Progress |
| 3 | `col-review` | Review |
| 4 | `col-done` | Done |

### Cards

Copy titles, details, column placement, and order from `initialData` in `frontend/src/lib/kanban.ts` (eight demo cards). Seed uses the same string ids (`card-1` … `card-8`) so E2E tests and demos stay consistent.

## Files

| File | Purpose |
|------|---------|
| `docs/schema/kanban.schema.json` | JSON Schema for API/UI `BoardData` |
| `docs/schema/database.schema.json` | JSON description of SQLite tables |
| `docs/DATABASE.md` | This document |

## Out of scope (MVP)

- Multiple boards per user
- Adding or removing columns
- Card labels, due dates, assignees
- Migrations framework (Part 6: create tables if missing; schema changes later can add Alembic or versioned SQL)
- Storing chat history (Part 9+; optional `chat_messages` table later)

## Approval

Part 6 (backend persistence) starts after this schema is approved. See `docs/PLAN.md` Part 5 approval log.
