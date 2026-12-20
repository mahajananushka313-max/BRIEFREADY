from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.clarification import Clarification
from app.schemas.clarification import (
    ClarificationAnswer,
    ClarificationCreate,
    ClarificationUpdate,
)
from app.services.analysis_service import get_analysis_run
from app.services.project_service import get_project
from app.services.requirement_service import get_requirement


def list_project_clarifications(
    db: Session,
    project_id: str,
    requirement_id: str | None = None,
    status_filter: str | None = None,
) -> list[Clarification]:
    get_project(db, project_id)
    query = db.query(Clarification).filter(Clarification.project_id == project_id)
    if requirement_id:
        query = query.filter(Clarification.requirement_id == requirement_id)
    if status_filter:
        query = query.filter(Clarification.status == status_filter)
    return query.all()


def get_clarification(db: Session, clarification_id: str) -> Clarification:
    clar = db.query(Clarification).filter(Clarification.id == clarification_id).first()
    if not clar:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clarification not found.")
    return clar


def create_clarification(db: Session, payload: ClarificationCreate) -> Clarification:
    get_project(db, payload.project_id)
    if payload.analysis_run_id:
        run = get_analysis_run(db, payload.analysis_run_id)
        if run.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Analysis run does not belong to the specified project.",
            )
    if payload.requirement_id:
        req = get_requirement(db, payload.requirement_id)
        if req.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Requirement does not belong to the specified project.",
            )

    clar = Clarification(**payload.model_dump())
    db.add(clar)
    db.commit()
    db.refresh(clar)
    return clar


def update_clarification(
    db: Session, clarification_id: str, payload: ClarificationUpdate
) -> Clarification:
    clar = get_clarification(db, clarification_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(clar, field, value)
    db.commit()
    db.refresh(clar)
    return clar


def answer_clarification(
    db: Session, clarification_id: str, payload: ClarificationAnswer
) -> Clarification:
    clar = get_clarification(db, clarification_id)
    clar.answer = payload.answer
    clar.status = payload.status
    clar.answered_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(clar)
    return clar


def delete_clarification(db: Session, clarification_id: str) -> None:
    clar = get_clarification(db, clarification_id)
    db.delete(clar)
    db.commit()
