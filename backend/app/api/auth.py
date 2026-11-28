"""Sign up, sign in, sign out and the current account."""

import re
import sqlite3
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, Field, field_validator

from backend.app.api.deps import current_user
from backend.app.core.config import SESSION_COOKIE, SESSION_DAYS, cookie_secure
from backend.app.core.db import connect
from backend.app.services.samples import add_samples, seeding_enabled
from backend.app.core.security import DUMMY_HASH, hash_password, hash_token, new_session_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class SignupIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Enter your name.")
        return v

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Enter a valid email address.")
        return v


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)


def _start_session(response: Response, user_id: int) -> None:
    token = new_session_token()
    expires = datetime.now(UTC) + timedelta(days=SESSION_DAYS)
    with connect() as conn:
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (hash_token(token), user_id, expires.isoformat()),
        )
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_DAYS * 24 * 3600,
        httponly=True,
        samesite="lax",
        secure=cookie_secure(),
        path="/",
    )


def _public(row: sqlite3.Row | dict) -> dict:
    return {"id": row["id"], "email": row["email"], "name": row["name"], "created_at": row["created_at"]}


@router.post("/signup", status_code=201)
def signup(body: SignupIn, response: Response) -> dict:
    try:
        with connect() as conn:
            cur = conn.execute(
                "INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)",
                (body.email, body.name, hash_password(body.password)),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
            if seeding_enabled():
                add_samples(conn, row["id"])
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Sign in instead.") from None
    _start_session(response, row["id"])
    return _public(row)


@router.post("/login")
def login(body: LoginIn, response: Response) -> dict:
    with connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (body.email.strip().lower(),)).fetchone()
    if not verify_password(body.password, row["password_hash"] if row else DUMMY_HASH) or row is None:
        raise HTTPException(status_code=401, detail="That email and password don't match an account.")
    _start_session(response, row["id"])
    return _public(row)


@router.post("/logout", status_code=204)
def logout(response: Response, findwise_session: str | None = Cookie(default=None, alias=SESSION_COOKIE)) -> Response:
    if findwise_session:
        with connect() as conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(findwise_session),))
    response.delete_cookie(SESSION_COOKIE, path="/")
    response.status_code = 204
    return response


@router.get("/me")
def me(user: dict = Depends(current_user)) -> dict:
    return _public(user)


@router.patch("/me")
def update_me(body: ProfileIn, user: dict = Depends(current_user)) -> dict:
    name = " ".join(body.name.split())
    if not name:
        raise HTTPException(status_code=422, detail="Enter your name.")
    with connect() as conn:
        conn.execute("UPDATE users SET name = ? WHERE id = ?", (name, user["id"]))
    return _public({**user, "name": name})
