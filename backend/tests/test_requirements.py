from fastapi.testclient import TestClient

from app.main import app


def test_list_requirements():
    with TestClient(app) as client:
        token = client.post(
            "/api/v1/auth/register",
            json={"email": "req_smoke@example.com", "password": "Password123!"},
        ).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        project_id = client.post(
            "/api/v1/projects", json={"name": "Req Smoke"}, headers=headers
        ).json()["id"]
        response = client.get(f"/api/v1/requirements/project/{project_id}", headers=headers)
        assert response.status_code == 200
