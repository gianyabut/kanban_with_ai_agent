import logging
import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth import CurrentUser, authenticate
from app.crypto import hash_password
from app.routes.board import get_db
from app.schemas import ChangePasswordRequest

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/users", tags=["users"])


class UserProfile(BaseModel):
    username: str
    is_admin: bool


@router.get("/me", response_model=UserProfile)
def get_profile(
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> UserProfile:
    row = conn.execute(
        "SELECT username, is_admin FROM users WHERE username = ?", (user,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return UserProfile(username=row["username"], is_admin=bool(row["is_admin"]))


@router.post("/me/password", status_code=204)
def change_password(
    payload: ChangePasswordRequest,
    user: CurrentUser,
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    if not authenticate(conn, user, payload.current_password):
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    new_hash = hash_password(payload.new_password)
    conn.execute(
        "UPDATE users SET password_hash = ? WHERE username = ?", (new_hash, user)
    )
    conn.commit()
    logger.info("Password changed for user %s", user)
