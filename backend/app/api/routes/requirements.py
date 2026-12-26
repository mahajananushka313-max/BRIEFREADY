from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_participant_role
from app.models.user import User
from app.schemas.requirement import RequirementCreate, RequirementRead, RequirementUpdate
from app.services import project_service, requirement_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[RequirementRead])
def list_project_requirements(
    project_id: str,
    analysis_run_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return requirement_service.list_project_requirements(db, project_id, analysis_run_id)


@router.post("", response_model=RequirementRead, status_code=status.HTTP_201_CREATED)
def create_requirement(
    payload: RequirementCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, payload.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return requirement_service.create_requirement(db, payload)


@router.get("/{requirement_id}", response_model=RequirementRead)
def get_requirement(
    requirement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = requirement_service.get_requirement(db, requirement_id)
    project_service.get_project(db, req.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return req


@router.patch("/{requirement_id}", response_model=RequirementRead)
def update_requirement(
    requirement_id: str,
    payload: RequirementUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = requirement_service.get_requirement(db, requirement_id)
    project_service.get_project(db, req.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    if payload.status == "confirmed":
        require_participant_role(current_user, ("client",))
    return requirement_service.update_requirement(db, requirement_id, payload)


@router.delete("/{requirement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_requirement(
    requirement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = requirement_service.get_requirement(db, requirement_id)
    project_service.get_project(db, req.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    requirement_service.delete_requirement(db, requirement_id)
