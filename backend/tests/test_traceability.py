from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.lifecycle import AcceptanceCriterion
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
                full_name="Traceability Tester",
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


def test_dependency_types_and_deletion():
    u1_id, h1 = _create_user_and_headers("trace_types@example.com")
    db = SessionLocal()
    try:
        p = Project(user_id=u1_id, name="Dep Types Project", status="draft")
        db.add(p)
        db.commit()
        db.refresh(p)
        r1 = Requirement(project_id=p.id, title="Req A", status="confirmed")
        r2 = Requirement(project_id=p.id, title="Req B", status="confirmed")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)
        p_id, r1_id, r2_id = p.id, r1.id, r2.id
    finally:
        db.close()

    dep_ids = []
    for dtype in ("depends_on", "conflicts_with", "relates_to"):
        res = client.post(
            f"/api/v1/traceability/{p_id}/dependencies",
            json={"source_requirement_id": r1_id, "target_requirement_id": r2_id, "dependency_type": dtype},
            headers=h1,
        )
        assert res.status_code == 201
        dep_ids.append(res.json()["id"])

    del_res = client.delete(f"/api/v1/traceability/dependencies/{dep_ids[0]}", headers=h1)
    assert del_res.status_code == 204


def test_dependency_cycle_self_duplicate_and_cross_project_prevention():
    u1_id, h1 = _create_user_and_headers("trace_cycles@example.com")
    u2_id, _ = _create_user_and_headers("trace_cycles_u2@example.com")
    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Cycle Project", status="draft")
        p2 = Project(user_id=u2_id, name="Other Project", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)
        r1 = Requirement(project_id=p1.id, title="R1", status="confirmed")
        r2 = Requirement(project_id=p1.id, title="R2", status="confirmed")
        r_other = Requirement(project_id=p2.id, title="ROther", status="confirmed")
        db.add_all([r1, r2, r_other])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)
        db.refresh(r_other)
        p1_id, r1_id, r2_id, r_other_id = p1.id, r1.id, r2.id, r_other.id
    finally:
        db.close()

    assert client.post(
        f"/api/v1/traceability/{p1_id}/dependencies",
        json={"source_requirement_id": r1_id, "target_requirement_id": r1_id, "dependency_type": "depends_on"},
        headers=h1,
    ).status_code == 422

    assert client.post(
        f"/api/v1/traceability/{p1_id}/dependencies",
        json={"source_requirement_id": r1_id, "target_requirement_id": r_other_id, "dependency_type": "depends_on"},
        headers=h1,
    ).status_code == 404

    assert client.post(
        f"/api/v1/traceability/{p1_id}/dependencies",
        json={"source_requirement_id": r2_id, "target_requirement_id": r1_id, "dependency_type": "depends_on"},
        headers=h1,
    ).status_code == 201

    assert client.post(
        f"/api/v1/traceability/{p1_id}/dependencies",
        json={"source_requirement_id": r2_id, "target_requirement_id": r1_id, "dependency_type": "depends_on"},
        headers=h1,
    ).status_code == 409

    assert client.post(
        f"/api/v1/traceability/{p1_id}/dependencies",
        json={"source_requirement_id": r1_id, "target_requirement_id": r2_id, "dependency_type": "depends_on"},
        headers=h1,
    ).status_code == 409


def test_coverage_zero_denominators_and_unverified_evidence():
    u1_id, h1 = _create_user_and_headers("trace_cov@example.com")
    db = SessionLocal()
    try:
        empty_p = Project(user_id=u1_id, name="Empty Trace Project", status="draft")
        p = Project(user_id=u1_id, name="Coverage Project", status="draft")
        db.add_all([empty_p, p])
        db.commit()
        db.refresh(empty_p)
        db.refresh(p)

        doc = SourceDocument(project_id=p.id, filename="spec.txt", extracted_text="Users log in with email.")
        db.add(doc)
        db.commit()
        db.refresh(doc)

        r1 = Requirement(project_id=p.id, title="Verified Req", status="confirmed")
        r2 = Requirement(project_id=p.id, title="Unverified Req", status="confirmed")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)

        ev1 = Evidence(
            project_id=p.id, requirement_id=r1.id, source_document_id=doc.id,
            excerpt="log in", start_offset=6, end_offset=12, verification_status="verified",
        )
        ev2 = Evidence(
            project_id=p.id, requirement_id=r2.id, source_document_id=doc.id,
            excerpt="email", start_offset=18, end_offset=23, verification_status="unverified",
        )
        deliv = Deliverable(project_id=p.id, title="Auth Module", status="pending")
        db.add_all([ev1, ev2, deliv])
        db.commit()
        db.refresh(deliv)

        crit = AcceptanceCriterion(
            project_id=p.id, deliverable_id=deliv.id, requirement_id=r1.id,
            title="Login works", status="satisfied",
        )
        db.add(crit)
        db.commit()
        empty_id, p_id = empty_p.id, p.id
    finally:
        db.close()

    empty_res = client.get(f"/api/v1/traceability/{empty_id}", headers=h1).json()
    assert empty_res["coverage"]["total_requirements"] == 0
    assert empty_res["coverage"]["overall_traceability_pct"] == 0

    cov_res = client.get(f"/api/v1/traceability/{p_id}", headers=h1).json()
    assert cov_res["coverage"]["req_to_evidence_pct"] == 50
    assert cov_res["coverage"]["req_to_deliverable_pct"] == 50
    assert cov_res["coverage"]["deliverable_to_criteria_pct"] == 100
    assert cov_res["coverage"]["overall_traceability_pct"] == 50
    statuses = {row["requirement_title"]: row["traceability_status"] for row in cov_res["matrix"]}
    assert statuses["Verified Req"] == "fully_traceable"
    assert statuses["Unverified Req"] == "partial"


def test_traceability_cross_user_isolation():
    _, h1 = _create_user_and_headers("trace_iso_u1@example.com")
    u2_id, _ = _create_user_and_headers("trace_iso_u2@example.com")
    db = SessionLocal()
    try:
        p2 = Project(user_id=u2_id, name="Private Project", status="draft")
        db.add(p2)
        db.commit()
        db.refresh(p2)
        p2_id = p2.id
    finally:
        db.close()

    assert client.get(f"/api/v1/traceability/{p2_id}", headers=h1).status_code == 404
