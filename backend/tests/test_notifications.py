from datetime import datetime, timedelta, timezone
from uuid import uuid4
from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.client_share import ClientShareSession
from app.models.project import Project
from app.models.user import User
from app.services.client_portal_service import _hash_token
from app.services.notification_service import create_notification

client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Notif Tester",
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


def test_notifications_lifecycle_dedup_and_isolation():
    u1_id, h1 = _create_user_and_headers("notif_u1@example.com")
    u2_id, h2 = _create_user_and_headers("notif_u2@example.com")
    raw_tok = f"notif-tok-{uuid4()}"

    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Notif Project", status="approved")
        db.add(p1)
        db.commit()
        db.refresh(p1)
        db.add(ClientShareSession(
            project_id=p1.id, token_hash=_hash_token(raw_tok), expires_at=datetime.now(timezone.utc) + timedelta(days=2)
        ))
        # Deduplication check
        ek = f"dedup-{uuid4()}"
        create_notification(db, project_id=p1.id, event_type="risk_critical", title="Critical Risk", event_key=ek)
        create_notification(db, project_id=p1.id, event_type="risk_critical", title="Critical Risk", event_key=ek)
        db.commit()
    finally:
        db.close()

    # Client submits change request -> triggers notification for u1
    assert client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests",
        json={"title": "Add Export", "request_text": "We need a new PDF export option."},
    ).status_code == 201

    res = client.get("/api/v1/notifications", headers=h1)
    assert res.status_code == 200
    data = res.json()
    assert data["unread_count"] >= 2
    n_id = data["items"][0]["id"]

    # Cross-user isolation: u2 cannot read/mark/delete u1's notification
    assert client.patch(f"/api/v1/notifications/{n_id}/read", headers=h2).status_code == 404
    assert client.delete(f"/api/v1/notifications/{n_id}", headers=h2).status_code == 404

    # Mark read & mark all read & delete
    assert client.patch(f"/api/v1/notifications/{n_id}/read", headers=h1).json()["is_read"] is True
    assert client.post("/api/v1/notifications/read-all", headers=h1).status_code == 200
    assert client.get("/api/v1/notifications", headers=h1).json()["unread_count"] == 0
    assert client.delete(f"/api/v1/notifications/{n_id}", headers=h1).status_code == 204


def test_notification_triggers_clarification_approval_reapproval_and_evidence():
    from app.models.brief import Brief
    from app.models.clarification import Clarification
    from app.models.evidence import Evidence
    from app.models.requirement import Requirement
    from app.models.source_document import SourceDocument

    u1_id, h1 = _create_user_and_headers("notif_trig_u1@example.com")
    raw_tok = f"notif-trig-{uuid4()}"
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Trigger Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        db.add(ClientShareSession(
            project_id=p.id, token_hash=_hash_token(raw_tok), expires_at=datetime.now(timezone.utc) + timedelta(days=2)
        ))
        clarif = Clarification(project_id=p.id, question="Confirm scope?", status="open", priority="high")
        brief = Brief(project_id=p.id, title="Brief", content_markdown="# Scope", version=1, status="draft")
        doc = SourceDocument(project_id=p.id, filename="s.txt", extracted_text="Actual text.")
        req = Requirement(project_id=p.id, title="R1", status="confirmed")
        db.add_all([clarif, brief, doc, req])
        db.commit()
        db.refresh(clarif)
        db.refresh(doc)
        db.refresh(req)
        ev = Evidence(
            project_id=p.id, requirement_id=req.id, source_document_id=doc.id,
            excerpt="nonexistent quote", start_offset=0, end_offset=5,
        )
        db.add(ev)
        db.commit()
        p_id, clarif_id = p.id, clarif.id
    finally:
        db.close()

    # 1. Client answers clarification -> clarification_answered
    assert client.post(
        f"/api/v1/client-portal/public/{raw_tok}/clarifications/{clarif_id}/answer",
        json={"answer": "Confirmed!"},
    ).status_code == 200

    # 2. Client approves brief -> brief_approved
    assert client.post(
        f"/api/v1/client-portal/public/{raw_tok}/approve",
        json={"decision": "approved", "client_name": "Client"},
    ).status_code == 200

    # 3. Scope change on approved project -> reapproval_required
    assert client.post(
        f"/api/v1/lifecycle/{p_id}/scope-changes",
        json={"change_type": "added", "title": "New Module"},
        headers=h1,
    ).status_code == 201

    # 4. EvidenceTrace verify -> evidence_unsupported
    assert client.post(f"/api/v1/evidence/verify/{p_id}", headers=h1).status_code == 200

    notifs = client.get("/api/v1/notifications", headers=h1).json()["items"]
    types = {n["event_type"] for n in notifs}
    assert {"clarification_answered", "brief_approved", "reapproval_required", "evidence_unsupported"}.issubset(types)


