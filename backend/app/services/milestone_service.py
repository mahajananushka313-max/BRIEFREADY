from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.models.deliverable import Deliverable
from app.models.milestone import Milestone
from app.schemas.milestone import MilestoneCreate, MilestoneRead, MilestoneUpdate
from app.services import lifecycle_service, notification_service


def _to_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def _to_read(m: Milestone) -> MilestoneRead:
    delivs = list(m.deliverables or [])
    total = len(delivs)
    done = sum(1 for d in delivs if d.status in {"completed", "approved"})
    progress = round((done / total) * 100) if total > 0 else 0
    is_overdue = bool(m.target_date and _to_utc(m.target_date) < datetime.now(timezone.utc) and m.status != "approved")
    return MilestoneRead(
        id=m.id,
        project_id=m.project_id,
        title=m.title,
        description=m.description,
        target_date=m.target_date,
        order_index=m.order_index,
        status=m.status,
        progress_percentage=progress,
        is_overdue=is_overdue,
        linked_deliverable_ids=[d.id for d in delivs],
        created_at=m.created_at,
        updated_at=m.updated_at,
    )


def list_milestones(db: Session, project_id: str) -> list[MilestoneRead]:
    rows = (
        db.query(Milestone)
        .options(selectinload(Milestone.deliverables))
        .filter(Milestone.project_id == project_id)
        .order_by(Milestone.order_index.asc(), Milestone.created_at.asc())
        .all()
    )
    return [_to_read(m) for m in rows]


def get_milestone_model(db: Session, milestone_id: str) -> Milestone:
    m = (
        db.query(Milestone)
        .options(selectinload(Milestone.deliverables))
        .filter(Milestone.id == milestone_id)
        .first()
    )
    if not m:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Milestone not found.")
    return m


def create_milestone(db: Session, project_id: str, actor_id: str, payload: MilestoneCreate) -> MilestoneRead:
    m = Milestone(
        project_id=project_id,
        title=payload.title.strip(),
        description=payload.description,
        target_date=payload.target_date,
        order_index=payload.order_index,
        status="planned",
    )
    db.add(m)
    db.flush()
    lifecycle_service.log_activity(
        db,
        project_id=project_id,
        event_category="milestone",
        title=f"Milestone created: {m.title}",
    )
    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="milestone_created",
        title="New project milestone",
        description=f"Milestone '{m.title}' was added.",
        related_resource_id=m.id,
        event_key=f"ms_create:{m.id}",
        actor_user_id=actor_id,
    )
    db.commit()
    return _to_read(get_milestone_model(db, m.id))


def update_milestone(db: Session, milestone_id: str, actor_id: str, payload: MilestoneUpdate) -> MilestoneRead:
    m = get_milestone_model(db, milestone_id)
    if m.status == "approved":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approved milestones cannot be modified.",
        )
    if payload.status is not None and payload.status != m.status:
        if not (m.status == "planned" and payload.status == "in_progress"):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Only planned -> in_progress is permitted via PATCH. Use /complete or /approve.",
            )
        m.status = payload.status
    if payload.title is not None:
        m.title = payload.title.strip()
    if payload.description is not None:
        m.description = payload.description
    if payload.target_date is not None:
        m.target_date = payload.target_date
    if payload.order_index is not None:
        m.order_index = payload.order_index

    lifecycle_service.log_activity(
        db,
        project_id=m.project_id,
        event_category="milestone",
        title=f"Milestone updated: {m.title}",
    )
    db.commit()
    return _to_read(get_milestone_model(db, m.id))


def link_deliverable(db: Session, milestone_id: str, deliverable_id: str, actor_id: str) -> MilestoneRead:
    m = get_milestone_model(db, milestone_id)
    if m.status == "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Approved milestones cannot be modified.")
    deliv = db.query(Deliverable).filter(Deliverable.id == deliverable_id, Deliverable.project_id == m.project_id).first()
    if not deliv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deliverable not found in this project.")
    deliv.milestone_id = m.id
    lifecycle_service.log_activity(
        db,
        project_id=m.project_id,
        event_category="milestone",
        title=f"Deliverable '{deliv.title}' linked to milestone '{m.title}'",
    )
    db.commit()
    return _to_read(get_milestone_model(db, m.id))


def unlink_deliverable(db: Session, milestone_id: str, deliverable_id: str, actor_id: str) -> MilestoneRead:
    m = get_milestone_model(db, milestone_id)
    if m.status == "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Approved milestones cannot be modified.")
    deliv = db.query(Deliverable).filter(
        Deliverable.id == deliverable_id, Deliverable.project_id == m.project_id, Deliverable.milestone_id == m.id
    ).first()
    if not deliv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked deliverable not found.")
    deliv.milestone_id = None
    lifecycle_service.log_activity(
        db,
        project_id=m.project_id,
        event_category="milestone",
        title=f"Deliverable '{deliv.title}' unlinked from milestone '{m.title}'",
    )
    db.commit()
    return _to_read(get_milestone_model(db, m.id))


def complete_milestone(db: Session, milestone_id: str, actor_id: str) -> MilestoneRead:
    m = get_milestone_model(db, milestone_id)
    if m.status == "approved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Milestone is already approved.")
    if m.status == "completed":
        return _to_read(m)
    m.status = "completed"
    lifecycle_service.log_activity(
        db,
        project_id=m.project_id,
        event_category="milestone",
        title=f"Milestone completed: {m.title}",
    )
    notification_service.create_notification(
        db,
        project_id=m.project_id,
        event_type="milestone_completed",
        title="Milestone ready for review",
        description=f"Milestone '{m.title}' was marked completed.",
        related_resource_id=m.id,
        event_key=f"ms_comp:{m.id}",
        actor_user_id=actor_id,
    )
    db.commit()
    return _to_read(get_milestone_model(db, m.id))


def approve_milestone(db: Session, milestone_id: str, actor_id: str) -> MilestoneRead:
    m = get_milestone_model(db, milestone_id)
    if m.status == "approved":
        return _to_read(m)
    if m.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only completed milestones can be approved.",
        )
    m.status = "approved"
    lifecycle_service.log_activity(
        db,
        project_id=m.project_id,
        event_category="milestone",
        title=f"Milestone approved: {m.title}",
    )
    notification_service.create_notification(
        db,
        project_id=m.project_id,
        event_type="milestone_approved",
        title="Milestone approved",
        description=f"Milestone '{m.title}' was approved by the client.",
        related_resource_id=m.id,
        event_key=f"ms_appr:{m.id}",
        actor_user_id=actor_id,
    )
    db.commit()
    return _to_read(get_milestone_model(db, m.id))
