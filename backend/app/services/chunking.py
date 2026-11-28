"""Splits page text into passages small enough to cite and to embed."""

import re

TARGET_WORDS = 110
MAX_WORDS = 200


def clean(text: str) -> str:
    """Joins hyphenated line breaks and single line breaks the way a reader would."""
    text = text.replace("\r", "")
    text = re.sub(r"-\n(?=[a-z])", "", text)
    paragraphs = [re.sub(r"\s*\n\s*", " ", p).strip() for p in re.split(r"\n\s*\n", text)]
    return "\n\n".join(p for p in paragraphs if p)


def _sentences(paragraph: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])", paragraph)
    return [p.strip() for p in parts if p.strip()]


def chunk_page(text: str) -> list[str]:
    """Groups paragraphs (or sentences, for PDFs without blank lines) into ~110-word passages."""
    chunks: list[str] = []
    current: list[str] = []
    count = 0

    def flush() -> None:
        nonlocal current, count
        if current:
            chunks.append(" ".join(current).strip())
        current, count = [], 0

    for paragraph in clean(text).split("\n\n"):
        if not paragraph:
            continue
        words = len(paragraph.split())
        pieces = [paragraph] if words <= MAX_WORDS else _sentences(paragraph)
        for piece in pieces:
            n = len(piece.split())
            if count and count + n > MAX_WORDS:
                flush()
            current.append(piece)
            count += n
            if count >= TARGET_WORDS:
                flush()
        # Paragraph boundaries are natural places to end a passage.
        if count >= TARGET_WORDS * 0.6:
            flush()
    flush()
    return [c for c in chunks if c]