def test_notification_recipient_resolution_and_collaborator_isolation():
    from app.models.collaboration import ProjectCollaborator

    owner_id, h_owner = _create_user_and_headers("notif_owner@example.com")
    accepted_id, h_accepted = _create_user_and_headers("notif_accepted@example.com")
    pending_id, h_pending = _create_user_and_headers("notif_pending@example.com")
    declined_id, h_declined = _create_user_and_headers("notif_declined@example.com")
    revoked_id, h_revoked = _create_user_and_headers("notif_revoked@example.com")
    unrelated_id, h_unrelated = _create_user_and_headers("notif_unrelated@example.com")

    db = SessionLocal()
    try:
        p = Project(user_id=owner_id, name="Collab Notif Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)

        db.add_all([
            ProjectCollaborator(project_id=p.id, user_id=accepted_id, role="freelancer", status="accepted", invited_by=owner_id),
            ProjectCollaborator(project_id=p.id, user_id=pending_id, role="freelancer", status="pending", invited_by=owner_id),
            ProjectCollaborator(project_id=p.id, user_id=declined_id, role="freelancer", status="declined", invited_by=owner_id),
            ProjectCollaborator(project_id=p.id, user_id=revoked_id, role="freelancer", status="revoked", invited_by=owner_id),
        ])
        db.commit()

        ek = f"collab-ev-{uuid4()}"
        # Actor is owner -> owner excluded, accepted collaborator receives, others excluded
        create_notification(
            db,
            project_id=p.id,
            event_type="brief_approved",
            title="Brief Approved",
            event_key=ek,
            actor_user_id=owner_id,
        )
        # Repeated call with same event_key -> no duplicate
        create_notification(
            db,
            project_id=p.id,
            event_type="brief_approved",
            title="Brief Approved",
            event_key=ek,
            actor_user_id=owner_id,
        )
        db.commit()
        p_id = p.id
    finally:
        db.close()

    accepted_items = [n for n in client.get("/api/v1/notifications", headers=h_accepted).json()["items"] if n["project_id"] == p_id]
    assert len(accepted_items) == 1
    assert accepted_items[0]["event_type"] == "brief_approved"

    for headers in (h_owner, h_pending, h_declined, h_revoked, h_unrelated):
        items = [n for n in client.get("/api/v1/notifications", headers=headers).json()["items"] if n["project_id"] == p_id]
        assert items == []


def test_collaboration_and_discovery_notification_triggers():
    # Register client & 2 freelancers
    c_email = f"notif_c_{uuid4().hex[:6]}@example.com"
    f1_email = f"notif_f1_{uuid4().hex[:6]}@example.com"
    f2_email = f"notif_f2_{uuid4().hex[:6]}@example.com"

    def _reg(email: str, role: str) -> dict[str, str]:
        r = client.post("/api/v1/auth/register", json={"email": email, "password": "Password123!", "full_name": role})
        assert r.status_code == 201
        h = {"Authorization": f"Bearer {r.json()['access_token']}"}
        assert client.post("/api/v1/auth/select-role", headers=h, json={"account_role": role}).status_code == 200
        return h

    hc = _reg(c_email, "client")
    hf1 = _reg(f1_email, "freelancer")
    hf2 = _reg(f2_email, "freelancer")

    p_res = client.post("/api/v1/projects", headers=hc, json={"name": "Notif Events Project"})
    assert p_res.status_code == 201
    pid = p_res.json()["id"]
    assert client.post(f"/api/v1/projects/{pid}/publish", headers=hc).status_code == 200

    # 1. Collaboration: invite f1 -> accept; invite f2 -> decline; invite f2 -> revoke
    inv1 = client.post(f"/api/v1/projects/{pid}/invitations", headers=hc, json={"email": f1_email}).json()["id"]
    assert client.post(f"/api/v1/collaboration/invitations/{inv1}/accept", headers=hf1).status_code == 200

    p_dec_id = client.post("/api/v1/projects", headers=hc, json={"name": "Notif Decline Project"}).json()["id"]
    inv2 = client.post(f"/api/v1/projects/{p_dec_id}/invitations", headers=hc, json={"email": f2_email}).json()["id"]
    assert client.post(f"/api/v1/collaboration/invitations/{inv2}/decline", headers=hf2).status_code == 200

    inv3 = client.post(f"/api/v1/projects/{p_dec_id}/invitations", headers=hc, json={"email": f2_email}).json()["id"]
    assert client.post(f"/api/v1/projects/{p_dec_id}/invitations/{inv3}/revoke", headers=hc).status_code == 200

    # 2. Discovery: f2 applies -> withdraws; f2 applies again -> rejected; f2 applies on p2 -> accepted
    assert client.post(f"/api/v1/projects/{p_dec_id}/publish", headers=hc).status_code == 200
    app_wd = client.post(
        f"/api/v1/discovery/projects/{p_dec_id}/apply",
        headers=hf2,
        json={"cover_note": "I am an experienced freelancer ready to help with this project."},
    ).json()["id"]
    assert client.post(f"/api/v1/discovery/applications/{app_wd}/withdraw", headers=hf2).status_code == 200

    app_rej = client.post(
        f"/api/v1/discovery/projects/{p_dec_id}/apply",
        headers=hf2,
        json={"cover_note": "Applying again with detailed experience for this project."},
    ).json()["id"]
    assert client.post(f"/api/v1/projects/{p_dec_id}/applications/{app_rej}/reject", headers=hc).status_code == 200

    p2_id = client.post("/api/v1/projects", headers=hc, json={"name": "Notif Accept Project"}).json()["id"]
    assert client.post(f"/api/v1/projects/{p2_id}/publish", headers=hc).status_code == 200
    app_acc = client.post(
        f"/api/v1/discovery/projects/{p2_id}/apply",
        headers=hf2,
        json={"cover_note": "Ready to collaborate and deliver this project on time."},
    ).json()["id"]
    assert client.post(f"/api/v1/projects/{p2_id}/applications/{app_acc}/select", headers=hc).status_code == 200

    c_types = {n["event_type"] for n in client.get("/api/v1/notifications", headers=hc).json()["items"]}
    f1_types = {n["event_type"] for n in client.get("/api/v1/notifications", headers=hf1).json()["items"]}
    f2_types = {n["event_type"] for n in client.get("/api/v1/notifications", headers=hf2).json()["items"]}

    assert {"collaboration_accepted", "collaboration_declined", "application_received", "application_withdrawn"}.issubset(c_types)
    assert "collaboration_invited" in f1_types
    assert {"collaboration_invited", "collaboration_revoked", "application_rejected", "application_accepted"}.issubset(f2_types)
