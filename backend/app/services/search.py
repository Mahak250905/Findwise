"""Hybrid passage search: BM25 keyword ranking fused with embedding similarity.

Keyword search (SQLite FTS5) is precise for names, numbers and exact phrases.
Semantic search finds passages that mean the same thing in different words.
The two rankings are combined with Reciprocal Rank Fusion, which needs no
score calibration: each list contributes 1 / (k + rank) for every passage.
"""

import re
import sqlite3
from dataclasses import dataclass

import numpy as np

from backend.app.services.embeddings import from_blob, get_embedder
from backend.app.services.indexing import embed_missing

RRF_K = 60
CANDIDATES = 50
# bge similarities below this are rarely relevant; keeps nonsense queries from returning noise.
MIN_SIMILARITY = 0.5

STOPWORDS = set(
    """a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our
    so than that the their them then there these they this to was we were what when where which who why will with
    you your""".split()
)


@dataclass
class Hit:
    chunk_id: int
    document_id: int
    filename: str
    page_number: int
    text: str
    score: float
    keyword_rank: int | None
    semantic_rank: int | None


def query_terms(query: str) -> list[str]:
    words = re.findall(r"[\w']+", query.lower())
    terms = [w for w in words if w not in STOPWORDS and len(w) > 1]
    return list(dict.fromkeys(terms or words))


def _fts_query(terms: list[str]) -> str:
    # Quote every term so user input can't use FTS5 query syntax.
    return " OR ".join('"' + t.replace('"', "") + '"' for t in terms)


def _keyword(conn: sqlite3.Connection, user_id: int, terms: list[str], document_id: int | None) -> list[int]:
    if not terms:
        return []
    sql = """
        SELECT chunks.id FROM chunks_fts
        JOIN chunks ON chunks.id = chunks_fts.rowid
        WHERE chunks_fts MATCH ? AND chunks.user_id = ?
    """
    params: list = [_fts_query(terms), user_id]
    if document_id is not None:
        sql += " AND chunks.document_id = ?"
        params.append(document_id)
    sql += " ORDER BY bm25(chunks_fts) LIMIT ?"
    params.append(CANDIDATES)
    return [row[0] for row in conn.execute(sql, params)]


def _semantic(conn: sqlite3.Connection, user_id: int, query: str, document_id: int | None) -> list[int]:
    embedder = get_embedder()
    if embedder is None:
        return []
    embed_missing(conn, user_id)
    sql = "SELECT id, embedding FROM chunks WHERE user_id = ? AND embedding IS NOT NULL"
    params: list = [user_id]
    if document_id is not None:
        sql += " AND document_id = ?"
        params.append(document_id)
    rows = conn.execute(sql, params).fetchall()
    if not rows:
        return []
    matrix = np.vstack([from_blob(r[1]) for r in rows])
    scores = matrix @ embedder.embed_query(query)
    order = np.argsort(-scores)[:CANDIDATES]
    return [rows[i][0] for i in order if scores[i] >= MIN_SIMILARITY]


def search(conn: sqlite3.Connection, user_id: int, query: str, limit: int = 20, document_id: int | None = None) -> tuple[list[Hit], str]:
    """Returns the best passages and the mode used ("hybrid" or "keyword")."""
    terms = query_terms(query)
    keyword_ids = _keyword(conn, user_id, terms, document_id)
    semantic_ids = _semantic(conn, user_id, query, document_id)
    mode = "hybrid" if get_embedder() is not None else "keyword"

    fused: dict[int, float] = {}
    for ids in (keyword_ids, semantic_ids):
        for rank, chunk_id in enumerate(ids, start=1):
            fused[chunk_id] = fused.get(chunk_id, 0.0) + 1.0 / (RRF_K + rank)
    best = sorted(fused, key=fused.__getitem__, reverse=True)[:limit]
    if not best:
        return [], mode

    placeholders = ",".join("?" * len(best))
    rows = {
        r["id"]: r
        for r in conn.execute(
            f"""SELECT chunks.id, chunks.document_id, chunks.page_number, chunks.text, documents.filename
                FROM chunks JOIN documents ON documents.id = chunks.document_id
                WHERE chunks.id IN ({placeholders})""",
            best,
        )
    }
    keyword_rank = {cid: i for i, cid in enumerate(keyword_ids, start=1)}
    semantic_rank = {cid: i for i, cid in enumerate(semantic_ids, start=1)}
    hits = [
        Hit(
            chunk_id=cid,
            document_id=rows[cid]["document_id"],
            filename=rows[cid]["filename"],
            page_number=rows[cid]["page_number"],
            text=rows[cid]["text"],
            score=round(fused[cid], 5),
            keyword_rank=keyword_rank.get(cid),
            semantic_rank=semantic_rank.get(cid),
        )
        for cid in best
        if cid in rows
    ]
    return hits, mode
