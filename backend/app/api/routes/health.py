from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.health import PortfolioDashboardResponse, ProjectHealthSummary
from app.services import health_service, project_service

router = APIRouter()


@router.get("/portfolio", response_model=PortfolioDashboardResponse)
def get_portfolio_health(
    status: str | None = Query(default=None),
    health_status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return health_service.get_portfolio_dashboard(
        db,
        user_id=current_user.id,
        is_admin=(current_user.role == "ADMIN"),
        status_filter=status,
        health_filter=health_status,
    )


@router.get("/projects/{project_id}", response_model=ProjectHealthSummary)
def get_project_health(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = project_service.get_project(
        db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN")
    )
    return health_service.get_project_health(db, project)
