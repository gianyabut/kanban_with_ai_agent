import os
from pathlib import Path

from dotenv import load_dotenv

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
_ENV_FILE = _REPO_ROOT / ".env"
if _ENV_FILE.is_file():
    load_dotenv(_ENV_FILE)


def get_database_path() -> str:
    return os.environ.get("DATABASE_PATH", "pm.db")


def get_openrouter_api_key() -> str | None:
    value = os.environ.get("OPENROUTER_API_KEY", "").strip()
    return value or None


def is_production() -> bool:
    return os.environ.get("ENVIRONMENT", "development").lower() == "production"
