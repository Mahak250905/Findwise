from fastapi.testclient import TestClient

from backend.app.main import app
from backend.tests.conftest import make_user_client
from backend.tests.test_upload import make_pdf

PASSWORD = "correct horse battery"


def test_signup_signs_you_in():
    client = TestClient(app)
    response = client.post("/auth/signup", json={"name": "  Mahak  ", "email": "Mahak@Example.com", "password": PASSWORD})

    assert response.status_code == 201
    assert response.json()["email"] == "mahak@example.com"
    assert response.json()["name"] == "Mahak"
    assert "password_hash" not in response.json()
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie

    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "mahak@example.com"


def test_signup_rejects_duplicate_email_any_case():
    TestClient(app).post("/auth/signup", json={"name": "A", "email": "dup@example.com", "password": PASSWORD})
    response = TestClient(app).post("/auth/signup", json={"name": "B", "email": "DUP@example.com", "password": PASSWORD})

    assert response.status_code == 409


def test_signup_validates_input():
    client = TestClient(app)
    assert client.post("/auth/signup", json={"name": "A", "email": "not-an-email", "password": PASSWORD}).status_code == 422
    assert client.post("/auth/signup", json={"name": "A", "email": "a@example.com", "password": "short"}).status_code == 422
    assert client.post("/auth/signup", json={"name": "   ", "email": "b@example.com", "password": PASSWORD}).status_code == 422


def test_login_and_logout():
    TestClient(app).post("/auth/signup", json={"name": "L", "email": "login@example.com", "password": PASSWORD})
    client = TestClient(app)

    assert client.get("/auth/me").status_code == 401
    assert client.post("/auth/login", json={"email": "login@example.com", "password": "wrong password"}).status_code == 401
    assert client.post("/auth/login", json={"email": "nobody@example.com", "password": PASSWORD}).status_code == 401

    assert client.post("/auth/login", json={"email": " LOGIN@example.com ", "password": PASSWORD}).status_code == 200
    assert client.get("/auth/me").status_code == 200

    assert client.post("/auth/logout").status_code == 204
    assert client.get("/auth/me").status_code == 401


def test_logout_invalidates_the_token_server_side():
    client = make_user_client()
    token = client.cookies.get("findwise_session")
    client.post("/auth/logout")

    replay = TestClient(app)
    replay.cookies.set("findwise_session", token)
    assert replay.get("/auth/me").status_code == 401


def test_update_name():
    client = make_user_client()
    response = client.patch("/auth/me", json={"name": "New Name"})

    assert response.status_code == 200
    assert client.get("/auth/me").json()["name"] == "New Name"


def test_documents_are_private_to_each_user():
    alice = make_user_client("Alice")
    bob = make_user_client("Bob")

    doc = alice.post("/documents/upload", files={"file": ("alice.pdf", make_pdf("Alice private notes"), "application/pdf")}).json()

    assert [d["filename"] for d in alice.get("/documents").json()] == ["alice.pdf"]
    assert bob.get("/documents").json() == []
    assert bob.get(f"/documents/{doc['id']}").status_code == 404
    assert bob.delete(f"/documents/{doc['id']}").status_code == 404

    assert alice.get(f"/documents/{doc['id']}").json()["text"].strip() == "Alice private notes"
    assert alice.delete(f"/documents/{doc['id']}").status_code == 204
    assert alice.get("/documents").json() == []


def test_documents_require_sign_in():
    assert TestClient(app).get("/documents").status_code == 401
