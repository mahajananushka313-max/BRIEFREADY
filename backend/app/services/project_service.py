from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.collaboration import ProjectCollaborator
from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectUpdate


def list_projects(db: Session, user_id: str | None = None, is_admin: bool = False) -> list[Project]:
    query = db.query(Project)
    if user_id is not None:
        if is_admin:
            query = query.filter(or_(Project.user_id == user_id, Project.user_id.is_(None)))
        else:
            collab_ids = (
                db.query(ProjectCollaborator.project_id)
                .filter(
                    ProjectCollaborator.user_id == user_id,
                    ProjectCollaborator.status == "accepted",
                )
            )
            query = query.filter(or_(Project.user_id == user_id, Project.id.in_(collab_ids)))
    return query.order_by(Project.created_at.desc()).all()


def get_project(
    db: Session, project_id: str, user_id: str | None = None, is_admin: bool = False
) -> Project:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    if user_id is not None:
        if project.user_id is None:
            if not is_admin:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
        elif project.user_id != user_id and not is_admin:
            is_collab = (
                db.query(ProjectCollaborator)
                .filter(
                    ProjectCollaborator.project_id == project_id,
                    ProjectCollaborator.user_id == user_id,
                    ProjectCollaborator.status == "accepted",
                )
                .first()
            )
            if not is_collab:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    return project


def create_project(db: Session, payload: ProjectCreate, user_id: str | None = None) -> Project:
    project = Project(**payload.model_dump(), user_id=user_id)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def update_project(
    db: Session,
    project_id: str,
    payload: ProjectUpdate,
    user_id: str | None = None,
    is_admin: bool = False,
) -> Project:
    project = get_project(db, project_id, user_id=user_id, is_admin=is_admin)
    if user_id is not None and project.user_id != user_id and not is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can update this project.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project


def delete_project(
    db: Session, project_id: str, user_id: str | None = None, is_admin: bool = False
) -> None:
    project = get_project(db, project_id, user_id=user_id, is_admin=is_admin)
    if user_id is not None and project.user_id != user_id and not is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the project owner can delete this project.")
    db.delete(project)
    db.commit()
