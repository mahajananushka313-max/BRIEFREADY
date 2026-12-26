from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def _register_role(client: TestClient, role: str) -> str:
    email = f"dir_{role}_{uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": f"Dir {role.title()}"},
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    assert (
        client.post(
            "/api/v1/auth/select-role",
            headers={"Authorization": f"Bearer {token}"},
            json={"account_role": role},
        ).status_code
        == 200
    )
    return token


def test_freelancer_directory_visibility_and_invite():
    with TestClient(app) as client:
        c_token = _register_role(client, "client")
        f_token = _register_role(client, "freelancer")

        # Private by default -> not in directory
        me = client.get("/api/v1/directory/me", headers={"Authorization": f"Bearer {f_token}"})
        assert me.status_code == 200
        f_id = me.json()["id"]
        assert me.json()["is_discoverable"] is False

        d0 = client.get("/api/v1/directory/freelancers", headers={"Authorization": f"Bearer {c_token}"})
        assert d0.status_code == 200
        assert all(p["id"] != f_id for p in d0.json())

        # Freelancer enables discoverability & updates profile
        upd = client.put(
            "/api/v1/directory/me",
            headers={"Authorization": f"Bearer {f_token}"},
            json={
                "full_name": "Ada Lovelace",
                "professional_title": "Systems Architect",
                "skills": ["FastAPI", "React", "PostgreSQL"],
                "experience_level": "Experienced",
                "portfolio_url": "https://ada.dev",
                "bio": "Building clear software.",
                "availability": "Available",
                "preferred_categories": ["Web Development"],
                "is_discoverable": True,
            },
        )
        assert upd.status_code == 200
        assert upd.json()["is_discoverable"] is True

        # Client discovers freelancer (no email exposed)
        d1 = client.get("/api/v1/directory/freelancers?q=Ada", headers={"Authorization": f"Bearer {c_token}"})
        assert d1.status_code == 200
        assert any(p["id"] == f_id for p in d1.json())
        assert "email" not in d1.json()[0]

        # Client creates project and invites freelancer from directory
        p_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {c_token}"},
            json={"name": "Directory Collab"},
        )
        pid = p_res.json()["id"]

        inv = client.post(
            f"/api/v1/directory/freelancers/{f_id}/invite",
            headers={"Authorization": f"Bearer {c_token}"},
            json={"project_id": pid},
        )
        assert inv.status_code == 201
        inv_id = inv.json()["id"]
        assert inv.json()["status"] == "pending"

        # Duplicate invitation rejected (409)
        dup_inv = client.post(
            f"/api/v1/directory/freelancers/{f_id}/invite",
            headers={"Authorization": f"Bearer {c_token}"},
            json={"project_id": pid},
        )
        assert dup_inv.status_code == 409

        # Freelancer accepts invitation and gains shared project access
        acc = client.post(
            f"/api/v1/collaboration/invitations/{inv_id}/accept",
            headers={"Authorization": f"Bearer {f_token}"},
        )
        assert acc.status_code == 200
        assert client.get(f"/api/v1/projects/{pid}", headers={"Authorization": f"Bearer {f_token}"}).status_code == 200


def test_directory_privacy_and_role_restrictions():
    with TestClient(app) as client:
        c_token = _register_role(client, "client")
        f_token = _register_role(client, "freelancer")

        f_id = client.get("/api/v1/directory/me", headers={"Authorization": f"Bearer {f_token}"}).json()["id"]

        # Client cannot access private profile by ID (404)
        assert client.get(f"/api/v1/directory/freelancers/{f_id}", headers={"Authorization": f"Bearer {c_token}"}).status_code == 404

        # Client cannot edit freelancer profile (403)
        assert (
            client.put(
                "/api/v1/directory/me",
                headers={"Authorization": f"Bearer {c_token}"},
                json={"full_name": "Client", "professional_title": "X"},
            ).status_code
            == 403
        )

        # Freelancer cannot browse client-only directory (403)
        assert client.get("/api/v1/directory/freelancers", headers={"Authorization": f"Bearer {f_token}"}).status_code == 403

        # Unauthenticated access rejected (401)
        assert client.get("/api/v1/directory/freelancers").status_code == 401
