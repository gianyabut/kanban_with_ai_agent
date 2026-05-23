import sqlite3

from fastapi import APIRouter, Depends, HTTPException

from app.auth import CurrentUser
from app.board_store import list_boards
from app.routes.board import get_db
from app.schemas import Comment, CreateCommentRequest

router = APIRouter(prefix="/boards", tags=["comments"])


def _verify_board_access(conn: sqlite3.Connection, user: str, board_id: int) -> None:
    boards = list_boards(conn, user)
    if not any(b.id == board_id for b in boards):
        raise HTTPException(status_code=404, detail="Board not found")


@router.get("/{board_id}/cards/{card_id}/comments", response_model=list[Comment])
def get_comments(
    board_id: int,
    card_id: str,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> list[Comment]:
    _verify_board_access(conn, user, board_id)
    rows = conn.execute(
        "SELECT id, card_id, board_id, username, content, created_at "
        "FROM comments WHERE board_id = ? AND card_id = ? ORDER BY created_at",
        (board_id, card_id),
    ).fetchall()
    return [Comment(**dict(row)) for row in rows]


@router.post("/{board_id}/cards/{card_id}/comments", response_model=Comment, status_code=201)
def add_comment(
    board_id: int,
    card_id: str,
    payload: CreateCommentRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> Comment:
    _verify_board_access(conn, user, board_id)
    cursor = conn.execute(
        "INSERT INTO comments (card_id, board_id, username, content) VALUES (?, ?, ?, ?)",
        (card_id, board_id, user, payload.content),
    )
    conn.commit()
    row = conn.execute(
        "SELECT id, card_id, board_id, username, content, created_at FROM comments WHERE id = ?",
        (cursor.lastrowid,),
    ).fetchone()
    return Comment(**dict(row))


@router.delete("/{board_id}/cards/{card_id}/comments/{comment_id}", status_code=204)
def delete_comment(
    board_id: int,
    card_id: str,
    comment_id: int,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    _verify_board_access(conn, user, board_id)
    row = conn.execute(
        "SELECT username FROM comments WHERE id = ? AND board_id = ? AND card_id = ?",
        (comment_id, board_id, card_id),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Comment not found")
    # Check admin status to allow admin to delete any comment
    user_row = conn.execute(
        "SELECT is_admin FROM users WHERE username = ?", (user,)
    ).fetchone()
    is_admin = bool(user_row["is_admin"]) if user_row else False
    if row["username"] != user and not is_admin:
        raise HTTPException(status_code=403, detail="Cannot delete another user's comment")
    conn.execute("DELETE FROM comments WHERE id = ?", (comment_id,))
    conn.commit()
