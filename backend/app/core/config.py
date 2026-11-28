"""Runtime settings, read from environment variables with safe local defaults."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]

SESSION_COOKIE = "findwise_session"
SESSION_DAYS = 30
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def db_path() -> Path:
    """Where the SQLite database lives. Read on every call so tests can override it."""
    return Path(os.environ.get("FINDWISE_DB", BACKEND_DIR / "findwise.db"))


def cookie_secure() -> bool:
    """Send the session cookie only over HTTPS. Turn on in production."""
    return os.environ.get("FINDWISE_COOKIE_SECURE", "false").lower() in {"1", "true", "yes"}
