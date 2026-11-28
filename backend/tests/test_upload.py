import pymupdf
import pytest
from fastapi.testclient import TestClient

from backend.app.main import MAX_FILE_SIZE, app


def make_pdf(text: str = "Findwise searches documents.") -> bytes:
    pdf = pymupdf.open()
    page = pdf.new_page()
    page.insert_text((72, 72), text)
    data = pdf.tobytes()
    pdf.close()
    return data


@pytest.fixture
def upload(auth_client):
    def _upload(name: str, content: bytes, content_type: str = "application/pdf"):
        return auth_client.post(
            "/documents/upload",
            files={"file": (name, content, content_type)},
        )

    return _upload


def test_upload_pdf_success(upload):
    response = upload("sample.pdf", make_pdf())

    assert response.status_code == 200
    body = response.json()
    assert body["filename"] == "sample.pdf"
    assert body["page_count"] == 1
    assert body["word_count"] == 3
    assert "Findwise searches documents." in body["text"]
    assert isinstance(body["id"], int)


def test_upload_requires_sign_in():
    response = TestClient(app).post(
        "/documents/upload",
        files={"file": ("sample.pdf", make_pdf(), "application/pdf")},
    )

    assert response.status_code == 401


def test_upload_rejects_non_pdf_content_type(upload):
    response = upload("notes.txt", b"hello", "text/plain")

    assert response.status_code == 415


def test_upload_rejects_non_pdf_extension(upload):
    response = upload("notes.txt", make_pdf(), "application/pdf")

    assert response.status_code == 415


def test_upload_rejects_empty_file(upload):
    response = upload("empty.pdf", b"")

    assert response.status_code == 400


def test_upload_rejects_oversized_file(upload):
    response = upload("big.pdf", b"0" * (MAX_FILE_SIZE + 1))

    assert response.status_code == 413


def test_upload_accepts_file_at_size_limit_boundary_as_invalid_pdf(upload):
    response = upload("limit.pdf", b"0" * MAX_FILE_SIZE)

    assert response.status_code == 422


def test_upload_rejects_invalid_pdf(upload):
    response = upload("broken.pdf", b"this is not a pdf")

    assert response.status_code == 422


def test_upload_requires_file(auth_client):
    response = auth_client.post("/documents/upload")

    assert response.status_code == 422
