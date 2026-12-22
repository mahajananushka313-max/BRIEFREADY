from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings as env_settings
from app.core.database import Base, engine, init_db
from app.core.rate_limit import rate_limiter
from app.main import app


@pytest.fixture(autouse=True)
def reset_db_and_limits(monkeypatch):
    monkeypatch.setattr(env_settings, "ADMIN_EMAIL", "admin@briefready.local")
    monkeypatch.setattr(env_settings, "ADMIN_PASSWORD", "AdminPass123!")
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


def _login_admin(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "AdminPass123!"},
    )
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_login_rate_limit_and_window_reset(client: TestClient):
    for _ in range(5):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@briefready.local", "password": "WrongPassword"},
        )
        assert res.status_code == 401

    blocked = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "AdminPass123!"},
    )
    assert blocked.status_code == 429
    assert "Too many attempts" in blocked.json()["detail"]

    # Advance monotonic clock past 15 minutes (900s) -> limit resets
    with patch("app.core.rate_limit.time.monotonic", return_value=10_000.0):
        # First call seeds the new window; ensure it's allowed
        rate_limiter._buckets["login:testclient"] = [100.0] * 5
        res_after = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@briefready.local", "password": "AdminPass123!"},
        )
        assert res_after.status_code == 200


def test_different_ips_treated_independently(monkeypatch, client: TestClient):
    monkeypatch.setattr(env_settings, "TRUST_PROXY_HEADERS", True)
    for _ in range(5):
        client.post(
            "/api/v1/auth/login",
            json={"email": "admin@briefready.local", "password": "Wrong"},
            headers={"X-Forwarded-For": "1.1.1.1"},
        )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "admin@briefready.local", "password": "Wrong"},
            headers={"X-Forwarded-For": "1.1.1.1"},
        ).status_code
        == 429
    )

    # Different IP is unaffected
    other_ip = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@briefready.local", "password": "AdminPass123!"},
        headers={"X-Forwarded-For": "2.2.2.2"},
    )
    assert other_ip.status_code == 200


def test_connection_test_and_password_change_rate_limits(client: TestClient):
    headers = _login_admin(client)

    for _ in range(5):
        res = client.post("/api/v1/settings/test-connection", headers=headers)
        assert res.status_code == 200
    assert client.post("/api/v1/settings/test-connection", headers=headers).status_code == 429

    for _ in range(5):
        res = client.post(
            "/api/v1/auth/change-password",
            json={"current_password": "Wrong", "new_password": "NewPassword123!"},
            headers=headers,
        )
        assert res.status_code == 400
    assert (
        client.post(
            "/api/v1/auth/change-password",
            json={"current_password": "Wrong", "new_password": "NewPassword123!"},
            headers=headers,
        ).status_code
        == 429
    )


def test_normal_analysis_requests_unaffected(client: TestClient):
    headers = _login_admin(client)
    proj_id = client.post(
        "/api/v1/projects", json={"name": "RL Project"}, headers=headers
    ).json()["id"]
    client.post(
        f"/api/v1/documents/project/{proj_id}/text",
        json={"filename": "notes.txt", "extracted_text": "Need a mobile-friendly store."},
        headers=headers,
    )
    for _ in range(6):
        res = client.post(
            "/api/v1/analysis/run",
            json={"project_id": proj_id, "mode": "demo"},
            headers=headers,
        )
        assert res.status_code == 201
