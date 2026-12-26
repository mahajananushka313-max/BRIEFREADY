from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def _register_role(client: TestClient, role: str) -> str:
    email = f"disc_{role}_{uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": f"Test {role.title()}"},
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    r2 = client.post(
        "/api/v1/auth/select-role",
        headers={"Authorization": f"Bearer {token}"},
        json={"account_role": role},
    )
    assert r2.status_code == 200
    return token


def test_discovery_and_application_to_collaboration_flow():
    with TestClient(app) as client:
        c_token = _register_role(client, "client")
        f1_token = _register_role(client, "freelancer")
        f2_token = _register_role(client, "freelancer")

        # Client creates private project
        p_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {c_token}"},
            json={"name": "E-Commerce Scope", "category": "Web Development"},
        )
        assert p_res.status_code == 201
        pid = p_res.json()["id"]
        assert p_res.json()["is_published"] is False

        # Private project is NOT in discovery
        d0 = client.get("/api/v1/discovery/projects", headers={"Authorization": f"Bearer {f1_token}"})
        assert d0.status_code == 200
        assert all(p["id"] != pid for p in d0.json())

        # Client publishes project
        pub = client.post(f"/api/v1/projects/{pid}/publish", headers={"Authorization": f"Bearer {c_token}"})
        assert pub.status_code == 200
        assert pub.json()["is_published"] is True

        # Freelancer discovers and applies
        d1 = client.get("/api/v1/discovery/projects", headers={"Authorization": f"Bearer {f1_token}"})
        assert any(p["id"] == pid for p in d1.json())

        app1 = client.post(
            f"/api/v1/discovery/projects/{pid}/apply",
            headers={"Authorization": f"Bearer {f1_token}"},
            json={"cover_note": "I have built 5 similar stores.", "relevant_skills": "React, FastAPI"},
        )
        assert app1.status_code == 201
        app1_id = app1.json()["id"]

        # Duplicate application rejected (409)
        dup = client.post(
            f"/api/v1/discovery/projects/{pid}/apply",
            headers={"Authorization": f"Bearer {f1_token}"},
            json={"cover_note": "Applying again"},
        )
        assert dup.status_code == 409

        # Second freelancer applies
        app2 = client.post(
            f"/api/v1/discovery/projects/{pid}/apply",
            headers={"Authorization": f"Bearer {f2_token}"},
            json={"cover_note": "I can help too."},
        )
        assert app2.status_code == 201

        # Client selects f1 -> f1 gets shared project access, f2 is rejected
        sel = client.post(
            f"/api/v1/projects/{pid}/applications/{app1_id}/select",
            headers={"Authorization": f"Bearer {c_token}"},
        )
        assert sel.status_code == 200
        assert sel.json()["status"] == "accepted"

        assert client.get(f"/api/v1/projects/{pid}", headers={"Authorization": f"Bearer {f1_token}"}).status_code == 200
        assert client.get(f"/api/v1/projects/{pid}", headers={"Authorization": f"Bearer {f2_token}"}).status_code == 404
