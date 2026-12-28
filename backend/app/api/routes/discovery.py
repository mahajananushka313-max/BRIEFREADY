from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.collaboration import ProjectApplication, ProjectCollaborator
from app.models.project import Project
from app.models.user import User
from app.schemas.project import ProjectRead

router = APIRouter()


class ApplyRequest(BaseModel):
    cover_note: str = Field(..., min_length=5, max_length=2000)
    relevant_skills: str | None = Field(default=None, max_length=500)


class ApplicationRead(BaseModel):
    id: str
    project_id: str
    project_name: str | None = None
    freelancer_id: str
    freelancer_name: str | None = None
    cover_note: str
    relevant_skills: str | None = None
    status: str
    created_at: datetime


def _to_app_read(app: ProjectApplication, db: Session) -> ApplicationRead:
    proj = db.query(Project).filter(Project.id == app.project_id).first()
    freelancer = db.query(User).filter(User.id == app.freelancer_id).first()
    return ApplicationRead(
        id=app.id,
        project_id=app.project_id,
        project_name=proj.name if proj else None,
        freelancer_id=app.freelancer_id,
        freelancer_name=freelancer.full_name if freelancer else None,
        cover_note=app.cover_note,
        relevant_skills=app.relevant_skills,
        status=app.status,
        created_at=app.created_at,
    )


@router.post("/projects/{project_id}/publish", response_model=ProjectRead)
def publish_project(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "client":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only client-owned projects can be published to discovery.",
        )
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can publish.")
    project.is_published = True
    db.commit()
    db.refresh(project)
    return project


