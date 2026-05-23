import logging
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.auth import SESSION_USER_KEY, authenticate, create_user, get_session_user
from app.routes.board import get_db
from app.schemas import RegisterRequest

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginBody(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    username: str


@router.post("/login", response_model=UserResponse)
def login(
    request: Request,
    body: LoginBody,
    conn: sqlite3.Connection = Depends(get_db),
) -> UserResponse:
    if not authenticate(conn, body.username, body.password):
        logger.warning("Failed login attempt for username: %s", body.username)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    request.session[SESSION_USER_KEY] = body.username
    logger.info("User logged in: %s", body.username)
    return UserResponse(username=body.username)


@router.post("/register", response_model=UserResponse, status_code=201)
def register(
    request: Request,
    body: RegisterRequest,
    conn: sqlite3.Connection = Depends(get_db),
) -> UserResponse:
    try:
        create_user(conn, body.username, body.password)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    request.session[SESSION_USER_KEY] = body.username
    logger.info("New user registered: %s", body.username)
    return UserResponse(username=body.username)


@router.post("/logout")
def logout(request: Request) -> dict[str, str]:
    username = get_session_user(request)
    request.session.clear()
    if username:
        logger.info("User logged out: %s", username)
    return {"status": "ok"}


@router.get("/me", response_model=UserResponse)
def me(request: Request) -> UserResponse:
    user = get_session_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return UserResponse(username=user)
