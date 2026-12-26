from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.lifecycle import ProjectRisk
from app.models.user import User
from app.schemas.risk import (
    PortfolioRiskOverviewResponse,
    ProjectRiskDashboardResponse,
    ProjectRiskEventRead,
    ProjectRiskRead,
    ProjectRiskUpdateRequest,
)
from app.services import project_service, risk_service

router = APIRouter()


def _ensure_project_access(db: Session, project_id: str, current_user: User) -> None:
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))


@router.get("/portfolio/overview", response_model=PortfolioRiskOverviewResponse)
def get_portfolio_risk_overview(
    severity: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return risk_service.get_portfolio_risk_overview(
        db,
        user_id=current_user.id,
        is_admin=(current_user.role == "ADMIN"),
        severity_filter=severity,
        category_filter=category,
    )


@router.get("/item/{risk_id}/history", response_model=list[ProjectRiskEventRead])
def get_risk_history(
    risk_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    risk = db.query(ProjectRisk).filter(ProjectRisk.id == risk_id).first()
    if not risk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk not found")
    _ensure_project_access(db, risk.project_id, current_user)
    return risk_service.get_risk_history(db, risk_id)


@router.get("/{project_id}", response_model=ProjectRiskDashboardResponse)
def get_project_risks(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return risk_service.get_risk_dashboard(db, project_id)


@router.post("/{project_id}/assess", response_model=ProjectRiskDashboardResponse)
def assess_project_risks(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_project_access(db, project_id, current_user)
    return risk_service.assess_project_risks(db, project_id, current_user.id)


@router.patch("/item/{risk_id}", response_model=ProjectRiskRead)
def update_project_risk(
    risk_id: str,
    payload: ProjectRiskUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    risk = db.query(ProjectRisk).filter(ProjectRisk.id == risk_id).first()
    if not risk:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk not found")
    _ensure_project_access(db, risk.project_id, current_user)
    return risk_service.update_risk(db, risk_id, payload, current_user.id)
