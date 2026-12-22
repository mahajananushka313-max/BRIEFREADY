from fastapi.testclient import TestClient

from app.main import app


def test_list_projects():
    with TestClient(app) as client:
        token = client.post(
            "/api/v1/auth/register",
            json={"email": "proj_smoke@example.com", "password": "Password123!"},
        ).json()["access_token"]
        response = client.get("/api/v1/projects", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 200
