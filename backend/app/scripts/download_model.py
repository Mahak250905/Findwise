"""Downloads the embedding model that turns on semantic search.

    python -m backend.app.scripts.download_model

Saves BAAI/bge-small-en-v1.5 (ONNX, about 130 MB, MIT licence) to backend/models/.
Restart the backend afterwards; existing documents are embedded on the next search.
"""

import sys
import urllib.request
from pathlib import Path

from backend.app.services.embeddings import MODEL_NAME, model_dir

BASE = "https://huggingface.co/BAAI/bge-small-en-v1.5/resolve/main/"
FILES = {"onnx/model.onnx": "model.onnx", "tokenizer.json": "tokenizer.json"}


def download(url: str, target: Path) -> None:
    tmp = target.with_suffix(target.suffix + ".part")
    with urllib.request.urlopen(url) as response, open(tmp, "wb") as out:
        total = int(response.headers.get("Content-Length") or 0)
        done = 0
        while chunk := response.read(1 << 20):
            out.write(chunk)
            done += len(chunk)
            if total:
                print(f"\r  {target.name}: {done / total:6.1%} of {total / 1e6:.0f} MB", end="", flush=True)
    tmp.replace(target)
    print()


def main() -> int:
    directory = model_dir()
    directory.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {MODEL_NAME} to {directory}")
    for remote, local in FILES.items():
        target = directory / local
        if target.exists():
            print(f"  {local}: already present")
            continue
        download(BASE + remote, target)
    print("Done. Restart the backend to turn on semantic search.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
