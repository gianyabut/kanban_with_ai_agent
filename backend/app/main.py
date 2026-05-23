import logging
import logging.config
import os
from contextlib import asynccontextmanager
from pathlib import Path

from app import config as _config  # noqa: F401 — load project .env before other imports

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from app.auth import SESSION_SECRET, check_production_config
from app.config import is_production
from app.db import init_db
from app.routes import activity, admin, ai, auth, board, comments, users

logging.config.dictConfig({
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "default": {
            "format": "%(asctime)s %(levelname)s %(name)s: %(message)s",
            "datefmt": "%Y-%m-%dT%H:%M:%S",
        }
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "default",
        }
    },
    "root": {
        "level": os.environ.get("LOG_LEVEL", "INFO"),
        "handlers": ["console"],
    },
})

logger = logging.getLogger(__name__)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    check_production_config()
    init_db()
    logger.info("Application started (production=%s)", is_production())
    yield
    logger.info("Application shutting down")


app = FastAPI(title="Project Management", lifespan=lifespan)

app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    same_site="lax",
    https_only=is_production(),
)

_allowed_origins = [
    o.strip()
    for o in os.environ.get("ALLOWED_ORIGINS", "").split(",")
    if o.strip()
]
if _allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
        allow_headers=["Content-Type"],
    )

api = APIRouter(prefix="/api")


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


api.include_router(auth.router)
api.include_router(board.router)
api.include_router(activity.router)
api.include_router(comments.router)
api.include_router(ai.router)
api.include_router(users.router)
api.include_router(admin.router)
app.include_router(api)

if (STATIC_DIR / "index.html").is_file():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
