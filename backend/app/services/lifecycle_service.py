import difflib
import json
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.brief import Brief
from app.models.client_share import ApprovalRecord
from app.models.deliverable import Deliverable
from app.models.lifecycle import AcceptanceCriterion, ProjectActivityEvent, ScopeChange
from app.models.project import Project
from app.models.requirement import Requirement
from app.schemas.lifecycle import (
    AcceptanceCriterionCreateRequest,
    AcceptanceCriterionUpdateRequest,
    BriefDiffLine,
    BriefVersionComparisonResponse,
    ScopeChangeCreateRequest,
)


def log_activity(
    db: Session,
    project_id: str,
    event_category: str,
    title: str,
    description: str | None = None,
    actor_id: str | None = None,
    actor_type: str = "owner",
    related_entity_type: str | None = None,
    related_entity_id: str | None = None,
) -> ProjectActivityEvent:
    event = ProjectActivityEvent(
        project_id=project_id,
        actor_id=actor_id,
        actor_type=actor_type,
        event_category=event_category,
        title=title,
        description=description,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    db.add(event)
    return event


def list_activity_events(
    db: Session, project_id: str, category: str | None = None, limit: int = 100
) -> list[ProjectActivityEvent]:
    q = db.query(ProjectActivityEvent).filter(ProjectActivityEvent.project_id == project_id)
    if category:
        q = q.filter(ProjectActivityEvent.event_category == category)
    return q.order_by(ProjectActivityEvent.created_at.desc()).limit(limit).all()


def create_scope_change(
    db: Session, project_id: str, user_id: str | None, payload: ScopeChangeCreateRequest
) -> ScopeChange:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    deliverables = db.query(Deliverable).filter(Deliverable.project_id == project_id).all()
    requirements = db.query(Requirement).filter(Requirement.project_id == project_id).all()
    has_approved_brief = (
        db.query(ApprovalRecord)
        .filter(ApprovalRecord.project_id == project_id, ApprovalRecord.status == "approved")
        .first()
        is not None
    )

    keywords = {w.lower() for w in (payload.title + " " + (payload.new_value or "")).split() if len(w) > 3}
    affected_reqs = [
        {"id": r.id, "title": r.title}
        for r in requirements
        if r.id != payload.requirement_id and any(k in f"{r.title} {r.description or ''}".lower() for k in keywords)
    ][:5]
    affected_delivs = [
        {"id": d.id, "title": d.title}
        for d in deliverables
        if any(k in f"{d.title} {d.description or ''}".lower() for k in keywords)
    ][:5]

    if has_approved_brief or payload.change_type == "removed":
        impact_level = "critical" if has_approved_brief else "high"
    elif affected_delivs or len(affected_reqs) >= 2:
        impact_level = "high"
    elif affected_reqs:
        impact_level = "moderate"
    else:
        impact_level = "low"

    impact_summary = (
        f"Classified as {impact_level} impact. "
        f"Affects {len(affected_reqs)} related requirement(s) and {len(affected_delivs)} deliverable(s). "
        + ("Client reapproval is required because an approved brief exists." if has_approved_brief else "Financial/schedule impact cannot be quantified without baseline estimates.")
    )

    change = ScopeChange(
        project_id=project_id,
        requirement_id=payload.requirement_id,
        change_type=payload.change_type,
        title=payload.title,
        previous_value=payload.previous_value,
        new_value=payload.new_value,
        reason=payload.reason,
        impact_level=impact_level,
        impact_summary=impact_summary,
        affected_requirements_json=json.dumps(affected_reqs),
        affected_deliverables_json=json.dumps(affected_delivs),
        requires_clarification=(payload.change_type in {"modified", "added"} and not payload.reason),
        requires_reapproval=has_approved_brief,
        status="pending_review",
    )
    db.add(change)
    db.flush()

    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="scope_change",
        title=f"Scope change logged: {payload.title}",
        description=f"Impact level: {impact_level}",
        related_entity_type="scope_change",
        related_entity_id=change.id,
    )
    if has_approved_brief:
        from app.services.notification_service import create_notification

        create_notification(
            db,
            project_id=project_id,
            event_type="reapproval_required",
            title=f"Scope change requires reapproval: {payload.title}",
            related_resource_id=change.id,
            event_key=f"reapproval:{change.id}",
        )
    db.commit()
    db.refresh(change)
    return change


def list_scope_changes(db: Session, project_id: str) -> list[ScopeChange]:
    return (
        db.query(ScopeChange)
        .filter(ScopeChange.project_id == project_id)
        .order_by(ScopeChange.created_at.desc())
        .all()
    )


