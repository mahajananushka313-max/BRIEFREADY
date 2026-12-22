from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.clarification import (
    ClarificationAnswer,
    ClarificationCreate,
    ClarificationRead,
    ClarificationUpdate,
)
from app.services import clarification_service, project_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[ClarificationRead])
def list_project_clarifications(
    project_id: str,
    requirement_id: str | None = None,
    status_filter: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return clarification_service.list_project_clarifications(
        db, project_id, requirement_id, status_filter
    )


@router.post("", response_model=ClarificationRead, status_code=status.HTTP_201_CREATED)
def create_clarification(
    payload: ClarificationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, payload.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return clarification_service.create_clarification(db, payload)


@router.patch("/{clarification_id}", response_model=ClarificationRead)
def update_clarification(
    clarification_id: str,
    payload: ClarificationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clar = clarification_service.get_clarification(db, clarification_id)
    project_service.get_project(db, clar.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return clarification_service.update_clarification(db, clarification_id, payload)


@router.post("/{clarification_id}/answer", response_model=ClarificationRead)
def answer_clarification(
    clarification_id: str,
    payload: ClarificationAnswer,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clar = clarification_service.get_clarification(db, clarification_id)
    project_service.get_project(db, clar.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return clarification_service.answer_clarification(db, clarification_id, payload)


@router.delete("/{clarification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_clarification(
    clarification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clar = clarification_service.get_clarification(db, clarification_id)
    project_service.get_project(db, clar.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    clarification_service.delete_clarification(db, clarification_id)
