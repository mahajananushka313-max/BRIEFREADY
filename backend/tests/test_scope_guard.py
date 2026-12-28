import uuid

from app.models.project import Project
from app.models.requirement import Requirement
from app.models.user import User
from app.services.scope_service import analyze_project_scope


def _seed_project(db_session):
    uid = str(uuid.uuid4())
    user = User(
        id=uid,
        email=f"sg-{uid[:8]}@example.com",
        full_name="ScopeGuard Tester",
        password_hash="hashed",
        role="USER",
        account_role="freelancer",
        onboarding_completed=True,
    )
    project = Project(
        id=str(uuid.uuid4()),
        user_id=uid,
        name="ScopeGuard Test Project",
        status="active",
    )
    db_session.add_all([user, project])
    db_session.flush()
    return project


def test_empty_project_returns_no_issues(db_session):
    project = _seed_project(db_session)
    db_session.commit()

    issues = analyze_project_scope(db_session, project.id)
    assert issues == []


def test_missing_and_ambiguous_requirements_and_severity(db_session):
    project = _seed_project(db_session)
    req_missing_high = Requirement(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Hosting SLA",
        description="No uptime or response SLA specified.",
        category="non_functional",
        priority="high",
        status="missing",
        is_information_gap=True,
    )
    req_ambiguous = Requirement(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Fast checkout",
        description="Checkout should feel fast and modern.",
        category="functional",
        priority="medium",
        status="needs_clarification",
    )
    db_session.add_all([req_missing_high, req_ambiguous])
    db_session.commit()

    issues = analyze_project_scope(db_session, project.id)
    by_type = {i.issue_type: i for i in issues}
    assert "missing_requirement" in by_type
    assert by_type["missing_requirement"].severity == "high"
    assert by_type["missing_requirement"].related_requirement_id == req_missing_high.id

    assert "ambiguous_requirement" in by_type
    assert by_type["ambiguous_requirement"].severity == "medium"
    assert by_type["ambiguous_requirement"].related_requirement_id == req_ambiguous.id


def test_contradictory_requirements_detected_and_deduplicated(db_session):
    project = _seed_project(db_session)
    req1 = Requirement(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Offline Mode",
        description="App must work offline with no internet.",
        category="functional",
        priority="high",
        status="confirmed",
    )
    req2 = Requirement(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Live Cloud Sync",
        description="App is cloud-only and requires internet at all times.",
        category="functional",
        priority="high",
        status="confirmed",
    )
    db_session.add_all([req1, req2])
    db_session.commit()

    first_run = analyze_project_scope(db_session, project.id)
    conflicts = [i for i in first_run if i.issue_type == "conflict"]
    assert len(conflicts) >= 1

    # Re-running must not duplicate open issues
    second_run = analyze_project_scope(db_session, project.id)
    conflicts_second = [i for i in second_run if i.issue_type == "conflict"]
    assert len(conflicts_second) == len(conflicts)
