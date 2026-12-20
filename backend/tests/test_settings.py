from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.ai.gemini_client import AIAnalysisError, GeminiClient
from app.core.config import settings as env_settings
from app.core.database import Base, SessionLocal, engine, init_db
from app.core.rate_limit import rate_limiter
from app.main import app
from app.models.app_settings import AppSettings
from app.services import settings_service


@pytest.fixture(autouse=True)
def reset_db(monkeypatch):
    monkeypatch.setattr(env_settings, "ADMIN_EMAIL", "admin@briefready.local")
    monkeypatch.setattr(env_settings, "ADMIN_PASSWORD", "AdminPass123!")
    rate_limiter.reset()
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    rate_limiter.reset()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def admin_headers(client: TestClient):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "AdminPass123!"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_settings_defaults_and_no_raw_key_exposed(client: TestClient, admin_headers):
    res = client.get("/api/v1/settings", headers=admin_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["gemini_model"] == "gemini-3.5-flash-lite"
    assert "gemini_api_key" not in data


def test_live_mode_requires_api_key(monkeypatch, client: TestClient, admin_headers):
    monkeypatch.setattr(env_settings, "GEMINI_API_KEY", "")
    client.patch("/api/v1/settings", json={"clear_api_key": True}, headers=admin_headers)
    res = client.patch("/api/v1/settings", json={"ai_mode": "live"}, headers=admin_headers)
    assert res.status_code == 400


def test_api_key_masking_model_validation_and_persistence(monkeypatch, client: TestClient, admin_headers):
    monkeypatch.setattr(env_settings, "GEMINI_API_KEY", "")
    secret = "AIzaSyTestSecretKey9876"
    save_res = client.patch("/api/v1/settings", json={"api_key": secret}, headers=admin_headers)
    assert save_res.status_code == 200
    body = save_res.json()
    assert body["has_api_key"] is True
    assert body["masked_api_key"] == "••••••9876"
    assert secret not in save_res.text

    mode_res = client.patch("/api/v1/settings", json={"ai_mode": "live"}, headers=admin_headers)
    assert mode_res.status_code == 200
    assert mode_res.json()["live_ai_ready"] is True

    bad_model = client.patch(
        "/api/v1/settings", json={"gemini_model": "unsupported-model"}, headers=admin_headers
    )
    assert bad_model.status_code == 400

    # Clear key reverts live -> demo
    clear_res = client.patch("/api/v1/settings", json={"clear_api_key": True}, headers=admin_headers)
    assert clear_res.status_code == 200
    assert clear_res.json()["has_api_key"] is False
    assert clear_res.json()["ai_mode"] == "demo"


def test_connection_endpoint_with_mocked_gemini():
    db = SessionLocal()
    try:
        mock_ok = MagicMock(spec=GeminiClient)
        mock_ok.generate_json.return_value = {"ok": True}
        res_ok = settings_service.test_gemini_connection(db, client_override=mock_ok)
        assert res_ok.success is True

        mock_fail = MagicMock(spec=GeminiClient)
        mock_fail.generate_json.side_effect = AIAnalysisError("Invalid API key")
        res_fail = settings_service.test_gemini_connection(db, client_override=mock_fail)
        assert res_fail.success is False
        assert "Invalid API key" in res_fail.message
    finally:
        db.close()


def test_secret_encrypted_at_rest_and_admin_token_enforced(client: TestClient, admin_headers):
    secret = "AIzaSyEncryptedAtRest1234"
    client.patch("/api/v1/settings", json={"api_key": secret}, headers=admin_headers)

    db = SessionLocal()
    try:
        row = db.query(AppSettings).filter(AppSettings.id == 1).first()
        assert row is not None
        assert row.gemini_api_key != secret
        assert secret not in (row.gemini_api_key or "")
    finally:
        db.close()

    unauth = client.patch("/api/v1/settings", json={"ai_mode": "demo"})
    assert unauth.status_code == 401
