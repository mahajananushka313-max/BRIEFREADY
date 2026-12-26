from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.lifecycle import RequirementDependency
from app.models.user import User
from app.schemas.traceability import (
    RequirementDependencyCreateRequest,
    RequirementDependencyRead,
    TraceabilityResponse,
)
from app.services import project_service, traceability_service

router = APIRouter()


def _ensure_project_access(db: Session, project_id: str, current_user: User) -> None:
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))


@router.get("/{project_id}", response_model=TraceabilityResponse)
def get_project_traceability(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return traceability_service.get_project_traceability(db, project_id)


@router.post("/{project_id}/dependencies", response_model=RequirementDependencyRead, status_code=status.HTTP_201_CREATED)
def create_requirement_dependency(
    project_id: str,
    payload: RequirementDependencyCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return traceability_service.create_dependency(db, project_id, current_user.id, payload)


@router.delete("/dependencies/{dependency_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_requirement_dependency(
    dependency_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dep = db.query(RequirementDependency).filter(RequirementDependency.id == dependency_id).first()
    if not dep:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dependency not found")
    _ensure_project_access(db, dep.project_id, current_user)
    traceability_service.delete_dependency(db, dependency_id, current_user.id)
