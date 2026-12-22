from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.brief import BriefGenerateRequest, BriefRead, BriefUpdate
from app.services import brief_service, project_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[BriefRead])
def list_project_briefs(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return brief_service.list_project_briefs(db, project_id)


@router.post("/generate", response_model=BriefRead, status_code=status.HTTP_201_CREATED)
def generate_brief(
    payload: BriefGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, payload.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return brief_service.create_brief(db, payload)


@router.get("/{brief_id}", response_model=BriefRead)
def get_brief(
    brief_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brief = brief_service.get_brief(db, brief_id)
    project_service.get_project(db, brief.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return brief


@router.patch("/{brief_id}", response_model=BriefRead)
def update_brief(
    brief_id: str,
    payload: BriefUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brief = brief_service.get_brief(db, brief_id)
    project_service.get_project(db, brief.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return brief_service.update_brief(db, brief_id, payload)


@router.delete("/{brief_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_brief(
    brief_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brief = brief_service.get_brief(db, brief_id)
    project_service.get_project(db, brief.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    brief_service.delete_brief(db, brief_id)
