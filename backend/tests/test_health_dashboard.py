from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.project import Project
from app.models.scope_issue import ScopeIssue
from app.models.user import User
from app.services.health_service import _compute_health_status

client = TestClient(app)


def _create_user_and_headers(email: str, role: str = "USER") -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Health Tester",
                password_hash=hash_password("TestPass123!"),
                role=role,
                email_verified=True,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        token = create_access_token(user.id, user.role, user.token_version)
        return user.id, {"Authorization": f"Bearer {token}"}
    finally:
        db.close()


def test_health_status_precedence_and_boundaries():
    # Blocked: readiness 39 with requirements
    st, _ = _compute_health_status(
        readiness_score=39, total_reqs=2, open_conflicts=0, critical_issues=0,
        open_clarifications=0, open_scope_issues=0, requires_reapproval=False,
        unverified_evidence=0, total_evidence=0,
    )
    assert st == "Blocked"

    # At Risk: readiness 40 (boundary) and 69
    for score in (40, 69):
        st, _ = _compute_health_status(
            readiness_score=score, total_reqs=2, open_conflicts=0, critical_issues=0,
            open_clarifications=0, open_scope_issues=0, requires_reapproval=False,
            unverified_evidence=0, total_evidence=0,
        )
        assert st == "At Risk"

    # Needs Attention: readiness 70 (boundary) and 89
    for score in (70, 89):
        st, _ = _compute_health_status(
            readiness_score=score, total_reqs=2, open_conflicts=0, critical_issues=0,
            open_clarifications=0, open_scope_issues=0, requires_reapproval=False,
            unverified_evidence=0, total_evidence=0,
        )
        assert st == "Needs Attention"

    # Healthy: readiness 90 (boundary) with no blockers
    st, _ = _compute_health_status(
        readiness_score=90, total_reqs=2, open_conflicts=0, critical_issues=0,
        open_clarifications=0, open_scope_issues=0, requires_reapproval=False,
        unverified_evidence=0, total_evidence=0,
    )
    assert st == "Healthy"


def test_health_thresholds_evidence_clarifications_and_reapproval():
    # Unverified evidence > 50% -> At Risk
    st, _ = _compute_health_status(
        readiness_score=92, total_reqs=2, open_conflicts=0, critical_issues=0,
        open_clarifications=0, open_scope_issues=0, requires_reapproval=False,
        unverified_evidence=2, total_evidence=3,
    )
    assert st == "At Risk"

    # 3+ open clarifications -> At Risk; 1 open clarification -> Needs Attention
    st3, _ = _compute_health_status(
        readiness_score=95, total_reqs=2, open_conflicts=0, critical_issues=0,
        open_clarifications=3, open_scope_issues=0, requires_reapproval=False,
        unverified_evidence=0, total_evidence=0,
    )
    assert st3 == "At Risk"

    st1, _ = _compute_health_status(
        readiness_score=95, total_reqs=2, open_conflicts=0, critical_issues=0,
        open_clarifications=1, open_scope_issues=0, requires_reapproval=False,
        unverified_evidence=0, total_evidence=0,
    )
    assert st1 == "Needs Attention"

    # Reapproval required -> At Risk
    st_re, _ = _compute_health_status(
        readiness_score=95, total_reqs=2, open_conflicts=0, critical_issues=0,
        open_clarifications=0, open_scope_issues=0, requires_reapproval=True,
        unverified_evidence=0, total_evidence=0,
    )
    assert st_re == "At Risk"


def test_portfolio_and_project_health_calculation_and_isolation():
    u1_id, h1 = _create_user_and_headers("health_u1@example.com")
    u2_id, h2 = _create_user_and_headers("health_u2@example.com")
    _, h_admin = _create_user_and_headers("health_admin@example.com", role="ADMIN")

    db = SessionLocal()
    try:
        p1 = Project(user_id=u1_id, name="Blocked Health Project", status="draft")
        p2 = Project(user_id=u2_id, name="Other User Project", status="draft")
        db.add_all([p1, p2])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)

        conflict = ScopeIssue(
            project_id=p1.id,
            issue_type="conflict",
            severity="critical",
            title="Offline vs Cloud conflict",
            description="Conflicting requirements",
            status="open",
        )
        db.add(conflict)
        db.commit()
        p1_id, p2_id = p1.id, p2.id
    finally:
        db.close()

    # Portfolio for u1 with health_status filter
    port_res = client.get("/api/v1/health/portfolio?health_status=Blocked", headers=h1)
    assert port_res.status_code == 200
    port = port_res.json()
    assert port["kpis"]["total_projects"] >= 1
    assert all(p["health_status"] == "Blocked" for p in port["projects"])

    # Individual project health
    proj_res = client.get(f"/api/v1/health/projects/{p1_id}", headers=h1)
    assert proj_res.status_code == 200
    assert proj_res.json()["health_status"] == "Blocked"
    assert proj_res.json()["open_conflicts"] == 1

    # Cross-user isolation
    forbidden_res = client.get(f"/api/v1/health/projects/{p2_id}", headers=h1)
    assert forbidden_res.status_code in {403, 404}

    # Owner u2 can access p2
    u2_res = client.get(f"/api/v1/health/projects/{p2_id}", headers=h2)
    assert u2_res.status_code == 200
