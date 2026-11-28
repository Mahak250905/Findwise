"""Optional semantic search: sentence embeddings from a local ONNX model.

Findwise works without this (keyword search only). To turn it on, run
    python -m backend.app.scripts.download_model
which saves BAAI/bge-small-en-v1.5 (about 130 MB) into backend/models/.
"""

import logging
import os
import threading
from functools import lru_cache
from pathlib import Path

import numpy as np

from backend.app.core.config import BACKEND_DIR

log = logging.getLogger("findwise.embeddings")

MODEL_NAME = "bge-small-en-v1.5"
# bge models expect this prefix on queries (not on passages).
QUERY_PREFIX = "Represent this sentence for searching relevant passages: "
MAX_TOKENS = 256


def model_dir() -> Path:
    return Path(os.environ.get("FINDWISE_MODEL_DIR", BACKEND_DIR / "models" / MODEL_NAME))


class Embedder:
    def __init__(self, directory: Path):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        self.tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=MAX_TOKENS)
        self.tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
        options = ort.SessionOptions()
        options.intra_op_num_threads = max(1, (os.cpu_count() or 2) // 2)
        self.session = ort.InferenceSession(str(directory / "model.onnx"), options, providers=["CPUExecutionProvider"])
        self.input_names = {i.name for i in self.session.get_inputs()}
        self.lock = threading.Lock()

    def embed(self, texts: list[str], batch_size: int = 32) -> np.ndarray:
        """Returns one L2-normalised float32 vector per text."""
        out: list[np.ndarray] = []
        for start in range(0, len(texts), batch_size):
            batch = self.tokenizer.encode_batch(texts[start : start + batch_size])
            ids = np.array([e.ids for e in batch], dtype=np.int64)
            mask = np.array([e.attention_mask for e in batch], dtype=np.int64)
            feeds = {"input_ids": ids, "attention_mask": mask}
            if "token_type_ids" in self.input_names:
                feeds["token_type_ids"] = np.zeros_like(ids)
            with self.lock:
                hidden = self.session.run(None, feeds)[0]  # (batch, tokens, dim)
            vectors = hidden[:, 0, :]  # bge uses the [CLS] token
            vectors = vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-12)
            out.append(vectors.astype(np.float32))
        return np.vstack(out) if out else np.zeros((0, 0), dtype=np.float32)

    def embed_query(self, query: str) -> np.ndarray:
        return self.embed([QUERY_PREFIX + query])[0]


@lru_cache(maxsize=1)
def _load(directory: str) -> Embedder | None:
    path = Path(directory)
    if not (path / "model.onnx").exists() or not (path / "tokenizer.json").exists():
        log.info("Semantic search is off: no model in %s", path)
        return None
    try:
        embedder = Embedder(path)
    except Exception:  # missing packages, corrupt file: fall back to keyword search
        log.exception("Couldn't load the embedding model; using keyword search only")
        return None
    log.info("Semantic search is on (%s)", path.name)
    return embedder


def get_embedder() -> Embedder | None:
    """The shared embedder, or None when semantic search isn't set up."""
    if os.environ.get("FINDWISE_SEMANTIC", "on").lower() in {"0", "off", "false"}:
        return None
    return _load(str(model_dir()))


def to_blob(vector: np.ndarray) -> bytes:
    return np.asarray(vector, dtype=np.float32).tobytes()


def from_blob(blob: bytes) -> np.ndarray:
    return np.frombuffer(blob, dtype=np.float32)