def update_scope_change_status(
    db: Session, change_id: str, new_status: str, user_id: str | None
) -> ScopeChange:
    change = db.query(ScopeChange).filter(ScopeChange.id == change_id).first()
    if not change:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scope change not found")
    change.status = new_status
    change.resolved_at = datetime.now(timezone.utc) if new_status in {"applied", "dismissed", "approved"} else None
    log_activity(
        db,
        project_id=change.project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="scope_change",
        title=f"Scope change {new_status}: {change.title}",
        related_entity_type="scope_change",
        related_entity_id=change.id,
    )
    db.commit()
    db.refresh(change)
    return change


def compare_brief_versions(
    db: Session, project_id: str, base_brief_id: str, target_brief_id: str, user_id: str | None
) -> BriefVersionComparisonResponse:
    base = db.query(Brief).filter(Brief.id == base_brief_id, Brief.project_id == project_id).first()
    target = db.query(Brief).filter(Brief.id == target_brief_id, Brief.project_id == project_id).first()
    if not base or not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brief version not found for this project")

    base_lines = (base.content_markdown or "").splitlines()
    target_lines = (target.content_markdown or "").splitlines()
    diff_lines: list[BriefDiffLine] = []
    added = removed = unchanged = 0

    for line in difflib.ndiff(base_lines, target_lines):
        if line.startswith("+ "):
            diff_lines.append(BriefDiffLine(change_type="added", text=line[2:]))
            added += 1
        elif line.startswith("- "):
            diff_lines.append(BriefDiffLine(change_type="removed", text=line[2:]))
            removed += 1
        elif line.startswith("  "):
            diff_lines.append(BriefDiffLine(change_type="unchanged", text=line[2:]))
            unchanged += 1

    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="brief_compared",
        title=f"Compared Brief v{base.version} vs v{target.version}",
        related_entity_type="brief",
        related_entity_id=target.id,
    )
    db.commit()

    return BriefVersionComparisonResponse(
        project_id=project_id,
        base_brief_id=base.id,
        base_version=base.version,
        base_status=base.status,
        target_brief_id=target.id,
        target_version=target.version,
        target_status=target.status,
        added_count=added,
        removed_count=removed,
        unchanged_count=unchanged,
        diff_lines=diff_lines,
    )


def create_acceptance_criterion(
    db: Session, project_id: str, user_id: str | None, payload: AcceptanceCriterionCreateRequest
) -> AcceptanceCriterion:
    deliv = db.query(Deliverable).filter(Deliverable.id == payload.deliverable_id, Deliverable.project_id == project_id).first()
    if not deliv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deliverable not found in this project")

    criterion = AcceptanceCriterion(
        project_id=project_id,
        deliverable_id=payload.deliverable_id,
        requirement_id=payload.requirement_id,
        title=payload.title,
        description=payload.description,
        expected_outcome=payload.expected_outcome,
        verification_method=payload.verification_method,
        priority=payload.priority,
        origin=payload.origin,
        status="not_started",
    )
    db.add(criterion)
    db.flush()
    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="acceptance_criterion",
        title=f"Added acceptance criterion: {payload.title}",
        related_entity_type="acceptance_criterion",
        related_entity_id=criterion.id,
    )
    db.commit()
    db.refresh(criterion)
    return criterion


def list_acceptance_criteria(db: Session, project_id: str, deliverable_id: str | None = None) -> list[AcceptanceCriterion]:
    q = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.project_id == project_id)
    if deliverable_id:
        q = q.filter(AcceptanceCriterion.deliverable_id == deliverable_id)
    return q.order_by(AcceptanceCriterion.created_at.asc()).all()


def update_acceptance_criterion(
    db: Session, criterion_id: str, payload: AcceptanceCriterionUpdateRequest, user_id: str | None
) -> AcceptanceCriterion:
    criterion = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.id == criterion_id).first()
    if not criterion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Acceptance criterion not found")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(criterion, field, val)

    log_activity(
        db,
        project_id=criterion.project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="acceptance_criterion",
        title=f"Updated criterion ({criterion.status}): {criterion.title}",
        related_entity_type="acceptance_criterion",
        related_entity_id=criterion.id,
    )
    db.commit()
    db.refresh(criterion)
    return criterion


def delete_acceptance_criterion(db: Session, criterion_id: str, user_id: str | None) -> None:
    criterion = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.id == criterion_id).first()
    if not criterion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Acceptance criterion not found")
    project_id = criterion.project_id
    title = criterion.title
    db.delete(criterion)
    log_activity(
        db,
        project_id=project_id,
        actor_id=user_id,
        actor_type="owner",
        event_category="acceptance_criterion",
        title=f"Removed acceptance criterion: {title}",
    )
    db.commit()
