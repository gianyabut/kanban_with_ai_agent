import logging
import os
import sqlite3
from typing import Annotated

from fastapi import Depends, HTTPException, Request

from app.crypto import hash_password, verify_password

logger = logging.getLogger(__name__)

MVP_USERNAME = os.environ.get("MVP_USERNAME", "user")
MVP_PASSWORD = os.environ.get("MVP_PASSWORD", "password")

SESSION_USER_KEY = "user"
SESSION_SECRET = os.environ.get("SESSION_SECRET", "dev-session-secret-change-in-production")

_DEFAULT_SESSION_SECRET = "dev-session-secret-change-in-production"


def check_production_config() -> None:
    from app.config import is_production
    if not is_production():
        return
    if SESSION_SECRET == _DEFAULT_SESSION_SECRET:
        raise RuntimeError(
            "SESSION_SECRET must be set to a strong random value in production. "
            "Generate one with: python -c \"import secrets; print(secrets.token_hex(32))\""
        )


def authenticate(conn: sqlite3.Connection, username: str, password: str) -> bool:
    row = conn.execute(
        "SELECT password_hash FROM users WHERE username = ?", (username,)
    ).fetchone()
    if row is None:
        return False
    return verify_password(password, row["password_hash"])


def create_user(
    conn: sqlite3.Connection,
    username: str,
    password: str,
    is_admin: bool = False,
) -> int:
    """Create a new user. Returns the new user id. Raises ValueError if username taken."""
    existing = conn.execute(
        "SELECT id FROM users WHERE username = ?", (username,)
    ).fetchone()
    if existing is not None:
        raise ValueError(f"Username '{username}' is already taken")
    hashed = hash_password(password)
    cursor = conn.execute(
        "INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?)",
        (username, hashed, 1 if is_admin else 0),
    )
    conn.commit()
    return int(cursor.lastrowid)


def get_session_user(request: Request) -> str | None:
    return request.session.get(SESSION_USER_KEY)


def require_user(request: Request) -> str:
    user = get_session_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


CurrentUser = Annotated[str, Depends(require_user)]
