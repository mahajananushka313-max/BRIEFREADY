from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.brief import Brief
from app.schemas.brief import BriefGenerateRequest, BriefUpdate
from app.services.analysis_service import get_analysis_run
from app.services.project_service import get_project


def list_project_briefs(db: Session, project_id: str) -> list[Brief]:
    get_project(db, project_id)
    return (
        db.query(Brief)
        .filter(Brief.project_id == project_id)
        .order_by(Brief.version.desc())
        .all()
    )


def get_brief(db: Session, brief_id: str) -> Brief:
    brief = db.query(Brief).filter(Brief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brief not found.")
    return brief


def create_brief(db: Session, payload: BriefGenerateRequest) -> Brief:
    project = get_project(db, payload.project_id)
    if payload.analysis_run_id:
        run = get_analysis_run(db, payload.analysis_run_id)
        if run.project_id != project.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Analysis run does not belong to the specified project.",
            )

    max_version = (
        db.query(func.max(Brief.version))
        .filter(Brief.project_id == project.id)
        .scalar()
        or 0
    )
    next_version = max_version + 1
    title = payload.title or f"{project.name} - Brief v{next_version}"
    brief = Brief(
        project_id=project.id,
        analysis_run_id=payload.analysis_run_id,
        title=title,
        content_markdown=f"# {title}\n\n_Draft brief generated for {project.name}._",
        version=next_version,
        status="draft",
    )
    db.add(brief)
    db.commit()
    db.refresh(brief)
    return brief


def update_brief(db: Session, brief_id: str, payload: BriefUpdate) -> Brief:
    brief = get_brief(db, brief_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(brief, field, value)
    db.commit()
    db.refresh(brief)
    return brief


def delete_brief(db: Session, brief_id: str) -> None:
    brief = get_brief(db, brief_id)
    db.delete(brief)
    db.commit()
