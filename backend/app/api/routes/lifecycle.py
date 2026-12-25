from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.lifecycle import AcceptanceCriterion, ScopeChange
from app.models.user import User
from app.schemas.lifecycle import (
    AcceptanceCriterionCreateRequest,
    AcceptanceCriterionRead,
    AcceptanceCriterionUpdateRequest,
    BriefVersionComparisonResponse,
    ProjectActivityEventRead,
    ScopeChangeCreateRequest,
    ScopeChangeRead,
    ScopeChangeStatusUpdateRequest,
)
from app.services import lifecycle_service, project_service

router = APIRouter()


def _ensure_project_access(db: Session, project_id: str, current_user: User) -> None:
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))


# --- Scope Change Impact Analysis ---


@router.post("/{project_id}/scope-changes", response_model=ScopeChangeRead, status_code=status.HTTP_201_CREATED)
def create_scope_change(
    project_id: str,
    payload: ScopeChangeCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return lifecycle_service.create_scope_change(db, project_id, current_user.id, payload)


@router.get("/{project_id}/scope-changes", response_model=list[ScopeChangeRead])
def list_scope_changes(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return lifecycle_service.list_scope_changes(db, project_id)


@router.patch("/scope-changes/{change_id}", response_model=ScopeChangeRead)
def update_scope_change_status(
    change_id: str,
    payload: ScopeChangeStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    change = db.query(ScopeChange).filter(ScopeChange.id == change_id).first()
    if not change:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scope change not found")
    _ensure_project_access(db, change.project_id, current_user)
    return lifecycle_service.update_scope_change_status(db, change_id, payload.status, current_user.id)


# --- Smart Brief Version Comparison ---


@router.get("/{project_id}/briefs/compare", response_model=BriefVersionComparisonResponse)
def compare_brief_versions(
    project_id: str,
    base_id: str = Query(...),
    target_id: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return lifecycle_service.compare_brief_versions(db, project_id, base_id, target_id, current_user.id)


# --- Deliverable Acceptance Criteria ---


@router.post("/{project_id}/acceptance-criteria", response_model=AcceptanceCriterionRead, status_code=status.HTTP_201_CREATED)
def create_acceptance_criterion(
    project_id: str,
    payload: AcceptanceCriterionCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return lifecycle_service.create_acceptance_criterion(db, project_id, current_user.id, payload)


@router.get("/{project_id}/acceptance-criteria", response_model=list[AcceptanceCriterionRead])
def list_acceptance_criteria(
    project_id: str,
    deliverable_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return lifecycle_service.list_acceptance_criteria(db, project_id, deliverable_id)


@router.patch("/acceptance-criteria/{criterion_id}", response_model=AcceptanceCriterionRead)
def update_acceptance_criterion(
    criterion_id: str,
    payload: AcceptanceCriterionUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    criterion = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.id == criterion_id).first()
    if not criterion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Acceptance criterion not found")
    _ensure_project_access(db, criterion.project_id, current_user)
    return lifecycle_service.update_acceptance_criterion(db, criterion_id, payload, current_user.id)


@router.delete("/acceptance-criteria/{criterion_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_acceptance_criterion(
    criterion_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    criterion = db.query(AcceptanceCriterion).filter(AcceptanceCriterion.id == criterion_id).first()
    if not criterion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Acceptance criterion not found")
    _ensure_project_access(db, criterion.project_id, current_user)
    lifecycle_service.delete_acceptance_criterion(db, criterion_id, current_user.id)


# --- Project Activity Timeline ---


@router.get("/{project_id}/activity", response_model=list[ProjectActivityEventRead])
def list_project_activity(
    project_id: str,
    category: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=250),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return lifecycle_service.list_activity_events(db, project_id, category=category, limit=limit)
