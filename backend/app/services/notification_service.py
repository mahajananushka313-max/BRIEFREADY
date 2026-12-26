from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.collaboration import ProjectCollaborator
from app.models.lifecycle import ProjectNotification
from app.models.project import Project


def resolve_project_recipients(
    db: Session,
    project_id: str,
    *,
    actor_user_id: str | None = None,
    include_owner: bool = True,
    include_collaborators: bool = True,
    target_roles: set[str] | None = None,
) -> list[str]:
    """Resolve authorized project participants (owner + accepted collaborators), excluding the actor."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        return []

    recipients: list[str] = []
    seen: set[str] = set()

    if include_owner and project.user_id:
        if project.user_id != actor_user_id:
            recipients.append(project.user_id)
            seen.add(project.user_id)

    if include_collaborators:
        q = db.query(ProjectCollaborator).filter(
            ProjectCollaborator.project_id == project_id,
            ProjectCollaborator.status == "accepted",
            ProjectCollaborator.user_id.isnot(None),
        )
        if target_roles:
            q = q.filter(ProjectCollaborator.role.in_(target_roles))
        for collab in q.all():
            uid = collab.user_id
            if uid and uid != actor_user_id and uid not in seen:
                recipients.append(uid)
                seen.add(uid)

    return recipients


def create_notification(
    db: Session,
    *,
    project_id: str,
    event_type: str,
    title: str,
    description: str | None = None,
    related_resource_id: str | None = None,
    event_key: str | None = None,
    actor_user_id: str | None = None,
    recipient_user_ids: list[str] | None = None,
    include_collaborators: bool = True,
    target_roles: set[str] | None = None,
) -> ProjectNotification | None:
    if recipient_user_ids is not None:
        seen: set[str] = set()
        targets: list[str] = []
        for uid in recipient_user_ids:
            if uid and uid != actor_user_id and uid not in seen:
                targets.append(uid)
                seen.add(uid)
    else:
        targets = resolve_project_recipients(
            db,
            project_id,
            actor_user_id=actor_user_id,
            include_collaborators=include_collaborators,
            target_roles=target_roles,
        )

    if not targets:
        return None

    first_notif: ProjectNotification | None = None
    for uid in targets:
        if event_key:
            existing = (
                db.query(ProjectNotification)
                .filter(ProjectNotification.user_id == uid, ProjectNotification.event_key == event_key)
                .first()
            )
            if existing:
                if first_notif is None:
                    first_notif = existing
                continue

        notif = ProjectNotification(
            user_id=uid,
            project_id=project_id,
            event_key=event_key,
            event_type=event_type,
            title=title,
            description=description,
            related_resource_id=related_resource_id,
            is_read=False,
        )
        db.add(notif)
        db.flush()
        if first_notif is None:
            first_notif = notif

    return first_notif


def list_notifications(
    db: Session,
    user_id: str,
    unread_only: bool = False,
    event_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> dict:
    q = db.query(ProjectNotification).filter(ProjectNotification.user_id == user_id)
    unread_count = q.filter(ProjectNotification.is_read.is_(False)).count()
    if unread_only:
        q = q.filter(ProjectNotification.is_read.is_(False))
    if event_type:
        q = q.filter(ProjectNotification.event_type == event_type)
    items = q.order_by(ProjectNotification.created_at.desc()).offset(offset).limit(limit).all()
    return {"unread_count": unread_count, "items": items}


def mark_read(db: Session, user_id: str, notification_id: str) -> ProjectNotification:
    notif = (
        db.query(ProjectNotification)
        .filter(ProjectNotification.id == notification_id, ProjectNotification.user_id == user_id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif


def mark_all_read(db: Session, user_id: str) -> int:
    updated = (
        db.query(ProjectNotification)
        .filter(ProjectNotification.user_id == user_id, ProjectNotification.is_read.is_(False))
        .update({"is_read": True})
    )
    db.commit()
    return updated


def delete_notification(db: Session, user_id: str, notification_id: str) -> None:
    notif = (
        db.query(ProjectNotification)
        .filter(ProjectNotification.id == notification_id, ProjectNotification.user_id == user_id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    db.delete(notif)
    db.commit()
