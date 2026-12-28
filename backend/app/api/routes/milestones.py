from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_participant_role
from app.models.user import User
from app.schemas.milestone import (
    MilestoneCreate,
    MilestoneDeliverableLink,
    MilestoneRead,
    MilestoneUpdate,
)
from app.services import milestone_service, project_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[MilestoneRead])
def list_project_milestones(
    project_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.list_milestones(db, project_id)


@router.post("/project/{project_id}", response_model=MilestoneRead, status_code=status.HTTP_201_CREATED)
def create_project_milestone(
    project_id: str,
    payload: MilestoneCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.create_milestone(db, project_id, current_user.id, payload)


@router.get("/{milestone_id}", response_model=MilestoneRead)
def get_milestone(
    milestone_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    m = milestone_service.get_milestone_model(db, milestone_id)
    project_service.get_project(db, m.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service._to_read(m)


@router.patch("/{milestone_id}", response_model=MilestoneRead)
def update_milestone(
    milestone_id: str,
    payload: MilestoneUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    m = milestone_service.get_milestone_model(db, milestone_id)
    project_service.get_project(db, m.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.update_milestone(db, milestone_id, current_user.id, payload)


@router.post("/{milestone_id}/deliverables", response_model=MilestoneRead)
def link_deliverable_to_milestone(
    milestone_id: str,
    payload: MilestoneDeliverableLink,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    m = milestone_service.get_milestone_model(db, milestone_id)
    project_service.get_project(db, m.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.link_deliverable(db, milestone_id, payload.deliverable_id, current_user.id)


@router.delete("/{milestone_id}/deliverables/{deliverable_id}", response_model=MilestoneRead)
def unlink_deliverable_from_milestone(
    milestone_id: str,
    deliverable_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    m = milestone_service.get_milestone_model(db, milestone_id)
    project_service.get_project(db, m.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.unlink_deliverable(db, milestone_id, deliverable_id, current_user.id)


@router.post("/{milestone_id}/complete", response_model=MilestoneRead)
def complete_milestone(
    milestone_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    m = milestone_service.get_milestone_model(db, milestone_id)
    project_service.get_project(db, m.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.complete_milestone(db, milestone_id, current_user.id)


@router.post("/{milestone_id}/approve", response_model=MilestoneRead)
def approve_milestone(
    milestone_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_participant_role(current_user, ("client",))
    m = milestone_service.get_milestone_model(db, milestone_id)
    project_service.get_project(db, m.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return milestone_service.approve_milestone(db, milestone_id, current_user.id)
