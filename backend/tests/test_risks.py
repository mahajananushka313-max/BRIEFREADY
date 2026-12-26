from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.evidence import Evidence
from app.models.lifecycle import RequirementDependency
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.scope_issue import ScopeIssue
from app.models.source_document import SourceDocument
from app.models.user import User
from app.services.risk_service import compute_risk_score

client = TestClient(app)


def _create_user_and_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Risk Tester",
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


def test_risk_matrix_all_25_combinations():
    for p in range(1, 6):
        for i in range(1, 6):
            score, sev = compute_risk_score(p, i)
            assert score == p * i * 4
            if score >= 75:
                assert sev == "Critical"
            elif score >= 50:
                assert sev == "High"
            elif score >= 25:
                assert sev == "Moderate"
            else:
                assert sev == "Low"


def test_dependency_risk_and_evidence_risk_scoring():
    u1_id, h1 = _create_user_and_headers("risk_dep@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Dep & Ev Risk Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)

        doc = SourceDocument(project_id=p.id, filename="doc.txt", extracted_text="Sample text.")
        db.add(doc)
        db.commit()
        db.refresh(doc)

        r1 = Requirement(project_id=p.id, title="R1", status="confirmed")
        r2 = Requirement(project_id=p.id, title="R2", status="needs_clarification")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)

        # depends_on incomplete r2 -> triggers Dependency Risk
        dep = RequirementDependency(
            project_id=p.id, source_requirement_id=r1.id, target_requirement_id=r2.id, dependency_type="depends_on"
        )
        # unsupported evidence -> triggers High Evidence Risk (64)
        ev = Evidence(
            project_id=p.id, requirement_id=r1.id, source_document_id=doc.id,
            excerpt="missing", start_offset=0, end_offset=5, verification_status="unsupported",
        )
        db.add_all([dep, ev])
        db.commit()
        p_id = p.id
    finally:
        db.close()

    res = client.post(f"/api/v1/risks/{p_id}/assess", headers=h1)
    assert res.status_code == 200
    by_fp = {r["fingerprint"]: r for r in res.json()["risks"]}
    assert "dependency_risk" in by_fp
    assert by_fp["dependency_risk"]["category"] == "Dependency Risk"
    assert by_fp["unverified_evidence"]["severity"] == "High"
    assert by_fp["unverified_evidence"]["risk_score"] == 64


def test_risk_history_portfolio_overview_and_isolation():
    u1_id, h1 = _create_user_and_headers("risk_hist_u1@example.com")
    u2_id, _ = _create_user_and_headers("risk_hist_u2@example.com")
    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="History Risk Project", status="draft")
        p2 = Project(user_id=u2_id, name="Other Risk Project", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)

        db.add(ScopeIssue(
            project_id=p1.id, issue_type="conflict", severity="critical",
            title="Conflict", description="Conflict", status="open",
        ))
        db.commit()
        p1_id, p2_id = p1.id, p2.id
    finally:
        db.close()

    d1 = client.post(f"/api/v1/risks/{p1_id}/assess", headers=h1).json()
    risk_id = next(r["id"] for r in d1["risks"] if r["fingerprint"] == "scope_conflicts")

    # Resolve & update mitigation
    client.patch(
        f"/api/v1/risks/item/{risk_id}",
        json={"status": "resolved", "mitigation": "Manual plan"},
        headers=h1,
    )
    # Re-assess -> reopens
    client.post(f"/api/v1/risks/{p1_id}/assess", headers=h1)

    hist = client.get(f"/api/v1/risks/item/{risk_id}/history", headers=h1).json()
    event_types = {e["event_type"] for e in hist}
    assert {"created", "resolved", "mitigation_updated", "reopened"}.issubset(event_types)

    # Portfolio overview
    port = client.get("/api/v1/risks/portfolio/overview?severity=Critical", headers=h1).json()
    assert port["critical"] >= 1

    # Cross-user isolation
    assert client.get(f"/api/v1/risks/{p2_id}", headers=h1).status_code == 404
