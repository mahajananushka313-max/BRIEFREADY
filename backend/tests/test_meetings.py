from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.brief import Brief
from app.models.project import Project
from app.models.requirement import Requirement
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
                full_name="Meeting Tester",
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


def test_all_eight_extraction_categories_and_speakers():
    u1_id, h1 = _create_user_and_headers("mtg_cats@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Categories Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        p_id = p.id
    finally:
        db.close()

    transcript = "\n".join([
        "Client: Users must log in with email.",
        "PM: We decided to launch MVP in Q2.",
        "Dev: Action item to configure CI pipeline.",
        "Client: Which payment gateway is TBD?",
        "Dev: There is a risk of third-party API delay.",
        "PM: Deliverable includes the admin dashboard.",
        "Client: Budget constraint is $50k.",
        "Client: We also want a native iOS app.",
    ])
    res = client.post(
        f"/api/v1/meetings/{p_id}/import",
        json={"title": "Full Categories", "raw_text": transcript},
        headers=h1,
    )
    assert res.status_code == 201
    cats = {e["category"] for e in res.json()["extractions"]}
    assert {
        "requirement", "decision", "action_item", "open_question",
        "risk", "deliverable", "constraint", "scope_change",
    }.issubset(cats)


def test_meeting_file_upload_supported_and_unsupported_formats():
    u1_id, h1 = _create_user_and_headers("mtg_file@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="File Upload Meeting", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        p_id = p.id
    finally:
        db.close()

    ok_res = client.post(
        f"/api/v1/meetings/{p_id}/import-file",
        data={"title": "TXT Upload"},
        files={"file": ("notes.txt", b"Client: Need SSO login.\nPM: Agreed on SSO.", "text/plain")},
        headers=h1,
    )
    assert ok_res.status_code == 201
    assert len(ok_res.json()["extractions"]) == 2

    bad_res = client.post(
        f"/api/v1/meetings/{p_id}/import-file",
        data={"title": "Bad Upload"},
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        headers=h1,
    )
    assert bad_res.status_code in {400, 415, 422}


def test_meeting_reconciliation_review_and_isolation():
    u1_id, h1 = _create_user_and_headers("mtg_u1@example.com")
    u2_id, _ = _create_user_and_headers("mtg_u2@example.com")
    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Meeting Project", status="approved")
        p2 = Project(user_id=u2_id, name="Private Meeting Project", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)

        db.add(Requirement(project_id=p1.id, title="Cloud Sync", description="Requires cloud connection", status="confirmed"))
        b = Brief(project_id=p1.id, title="Approved", content_markdown="# Scope\nCloud only", version=1, status="approved")
        db.add(b)
        db.commit()
        db.refresh(b)
        p1_id, p2_id, b_id = p1.id, p2.id, b.id
    finally:
        db.close()

    res = client.post(
        f"/api/v1/meetings/{p1_id}/import",
        json={
            "title": "Kickoff Call",
            "raw_text": "Client: We need offline support for field teams.\nPM: Payment gateway is TBD?",
        },
        headers=h1,
    )
    assert res.status_code == 201
    data = res.json()
    assert data["speaker_count"] == 2
    ext0 = data["extractions"][0]
    assert ext0["speaker"] == "Client"
    assert ext0["reconciliation_status"] == "contradiction"

    rev = client.patch(
        f"/api/v1/meetings/extractions/{ext0['id']}",
        json={"review_status": "clarification"},
        headers=h1,
    )
    assert rev.status_code == 200
    assert rev.json()["review_status"] == "clarification"

    db = SessionLocal()
    try:
        assert db.query(Brief).filter(Brief.id == b_id).first().content_markdown == "# Scope\nCloud only"
    finally:
        db.close()

    assert client.get(f"/api/v1/meetings/{p2_id}", headers=h1).status_code == 404
