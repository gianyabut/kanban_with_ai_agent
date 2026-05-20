import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.ai_chat import AiChatError, ChatMessage, run_chat
from app.auth import CurrentUser
from app.board_store import load_board, save_board
from app.routes.board import get_db
from app.openrouter import OpenRouterError, ping
from app.schemas import BoardData

router = APIRouter(prefix="/ai", tags=["ai"])


class PingResponse(BaseModel):
    answer: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list)


class ChatResponse(BaseModel):
    message: str
    board: BoardData | None = None


@router.post("/ping", response_model=PingResponse)
def ai_ping(_user: CurrentUser) -> PingResponse:
    try:
        return PingResponse(answer=ping())
    except OpenRouterError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@router.post("/chat", response_model=ChatResponse)
def ai_chat(
    body: ChatRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> ChatResponse:
    board = load_board(conn, user)
    try:
        result = run_chat(
            board=board,
            message=body.message,
            history=body.history,
        )
    except AiChatError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    updated_board: BoardData | None = None
    if result.board is not None:
        updated_board = save_board(conn, user, result.board)

    return ChatResponse(message=result.message, board=updated_board)
