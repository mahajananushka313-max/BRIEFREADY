from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.main import app
from app.models.collaboration import ProjectCollaborator
from app.models.deliverable import Deliverable
from app.models.project import Project
from app.models.user import User

client = TestClient(app)


def _reg(email: str, role: str) -> tuple[str, dict[str, str]]:
    init_db()
    r = client.post("/api/v1/auth/register", json={"email": email, "password": "Password123!", "full_name": role})
    assert r.status_code == 201
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.post("/api/v1/auth/select-role", headers=h, json={"account_role": role}).status_code == 200
    return r.json()["user"]["id"], h


def test_milestones_lifecycle_progress_overdue_and_permissions():
    c_id, hc = _reg(f"ms_c_{uuid4().hex[:6]}@example.com", "client")
    f_id, hf = _reg(f"ms_f_{uuid4().hex[:6]}@example.com", "freelancer")
    _, h_other = _reg(f"ms_o_{uuid4().hex[:6]}@example.com", "client")

    db = SessionLocal()
    try:
        p1 = Project(user_id=c_id, name="Milestone Project", status="draft")
        p2 = Project(user_id=c_id, name="Other Project", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)
        p1_id, p2_id = p1.id, p2.id

        db.add(ProjectCollaborator(project_id=p1_id, user_id=f_id, role="freelancer", status="accepted", invited_by=c_id))
        d1 = Deliverable(project_id=p1_id, title="Deliverable 1", status="completed")
        d2 = Deliverable(project_id=p1_id, title="Deliverable 2", status="planned")
        d_other = Deliverable(project_id=p2_id, title="Other Deliverable", status="planned")
        db.add_all([d1, d2, d_other])
        db.commit()
        db.refresh(d1)
        db.refresh(d2)
        db.refresh(d_other)
        d1_id, d2_id, d_other_id = d1.id, d2.id, d_other.id
    finally:
        db.close()

    past_date = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
    m2 = client.post(
        f"/api/v1/milestones/project/{p1_id}",
        headers=hc,
        json={"title": "Phase 2", "order_index": 2},
    )
    assert m2.status_code == 201
    m1 = client.post(
        f"/api/v1/milestones/project/{p1_id}",
        headers=hc,
        json={"title": "Phase 1", "order_index": 1, "target_date": past_date},
    )
    assert m1.status_code == 201
    m1_id = m1.json()["id"]
    assert m1.json()["progress_percentage"] == 0
    assert m1.json()["is_overdue"] is True

    # Ordered by order_index
    listed = client.get(f"/api/v1/milestones/project/{p1_id}", headers=hf)
    assert listed.status_code == 200
    assert [m["title"] for m in listed.json()] == ["Phase 1", "Phase 2"]

    # Cross-project isolation
    assert client.get(f"/api/v1/milestones/{m1_id}", headers=h_other).status_code == 404

    # Link deliverables & reject cross-project deliverable
    assert client.post(f"/api/v1/milestones/{m1_id}/deliverables", headers=hf, json={"deliverable_id": d_other_id}).status_code == 404
    link1 = client.post(f"/api/v1/milestones/{m1_id}/deliverables", headers=hf, json={"deliverable_id": d1_id})
    assert link1.status_code == 200
    assert link1.json()["progress_percentage"] == 100
    link2 = client.post(f"/api/v1/milestones/{m1_id}/deliverables", headers=hf, json={"deliverable_id": d2_id})
    assert link2.status_code == 200
    assert link2.json()["progress_percentage"] == 50

    # Invalid status jump via PATCH -> 422; valid planned -> in_progress -> 200
    assert client.patch(f"/api/v1/milestones/{m1_id}", headers=hf, json={"status": "approved"}).status_code == 422
    assert client.patch(f"/api/v1/milestones/{m1_id}", headers=hf, json={"status": "in_progress"}).status_code == 200

    # Cannot approve before completed
    assert client.post(f"/api/v1/milestones/{m1_id}/approve", headers=hc).status_code == 409

    # Complete milestone -> freelancer cannot approve (403) -> client approves (200) -> no longer overdue
    assert client.post(f"/api/v1/milestones/{m1_id}/complete", headers=hf).status_code == 200
    assert client.post(f"/api/v1/milestones/{m1_id}/approve", headers=hf).status_code == 403
    appr = client.post(f"/api/v1/milestones/{m1_id}/approve", headers=hc)
    assert appr.status_code == 200
    assert appr.json()["status"] == "approved"
    assert appr.json()["is_overdue"] is False

    # Approved milestone is immutable
    assert client.patch(f"/api/v1/milestones/{m1_id}", headers=hc, json={"title": "Tampered"}).status_code == 409


