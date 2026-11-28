"""Shared request dependencies."""

from datetime import UTC, datetime

from fastapi import Cookie, HTTPException

from backend.app.core.config import SESSION_COOKIE
from backend.app.core.db import connect
from backend.app.core.security import hash_token


def current_user(findwise_session: str | None = Cookie(default=None, alias=SESSION_COOKIE)) -> dict:
    """Returns the signed-in user, or responds 401."""
    if not findwise_session:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    now = datetime.now(UTC).isoformat()
    with connect() as conn:
        row = conn.execute(
            """
            SELECT users.id, users.email, users.name, users.created_at
            FROM sessions JOIN users ON users.id = sessions.user_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?
            """,
            (hash_token(findwise_session), now),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=401, detail="Your session has ended. Sign in again.")
    return dict(row)
