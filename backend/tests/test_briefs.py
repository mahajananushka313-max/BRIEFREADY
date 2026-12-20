from fastapi.testclient import TestClient

from app.main import app


def test_get_brief():
    with TestClient(app) as client:
        project_id = client.post("/api/v1/projects", json={"name": "Brief Smoke"}).json()["id"]
        response = client.get(f"/api/v1/briefs/project/{project_id}")
        assert response.status_code == 200
