from io import BytesIO
from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.brief import Brief
from app.models.lifecycle import ProjectRisk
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
                full_name="PDF Tester",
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


def test_pdf_export_full_client_internal_and_privacy():
    u1_id, h1 = _create_user_and_headers("pdf_priv@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Privacy PDF Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        db.add(ProjectRisk(
            project_id=p.id, fingerprint="internal_risk", category="Scope Risk",
            title="Internal Risk", description="Internal", probability=4, impact=5, risk_score=80, severity="Critical",
            mitigation="Internal secret mitigation", status="open",
        ))
        b = Brief(project_id=p.id, title="Brief v1", content_markdown="# Scope\nPublic details", version=1, status="draft")
        db.add(b)
        db.commit()
        db.refresh(b)
        b_id = b.id
    finally:
        db.close()

    for mode in ("full", "client", "internal"):
        res = client.get(f"/api/v1/briefs/{b_id}/export-pdf?mode={mode}", headers=h1)
        assert res.status_code == 200
        assert res.headers["content-type"] == "application/pdf"
        assert res.content.startswith(b"%PDF-")
        extracted = "".join(page.extract_text() or "" for page in PdfReader(BytesIO(res.content)).pages)
        if mode == "client":
            assert "Internal secret mitigation" not in extracted
        else:
            assert "Internal secret mitigation" in extracted


def test_pdf_export_historical_version_and_isolation():
    u1_id, h1 = _create_user_and_headers("pdf_hist_u1@example.com")
    u2_id, _ = _create_user_and_headers("pdf_hist_u2@example.com")
    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Hist PDF — α", status="approved")
        p2 = Project(user_id=u2_id, name="Private PDF", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)

        db.add(Requirement(project_id=p1.id, title="हिंदी परीक्षण", description="Long text " * 40, status="confirmed"))
        b1 = Brief(project_id=p1.id, title="Brief v1", content_markdown="# V1", version=1, status="approved")
        b2 = Brief(project_id=p1.id, title="Brief v2", content_markdown="# V2", version=2, status="draft")
        b_other = Brief(project_id=p2.id, title="Other", content_markdown="# Other", version=1, status="draft")
        db.add_all([b1, b2, b_other])
        db.commit()
        db.refresh(b1)
        db.refresh(b2)
        db.refresh(b_other)
        b1_id, b2_id, b_other_id = b1.id, b2.id, b_other.id
    finally:
        db.close()

    r1 = client.get(f"/api/v1/briefs/{b1_id}/export-pdf", headers=h1)
    assert r1.status_code == 200
    txt1 = "".join(page.extract_text() or "" for page in PdfReader(BytesIO(r1.content)).pages)
    assert "Version 1" in txt1
    assert "हिंदी" in txt1
    assert client.get(f"/api/v1/briefs/{b2_id}/export-pdf", headers=h1).status_code == 200
    assert client.get(f"/api/v1/briefs/{b_other_id}/export-pdf", headers=h1).status_code == 404
    assert client.get("/api/v1/briefs/nonexistent-id/export-pdf", headers=h1).status_code == 404
