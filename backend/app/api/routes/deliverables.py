from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_participant_role
from app.models.user import User
from app.schemas.deliverable import DeliverableCreate, DeliverableRead, DeliverableUpdate
from app.services import deliverable_service, project_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[DeliverableRead])
def list_project_deliverables(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return deliverable_service.list_project_deliverables(db, project_id)


@router.post("", response_model=DeliverableRead, status_code=status.HTTP_201_CREATED)
def create_deliverable(
    payload: DeliverableCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, payload.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return deliverable_service.create_deliverable(db, payload)


@router.patch("/{deliverable_id}", response_model=DeliverableRead)
def update_deliverable(
    deliverable_id: str,
    payload: DeliverableUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deliv = deliverable_service.get_deliverable(db, deliverable_id)
    project_service.get_project(db, deliv.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    if payload.status == "completed":
        require_participant_role(current_user, ("client",))
    return deliverable_service.update_deliverable(db, deliverable_id, payload)


@router.delete("/{deliverable_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deliverable(
    deliverable_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deliv = deliverable_service.get_deliverable(db, deliverable_id)
    project_service.get_project(db, deliv.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    deliverable_service.delete_deliverable(db, deliverable_id)
