from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.evidence import EvidenceCreate, EvidenceRead
from app.services import requirement_service

router = APIRouter()


@router.post("", response_model=EvidenceRead, status_code=status.HTTP_201_CREATED)
def create_evidence(payload: EvidenceCreate, db: Session = Depends(get_db)):
    return requirement_service.create_evidence(db, payload)


@router.get("/requirement/{requirement_id}", response_model=list[EvidenceRead])
def list_evidence_for_requirement(requirement_id: str, db: Session = Depends(get_db)):
    return requirement_service.list_evidence_for_requirement(db, requirement_id)


@router.get("/document/{document_id}", response_model=list[EvidenceRead])
def list_evidence_for_document(document_id: str, db: Session = Depends(get_db)):
    return requirement_service.list_evidence_for_document(db, document_id)


@router.get("/{evidence_id}", response_model=EvidenceRead)
def get_evidence(evidence_id: str, db: Session = Depends(get_db)):
    return requirement_service.get_evidence(db, evidence_id)
