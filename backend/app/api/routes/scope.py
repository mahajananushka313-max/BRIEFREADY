from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.scope_issue import ScopeIssue
from app.models.user import User
from app.schemas.scope import (
    ReadinessAssessmentResponse,
    ScopeIssueRead,
    ScopeIssueUpdateRequest,
)
from app.services import project_service, scope_service

router = APIRouter()


def _ensure_project_access(db: Session, project_id: str, current_user: User) -> None:
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))


@router.get("/{project_id}/issues", response_model=list[ScopeIssueRead])
def list_scope_issues(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return (
        db.query(ScopeIssue)
        .filter(ScopeIssue.project_id == project_id)
        .order_by(ScopeIssue.created_at.desc())
        .all()
    )


@router.post("/{project_id}/analyze", response_model=list[ScopeIssueRead])
def run_scope_analysis(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return scope_service.analyze_project_scope(db, project_id)


@router.patch("/issues/{issue_id}", response_model=ScopeIssueRead)
def update_scope_issue(
    issue_id: str,
    payload: ScopeIssueUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = db.query(ScopeIssue).filter(ScopeIssue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scope issue not found")
    _ensure_project_access(db, issue.project_id, current_user)
    return scope_service.update_scope_issue_status(db, issue_id, payload.status)


@router.get("/{project_id}/readiness", response_model=ReadinessAssessmentResponse)
def get_readiness_assessment(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return scope_service.calculate_readiness(db, project_id)