def test_milestone_unlink_future_overdue_and_activity_notifications():
    c_id, hc = _reg(f"ms2_c_{uuid4().hex[:6]}@example.com", "client")
    f_id, hf = _reg(f"ms2_f_{uuid4().hex[:6]}@example.com", "freelancer")

    db = SessionLocal()
    try:
        p = Project(user_id=c_id, name="Milestone Notif Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        pid = p.id
        db.add(ProjectCollaborator(project_id=pid, user_id=f_id, role="freelancer", status="accepted", invited_by=c_id))
        d = Deliverable(project_id=pid, title="D1", status="approved")
        db.add(d)
        db.commit()
        db.refresh(d)
        did = d.id
    finally:
        db.close()

    future_date = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
    m = client.post(
        f"/api/v1/milestones/project/{pid}",
        headers=hc,
        json={"title": "Future Phase", "target_date": future_date},
    )
    assert m.status_code == 201
    assert m.json()["is_overdue"] is False
    mid = m.json()["id"]

    # Link & unlink deliverable
    linked = client.post(f"/api/v1/milestones/{mid}/deliverables", headers=hf, json={"deliverable_id": did})
    assert linked.status_code == 200
    assert linked.json()["progress_percentage"] == 100
    unlinked = client.delete(f"/api/v1/milestones/{mid}/deliverables/{did}", headers=hf)
    assert unlinked.status_code == 200
    assert unlinked.json()["progress_percentage"] == 0

    # Complete & approve (idempotent repeat calls)
    assert client.post(f"/api/v1/milestones/{mid}/complete", headers=hf).status_code == 200
    assert client.post(f"/api/v1/milestones/{mid}/complete", headers=hf).status_code == 200
    assert client.post(f"/api/v1/milestones/{mid}/approve", headers=hc).status_code == 200

    # ActivityLog recorded milestone events
    acts = client.get(f"/api/v1/lifecycle/{pid}/activity", headers=hc).json()
    ms_acts = [a for a in acts if a["event_category"] == "milestone"]
    assert len(ms_acts) >= 4

    # Collaborator received milestone_created & milestone_approved (actor excluded)
    f_notifs = [n for n in client.get("/api/v1/notifications", headers=hf).json()["items"] if n["project_id"] == pid]
    assert {n["event_type"] for n in f_notifs} == {"milestone_created", "milestone_approved"}
    c_notifs = [n for n in client.get("/api/v1/notifications", headers=hc).json()["items"] if n["project_id"] == pid]
    assert {n["event_type"] for n in c_notifs} == {"milestone_completed"}


def test_deliverables_milestone_id_migration_idempotent(tmp_path, monkeypatch):
    from sqlalchemy import create_engine, text
    from app.core import database

    db_path = tmp_path / "legacy_deliv.db"
    temp_engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    monkeypatch.setattr(database, "engine", temp_engine)
    monkeypatch.setattr(database, "_is_sqlite", True)

    with temp_engine.begin() as conn:
        conn.execute(text("CREATE TABLE users (id VARCHAR(36) PRIMARY KEY)"))
        conn.execute(text("CREATE TABLE projects (id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36))"))
        conn.execute(text("CREATE TABLE analysis_runs (id VARCHAR(36) PRIMARY KEY)"))
        conn.execute(
            text(
                "CREATE TABLE deliverables ("
                "id VARCHAR(36) PRIMARY KEY, "
                "project_id VARCHAR(36) NOT NULL, "
                "analysis_run_id VARCHAR(36), "
                "title VARCHAR(255) NOT NULL, "
                "description TEXT, "
                "due_phase VARCHAR(100), "
                "status VARCHAR(50) NOT NULL)"
            )
        )
        conn.execute(
            text("INSERT INTO deliverables (id, project_id, title, status) VALUES ('d1', 'p1', 'Legacy Deliv', 'planned')")
        )

    database.init_db()
    database.init_db()

    with temp_engine.begin() as conn:
        row = conn.execute(text("SELECT id, title, milestone_id FROM deliverables WHERE id = 'd1'")).fetchone()
        assert row == ("d1", "Legacy Deliv", None)
    temp_engine.dispose()


def test_milestone_health_integration():
    c_id, hc = _reg(f"msh_c_{uuid4().hex[:6]}@example.com", "client")
    db = SessionLocal()
    try:
        p = Project(user_id=c_id, name="Health Milestone Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        pid = p.id
    finally:
        db.close()

    # No milestones -> 0 counts
    h0 = client.get(f"/api/v1/health/projects/{pid}", headers=hc).json()
    assert h0["milestone_count"] == 0

    past = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    soon = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    m1 = client.post(f"/api/v1/milestones/project/{pid}", headers=hc, json={"title": "Overdue", "target_date": past}).json()["id"]
    m2 = client.post(f"/api/v1/milestones/project/{pid}", headers=hc, json={"title": "Soon", "target_date": soon}).json()["id"]
    assert client.post(f"/api/v1/milestones/{m2}/complete", headers=hc).status_code == 200

    h1 = client.get(f"/api/v1/health/projects/{pid}", headers=hc).json()
    assert h1["milestone_count"] == 2
    assert h1["overdue_milestones"] == 1
    assert h1["upcoming_milestones"] == 1
    assert h1["completed_milestones_awaiting_approval"] == 1
    assert any("overdue" in r.lower() for r in h1["health_reasons"])

    # Approve m1 -> no longer overdue
    assert client.post(f"/api/v1/milestones/{m1}/complete", headers=hc).status_code == 200
    assert client.post(f"/api/v1/milestones/{m1}/approve", headers=hc).status_code == 200
    h2 = client.get(f"/api/v1/health/projects/{pid}", headers=hc).json()
    assert h2["approved_milestones"] == 1
    assert h2["overdue_milestones"] == 0
