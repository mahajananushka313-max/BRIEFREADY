import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.brief import Brief
from app.models.clarification import Clarification
from app.models.client_share import ApprovalRecord, ClientShareSession
from app.models.deliverable import Deliverable
from app.models.project import Project
from app.models.requirement import Requirement
from app.services import notification_service
from app.schemas.client_portal import (
    ApprovalRecordRead,
    ClientShareCreateRequest,
    ClientShareCreateResponse,
    PublicApprovalRequest,
    PublicBriefItem,
    PublicClarificationAnswerRequest,
    PublicClarificationItem,
    PublicClientPortalResponse,
    PublicDeliverableItem,
    PublicProjectInfo,
    PublicRequirementItem,
)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_share_session(
    db: Session, project_id: str, user_id: str | None, payload: ClientShareCreateRequest
) -> ClientShareCreateResponse:
    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(days=payload.expires_in_days)

    session = ClientShareSession(
        project_id=project_id,
        created_by_user_id=user_id,
        token_hash=token_hash,
        label=payload.label,
        expires_at=expires_at,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    return ClientShareCreateResponse(
        id=session.id,
        project_id=session.project_id,
        label=session.label,
        expires_at=session.expires_at,
        revoked_at=session.revoked_at,
        last_accessed_at=session.last_accessed_at,
        created_at=session.created_at,
        share_token=raw_token,
    )


def list_share_sessions(db: Session, project_id: str) -> list[ClientShareSession]:
    return (
        db.query(ClientShareSession)
        .filter(ClientShareSession.project_id == project_id)
        .order_by(ClientShareSession.created_at.desc())
        .all()
    )


def revoke_share_session(db: Session, share_id: str) -> ClientShareSession:
    session = db.query(ClientShareSession).filter(ClientShareSession.id == share_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share session not found")
    session.revoked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(session)
    return session


def _resolve_valid_share(db: Session, raw_token: str) -> ClientShareSession:
    token_hash = _hash_token(raw_token)
    session = db.query(ClientShareSession).filter(ClientShareSession.token_hash == token_hash).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid or unknown client share link")
    if session.revoked_at is not None:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This client share link has been revoked")
    expires_at = session.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This client share link has expired")

    session.last_accessed_at = datetime.now(timezone.utc)
    db.commit()
    return session


def get_public_portal(db: Session, raw_token: str) -> PublicClientPortalResponse:
    session = _resolve_valid_share(db, raw_token)
    project = db.query(Project).filter(Project.id == session.project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    requirements = db.query(Requirement).filter(Requirement.project_id == project.id).all()
    clarifications = db.query(Clarification).filter(Clarification.project_id == project.id).all()
    deliverables = db.query(Deliverable).filter(Deliverable.project_id == project.id).all()
    latest_brief = (
        db.query(Brief)
        .filter(Brief.project_id == project.id)
        .order_by(Brief.version.desc(), Brief.updated_at.desc())
        .first()
    )
    latest_approval = (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.project_id == project.id)
        .order_by(ApprovalRecord.created_at.desc())
        .first()
    )

    open_count = sum(1 for c in clarifications if c.status == "open")
    answered_count = sum(1 for c in clarifications if c.status in {"answered", "resolved"})

    if latest_approval:
        approval_status = latest_approval.status
    elif open_count > 0:
        approval_status = "awaiting_clarification"
    elif latest_brief:
        approval_status = "awaiting_client_review"
    else:
        approval_status = "draft"

    return PublicClientPortalResponse(
        project=PublicProjectInfo(
            id=project.id,
            name=project.name,
            description=project.description,
            client_name=project.client_name,
            status=project.status,
        ),
        requirements=[
            PublicRequirementItem(
                id=r.id,
                title=r.title,
                description=r.description,
                category=r.category,
                priority=r.priority,
                status=r.status,
                is_information_gap=r.is_information_gap,
            )
            for r in requirements
        ],
        clarifications=[
            PublicClarificationItem(
                id=c.id,
                requirement_id=c.requirement_id,
                question=c.question,
                answer=c.answer,
                status=c.status,
                priority=c.priority,
                answered_at=c.answered_at,
            )
            for c in clarifications
        ],
        deliverables=[
            PublicDeliverableItem(
                id=d.id,
                title=d.title,
                description=d.description,
                status=d.status,
            )
            for d in deliverables
        ],
        latest_brief=PublicBriefItem(
            id=latest_brief.id,
            title=latest_brief.title,
            content_markdown=latest_brief.content_markdown,
            version=latest_brief.version,
            status=latest_brief.status,
            updated_at=latest_brief.updated_at,
        )
        if latest_brief
        else None,
        approval_status=approval_status,
        latest_approval=ApprovalRecordRead.model_validate(latest_approval) if latest_approval else None,
        open_clarifications_count=open_count,
        answered_clarifications_count=answered_count,
    )


def submit_public_clarification_answer(
    db: Session, raw_token: str, clarification_id: str, payload: PublicClarificationAnswerRequest
) -> Clarification:
    session = _resolve_valid_share(db, raw_token)
    clarification = (
        db.query(Clarification)
        .filter(Clarification.id == clarification_id, Clarification.project_id == session.project_id)
        .first()
    )
    if not clarification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clarification not found")

    clarification.answer = payload.answer.strip()
    clarification.status = "answered"
    clarification.answered_at = datetime.now(timezone.utc)

    # Update linked requirement while preserving previous description
    if clarification.requirement_id:
        req = db.query(Requirement).filter(Requirement.id == clarification.requirement_id).first()
        if req:
            req.status = "confirmed"
            req.is_information_gap = False
            note = f"\n\n[Client Response]: {clarification.answer}"
            req.description = (req.description or "") + note

    notification_service.create_notification(
        db,
        project_id=session.project_id,
        event_type="clarification_answered",
        title="Client answered clarification",
        related_resource_id=clarification.id,
        event_key=f"clarif_ans:{clarification.id}",
    )
    db.commit()
    db.refresh(clarification)
    return clarification


def submit_public_approval(
    db: Session, raw_token: str, payload: PublicApprovalRequest
) -> ApprovalRecord:
    session = _resolve_valid_share(db, raw_token)
    project_id = session.project_id

    open_clarifs = (
        db.query(Clarification)
        .filter(Clarification.project_id == project_id, Clarification.status == "open")
        .count()
    )
    if payload.decision == "approved" and open_clarifs > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot approve brief while {open_clarifs} clarification question(s) remain open.",
        )

    latest_brief = (
        db.query(Brief)
        .filter(Brief.project_id == project_id)
        .order_by(Brief.version.desc(), Brief.updated_at.desc())
        .first()
    )
    if not latest_brief:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No project brief exists yet to approve.",
        )

    now = datetime.now(timezone.utc)
    record = ApprovalRecord(
        project_id=project_id,
        brief_id=latest_brief.id,
        brief_version=latest_brief.version,
        status=payload.decision,
        client_name=payload.client_name,
        client_email=payload.client_email,
        notes=payload.notes,
        approved_at=now if payload.decision == "approved" else None,
    )
    db.add(record)

    if payload.decision == "approved":
        latest_brief.status = "approved"
        project = db.query(Project).filter(Project.id == project_id).first()
        if project:
            project.status = "approved"

    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type=f"brief_{payload.decision}",
        title=f"Client {payload.decision.replace('_', ' ')} Brief v{latest_brief.version}",
        related_resource_id=latest_brief.id,
        event_key=f"approval:{record.id}",
    )
    db.commit()
    db.refresh(record)
    return record


def list_approvals(db: Session, project_id: str) -> list[ApprovalRecord]:
    return (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.project_id == project_id)
        .order_by(ApprovalRecord.created_at.desc())
        .all()
    )
