from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_demo_session_isolation_and_rbac():
    from app.core.database import init_db

    init_db()
    # 1. Start two independent demo sessions
    r1 = client.post("/api/v1/auth/demo-session")
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["user"]["role"] == "USER"
    assert d1["user"]["account_role"] == "freelancer"
    assert d1["user"]["onboarding_completed"] is True
    h1 = {"Authorization": f"Bearer {d1['access_token']}"}
    p1 = d1["demo_project_id"]

    r2 = client.post("/api/v1/auth/demo-session")
    assert r2.status_code == 200
    d2 = r2.json()
    h2 = {"Authorization": f"Bearer {d2['access_token']}"}
    p2 = d2["demo_project_id"]
    assert p1 != p2

    # 2. Demo user cannot access ADMIN /settings -> 403
    assert client.get("/api/v1/settings", headers=h1).status_code == 403

    # 3. Demo user 1 cannot access Demo user 2's project -> 404
    assert client.get(f"/api/v1/projects/{p2}", headers=h1).status_code == 404

    # 4. Demo project has seeded requirements, scope issues, readiness, and milestones
    assert len(client.get(f"/api/v1/requirements/project/{p1}", headers=h1).json()) >= 3
    assert len(client.get(f"/api/v1/scope/{p1}/issues", headers=h1).json()) >= 1
    assert client.get(f"/api/v1/scope/{p1}/readiness", headers=h1).status_code == 200
    assert len(client.get(f"/api/v1/milestones/project/{p1}", headers=h1).json()) >= 1
    milestones = client.get(f"/api/v1/milestones/project/{p1}", headers=h1).json()
    m1_id = milestones[0]["id"]
    assert client.post(f"/api/v1/milestones/{m1_id}/complete", headers=h1).status_code == 200
    assert client.post(f"/api/v1/milestones/{m1_id}/approve", headers=h1).status_code == 403

    # 5. Seeded VoiceNote, VoiceNoteDocument, and VoiceNoteTask
    assert len(client.get(f"/api/v1/voice-notes/project/{p1}", headers=h1).json()) >= 1
    vn_docs = client.get(f"/api/v1/voice-notes/project/{p1}/documents", headers=h1).json()
    assert len(vn_docs) >= 1
    assert len(vn_docs[0]["tasks"]) >= 1
