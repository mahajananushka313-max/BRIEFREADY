from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def test_list_projects():
    with TestClient(app) as client:
        email = f"proj_smoke_{uuid4().hex[:8]}@example.com"
        token = client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": "Password123!"},
        ).json()["access_token"]
        response = client.get("/api/v1/projects", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 200


def test_create_project_with_client_fields():
    with TestClient(app) as client:
        email = f"proj_fields_{uuid4().hex[:8]}@example.com"
        token = client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": "Password123!"},
        ).json()["access_token"]
        res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "name": "Client Portal Build",
                "description": "Scope and deliverables",
                "category": "Web Development",
                "expected_deliverables": "Design, API, Frontend",
                "budget_range": "5,000 – 15,000",
                "expected_timeline": "6 weeks",
            },
        )
        assert res.status_code == 201
        data = res.json()
        assert data["category"] == "Web Development"
        assert data["expected_deliverables"] == "Design, API, Frontend"
        assert data["budget_range"] == "5,000 – 15,000"
        assert data["expected_timeline"] == "6 weeks"
