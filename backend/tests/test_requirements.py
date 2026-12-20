from fastapi.testclient import TestClient

from app.main import app


def test_list_requirements():
    with TestClient(app) as client:
        project_id = client.post("/api/v1/projects", json={"name": "Req Smoke"}).json()["id"]
        response = client.get(f"/api/v1/requirements/project/{project_id}")
        assert response.status_code == 200
