import sqlite3

from fastapi import HTTPException

from app.schemas import BoardData
from app.seed_data import SEED_CARDS, SEED_COLUMN_CARD_IDS, SEED_COLUMNS


def get_user_id(conn: sqlite3.Connection, username: str) -> int:
    row = conn.execute(
        "SELECT id FROM users WHERE username = ?", (username,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return int(row["id"])


def get_board_id(conn: sqlite3.Connection, user_id: int) -> int | None:
    row = conn.execute(
        "SELECT id FROM boards WHERE user_id = ?", (user_id,)
    ).fetchone()
    return int(row["id"]) if row else None


def _insert_seed_board(conn: sqlite3.Connection, user_id: int) -> int:
    cursor = conn.execute(
        "INSERT INTO boards (user_id) VALUES (?)",
        (user_id,),
    )
    board_id = int(cursor.lastrowid)

    for column in SEED_COLUMNS:
        conn.execute(
            """
            INSERT INTO columns (id, board_id, title, position)
            VALUES (?, ?, ?, ?)
            """,
            (column["id"], board_id, column["title"], column["position"]),
        )

    for column_id, card_ids in SEED_COLUMN_CARD_IDS.items():
        for position, card_id in enumerate(card_ids):
            card = SEED_CARDS[card_id]
            conn.execute(
                """
                INSERT INTO cards (id, board_id, column_id, title, details, position)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    card_id,
                    board_id,
                    column_id,
                    card["title"],
                    card["details"],
                    position,
                ),
            )

    conn.commit()
    return board_id


def ensure_board(conn: sqlite3.Connection, username: str) -> int:
    user_id = get_user_id(conn, username)
    board_id = get_board_id(conn, user_id)
    if board_id is not None:
        return board_id
    return _insert_seed_board(conn, user_id)


def load_board(conn: sqlite3.Connection, username: str) -> BoardData:
    board_id = ensure_board(conn, username)

    column_rows = conn.execute(
        """
        SELECT id, title, position FROM columns
        WHERE board_id = ?
        ORDER BY position
        """,
        (board_id,),
    ).fetchall()

    card_rows = conn.execute(
        """
        SELECT id, column_id, title, details, position FROM cards
        WHERE board_id = ?
        ORDER BY column_id, position
        """,
        (board_id,),
    ).fetchall()

    cards_by_column: dict[str, list[str]] = {
        row["id"]: [] for row in column_rows
    }
    cards_map: dict[str, dict[str, str]] = {}

    for row in card_rows:
        card_id = row["id"]
        cards_by_column[row["column_id"]].append(card_id)
        cards_map[card_id] = {
            "id": card_id,
            "title": row["title"],
            "details": row["details"],
        }

    columns = [
        {
            "id": row["id"],
            "title": row["title"],
            "cardIds": cards_by_column[row["id"]],
        }
        for row in column_rows
    ]

    return BoardData(columns=columns, cards=cards_map)


def validate_board_payload(data: BoardData) -> None:
    if len(data.columns) != 5:
        raise ValueError("Board must have five columns")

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


def _validate_board_payload(data: BoardData) -> None:
    try:
        validate_board_payload(data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


def save_board(conn: sqlite3.Connection, username: str, data: BoardData) -> BoardData:
    _validate_board_payload(data)
    board_id = ensure_board(conn, username)

    conn.execute("DELETE FROM cards WHERE board_id = ?", (board_id,))

    for column in data.columns:
        conn.execute(
            """
            UPDATE columns SET title = ?
            WHERE id = ? AND board_id = ?
            """,
            (column.title, column.id, board_id),
        )
        for position, card_id in enumerate(column.cardIds):
            card = data.cards[card_id]
            conn.execute(
                """
                INSERT INTO cards (id, board_id, column_id, title, details, position)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    card.id,
                    board_id,
                    column.id,
                    card.title,
                    card.details,
                    position,
                ),
            )

    conn.commit()
    return load_board(conn, username)
