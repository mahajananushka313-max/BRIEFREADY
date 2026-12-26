from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.schemas.evidence import EvidenceCreate, EvidenceRead, EvidenceVerifyRequest
from app.services import document_service, evidence_service, project_service, requirement_service

router = APIRouter()


@router.post("", response_model=EvidenceRead, status_code=status.HTTP_201_CREATED)
def create_evidence(
    payload: EvidenceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, payload.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return requirement_service.create_evidence(db, payload)


@router.get("/requirement/{requirement_id}", response_model=list[EvidenceRead])
def list_evidence_for_requirement(
    requirement_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = requirement_service.get_requirement(db, requirement_id)
    project_service.get_project(db, req.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return requirement_service.list_evidence_for_requirement(db, requirement_id)


@router.get("/document/{document_id}", response_model=list[EvidenceRead])
def list_evidence_for_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = document_service.get_document(db, document_id)
    project_service.get_project(db, doc.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return requirement_service.list_evidence_for_document(db, document_id)


@router.get("/{evidence_id}", response_model=EvidenceRead)
def get_evidence(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ev = requirement_service.get_evidence(db, evidence_id)
    project_service.get_project(db, ev.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return ev


@router.post("/verify/{project_id}", response_model=list[EvidenceRead])
def verify_project_evidence(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return evidence_service.verify_project_evidence(db, project_id)


@router.patch("/{evidence_id}/verify", response_model=EvidenceRead)
def update_evidence_verification(
    evidence_id: str,
    payload: EvidenceVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ev = requirement_service.get_evidence(db, evidence_id)
    project_service.get_project(db, ev.project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return evidence_service.update_evidence_verification(db, evidence_id, payload)


@router.get("/project/{project_id}/overview")
def get_project_evidence_overview(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project_service.get_project(db, project_id, user_id=current_user.id, is_admin=(current_user.role == "ADMIN"))
    return evidence_service.get_project_evidence_overview(db, project_id)
