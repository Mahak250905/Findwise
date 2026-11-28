"""Adds or removes the sample documents for an account."""

import os
import sqlite3
from datetime import UTC, datetime, timedelta

from backend.app.samples import SAMPLES
from backend.app.services.indexing import index_document


def seeding_enabled() -> bool:
    return os.environ.get("FINDWISE_SEED_SAMPLES", "true").lower() not in {"0", "false", "no"}


def add_samples(conn: sqlite3.Connection, user_id: int) -> int:
    """Adds any sample documents the account doesn't already have. Returns how many were added."""
    have = {r[0] for r in conn.execute("SELECT filename FROM documents WHERE user_id = ? AND sample = 1", (user_id,))}
    added = 0
    now = datetime.now(UTC)
    for i, (filename, pages) in enumerate(SAMPLES):
        if filename in have:
            continue
        text = "\n\n".join(pages)
        created = (now - timedelta(days=2 + i * 7)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
        cur = conn.execute(
            """INSERT INTO documents (user_id, filename, page_count, word_count, size_bytes, text, created_at, sample)
               VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
            (user_id, filename, len(pages), len(text.split()), len(text.encode()), text, created),
        )
        index_document(conn, cur.lastrowid, user_id, pages)
        added += 1
    return added


def remove_samples(conn: sqlite3.Connection, user_id: int) -> int:
    return conn.execute("DELETE FROM documents WHERE user_id = ? AND sample = 1", (user_id,)).rowcount
