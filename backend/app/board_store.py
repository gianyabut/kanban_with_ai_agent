import json
import logging
import sqlite3

from fastapi import HTTPException

from app.schemas import (
    MAX_BOARDS_PER_USER,
    MAX_CARDS,
    MAX_COLUMNS,
    MIN_COLUMNS,
    PRIORITY_VALUES,
    ActivityEntry,
    BoardData,
    BoardMember,
    BoardMeta,
)
from app.seed_data import SEED_CARDS, SEED_COLUMN_CARD_IDS, SEED_COLUMNS

logger = logging.getLogger(__name__)


def _log_activity(
    conn: sqlite3.Connection,
    board_id: int,
    username: str,
    action: str,
    target_type: str | None = None,
    target_id: str | None = None,
    target_name: str | None = None,
    extra: dict | None = None,
) -> None:
    conn.execute(
        """
        INSERT INTO activity_log (board_id, username, action, target_type, target_id, target_name, extra)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (board_id, username, action, target_type, target_id, target_name,
         json.dumps(extra) if extra else None),
    )


def get_board_activity(
    conn: sqlite3.Connection, board_id: int, username: str, limit: int = 50
) -> list[ActivityEntry]:
    _require_board_access(conn, board_id, username)
    rows = conn.execute(
        """
        SELECT id, username, action, target_type, target_id, target_name, extra, created_at
        FROM activity_log
        WHERE board_id = ?
        ORDER BY created_at DESC, id DESC
        LIMIT ?
        """,
        (board_id, limit),
    ).fetchall()
    return [
        ActivityEntry(
            id=row["id"],
            board_id=board_id,
            username=row["username"],
            action=row["action"],
            target_type=row["target_type"],
            target_id=row["target_id"],
            target_name=row["target_name"],
            extra=json.loads(row["extra"]) if row["extra"] else None,
            created_at=row["created_at"],
        )
        for row in rows
    ]


def get_user_id(conn: sqlite3.Connection, username: str) -> int:
    row = conn.execute(
        "SELECT id FROM users WHERE username = ?", (username,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return int(row["id"])


def _require_board_owner(conn: sqlite3.Connection, board_id: int, username: str) -> None:
    """Raise 404 if the board doesn't exist or doesn't belong to username."""
    user_id = get_user_id(conn, username)
    row = conn.execute(
        "SELECT id FROM boards WHERE id = ? AND user_id = ?", (board_id, user_id)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Board not found")


def _require_board_access(conn: sqlite3.Connection, board_id: int, username: str) -> None:
    """Raise 404 if user has no access (not owner, not member)."""
    user_id = get_user_id(conn, username)
    is_owner = conn.execute(
        "SELECT 1 FROM boards WHERE id = ? AND user_id = ?", (board_id, user_id)
    ).fetchone()
    if is_owner:
        return
    is_member = conn.execute(
        "SELECT 1 FROM board_members WHERE board_id = ? AND user_id = ?", (board_id, user_id)
    ).fetchone()
    if not is_member:
        raise HTTPException(status_code=404, detail="Board not found")


def list_boards(conn: sqlite3.Connection, username: str) -> list[BoardMeta]:
    user_id = get_user_id(conn, username)
    own_rows = conn.execute(
        "SELECT id, name, created_at, 'owner' AS role FROM boards WHERE user_id = ? ORDER BY id",
        (user_id,),
    ).fetchall()
    shared_rows = conn.execute(
        """
        SELECT b.id, b.name, b.created_at, bm.role
        FROM boards b
        JOIN board_members bm ON bm.board_id = b.id
        WHERE bm.user_id = ?
        ORDER BY b.id
        """,
        (user_id,),
    ).fetchall()
    result: list[BoardMeta] = []
    for row in list(own_rows) + list(shared_rows):
        count = conn.execute(
            "SELECT COUNT(*) FROM cards WHERE board_id = ?", (row["id"],)
        ).fetchone()[0]
        result.append(BoardMeta(
            id=row["id"],
            name=row["name"],
            created_at=row["created_at"],
            card_count=count,
            role=row["role"],
        ))
    return result


def list_board_members(
    conn: sqlite3.Connection, board_id: int, username: str
) -> list[BoardMember]:
    _require_board_access(conn, board_id, username)
    owner_row = conn.execute(
        "SELECT u.username FROM boards b JOIN users u ON u.id = b.user_id WHERE b.id = ?",
        (board_id,),
    ).fetchone()
    member_rows = conn.execute(
        """
        SELECT u.username, bm.role
        FROM board_members bm
        JOIN users u ON u.id = bm.user_id
        WHERE bm.board_id = ?
        ORDER BY bm.added_at
        """,
        (board_id,),
    ).fetchall()
    result: list[BoardMember] = []
    if owner_row:
        result.append(BoardMember(username=owner_row["username"], role="owner"))
    for row in member_rows:
        result.append(BoardMember(username=row["username"], role=row["role"]))
    return result


def add_board_member(
    conn: sqlite3.Connection, board_id: int, owner_username: str, member_username: str
) -> None:
    _require_board_owner(conn, board_id, owner_username)
    member_row = conn.execute(
        "SELECT id FROM users WHERE username = ?", (member_username,)
    ).fetchone()
    if member_row is None:
        raise HTTPException(status_code=404, detail="User not found")
    # Prevent adding the board owner as a member
    owner_row = conn.execute(
        "SELECT user_id FROM boards WHERE id = ?", (board_id,)
    ).fetchone()
    if owner_row and owner_row["user_id"] == member_row["id"]:
        raise HTTPException(status_code=400, detail="Cannot add the board owner as a member")
    conn.execute(
        "INSERT OR REPLACE INTO board_members (board_id, user_id, role) VALUES (?, ?, 'editor')",
        (board_id, member_row["id"]),
    )
    _log_activity(conn, board_id, owner_username, "member_added",
                  target_type="member", target_name=member_username)
    conn.commit()


def remove_board_member(
    conn: sqlite3.Connection, board_id: int, requesting_username: str, member_username: str
) -> None:
    boards = list_boards(conn, requesting_username)
    board = next((b for b in boards if b.id == board_id), None)
    if board is None:
        raise HTTPException(status_code=404, detail="Board not found")
    # Only owner can remove others; members can only leave (remove themselves)
    if member_username != requesting_username and board.role != "owner":
        raise HTTPException(status_code=403, detail="Only the board owner can remove other members")
    member_row = conn.execute(
        "SELECT id FROM users WHERE username = ?", (member_username,)
    ).fetchone()
    if member_row is None:
        raise HTTPException(status_code=404, detail="User not found")
    result = conn.execute(
        "DELETE FROM board_members WHERE board_id = ? AND user_id = ?",
        (board_id, member_row["id"]),
    )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Member not found")
    _log_activity(conn, board_id, requesting_username, "member_removed",
                  target_type="member", target_name=member_username)
    conn.commit()


def create_board(conn: sqlite3.Connection, username: str, name: str) -> BoardMeta:
    user_id = get_user_id(conn, username)
    count = conn.execute(
        "SELECT COUNT(*) FROM boards WHERE user_id = ?", (user_id,)
    ).fetchone()[0]
    if count >= MAX_BOARDS_PER_USER:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_BOARDS_PER_USER} boards per user",
        )
    cursor = conn.execute(
        "INSERT INTO boards (user_id, name) VALUES (?, ?)", (user_id, name)
    )
    board_id = int(cursor.lastrowid)
    _seed_columns_and_cards(conn, board_id)
    conn.commit()
    row = conn.execute(
        "SELECT id, name, created_at FROM boards WHERE id = ?", (board_id,)
    ).fetchone()
    card_count = conn.execute(
        "SELECT COUNT(*) FROM cards WHERE board_id = ?", (board_id,)
    ).fetchone()[0]
    return BoardMeta(
        id=row["id"],
        name=row["name"],
        created_at=row["created_at"],
        card_count=card_count,
    )


def delete_board(conn: sqlite3.Connection, username: str, board_id: int) -> None:
    _require_board_owner(conn, board_id, username)
    conn.execute("DELETE FROM boards WHERE id = ?", (board_id,))
    conn.commit()


def rename_board(
    conn: sqlite3.Connection, username: str, board_id: int, name: str
) -> BoardMeta:
    _require_board_owner(conn, board_id, username)
    conn.execute("UPDATE boards SET name = ? WHERE id = ?", (name, board_id))
    _log_activity(conn, board_id, username, "board_renamed", target_name=name)
    conn.commit()
    row = conn.execute(
        "SELECT id, name, created_at FROM boards WHERE id = ?", (board_id,)
    ).fetchone()
    card_count = conn.execute(
        "SELECT COUNT(*) FROM cards WHERE board_id = ?", (board_id,)
    ).fetchone()[0]
    return BoardMeta(
        id=row["id"],
        name=row["name"],
        created_at=row["created_at"],
        card_count=card_count,
    )


def ensure_first_board(conn: sqlite3.Connection, username: str) -> int:
    """Return the user's first board id, creating a seeded board if none exist."""
    user_id = get_user_id(conn, username)
    row = conn.execute(
        "SELECT id FROM boards WHERE user_id = ? ORDER BY id LIMIT 1", (user_id,)
    ).fetchone()
    if row:
        return int(row["id"])
    cursor = conn.execute(
        "INSERT INTO boards (user_id, name) VALUES (?, 'My Board')", (user_id,)
    )
    board_id = int(cursor.lastrowid)
    _seed_columns_and_cards(conn, board_id)
    conn.commit()
    return board_id


def add_column(
    conn: sqlite3.Connection, username: str, board_id: int, title: str
) -> dict:
    _require_board_access(conn, board_id, username)
    max_pos = conn.execute(
        "SELECT COALESCE(MAX(position), -1) FROM columns WHERE board_id = ?", (board_id,)
    ).fetchone()[0]
    col_count = conn.execute(
        "SELECT COUNT(*) FROM columns WHERE board_id = ?", (board_id,)
    ).fetchone()[0]
    if col_count >= MAX_COLUMNS:
        raise HTTPException(status_code=400, detail=f"Maximum {MAX_COLUMNS} columns per board")
    import secrets as _sec
    col_id = f"col-{_sec.token_hex(4)}"
    position = int(max_pos) + 1
    conn.execute(
        "INSERT INTO columns (id, board_id, title, position) VALUES (?, ?, ?, ?)",
        (col_id, board_id, title, position),
    )
    _log_activity(conn, board_id, username, "column_added",
                  target_type="column", target_id=col_id, target_name=title)
    conn.commit()
    return {"id": col_id, "title": title, "cardIds": []}


def delete_column(
    conn: sqlite3.Connection, username: str, board_id: int, column_id: str
) -> None:
    _require_board_access(conn, board_id, username)
    col_count = conn.execute(
        "SELECT COUNT(*) FROM columns WHERE board_id = ?", (board_id,)
    ).fetchone()[0]
    if col_count <= MIN_COLUMNS:
        raise HTTPException(status_code=400, detail="Cannot delete the last column")
    col_row = conn.execute(
        "SELECT title FROM columns WHERE id = ? AND board_id = ?", (column_id, board_id)
    ).fetchone()
    conn.execute(
        "DELETE FROM columns WHERE id = ? AND board_id = ?", (column_id, board_id)
    )
    _log_activity(conn, board_id, username, "column_deleted",
                  target_type="column", target_id=column_id,
                  target_name=col_row["title"] if col_row else None)
    conn.commit()


def rename_column(
    conn: sqlite3.Connection, username: str, board_id: int, column_id: str, title: str
) -> None:
    _require_board_access(conn, board_id, username)
    conn.execute(
        "UPDATE columns SET title = ? WHERE id = ? AND board_id = ?",
        (title, column_id, board_id),
    )
    _log_activity(conn, board_id, username, "column_renamed",
                  target_type="column", target_id=column_id, target_name=title)
    conn.commit()


def _seed_columns_and_cards(conn: sqlite3.Connection, board_id: int) -> None:
    for column in SEED_COLUMNS:
        conn.execute(
            "INSERT OR IGNORE INTO columns (id, board_id, title, position) VALUES (?, ?, ?, ?)",
            (column["id"], board_id, column["title"], column["position"]),
        )
    for column_id, card_ids in SEED_COLUMN_CARD_IDS.items():
        for position, card_id in enumerate(card_ids):
            card = SEED_CARDS[card_id]
            conn.execute(
                "INSERT OR IGNORE INTO cards (id, board_id, column_id, title, details, position)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (card_id, board_id, column_id, card["title"], card["details"], position),
            )


def load_board(conn: sqlite3.Connection, board_id: int) -> BoardData:
    column_rows = conn.execute(
        "SELECT id, title, position FROM columns WHERE board_id = ? ORDER BY position",
        (board_id,),
    ).fetchall()
    card_rows = conn.execute(
        "SELECT id, column_id, title, details, position, priority, due_date, assignee, labels FROM cards"
        " WHERE board_id = ? ORDER BY column_id, position",
        (board_id,),
    ).fetchall()

    cards_by_column: dict[str, list[str]] = {row["id"]: [] for row in column_rows}
    cards_map: dict[str, dict[str, str]] = {}

    for row in card_rows:
        card_id = row["id"]
        cards_by_column[row["column_id"]].append(card_id)
        cards_map[card_id] = {
            "id": card_id,
            "title": row["title"],
            "details": row["details"],
            "priority": row["priority"] or "none",
            "due_date": row["due_date"],
            "assignee": row["assignee"],
            "labels": json.loads(row["labels"] or "[]"),
        }

    columns = [
        {"id": row["id"], "title": row["title"], "cardIds": cards_by_column[row["id"]]}
        for row in column_rows
    ]
    return BoardData(columns=columns, cards=cards_map)


def validate_board_payload(data: BoardData) -> None:
    """Validate board structure. Raises ValueError with a user-safe message on failure."""
    if not (MIN_COLUMNS <= len(data.columns) <= MAX_COLUMNS):
        raise ValueError(f"Board must have between {MIN_COLUMNS} and {MAX_COLUMNS} columns")

    if len(data.cards) > MAX_CARDS:
        raise ValueError(f"Board cannot have more than {MAX_CARDS} cards")

    seen_column_ids: set[str] = set()
    for column in data.columns:
        if column.id in seen_column_ids:
            raise ValueError("Duplicate column id")
        seen_column_ids.add(column.id)

    for column in data.columns:
        for card_id in column.cardIds:
            if card_id not in data.cards:
                raise ValueError(f"Unknown card id in column: {card_id}")

    for card_id in data.cards:
        if card_id != data.cards[card_id].id:
            raise ValueError("Card id mismatch in cards map")

    for card_id, card in data.cards.items():
        if card.priority not in PRIORITY_VALUES:
            raise ValueError(f"Invalid priority value: {card.priority}")


def _validate_board_payload(data: BoardData) -> None:
    try:
        validate_board_payload(data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def _diff_board_activity(
    conn: sqlite3.Connection,
    board_id: int,
    username: str,
    old_board: BoardData,
    new_board: BoardData,
) -> None:
    """Log card add/delete/move events by comparing old vs new board state."""
    old_card_col: dict[str, str] = {
        card_id: col.id
        for col in old_board.columns
        for card_id in col.cardIds
    }
    new_card_col: dict[str, str] = {
        card_id: col.id
        for col in new_board.columns
        for card_id in col.cardIds
    }

    col_title: dict[str, str] = {col.id: col.title for col in new_board.columns}
    old_col_title: dict[str, str] = {col.id: col.title for col in old_board.columns}

    for card_id, col_id in new_card_col.items():
        if card_id not in old_card_col:
            card = new_board.cards.get(card_id)
            _log_activity(
                conn, board_id, username, "card_added",
                target_type="card", target_id=card_id,
                target_name=card.title if card else card_id,
            )

    for card_id, col_id in old_card_col.items():
        if card_id not in new_card_col:
            card = old_board.cards.get(card_id)
            _log_activity(
                conn, board_id, username, "card_deleted",
                target_type="card", target_id=card_id,
                target_name=card.title if card else card_id,
            )

    for card_id in new_card_col:
        if card_id in old_card_col and new_card_col[card_id] != old_card_col[card_id]:
            card = new_board.cards.get(card_id)
            from_col = old_card_col[card_id]
            to_col = new_card_col[card_id]
            _log_activity(
                conn, board_id, username, "card_moved",
                target_type="card", target_id=card_id,
                target_name=card.title if card else card_id,
                extra={
                    "from": old_col_title.get(from_col, from_col),
                    "to": col_title.get(to_col, to_col),
                },
            )


def save_board(
    conn: sqlite3.Connection, username: str, board_id: int, data: BoardData
) -> BoardData:
    _validate_board_payload(data)
    _require_board_access(conn, board_id, username)

    old_board = load_board(conn, board_id)

    try:
        conn.execute("BEGIN")
        conn.execute("DELETE FROM cards WHERE board_id = ?", (board_id,))

        for column in data.columns:
            conn.execute(
                "UPDATE columns SET title = ? WHERE id = ? AND board_id = ?",
                (column.title, column.id, board_id),
            )
            for position, card_id in enumerate(column.cardIds):
                card = data.cards[card_id]
                conn.execute(
                    """
                    INSERT INTO cards (id, board_id, column_id, title, details, position,
                                       priority, due_date, assignee, labels)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (card.id, board_id, column.id, card.title, card.details, position,
                     card.priority, card.due_date, card.assignee, json.dumps(card.labels)),
                )

        _diff_board_activity(conn, board_id, username, old_board, data)
        conn.commit()
    except HTTPException:
        conn.rollback()
        raise
    except Exception:
        conn.rollback()
        logger.exception("Failed to save board %d for user %s", board_id, username)
        raise HTTPException(status_code=500, detail="Failed to save board")

    return load_board(conn, board_id)
