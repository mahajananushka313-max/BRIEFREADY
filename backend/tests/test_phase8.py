from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.evidence import Evidence
from app.models.lifecycle import ProjectActivityEvent
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.source_document import SourceDocument
from app.models.user import User

client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Phase8 Tester",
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


def test_evidencetrace_overview_context_correction_and_isolation():
    u1_id, h1 = _create_user_and_headers("p8_u1@example.com")
    u2_id, _ = _create_user_and_headers("p8_u2@example.com")
    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Phase8 Project", status="draft")
        p2 = Project(user_id=u2_id, name="Private Phase8", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)

        doc = SourceDocument(
            project_id=p1.id,
            filename="notes.md",
            extracted_text="Intro line.\nThe system must support SSO login for enterprise users.\nClosing line.",
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        r1 = Requirement(project_id=p1.id, title="SSO Login", status="confirmed")
        r2 = Requirement(project_id=p1.id, title="Audit Log", status="confirmed")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)

        ev = Evidence(
            project_id=p1.id,
            requirement_id=r1.id,
            source_document_id=doc.id,
            excerpt="support SSO login",
            start_offset=28,
            end_offset=45,
            verification_status="unverified",
        )
        db.add(ev)
        db.commit()
        db.refresh(ev)
        p1_id, p2_id, ev_id = p1.id, p2.id, ev.id
    finally:
        db.close()

    ov = client.get(f"/api/v1/evidence/project/{p1_id}/overview", headers=h1)
    assert ov.status_code == 200
    data = ov.json()
    assert data["total_evidence"] == 1
    assert data["requirements_without_evidence"] == 1
    assert data["coverage_pct"] == 50
    assert data["items"][0]["source_filename"] == "notes.md"
    assert "enterprise users" in data["items"][0]["surrounding_context"]

    # Manual correction logs ProjectActivityEvent
    corr = client.patch(
        f"/api/v1/evidence/{ev_id}/verify",
        json={"verification_status": "verified", "excerpt": "support SSO login"},
        headers=h1,
    )
    assert corr.status_code == 200
    assert corr.json()["verification_status"] == "verified"

    db = SessionLocal()
    try:
        assert db.query(ProjectActivityEvent).filter(
            ProjectActivityEvent.project_id == p1_id,
            ProjectActivityEvent.event_category == "evidence_corrected",
        ).count() == 1
    finally:
        db.close()

    # Cross-user isolation
    assert client.get(f"/api/v1/evidence/project/{p2_id}/overview", headers=h1).status_code == 404


def test_evidencetrace_empty_project_coverage_is_none():
    u1_id, h1 = _create_user_and_headers("p8_empty@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Empty Phase8", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        p_id = p.id
    finally:
        db.close()

    ov = client.get(f"/api/v1/evidence/project/{p_id}/overview", headers=h1)
    assert ov.status_code == 200
    assert ov.json()["coverage_pct"] is None
    assert ov.json()["total_evidence"] == 0


def test_historical_brief_version_comparison_and_immutability():
    from app.models.brief import Brief

    u1_id, h1 = _create_user_and_headers("p8_cmp@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Compare Phase8", status="approved")
        db.add(p)
        db.commit()
        db.refresh(p)
        b1 = Brief(project_id=p.id, title="V1", content_markdown="# Scope\n- Email Login\n- Old Feature", version=1, status="approved")
        b2 = Brief(project_id=p.id, title="V2", content_markdown="# Scope\n- Email Login\n- Google SSO", version=2, status="draft")
        db.add_all([b1, b2])
        db.commit()
        db.refresh(b1)
        db.refresh(b2)
        p_id, b1_id, b2_id = p.id, b1.id, b2.id
    finally:
        db.close()

    res = client.get(f"/api/v1/lifecycle/{p_id}/briefs/compare?base_id={b1_id}&target_id={b2_id}", headers=h1)
    assert res.status_code == 200
    d = res.json()
    assert d["added_count"] == 1
    assert d["removed_count"] == 1
    assert d["base_status"] == "approved"
    assert d["target_status"] == "draft"

    # Invalid version ID returns 404
    assert client.get(f"/api/v1/lifecycle/{p_id}/briefs/compare?base_id={b1_id}&target_id=bad-id", headers=h1).status_code == 404
