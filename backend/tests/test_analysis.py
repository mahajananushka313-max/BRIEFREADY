from fastapi.testclient import TestClient

from app.main import app


def test_analysis_status():
    with TestClient(app) as client:
        token = client.post(
            "/api/v1/auth/register",
            json={"email": "analysis_smoke@example.com", "password": "Password123!"},
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        project_id = client.post(
            "/api/v1/projects", json={"name": "Analysis Smoke"}, headers=headers
        ).json()["id"]
        response = client.get(
            f"/api/v1/analysis/project/{project_id}/status", headers=headers
        )
        assert response.status_code == 200
