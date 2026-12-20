from fastapi.testclient import TestClient

from app.main import app


def test_analysis_status():
    with TestClient(app) as client:
        project_id = client.post("/api/v1/projects", json={"name": "Analysis Smoke"}).json()["id"]
        response = client.get(f"/api/v1/analysis/project/{project_id}/status")
        assert response.status_code == 200
