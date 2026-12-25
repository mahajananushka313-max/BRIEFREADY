from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.brief import Brief
from app.models.client_share import ApprovalRecord
from app.models.deliverable import Deliverable
from app.models.project import Project
from app.models.user import User

init_db()
client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Lifecycle Tester",
                password_hash=hash_password("TestPass123!"),
                role="USER",
                email_verified=True,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        token = create_access_token(user.id, user.role, user.token_version)
        return user.id, {"Authorization": f"Bearer {token}"}
    finally:
        db.close()


def test_lifecycle_scope_changes_brief_comparison_criteria_and_activity():
    user_id, headers = _create_user_and_headers("lifecycle_qa@example.com")
    db = SessionLocal()
    try:
        proj = Project(user_id=user_id, name="Lifecycle QA Project", status="draft")
        db.add(proj)
        db.commit()
        db.refresh(proj)

        deliv = Deliverable(project_id=proj.id, title="User Authentication System", status="pending")
        b1 = Brief(project_id=proj.id, title="Brief v1", content_markdown="# Scope\n- Email login", version=1, status="approved")
        b2 = Brief(project_id=proj.id, title="Brief v2", content_markdown="# Scope\n- Email login\n- Google SSO", version=2, status="draft")
        db.add_all([deliv, b1, b2])
        db.commit()
        db.refresh(deliv)
        db.refresh(b1)
        db.refresh(b2)

        approval = ApprovalRecord(project_id=proj.id, brief_id=b1.id, brief_version=1, status="approved")
        db.add(approval)
        db.commit()

        project_id = proj.id
        deliverable_id = deliv.id
        b1_id, b2_id = b1.id, b2.id
    finally:
        db.close()

    # 1. Scope Change Impact Analysis (requires_reapproval=True because v1 is approved)
    sc_res = client.post(
        f"/api/v1/lifecycle/{project_id}/scope-changes",
        json={
            "change_type": "added",
            "title": "Add Google SSO to User Authentication",
            "previous_value": "Email login only",
            "new_value": "Email login + Google SSO",
        },
        headers=headers,
    )
    assert sc_res.status_code == 201
    sc = sc_res.json()
    assert sc["impact_level"] == "critical"
    assert sc["requires_reapproval"] is True

    # 2. Brief Version Comparison
    cmp_res = client.get(
        f"/api/v1/lifecycle/{project_id}/briefs/compare?base_id={b1_id}&target_id={b2_id}",
        headers=headers,
    )
    assert cmp_res.status_code == 200
    cmp_data = cmp_res.json()
    assert cmp_data["added_count"] >= 1
    assert any(line["change_type"] == "added" and "Google SSO" in line["text"] for line in cmp_data["diff_lines"])

    # 3. Deliverable Acceptance Criteria CRUD
    ac_res = client.post(
        f"/api/v1/lifecycle/{project_id}/acceptance-criteria",
        json={
            "deliverable_id": deliverable_id,
            "title": "Users can log in using email and password",
            "priority": "high",
        },
        headers=headers,
    )
    assert ac_res.status_code == 201
    ac_id = ac_res.json()["id"]

    upd_res = client.patch(
        f"/api/v1/lifecycle/acceptance-criteria/{ac_id}",
        json={"status": "satisfied"},
        headers=headers,
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["status"] == "satisfied"

    # 4. Activity Timeline records all events chronologically
    act_res = client.get(f"/api/v1/lifecycle/{project_id}/activity", headers=headers)
    assert act_res.status_code == 200
    events = act_res.json()
    categories = {e["event_category"] for e in events}
    assert "scope_change" in categories
    assert "brief_compared" in categories
    assert "acceptance_criterion" in categories
