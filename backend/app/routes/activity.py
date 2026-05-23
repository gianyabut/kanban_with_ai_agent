import sqlite3

from fastapi import APIRouter, Depends

from app.auth import CurrentUser
from app.board_store import get_board_activity
from app.routes.board import get_db
from app.schemas import ActivityEntry

router = APIRouter(prefix="/boards", tags=["activity"])


@router.get("/{board_id}/activity", response_model=list[ActivityEntry])
def get_activity(
    board_id: int,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> list[ActivityEntry]:
    return get_board_activity(conn, board_id, user)
