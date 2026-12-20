from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.deliverable import DeliverableCreate, DeliverableRead, DeliverableUpdate
from app.services import deliverable_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[DeliverableRead])
def list_project_deliverables(project_id: str, db: Session = Depends(get_db)):
    return deliverable_service.list_project_deliverables(db, project_id)


@router.post("", response_model=DeliverableRead, status_code=status.HTTP_201_CREATED)
def create_deliverable(payload: DeliverableCreate, db: Session = Depends(get_db)):
    return deliverable_service.create_deliverable(db, payload)


@router.patch("/{deliverable_id}", response_model=DeliverableRead)
def update_deliverable(
    deliverable_id: str, payload: DeliverableUpdate, db: Session = Depends(get_db)
):
    return deliverable_service.update_deliverable(db, deliverable_id, payload)


@router.delete("/{deliverable_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deliverable(deliverable_id: str, db: Session = Depends(get_db)):
    deliverable_service.delete_deliverable(db, deliverable_id)
