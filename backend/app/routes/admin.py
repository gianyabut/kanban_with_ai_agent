import logging
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.auth import CurrentUser, SESSION_USER_KEY
from app.routes.board import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin"])


def _require_admin(user: CurrentUser, conn: sqlite3.Connection = Depends(get_db)) -> str:
    row = conn.execute("SELECT is_admin FROM users WHERE username = ?", (user,)).fetchone()
    if row is None or not bool(row["is_admin"]):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


class AdminUser(BaseModel):
    username: str
    is_admin: bool
    created_at: str


class PatchUserRequest(BaseModel):
    is_admin: bool


@router.get("/users", response_model=list[AdminUser])
def list_users(
    _admin: str = Depends(_require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> list[AdminUser]:
    rows = conn.execute(
        "SELECT username, is_admin, created_at FROM users ORDER BY created_at"
    ).fetchall()
    return [
        AdminUser(username=r["username"], is_admin=bool(r["is_admin"]), created_at=r["created_at"])
        for r in rows
    ]


@router.patch("/users/{target_username}", response_model=AdminUser)
def patch_user(
    target_username: str,
    payload: PatchUserRequest,
    request: Request,
    admin: str = Depends(_require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> AdminUser:
    if target_username == admin:
        raise HTTPException(status_code=400, detail="Cannot change your own admin status")
    row = conn.execute("SELECT username, is_admin, created_at FROM users WHERE username = ?", (target_username,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    conn.execute(
        "UPDATE users SET is_admin = ? WHERE username = ?",
        (1 if payload.is_admin else 0, target_username),
    )
    conn.commit()
    logger.info("Admin %s set is_admin=%s for user %s", admin, payload.is_admin, target_username)
    return AdminUser(
        username=row["username"],
        is_admin=payload.is_admin,
        created_at=row["created_at"],
    )


@router.delete("/users/{target_username}", status_code=204)
def delete_user(
    target_username: str,
    request: Request,
    admin: str = Depends(_require_admin),
    conn: sqlite3.Connection = Depends(get_db),
) -> None:
    if target_username == admin:
        raise HTTPException(status_code=400, detail="Cannot delete your own account from admin panel")
    row = conn.execute("SELECT id FROM users WHERE username = ?", (target_username,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    conn.execute("DELETE FROM users WHERE username = ?", (target_username,))
    conn.commit()
    logger.info("Admin %s deleted user %s", admin, target_username)
