from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.analysis_run import AnalysisRun
from app.models.brief import Brief
from app.models.clarification import Clarification
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.milestone import Milestone
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.scope_issue import ScopeIssue
from app.models.source_document import SourceDocument
from app.models.user import User
from app.models.voice_note import VoiceNote, VoiceNoteDocument, VoiceNoteTask


def create_isolated_demo_session(db: Session) -> tuple[User, str, str]:
    """Create an isolated per-session demo user (USER role) and seeded sample project."""
    uid = uuid4().hex[:10]
    demo_user = User(
        full_name="Demo Evaluator",
        email=f"demo_{uid}@demo.briefready.local",
        password_hash=hash_password(f"DemoOnly!{uuid4().hex}"),
        role="USER",
        account_role="freelancer",
        onboarding_completed=True,
        email_verified=True,
    )
    db.add(demo_user)
    db.flush()

    proj = Project(
        user_id=demo_user.id,
        name="NovaCart E-Commerce Redesign (Live Demo)",
        description="End-to-end sample project demonstrating EvidenceTrace, ScopeGuard, ReadyCheck, and Milestones.",
        category="Web Development",
        budget_range="$15,000 - $25,000",
        expected_timeline="6 weeks",
        status="in_review",
    )
    db.add(proj)
    db.flush()

    sample_text = (
        "Client Discovery Notes:\n"
        "1. We need a responsive storefront with product filtering and a fast checkout flow.\n"
        "2. Customers must be able to sign in with email/password or Google.\n"
        "3. Payment gateway is still undecided (Stripe vs Razorpay).\n"
        "4. Target launch is 6 weeks from kickoff."
    )
    doc = SourceDocument(
        project_id=proj.id,
        filename="client_discovery_notes.txt",
        extracted_text=sample_text,
    )
    db.add(doc)
    db.flush()

    run = AnalysisRun(
        project_id=proj.id,
        version=1,
        status="completed",
        mode="demo",
        completed_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.flush()

    r1 = Requirement(
        project_id=proj.id,
        analysis_run_id=run.id,
        title="Responsive Storefront & Product Filtering",
        description="Storefront with category/price filters and fast checkout.",
        category="functional",
        priority="high",
        status="confirmed",
        confidence_score=0.95,
    )
    r2 = Requirement(
        project_id=proj.id,
        analysis_run_id=run.id,
        title="Payment Gateway Selection",
        description="Gateway choice (Stripe vs Razorpay) is still open.",
        category="functional",
        priority="high",
        status="needs_clarification",
        is_information_gap=True,
        confidence_score=0.72,
    )
    r3 = Requirement(
        project_id=proj.id,
        analysis_run_id=run.id,
        title="Hosting & SLA Requirements",
        description="Production hosting and uptime SLA were not specified.",
        category="non_functional",
        priority="medium",
        status="missing",
        is_information_gap=True,
        confidence_score=0.6,
    )
    db.add_all([r1, r2, r3])
    db.flush()

    q1 = "We need a responsive storefront with product filtering and a fast checkout flow."
    idx = sample_text.find(q1)
    db.add(
        Evidence(
            project_id=proj.id,
            requirement_id=r1.id,
            source_document_id=doc.id,
            excerpt=q1,
            start_offset=idx,
            end_offset=idx + len(q1),
            relevance_score=0.95,
            verification_status="verified",
        )
    )

    db.add(
        Clarification(
            project_id=proj.id,
            analysis_run_id=run.id,
            requirement_id=r2.id,
            question="Which payment gateway should be integrated for launch: Stripe or Razorpay?",
            priority="high",
            status="open",
        )
    )

    d1 = Deliverable(project_id=proj.id, analysis_run_id=run.id, title="UI/UX Storefront Prototype", status="completed")
    d2 = Deliverable(project_id=proj.id, analysis_run_id=run.id, title="Checkout & Payment Integration", status="planned")
    db.add_all([d1, d2])
    db.flush()

    m1 = Milestone(
        project_id=proj.id,
        title="Phase 1: Discovery & Storefront Prototype",
        target_date=datetime.now(timezone.utc) + timedelta(days=7),
        order_index=1,
        status="in_progress",
    )
    db.add(m1)
    db.flush()
    d1.milestone_id = m1.id

    db.add(
        ScopeIssue(
            project_id=proj.id,
            issue_type="missing_requirement",
            severity="medium",
            title="Missing information: Hosting & SLA Requirements",
            description="Production hosting and uptime SLA were not specified.",
            related_requirement_id=r3.id,
            suggested_resolution="Confirm hosting provider and uptime expectations with the client.",
            status="open",
        )
    )

    db.add(
        Brief(
            project_id=proj.id,
            version=1,
            title="NovaCart E-Commerce Redesign — Project Brief v1",
            content_markdown="# NovaCart E-Commerce Redesign\n\n## Confirmed Scope\n- Responsive storefront with product filtering\n- Email/password and Google authentication\n\n## Open Questions\n- Payment gateway selection (Stripe vs Razorpay)",
            status="draft",
        )
    )

    vn = VoiceNote(
        project_id=proj.id,
        uploaded_by=demo_user.id,
        filename="kickoff_call_summary.webm",
        content_type="audio/webm",
        file_size_bytes=128000,
        storage_path=f"demo/{proj.id}/kickoff_call_summary.webm",
        duration_seconds=42.0,
        status="transcribed",
        detected_language="English",
        original_transcript_text="Client confirmed responsive storefront and product filtering. Payment gateway (Stripe vs Razorpay) is still pending.",
        transcript_text="Client confirmed responsive storefront and product filtering. Payment gateway (Stripe vs Razorpay) is still pending.",
        transcript_segments=[
            {"start": "00:00", "end": "00:20", "text": "Client confirmed responsive storefront and product filtering.", "original_text": "Client confirmed responsive storefront and product filtering."},
            {"start": "00:20", "end": "00:42", "text": "Payment gateway (Stripe vs Razorpay) is still pending.", "original_text": "Payment gateway (Stripe vs Razorpay) is still pending."},
        ],
    )
    db.add(vn)
    db.flush()

    vn_doc = VoiceNoteDocument(
        voice_note_id=vn.id,
        project_id=proj.id,
        title="Kickoff Call Notes: NovaCart Redesign",
        language="English",
        content_json={"overview": "Kickoff call covering storefront scope and open payment gateway."},
        content_markdown="# Kickoff Call Notes: NovaCart Redesign\n\n## Overview\nKickoff call covering storefront scope and open payment gateway.\n\n## Open Questions\n- Stripe vs Razorpay",
    )
    db.add(vn_doc)
    db.flush()

    db.add(
        VoiceNoteTask(
            document_id=vn_doc.id,
            project_id=proj.id,
            title="Confirm Stripe vs Razorpay with client",
            description="Follow up on payment gateway preference before checkout build.",
            is_completed=False,
            transcript_reference="Payment gateway (Stripe vs Razorpay) is still pending.",
        )
    )

    db.commit()
    db.refresh(demo_user)
    token = create_access_token(demo_user.id, "USER", demo_user.token_version, ttl_seconds=3600)
    return demo_user, token, proj.id
