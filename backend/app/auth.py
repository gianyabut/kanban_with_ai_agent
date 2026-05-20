import os
from typing import Annotated

from fastapi import Depends, HTTPException, Request

MVP_USERNAME = "user"
MVP_PASSWORD = "password"
SESSION_USER_KEY = "user"
SESSION_SECRET = os.environ.get("SESSION_SECRET", "dev-session-secret-change-in-production")


def authenticate(username: str, password: str) -> bool:
    return username == MVP_USERNAME and password == MVP_PASSWORD


def get_session_user(request: Request) -> str | None:
    return request.session.get(SESSION_USER_KEY)


def require_user(request: Request) -> str:
    user = get_session_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


CurrentUser = Annotated[str, Depends(require_user)]
