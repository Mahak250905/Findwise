
import pymupdf


def extract_text_from_pdf(file_bytes: bytes) -> dict:
    """Extract text and basic statistics from a PDF."""

    with pymupdf.open(stream=file_bytes, filetype="pdf") as document:
        pages = []
        total_words = 0

        for page_number, page in enumerate(document, start=1):
            text = page.get_text("text")
            pages.append({
                "page_number": page_number,
                "text": text,
            })
            total_words += len(text.split())

        return {
            "page_count": len(document),
            "total_words": total_words,
            "pages": pages,
        }
