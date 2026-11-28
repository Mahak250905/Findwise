"""Search passages and ask questions across the signed-in user's library."""

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from backend.app.api.deps import current_user
from backend.app.core.db import connect
from backend.app.services import answer as answer_service
from backend.app.services.embeddings import get_embedder
from backend.app.services.search import Hit, query_terms, search

router = APIRouter(tags=["search"])


def _hit(h: Hit, n: int | None = None) -> dict:
    out = {
        "document_id": h.document_id,
        "filename": h.filename,
        "page": h.page_number,
        "text": h.text,
        "score": h.score,
        "matched_by": [m for m, r in (("keyword", h.keyword_rank), ("meaning", h.semantic_rank)) if r is not None],
    }
    if n is not None:
        out["n"] = n
    return out


@router.get("/capabilities")
def capabilities() -> dict:
    """What this server can do, so the interface can explain itself."""
    return {"semantic_search": get_embedder() is not None, "ai_answers": answer_service.llm_enabled()}


@router.get("/search")
def search_passages(
    q: str = Query(min_length=1, max_length=300),
    limit: int = Query(default=20, ge=1, le=50),
    document_id: int | None = None,
    user: dict = Depends(current_user),
) -> dict:
    with connect() as conn:
        hits, mode = search(conn, user["id"], q, limit=limit, document_id=document_id)
    return {"query": q, "mode": mode, "terms": query_terms(q), "results": [_hit(h) for h in hits]}


class AskIn(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    document_id: int | None = None


@router.post("/ask")
def ask(body: AskIn, user: dict = Depends(current_user)) -> dict:
    with connect() as conn:
        hits, mode = search(conn, user["id"], body.question, limit=answer_service.MAX_SOURCES, document_id=body.document_id)
    sources = [_hit(h, n) for n, h in enumerate(hits, start=1)]
    base = {"question": body.question, "mode": mode, "terms": query_terms(body.question), "sources": sources}

    if not hits:
        return {**base, "answer": None, "cited": [], "status": "no_sources"}
    if not answer_service.llm_enabled():
        return {**base, "answer": None, "cited": [], "status": "ai_off"}
    try:
        text, cited = answer_service.answer(body.question, hits)
    except answer_service.AnswerError as err:
        raise HTTPException(status_code=502, detail=str(err)) from None
    return {**base, "answer": text, "cited": cited, "status": "answered"}
