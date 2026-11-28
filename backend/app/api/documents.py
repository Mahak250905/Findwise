"""Upload PDFs and manage the signed-in user's documents."""

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile

from backend.app.api.deps import current_user
from backend.app.core.config import MAX_FILE_SIZE
from backend.app.core.db import connect
from backend.app.services.document_service import extract_text_from_pdf
from backend.app.services.indexing import index_document
from backend.app.services.samples import add_samples, remove_samples

router = APIRouter(prefix="/documents", tags=["documents"])

FIELDS = "id, filename, page_count, word_count, size_bytes, text, created_at, sample"


def _public(row) -> dict:
    d = dict(row)
    d["sample"] = bool(d.get("sample"))
    return d


@router.post("/upload")
async def upload_document(file: UploadFile = File(...), user: dict = Depends(current_user)) -> dict:
    """Upload a PDF, extract its text, and save it to the user's library."""

    filename = file.filename or ""
    if not filename.lower().endswith(".pdf") or file.content_type != "application/pdf":
        raise HTTPException(
            status_code=415,
            detail="Only PDF files are supported.",
        )

    file_bytes = await file.read(MAX_FILE_SIZE + 1)

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File exceeds the 10 MB size limit.",
        )

    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    try:
        result = extract_text_from_pdf(file_bytes)
    except Exception:
        raise HTTPException(
            status_code=422,
            detail="The uploaded file is not a readable PDF.",
        ) from None

    page_texts = [page["text"] for page in result["pages"]]
    text = "\n".join(page_texts)

    with connect() as conn:
        cur = conn.execute(
            """INSERT INTO documents (user_id, filename, page_count, word_count, size_bytes, text)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (user["id"], filename, result["page_count"], result["total_words"], len(file_bytes), text),
        )
        index_document(conn, cur.lastrowid, user["id"], page_texts)
        row = conn.execute(f"SELECT {FIELDS} FROM documents WHERE id = ?", (cur.lastrowid,)).fetchone()

    return _public(row)


@router.get("")
def list_documents(user: dict = Depends(current_user)) -> list[dict]:
    with connect() as conn:
        rows = conn.execute(
            f"SELECT {FIELDS} FROM documents WHERE user_id = ? ORDER BY created_at DESC, id DESC",
            (user["id"],),
        ).fetchall()
    return [_public(r) for r in rows]


@router.post("/samples")
def restore_samples(user: dict = Depends(current_user)) -> dict:
    """Adds the sample documents back to the library."""
    with connect() as conn:
        return {"added": add_samples(conn, user["id"])}


@router.delete("/samples")
def delete_samples(user: dict = Depends(current_user)) -> dict:
    with connect() as conn:
        return {"removed": remove_samples(conn, user["id"])}


@router.get("/{document_id}")
def get_document(document_id: int, user: dict = Depends(current_user)) -> dict:
    with connect() as conn:
        row = conn.execute(
            f"SELECT {FIELDS} FROM documents WHERE id = ? AND user_id = ?", (document_id, user["id"])
        ).fetchone()
        pages = conn.execute(
            "SELECT page_number, text FROM pages WHERE document_id = ? ORDER BY page_number", (document_id,)
        ).fetchall() if row else []
    if row is None:
        raise HTTPException(status_code=404, detail="That document isn't in your library.")
    return {**_public(row), "pages": [{"number": p["page_number"], "text": p["text"]} for p in pages]}


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: int, user: dict = Depends(current_user)) -> Response:
    with connect() as conn:
        cur = conn.execute("DELETE FROM documents WHERE id = ? AND user_id = ?", (document_id, user["id"]))
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="That document isn't in your library.")
    return Response(status_code=204)
