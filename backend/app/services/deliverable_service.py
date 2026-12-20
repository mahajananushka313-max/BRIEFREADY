from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.deliverable import Deliverable
from app.schemas.deliverable import DeliverableCreate, DeliverableUpdate
from app.services.analysis_service import get_analysis_run
from app.services.project_service import get_project


def list_project_deliverables(db: Session, project_id: str) -> list[Deliverable]:
    get_project(db, project_id)
    return db.query(Deliverable).filter(Deliverable.project_id == project_id).all()


def get_deliverable(db: Session, deliverable_id: str) -> Deliverable:
    deliv = db.query(Deliverable).filter(Deliverable.id == deliverable_id).first()
    if not deliv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deliverable not found.")
    return deliv


def create_deliverable(db: Session, payload: DeliverableCreate) -> Deliverable:
    get_project(db, payload.project_id)
    if payload.analysis_run_id:
        run = get_analysis_run(db, payload.analysis_run_id)
        if run.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Analysis run does not belong to the specified project.",
            )
    deliv = Deliverable(**payload.model_dump())
    db.add(deliv)
    db.commit()
    db.refresh(deliv)
    return deliv


def update_deliverable(
    db: Session, deliverable_id: str, payload: DeliverableUpdate
) -> Deliverable:
    deliv = get_deliverable(db, deliverable_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(deliv, field, value)
    db.commit()
    db.refresh(deliv)
    return deliv


def delete_deliverable(db: Session, deliverable_id: str) -> None:
    deliv = get_deliverable(db, deliverable_id)
    db.delete(deliv)
    db.commit()
