import pytest
from fastapi.testclient import TestClient

from app.core.config import settings as env_settings
from app.core.database import Base, SessionLocal, engine, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.user import User


@pytest.fixture(autouse=True)
def reset_db(monkeypatch):
    monkeypatch.setattr(env_settings, "ADMIN_EMAIL", "admin@briefready.local")
    monkeypatch.setattr(env_settings, "ADMIN_PASSWORD", "AdminPass123!")
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_rbac_settings_and_analysis(client: TestClient):
    # 1. Unauthenticated visitor accessing /settings -> 401
    assert client.get("/api/v1/settings").status_code == 401
    assert client.patch("/api/v1/settings", json={"ai_mode": "demo"}).status_code == 401
    assert client.post("/api/v1/settings/test-connection").status_code == 401

    # 2. Register regular user (cannot self-assign ADMIN)
    reg_res = client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "UserPass123!"},
    )
    assert reg_res.status_code == 201
    assert reg_res.json()["user"]["role"] == "USER"
    user_headers = {"Authorization": f"Bearer {reg_res.json()['access_token']}"}

    # 3. Regular user accessing /settings or API key endpoints -> 403
    assert client.get("/api/v1/settings", headers=user_headers).status_code == 403
    assert (
        client.patch(
            "/api/v1/settings",
            json={"api_key": "AIzaSyHijack123"},
            headers=user_headers,
        ).status_code
        == 403
    )
    assert client.post("/api/v1/settings/test-connection", headers=user_headers).status_code == 403

    # 4. Administrator logs in and accesses /settings -> 200
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "AdminPass123!"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["user"]["role"] == "ADMIN"
    admin_headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    get_res = client.get("/api/v1/settings", headers=admin_headers)
    assert get_res.status_code == 200
    assert "gemini_api_key" not in get_res.json()

    # 5. Regular user can run AI analysis (Demo Mode)
    proj_id = client.post(
        "/api/v1/projects", json={"name": "User Project"}, headers=user_headers
    ).json()["id"]
    client.post(
        f"/api/v1/documents/project/{proj_id}/text",
        json={"filename": "notes.txt", "extracted_text": "Need a responsive website."},
        headers=user_headers,
    )
    run_res = client.post(
        "/api/v1/analysis/run",
        json={"project_id": proj_id, "mode": "demo"},
        headers=user_headers,
    )
    assert run_res.status_code == 201
    assert run_res.json()["status"] == "completed"


def test_argon2id_hashing_password_change_and_expired_token(client: TestClient):
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.email == "admin@briefready.local").first()
        assert admin is not None
        assert admin.password_hash.startswith("$argon2id$")

        # Expired token rejected
        expired_token = create_access_token(admin.id, "ADMIN", ttl_seconds=-10)
        assert (
            client.get(
                "/api/v1/settings",
                headers={"Authorization": f"Bearer {expired_token}"},
            ).status_code
            == 401
        )
    finally:
        db.close()

    # Login and change password
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "AdminPass123!"},
    )
    admin_headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    bad_pw = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "WrongPassword", "new_password": "NewAdminPass123!"},
        headers=admin_headers,
    )
    assert bad_pw.status_code == 400

    ok_pw = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "AdminPass123!", "new_password": "NewAdminPass123!"},
        headers=admin_headers,
    )
    assert ok_pw.status_code == 200

    # New password works
    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "NewAdminPass123!"},
    )
    assert new_login.status_code == 200
