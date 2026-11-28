"""Turns a document's pages into searchable passages (and embeddings, when available)."""

import sqlite3

from backend.app.services.chunking import chunk_page
from backend.app.services.embeddings import from_blob, get_embedder, to_blob  # noqa: F401


def index_document(conn: sqlite3.Connection, document_id: int, user_id: int, pages: list[str]) -> int:
    """Stores pages and passages for a document. Returns the number of passages."""
    conn.executemany(
        "INSERT OR REPLACE INTO pages (document_id, page_number, text) VALUES (?, ?, ?)",
        [(document_id, n, text) for n, text in enumerate(pages, start=1)],
    )
    rows: list[tuple[int, int, int, int, str]] = []
    position = 0
    for page_number, text in enumerate(pages, start=1):
        for passage in chunk_page(text):
            rows.append((document_id, user_id, page_number, position, passage))
            position += 1
    conn.executemany(
        "INSERT INTO chunks (document_id, user_id, page_number, position, text) VALUES (?, ?, ?, ?, ?)",
        rows,
    )
    embed_missing(conn, user_id)
    return len(rows)


def embed_missing(conn: sqlite3.Connection, user_id: int, limit: int = 2000) -> int:
    """Embeds passages that don't have a vector yet (e.g. added before the model was installed)."""
    embedder = get_embedder()
    if embedder is None:
        return 0
    missing = conn.execute(
        "SELECT id, text FROM chunks WHERE user_id = ? AND embedding IS NULL LIMIT ?", (user_id, limit)
    ).fetchall()
    if not missing:
        return 0
    vectors = embedder.embed([row[1] for row in missing])
    conn.executemany(
        "UPDATE chunks SET embedding = ? WHERE id = ?",
        [(to_blob(v), row[0]) for v, row in zip(vectors, missing, strict=True)],
    )
    return len(missing)
