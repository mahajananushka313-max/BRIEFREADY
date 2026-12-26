from datetime import datetime, timedelta, timezone
from uuid import uuid4
from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.brief import Brief
from app.models.client_share import ClientShareSession
from app.models.lifecycle import ProjectActivityEvent, ScopeChange
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.user import User
from app.services.client_portal_service import _hash_token

client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Negotiator Tester",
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


def test_all_six_classifications_and_missing_brief():
    u1_id, h1 = _create_user_and_headers("neg_cls@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Classification Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        db.add(Requirement(project_id=p.id, title="Email Login", description="Users log in with email", status="confirmed"))
        db.commit()
        p_id = p.id
    finally:
        db.close()

    cases = [
        ("Confirm Email Login", "Does the project include email login for users?", "In Scope"),
        ("Short", "More info", "Clarification"),
        ("Refine Login", "Please update the email login validation rules.", "Minor Change"),
        ("Add Dashboard", "We need a new analytics dashboard module for admins.", "Major Change"),
        ("Custom Billing", "Provide custom multi-currency tax invoicing for enterprise clients.", "Out of Scope"),
        ("Offline Mode", "The app must work offline instead of cloud.", "Conflict"),
    ]
    for title, text, expected in cases:
        res = client.post(
            f"/api/v1/negotiator/{p_id}/analyze",
            json={"title": title, "request_text": text},
            headers=h1,
        )
        assert res.status_code == 201
        assert res.json()["ai_classification"] == expected


def test_owner_decisions_and_approved_brief_immutability():
    u1_id, h1 = _create_user_and_headers("neg_dec@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Decision Project", status="approved")
        db.add(p)
        db.commit()
        db.refresh(p)
        b = Brief(project_id=p.id, title="Approved Brief", content_markdown="# Scope\nWeb only", version=1, status="approved")
        db.add(b)
        db.commit()
        db.refresh(b)
        p_id, b_id = p.id, b.id
    finally:
        db.close()

    for decision, expected_status in [
        ("rejected", "rejected"),
        ("clarification_requested", "clarification_required"),
        ("alternative_proposed", "awaiting_client_decision"),
        ("accepted", "accepted"),
    ]:
        cr = client.post(
            f"/api/v1/negotiator/{p_id}/analyze",
            json={"title": f"Req {decision}", "request_text": "We also want a native iOS application."},
            headers=h1,
        ).json()
        dec = client.patch(
            f"/api/v1/negotiator/requests/{cr['id']}/decision",
            json={"decision": decision, "owner_notes": f"Note for {decision}"},
            headers=h1,
        )
        assert dec.status_code == 200
        assert dec.json()["status"] == expected_status

    db = SessionLocal()
    try:
        brief = db.query(Brief).filter(Brief.id == b_id).first()
        assert brief.content_markdown == "# Scope\nWeb only"
        assert db.query(ScopeChange).filter(ScopeChange.project_id == p_id, ScopeChange.requires_reapproval.is_(True)).count() == 1
        assert db.query(ProjectActivityEvent).filter(ProjectActivityEvent.project_id == p_id).count() >= 4
    finally:
        db.close()


def test_public_client_tokens_expired_revoked_and_isolation():
    u1_id, h1 = _create_user_and_headers("neg_pub_u1@example.com")
    u2_id, _ = _create_user_and_headers("neg_pub_u2@example.com")
    valid_tok = f"neg-valid-{uuid4()}"
    exp_tok = f"neg-exp-{uuid4()}"
    rev_tok = f"neg-rev-{uuid4()}"

    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Public Neg Project", status="draft")
        p2 = Project(user_id=u2_id, name="Private Neg Project", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)

        now = datetime.now(timezone.utc)
        db.add_all([
            ClientShareSession(project_id=p1.id, token_hash=_hash_token(valid_tok), expires_at=now + timedelta(days=2)),
            ClientShareSession(project_id=p1.id, token_hash=_hash_token(exp_tok), expires_at=now - timedelta(days=1)),
            ClientShareSession(project_id=p1.id, token_hash=_hash_token(rev_tok), expires_at=now + timedelta(days=2), revoked_at=now),
        ])
        db.commit()
        p2_id = p2.id
    finally:
        db.close()

    assert client.post(
        f"/api/v1/negotiator/public/{valid_tok}/requests",
        json={"title": "Valid Client Req", "request_text": "We need an iOS mobile application."},
    ).status_code == 201
    assert client.get(f"/api/v1/negotiator/public/{valid_tok}/requests").status_code == 200
    assert client.get(f"/api/v1/negotiator/public/{exp_tok}/requests").status_code == 410
    assert client.get(f"/api/v1/negotiator/public/{rev_tok}/requests").status_code == 410
    assert client.get("/api/v1/negotiator/public/invalid-tok/requests").status_code == 404
    assert client.get(f"/api/v1/negotiator/{p2_id}/requests", headers=h1).status_code == 404


def test_transaction_rollback_and_approved_brief_integrity(monkeypatch):
    u1_id, h1 = _create_user_and_headers("neg_rollback@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Rollback Project", status="approved")
        db.add(p)
        db.commit()
        db.refresh(p)
        b = Brief(project_id=p.id, title="Approved", content_markdown="# Scope\nFixed", version=1, status="approved")
        db.add(b)
        db.commit()
        db.refresh(b)
        p_id, b_id = p.id, b.id
    finally:
        db.close()

    cr = client.post(
        f"/api/v1/negotiator/{p_id}/analyze",
        json={"title": "Add SSO", "request_text": "We need a new SSO integration module."},
        headers=h1,
    ).json()

    from app.services import negotiator_service
    from sqlalchemy.orm import Session

    def failing_commit(self):
        raise RuntimeError("Simulated DB commit failure")

    monkeypatch.setattr(Session, "commit", failing_commit)
    try:
        try:
            db_fail = SessionLocal()
            from app.schemas.negotiator import ChangeRequestDecisionPayload
            negotiator_service.decide_change_request(
                db_fail, cr["id"], ChangeRequestDecisionPayload(decision="accepted"), u1_id
            )
        except RuntimeError:
            db_fail.rollback()
        finally:
            db_fail.close()
    finally:
        monkeypatch.undo()

    db = SessionLocal()
    try:
        brief = db.query(Brief).filter(Brief.id == b_id).first()
        assert brief.content_markdown == "# Scope\nFixed"
        assert db.query(ScopeChange).filter(ScopeChange.project_id == p_id).count() == 0
    finally:
        db.close()
