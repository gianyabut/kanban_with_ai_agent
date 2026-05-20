import sqlite3

from fastapi import APIRouter, Depends

from app.auth import CurrentUser
from app.board_store import load_board, save_board
from app.db import connect
from app.schemas import BoardData

router = APIRouter(prefix="/board", tags=["board"])


def get_db():
    with connect() as conn:
        yield conn


@router.get("", response_model=BoardData)
def get_board(user: CurrentUser, conn: sqlite3.Connection = Depends(get_db)) -> BoardData:
    return load_board(conn, user)


@router.put("", response_model=BoardData)
def put_board(
    payload: BoardData,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardData:
    return save_board(conn, user, payload)
