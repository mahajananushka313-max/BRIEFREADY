from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.requirement import RequirementCreate, RequirementRead, RequirementUpdate
from app.services import requirement_service

router = APIRouter()


@router.get("/project/{project_id}", response_model=list[RequirementRead])
def list_project_requirements(
    project_id: str,
    analysis_run_id: str | None = None,
    db: Session = Depends(get_db),
):
    return requirement_service.list_project_requirements(db, project_id, analysis_run_id)


@router.post("", response_model=RequirementRead, status_code=status.HTTP_201_CREATED)
def create_requirement(payload: RequirementCreate, db: Session = Depends(get_db)):
    return requirement_service.create_requirement(db, payload)


@router.get("/{requirement_id}", response_model=RequirementRead)
def get_requirement(requirement_id: str, db: Session = Depends(get_db)):
    return requirement_service.get_requirement(db, requirement_id)


@router.patch("/{requirement_id}", response_model=RequirementRead)
def update_requirement(
    requirement_id: str, payload: RequirementUpdate, db: Session = Depends(get_db)
):
    return requirement_service.update_requirement(db, requirement_id, payload)


@router.delete("/{requirement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_requirement(requirement_id: str, db: Session = Depends(get_db)):
    requirement_service.delete_requirement(db, requirement_id)
