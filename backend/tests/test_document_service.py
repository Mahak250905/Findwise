
import pymupdf

from backend.app.services.document_service import extract_text_from_pdf


def test_extract_text_from_pdf():
    pdf = pymupdf.open()
    page = pdf.new_page()
    page.insert_text((72, 72), "Findwise searches documents.")
    file_bytes = pdf.tobytes()
    pdf.close()

    result = extract_text_from_pdf(file_bytes)

    assert result["page_count"] == 1
    assert result["total_words"] == 3
    assert result["pages"][0]["page_number"] == 1
    assert "Findwise searches documents." in result["pages"][0]["text"]
