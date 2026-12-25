from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.brief import Brief
from app.models.clarification import Clarification
from app.models.client_share import ClientShareSession
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.source_document import SourceDocument
from app.models.user import User

init_db()
client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Round3 Tester",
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


def test_round3_client_sharing_clarification_and_approval_workflow():
    user_id, headers = _create_user_and_headers("r3_client@example.com")
    db = SessionLocal()
    try:
        proj = Project(user_id=user_id, name="Round 3 Portal Project", status="draft")
        db.add(proj)
        db.commit()
        db.refresh(proj)

        req = Requirement(
            project_id=proj.id,
            title="Payment Gateway",
            description="Need payment integration",
            status="needs_clarification",
        )
        db.add(req)
        db.commit()
        db.refresh(req)

        clarif = Clarification(
            project_id=proj.id,
            requirement_id=req.id,
            question="Which payment gateway should be used?",
            status="open",
            priority="high",
        )
        brief = Brief(
            project_id=proj.id,
            title="Initial Brief",
            content_markdown="# Brief\nScope details.",
            version=1,
            status="draft",
        )
        db.add_all([clarif, brief])
        db.commit()
        db.refresh(clarif)
        project_id = proj.id
        clarif_id = clarif.id
    finally:
        db.close()

    # 1. Create share link
    share_res = client.post(
        f"/api/v1/client-portal/shares/{project_id}",
        json={"label": "Client Review", "expires_in_days": 7},
        headers=headers,
    )
    assert share_res.status_code == 201
    share_data = share_res.json()
    raw_token = share_data["share_token"]
    share_id = share_data["id"]

    # Verify raw token is NOT stored in DB
    db = SessionLocal()
    try:
        saved_share = db.query(ClientShareSession).filter(ClientShareSession.id == share_id).first()
        assert saved_share is not None
        assert saved_share.token_hash != raw_token
        assert len(saved_share.token_hash) == 64
    finally:
        db.close()

    # 2. Invalid token rejected
    bad_res = client.get("/api/v1/client-portal/public/nonexistent-token-123")
    assert bad_res.status_code == 404

    # 3. Public portal loads
    pub_res = client.get(f"/api/v1/client-portal/public/{raw_token}")
    assert pub_res.status_code == 200
    assert pub_res.json()["open_clarifications_count"] == 1

    # 4. Approval blocked while clarification is open
    blocked_app = client.post(
        f"/api/v1/client-portal/public/{raw_token}/approve",
        json={"decision": "approved", "client_name": "Acme Client"},
    )
    assert blocked_app.status_code == 409

    # 5. Client answers clarification
    ans_res = client.post(
        f"/api/v1/client-portal/public/{raw_token}/clarifications/{clarif_id}/answer",
        json={"answer": "Use Stripe for all card payments.", "client_name": "Acme Client"},
    )
    assert ans_res.status_code == 200
    assert ans_res.json()["status"] == "answered"

    # 6. Approval succeeds now
    ok_app = client.post(
        f"/api/v1/client-portal/public/{raw_token}/approve",
        json={"decision": "approved", "client_name": "Acme Client", "client_email": "client@acme.com"},
    )
    assert ok_app.status_code == 200
    assert ok_app.json()["status"] == "approved"

    # 7. Revoke link -> subsequent access returns 410
    rev_res = client.delete(f"/api/v1/client-portal/shares/{share_id}/revoke", headers=headers)
    assert rev_res.status_code == 200
    gone_res = client.get(f"/api/v1/client-portal/public/{raw_token}")
    assert gone_res.status_code == 410


def test_round3_evidencetrace_scopeguard_and_readycheck():
    user_id, headers = _create_user_and_headers("r3_scope@example.com")
    db = SessionLocal()
    try:
        proj = Project(user_id=user_id, name="Scope & Evidence Project", status="draft")
        db.add(proj)
        db.commit()
        db.refresh(proj)

        doc = SourceDocument(
            project_id=proj.id,
            filename="notes.txt",
            extracted_text="The mobile app must work offline. However, all data must require a live cloud connection.",
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        r1 = Requirement(project_id=proj.id, title="Offline Mode", description="App must work offline", status="confirmed")
        r2 = Requirement(project_id=proj.id, title="Cloud Only", description="Requires live cloud connection", status="confirmed")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)

        ev_valid = Evidence(
            project_id=proj.id,
            requirement_id=r1.id,
            source_document_id=doc.id,
            excerpt="must work offline",
            start_offset=15,
            end_offset=32,
        )
        ev_bad = Evidence(
            project_id=proj.id,
            requirement_id=r2.id,
            source_document_id=doc.id,
            excerpt="nonexistent fabricated quote",
            start_offset=0,
            end_offset=10,
        )
        db.add_all([ev_valid, ev_bad])
        db.commit()
        project_id = proj.id
    finally:
        db.close()

    # EvidenceTrace verification
    ev_res = client.post(f"/api/v1/evidence/verify/{project_id}", headers=headers)
    assert ev_res.status_code == 200
    statuses = {item["excerpt"]: item["verification_status"] for item in ev_res.json()}
    assert statuses["must work offline"] == "verified"
    assert statuses["nonexistent fabricated quote"] == "unsupported"

    # ScopeGuard conflict detection
    scope_res = client.post(f"/api/v1/scope/{project_id}/analyze", headers=headers)
    assert scope_res.status_code == 200
    issues = scope_res.json()
    assert any(i["issue_type"] == "conflict" for i in issues)

    # ReadyCheck deterministic score
    ready_res = client.get(f"/api/v1/scope/{project_id}/readiness", headers=headers)
    assert ready_res.status_code == 200
    ready = ready_res.json()
    assert 0 <= ready["score"] <= 100
    assert len(ready["blockers"]) >= 1
