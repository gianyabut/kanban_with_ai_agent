import logging
import sqlite3

from fastapi import APIRouter, Depends, HTTPException

from app.auth import CurrentUser
from app.board_store import (
    add_board_member,
    add_column,
    create_board,
    delete_board,
    delete_column,
    ensure_first_board,
    list_board_members,
    list_boards,
    load_board,
    remove_board_member,
    rename_board,
    rename_column,
    save_board,
)
from app.db import connect
from app.schemas import (
    AddMemberRequest,
    BoardData,
    BoardMember,
    BoardMeta,
    CreateBoardRequest,
    CreateColumnRequest,
    RenameColumnRequest,
    RenameBoardRequest,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/boards", tags=["boards"])


def get_db():
    with connect() as conn:
        yield conn


@router.get("", response_model=list[BoardMeta])
def get_boards(
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> list[BoardMeta]:
    boards = list_boards(conn, user)
    if not boards:
        # Auto-create the first board for a new user.
        ensure_first_board(conn, user)
        boards = list_boards(conn, user)
    return boards


@router.post("", response_model=BoardMeta, status_code=201)
def post_board(
    payload: CreateBoardRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardMeta:
    return create_board(conn, user, payload.name)


@router.get("/{board_id}", response_model=BoardData)
def get_board(
    board_id: int,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardData:
    # Verify ownership then return data.
    boards = list_boards(conn, user)
    if not any(b.id == board_id for b in boards):
        raise HTTPException(status_code=404, detail="Board not found")
    return load_board(conn, board_id)


@router.put("/{board_id}", response_model=BoardData)
def put_board(
    board_id: int,
    payload: BoardData,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardData:
    board = save_board(conn, user, board_id, payload)
    logger.info("Board %d saved for user %s (%d cards)", board_id, user, len(payload.cards))
    return board


@router.delete("/{board_id}", status_code=204)
def del_board(
    board_id: int,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    delete_board(conn, user, board_id)
    logger.info("Board %d deleted by user %s", board_id, user)


@router.patch("/{board_id}/name", response_model=BoardMeta)
def patch_board_name(
    board_id: int,
    payload: RenameBoardRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardMeta:
    return rename_board(conn, user, board_id, payload.name)


@router.post("/{board_id}/columns", response_model=BoardData, status_code=201)
def post_column(
    board_id: int,
    payload: CreateColumnRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardData:
    add_column(conn, user, board_id, payload.title)
    return load_board(conn, board_id)


@router.delete("/{board_id}/columns/{column_id}", response_model=BoardData)
def del_column(
    board_id: int,
    column_id: str,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardData:
    delete_column(conn, user, board_id, column_id)
    return load_board(conn, board_id)


@router.patch("/{board_id}/columns/{column_id}", response_model=BoardData)
def patch_column(
    board_id: int,
    column_id: str,
    payload: RenameColumnRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardData:
    rename_column(conn, user, board_id, column_id, payload.title)
    return load_board(conn, board_id)


@router.get("/{board_id}/members", response_model=list[BoardMember])
def get_members(
    board_id: int,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> list[BoardMember]:
    return list_board_members(conn, board_id, user)


@router.post("/{board_id}/members", response_model=BoardMember, status_code=201)
def post_member(
    board_id: int,
    payload: AddMemberRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> BoardMember:
    add_board_member(conn, board_id, user, payload.username)
    return BoardMember(username=payload.username, role="editor")


@router.delete("/{board_id}/members/{member_username}", status_code=204)
def del_member(
    board_id: int,
    member_username: str,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    remove_board_member(conn, board_id, user, member_username)
