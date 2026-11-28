from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend.app.api.auth import router as auth_router
from backend.app.api.documents import router as documents_router
from backend.app.api.search import router as search_router
from backend.app.core.config import MAX_FILE_SIZE  # noqa: F401  (re-exported for tests)
from backend.app.core.db import init_db


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    init_db()
    yield


app = FastAPI(title="Findwise API", lifespan=lifespan)
app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(search_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": "Findwise"}
