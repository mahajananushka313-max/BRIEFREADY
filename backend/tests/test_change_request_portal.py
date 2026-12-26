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

client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Portal Tester",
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


def test_client_change_request_comments_internal_isolation_and_withdraw():
    u1_id, h1 = _create_user_and_headers("cr_portal_u1@example.com")
    raw_tok = f"cr-portal-{uuid4()}"
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="CR Portal Project", status="approved")
        db.add(p)
        db.commit()
        db.refresh(p)
        db.add(ClientShareSession(
            project_id=p.id,
            created_by_user_id=u1_id,
            token_hash=_hash_token(raw_tok),
            expires_at=datetime.now(timezone.utc) + timedelta(days=3),
        ))
        db.commit()
    finally:
        db.close()

    # 1. Client submits change request
    cr_res = client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests",
        json={"title": "Add Dark Mode", "request_text": "We would like a dark mode theme option."},
    )
    assert cr_res.status_code == 201
    cr_id = cr_res.json()["id"]

    # 2. Owner posts an internal note and a public comment
    assert client.post(
        f"/api/v1/negotiator/requests/{cr_id}/comments",
        json={"body": "Internal margin note", "is_internal": True},
        headers=h1,
    ).status_code == 201
    assert client.post(
        f"/api/v1/negotiator/requests/{cr_id}/comments",
        json={"body": "We are reviewing this!", "is_internal": False},
        headers=h1,
    ).status_code == 201

    # 3. Public endpoint must NEVER return internal notes
    pub_comments = client.get(f"/api/v1/negotiator/public/{raw_tok}/requests/{cr_id}/comments").json()
    assert len(pub_comments) == 1
    assert pub_comments[0]["body"] == "We are reviewing this!"

    # 4. Client posts a reply (is_internal forced False even if client sends True)
    cli_comment = client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests/{cr_id}/comments",
        json={"body": "Thanks!", "author_name": "Client", "is_internal": True},
    )
    assert cli_comment.status_code == 201
    assert cli_comment.json()["is_internal"] is False

    # 5. Client withdraws pending request
    wd = client.post(f"/api/v1/negotiator/public/{raw_tok}/requests/{cr_id}/withdraw")
    assert wd.status_code == 200
    assert wd.json()["status"] == "withdrawn"

    # 6. Terminal state blocks subsequent owner decision (409)
    assert client.patch(
        f"/api/v1/negotiator/requests/{cr_id}/decision",
        json={"decision": "accepted"},
        headers=h1,
    ).status_code == 409


def test_post_decision_withdraw_blocked_and_token_security():
    u1_id, h1 = _create_user_and_headers("cr_sec_u1@example.com")
    raw_tok = f"cr-sec-{uuid4()}"
    exp_tok = f"cr-exp-{uuid4()}"
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="CR Sec Project", status="approved")
        db.add(p)
        db.commit()
        db.refresh(p)
        now = datetime.now(timezone.utc)
        db.add_all([
            ClientShareSession(project_id=p.id, token_hash=_hash_token(raw_tok), expires_at=now + timedelta(days=2)),
            ClientShareSession(project_id=p.id, token_hash=_hash_token(exp_tok), expires_at=now - timedelta(days=1)),
        ])
        db.commit()
        p_id = p.id
    finally:
        db.close()

    cr_id = client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests",
        json={"title": "Add Export", "request_text": "We need CSV export for reports."},
    ).json()["id"]

    assert client.patch(
        f"/api/v1/negotiator/requests/{cr_id}/decision",
        json={"decision": "rejected"},
        headers=h1,
    ).status_code == 200

    # Withdraw after final decision blocked (409)
    assert client.post(f"/api/v1/negotiator/public/{raw_tok}/requests/{cr_id}/withdraw").status_code == 409
    # Expired token rejected (410)
    assert client.get(f"/api/v1/negotiator/public/{exp_tok}/requests").status_code == 410


def test_public_attachment_upload_and_validation():
    u1_id, _ = _create_user_and_headers("cr_att_u1@example.com")
    raw_tok = f"cr-att-{uuid4()}"
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="CR Attach Project", status="approved")
        db.add(p)
        db.commit()
        db.refresh(p)
        db.add(ClientShareSession(
            project_id=p.id, token_hash=_hash_token(raw_tok), expires_at=datetime.now(timezone.utc) + timedelta(days=2)
        ))
        db.commit()
    finally:
        db.close()

    cr_id = client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests",
        json={"title": "Attach Spec", "request_text": "Please review the attached specification."},
    ).json()["id"]

    ok = client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests/{cr_id}/attachments",
        files={"file": ("spec.txt", b"Detailed spec", "text/plain")},
    )
    assert ok.status_code == 201
    assert ok.json()["filename"] == "spec.txt"

    bad = client.post(
        f"/api/v1/negotiator/public/{raw_tok}/requests/{cr_id}/attachments",
        files={"file": ("bad.exe", b"MZ", "application/octet-stream")},
    )
    assert bad.status_code in {400, 415, 422}