@router.post("/projects/{project_id}/unpublish", response_model=ProjectRead)
def unpublish_project(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can unpublish.")
    project.is_published = False
    db.commit()
    db.refresh(project)
    return project


@router.get("/discovery/projects", response_model=list[ProjectRead])
def discover_projects(
    q: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "freelancer" and current_user.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only freelancer accounts can browse published projects.",
        )
    query = (
        db.query(Project)
        .join(User, Project.user_id == User.id)
        .filter(Project.is_published.is_(True), User.account_role == "client")
    )
    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(or_(Project.name.ilike(term), Project.description.ilike(term)))
    if category and category.strip():
        query = query.filter(Project.category == category.strip())
    return query.order_by(Project.created_at.desc()).all()


@router.post("/discovery/projects/{project_id}/apply", response_model=ApplicationRead, status_code=status.HTTP_201_CREATED)
def apply_to_project(
    project_id: str,
    payload: ApplyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "freelancer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only freelancer accounts can apply.")
    project = db.query(Project).filter(Project.id == project_id, Project.is_published.is_(True)).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Published project not found.")
    if project.user_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot apply to your own project.")

    existing = (
        db.query(ProjectApplication)
        .filter(
            ProjectApplication.project_id == project_id,
            ProjectApplication.freelancer_id == current_user.id,
            ProjectApplication.status.in_(["pending", "shortlisted", "accepted"]),
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You have already applied to this project.")

    app_row = ProjectApplication(
        project_id=project_id,
        freelancer_id=current_user.id,
        cover_note=payload.cover_note.strip(),
        relevant_skills=(payload.relevant_skills or "").strip() or None,
        status="pending",
    )
    db.add(app_row)
    db.flush()
    from app.services import notification_service

    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="application_received",
        title="New freelancer application",
        description=f"{current_user.full_name or current_user.email} applied to collaborate on {project.name}.",
        related_resource_id=app_row.id,
        event_key=f"app_recv:{app_row.id}",
        actor_user_id=current_user.id,
        recipient_user_ids=[project.user_id],
    )
    db.commit()
    db.refresh(app_row)
    return _to_app_read(app_row, db)


@router.get("/discovery/applications", response_model=list[ApplicationRead])
def list_my_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.account_role != "freelancer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only freelancer accounts can view their applications.")
    rows = (
        db.query(ProjectApplication)
        .filter(ProjectApplication.freelancer_id == current_user.id)
        .order_by(ProjectApplication.created_at.desc())
        .all()
    )
    return [_to_app_read(r, db) for r in rows]


@router.post("/discovery/applications/{application_id}/withdraw", response_model=ApplicationRead)
def withdraw_application(
    application_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = db.query(ProjectApplication).filter(ProjectApplication.id == application_id).first()
    if not row or row.freelancer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    if row.status not in ("pending", "shortlisted"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only pending applications can be withdrawn.")
    row.status = "withdrawn"
    proj = db.query(Project).filter(Project.id == row.project_id).first()
    if proj and proj.user_id:
        from app.services import notification_service

        notification_service.create_notification(
            db,
            project_id=row.project_id,
            event_type="application_withdrawn",
            title="Freelancer application withdrawn",
            description=f"{current_user.full_name or current_user.email} withdrew their application.",
            related_resource_id=row.id,
            event_key=f"app_wd:{row.id}",
            actor_user_id=current_user.id,
            recipient_user_ids=[proj.user_id],
        )
    db.commit()
    db.refresh(row)
    return _to_app_read(row, db)


@router.get("/projects/{project_id}/applications", response_model=list[ApplicationRead])
def list_project_applications(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can view applications.")
    rows = (
        db.query(ProjectApplication)
        .filter(ProjectApplication.project_id == project_id)
        .order_by(ProjectApplication.created_at.desc())
        .all()
    )
    return [_to_app_read(r, db) for r in rows]


@router.post("/projects/{project_id}/applications/{application_id}/select", response_model=ApplicationRead)
def select_applicant(
    project_id: str,
    application_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can select a freelancer.")

    already_assigned = (
        db.query(ProjectCollaborator)
        .filter(ProjectCollaborator.project_id == project_id, ProjectCollaborator.status == "accepted")
        .first()
    )
    if already_assigned:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A freelancer is already assigned to this project.")

    app_row = (
        db.query(ProjectApplication)
        .filter(ProjectApplication.id == application_id, ProjectApplication.project_id == project_id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    if app_row.status not in ("pending", "shortlisted"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Application is not eligible for selection.")

    app_row.status = "accepted"
    # Reject other pending applications
    (
        db.query(ProjectApplication)
        .filter(
            ProjectApplication.project_id == project_id,
            ProjectApplication.id != application_id,
            ProjectApplication.status.in_(["pending", "shortlisted"]),
        )
        .update({"status": "rejected"}, synchronize_session=False)
    )
    # Create accepted ProjectCollaborator
    collab = ProjectCollaborator(
        project_id=project_id,
        user_id=app_row.freelancer_id,
        role="freelancer",
        status="accepted",
        invited_by=current_user.id,
        accepted_at=datetime.now(timezone.utc),
    )
    db.add(collab)
    from app.services import notification_service

    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="application_accepted",
        title="Application accepted",
        description=f"Your application for {project.name} was accepted. You now have shared workspace access.",
        related_resource_id=app_row.id,
        event_key=f"app_acc:{app_row.id}",
        actor_user_id=current_user.id,
        recipient_user_ids=[app_row.freelancer_id],
    )
    db.commit()
    db.refresh(app_row)
    return _to_app_read(app_row, db)


@router.post("/projects/{project_id}/applications/{application_id}/reject", response_model=ApplicationRead)
def reject_applicant(
    project_id: str,
    application_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if project.user_id != current_user.id and current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can reject applications.")
    app_row = (
        db.query(ProjectApplication)
        .filter(ProjectApplication.id == application_id, ProjectApplication.project_id == project_id)
        .first()
    )
    if not app_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    app_row.status = "rejected"
    from app.services import notification_service

    notification_service.create_notification(
        db,
        project_id=project_id,
        event_type="application_rejected",
        title="Application not selected",
        description=f"Your application for {project.name} was not selected.",
        related_resource_id=app_row.id,
        event_key=f"app_rej:{app_row.id}",
        actor_user_id=current_user.id,
        recipient_user_ids=[app_row.freelancer_id],
    )
    db.commit()
    db.refresh(app_row)
    return _to_app_read(app_row, db)
