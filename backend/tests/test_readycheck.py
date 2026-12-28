import uuid

from app.models.clarification import Clarification
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.scope_issue import ScopeIssue
from app.models.source_document import SourceDocument
from app.models.user import User
from app.services.scope_service import calculate_readiness


def _seed_project(db_session):
    uid = str(uuid.uuid4())
    user = User(
        id=uid,
        email=f"rc-{uid[:8]}@example.com",
        full_name="ReadyCheck Tester",
        password_hash="hashed",
        role="USER",
        account_role="freelancer",
        onboarding_completed=True,
    )
    project = Project(
        id=str(uuid.uuid4()),
        user_id=uid,
        name="ReadyCheck Test Project",
        status="active",
    )
    db_session.add_all([user, project])
    db_session.flush()
    return project


def test_empty_project_readiness(db_session):
    project = _seed_project(db_session)
    db_session.commit()

    res = calculate_readiness(db_session, project.id)
    assert res.score == 0.0
    assert "No requirements defined" in res.blockers


def test_fully_specified_project_is_ready_and_reproducible(db_session):
    project = _seed_project(db_session)
    doc = SourceDocument(
        id=str(uuid.uuid4()),
        project_id=project.id,
        filename="brief.txt",
        mime_type="text/plain",
        storage_path="/tmp/brief.txt",
        extracted_text="Users must sign in with email.",
    )
    req = Requirement(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Email sign-in",
        description="Users must sign in with email.",
        category="functional",
        priority="high",
        status="confirmed",
    )
    ev = Evidence(
        id=str(uuid.uuid4()),
        project_id=project.id,
        requirement_id=req.id,
        source_document_id=doc.id,
        excerpt="Users must sign in with email.",
        start_offset=0,
        end_offset=30,
        verification_status="verified",
    )
    deliv = Deliverable(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Auth Module",
        status="pending",
    )
    db_session.add_all([doc, req, ev, deliv])
    db_session.commit()

    first = calculate_readiness(db_session, project.id)
    second = calculate_readiness(db_session, project.id)
    assert first.score == second.score
    assert first.category == second.category
    assert first.blockers == []
    assert first.score >= 80.0


def test_readiness_improves_after_resolving_clarification_and_issue(db_session):
    project = _seed_project(db_session)
    req = Requirement(
        id=str(uuid.uuid4()),
        project_id=project.id,
        title="Payment Gateway",
        description="Needs provider decision.",
        category="functional",
        priority="high",
        status="needs_clarification",
    )
    clar = Clarification(
        id=str(uuid.uuid4()),
        project_id=project.id,
        question="Which payment provider?",
        status="open",
    )
    issue = ScopeIssue(
        id=str(uuid.uuid4()),
        project_id=project.id,
        issue_type="conflict",
        severity="critical",
        title="Conflicting payment providers",
        description="Stripe vs PayPal conflict",
        status="open",
    )
    db_session.add_all([req, clar, issue])
    db_session.commit()

    before = calculate_readiness(db_session, project.id)

    req.status = "confirmed"
    clar.status = "answered"
    clar.answer = "Stripe"
    issue.status = "resolved"
    db_session.commit()

    after = calculate_readiness(db_session, project.id)
    assert after.score > before.score
