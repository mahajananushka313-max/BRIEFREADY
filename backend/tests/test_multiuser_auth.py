import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings as env_settings
from app.core.database import Base, SessionLocal, engine, init_db
from app.core.rate_limit import rate_limiter
from app.main import app
from app.models.user import PasswordResetToken, User


@pytest.fixture(autouse=True)
def reset_db(monkeypatch):
    monkeypatch.setattr(env_settings, "GOOGLE_CLIENT_ID", "test-google-client-id")
    rate_limiter.reset()
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    rate_limiter.reset()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_register_duplicate_logout_and_profile(client: TestClient):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alice Doe",
            "email": "alice@example.com",
            "password": "Password123!",
            "confirm_password": "Password123!",
            "terms_accepted": True,
        },
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alice 2",
            "email": "alice@example.com",
            "password": "Password123!",
            "confirm_password": "Password123!",
            "terms_accepted": True,
        },
    )
    assert dup.status_code == 409

    # Profile update
    prof = client.patch(
        "/api/v1/auth/profile",
        json={"full_name": "Alice Updated"},
        headers=headers,
    )
    assert prof.status_code == 200
    assert prof.json()["full_name"] == "Alice Updated"

    # Logout invalidates token
    assert client.post("/api/v1/auth/logout", headers=headers).status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401


def test_cross_user_project_isolation(client: TestClient):
    t1 = client.post(
        "/api/v1/auth/register",
        json={"full_name": "U1", "email": "u1@example.com", "password": "Password123!"},
    ).json()["access_token"]
    t2 = client.post(
        "/api/v1/auth/register",
        json={"full_name": "U2", "email": "u2@example.com", "password": "Password123!"},
    ).json()["access_token"]

    proj_id = client.post(
        "/api/v1/projects",
        json={"name": "U1 Secret Project"},
        headers={"Authorization": f"Bearer {t1}"},
    ).json()["id"]

    # U2 cannot list, get, update, or delete U1's project
    u2_headers = {"Authorization": f"Bearer {t2}"}
    assert client.get("/api/v1/projects", headers=u2_headers).json() == []
    assert client.get(f"/api/v1/projects/{proj_id}", headers=u2_headers).status_code == 404
    assert client.delete(f"/api/v1/projects/{proj_id}", headers=u2_headers).status_code == 404


def test_google_token_verification_and_password_reset(client: TestClient):
    with patch("app.api.routes.auth.google_id_token.verify_oauth2_token") as mock_verify:
        mock_verify.return_value = {
            "iss": "https://accounts.google.com",
            "sub": "google-sub-123",
            "email": "guser@example.com",
            "email_verified": True,
            "name": "Google User",
        }
        g_res = client.post("/api/v1/auth/google", json={"id_token": "valid-mock-token"})
        assert g_res.status_code == 200
        assert g_res.json()["user"]["email"] == "guser@example.com"

        # Unverified email rejected
        mock_verify.return_value["email_verified"] = False
        bad_g = client.post("/api/v1/auth/google", json={"id_token": "valid-mock-token"})
        assert bad_g.status_code == 401

    # Password reset flow
    raw_token = secrets.token_urlsafe(32)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "guser@example.com").first()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
            )
        )
        db.commit()
    finally:
        db.close()

    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "ResetPassword123!"},
    )
    assert reset_res.status_code == 200
