import os
import tempfile
import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Every test run uses its own throwaway database, never backend/findwise.db.
os.environ["FINDWISE_DB"] = str(Path(tempfile.mkdtemp(prefix="findwise-test-")) / "test.db")
# Predictable defaults: no sample documents, keyword search only, no AI answers.
os.environ["FINDWISE_SEED_SAMPLES"] = "false"
os.environ["FINDWISE_SEMANTIC"] = "off"
os.environ.pop("ANTHROPIC_API_KEY", None)

from backend.app.main import app  # noqa: E402

def make_user_client(name: str = "Test User") -> TestClient:
    """A client signed in as a brand-new account."""
    client = TestClient(app)
    response = client.post(
        "/auth/signup",
        json={"name": name, "email": f"user-{uuid.uuid4().hex[:12]}@example.com", "password": "correct horse battery"},
    )
    assert response.status_code == 201, response.text
    return client


@pytest.fixture
def auth_client() -> TestClient:
    return make_user_client()
