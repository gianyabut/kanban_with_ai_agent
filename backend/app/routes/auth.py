from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.auth import SESSION_USER_KEY, authenticate, get_session_user

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginBody(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    username: str


@router.post("/login", response_model=UserResponse)
def login(request: Request, body: LoginBody) -> UserResponse:
    if not authenticate(body.username, body.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    request.session[SESSION_USER_KEY] = body.username
    return UserResponse(username=body.username)


@router.post("/logout")
def logout(request: Request) -> dict[str, str]:
    request.session.clear()
    return {"status": "ok"}


@router.get("/me", response_model=UserResponse)
def me(request: Request) -> UserResponse:
    user = get_session_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return UserResponse(username=user)
