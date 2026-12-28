from fastapi import HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.models.evidence import Evidence
from app.models.source_document import SourceDocument
from app.models.requirement import Requirement
from app.schemas.evidence import EvidenceCreate
from app.schemas.requirement import RequirementCreate, RequirementUpdate
from app.services.analysis_service import get_analysis_run
from app.services.document_service import get_document
from app.services.project_service import get_project


def list_project_requirements(
    db: Session, project_id: str, analysis_run_id: str | None = None
) -> list[Requirement]:
    get_project(db, project_id)
    query = db.query(Requirement).filter(Requirement.project_id == project_id)
    if analysis_run_id:
        query = query.filter(Requirement.analysis_run_id == analysis_run_id)
    else:
        from sqlalchemy import or_
        from app.models.analysis_run import AnalysisRun

        latest_run = (
            db.query(AnalysisRun)
            .filter(AnalysisRun.project_id == project_id, AnalysisRun.status == "completed")
            .order_by(AnalysisRun.completed_at.desc(), AnalysisRun.created_at.desc())
            .first()
        )
        if latest_run:
            query = query.filter(
                or_(
                    Requirement.analysis_run_id == latest_run.id,
                    Requirement.analysis_run_id.is_(None),
                )
            )
    return query.all()


def get_requirement(db: Session, requirement_id: str) -> Requirement:
    req = db.query(Requirement).filter(Requirement.id == requirement_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requirement not found.")
    return req


def create_requirement(db: Session, payload: RequirementCreate) -> Requirement:
    get_project(db, payload.project_id)
    if payload.analysis_run_id:
        run = get_analysis_run(db, payload.analysis_run_id)
        if run.project_id != payload.project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Analysis run does not belong to the specified project.",
            )
    req = Requirement(**payload.model_dump())
    db.add(req)
    db.commit()
    db.refresh(req)
    return req


def update_requirement(
    db: Session, requirement_id: str, payload: RequirementUpdate
) -> Requirement:
    req = get_requirement(db, requirement_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(req, field, value)
    db.commit()
    db.refresh(req)
    return req


def delete_requirement(db: Session, requirement_id: str) -> None:
    req = get_requirement(db, requirement_id)
    db.delete(req)
    db.commit()


def create_evidence(db: Session, payload: EvidenceCreate) -> Evidence:
    """Create evidence only if offsets and excerpt match the real SourceDocument text."""
    get_project(db, payload.project_id)
    req = get_requirement(db, payload.requirement_id)
    doc = get_document(db, payload.source_document_id)

    if req.project_id != payload.project_id or doc.project_id != payload.project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Requirement and source document must belong to the specified project.",
        )

    if payload.end_offset > len(doc.extracted_text):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Evidence end_offset exceeds source document text length.",
        )

    actual_slice = doc.extracted_text[payload.start_offset : payload.end_offset]
    if actual_slice != payload.excerpt:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Evidence excerpt does not match the source document text at the given offsets.",
        )

    evidence = Evidence(**payload.model_dump())
    db.add(evidence)
    db.commit()
    db.refresh(evidence)
    return evidence


def list_evidence_for_requirement(db: Session, requirement_id: str) -> list[Evidence]:
    get_requirement(db, requirement_id)
    return (
        db.query(Evidence)
        .options(selectinload(Evidence.source_document).selectinload(SourceDocument.voice_note))
        .filter(Evidence.requirement_id == requirement_id)
        .all()
    )


def list_evidence_for_document(db: Session, document_id: str) -> list[Evidence]:
    get_document(db, document_id)
    return (
        db.query(Evidence)
        .options(selectinload(Evidence.source_document).selectinload(SourceDocument.voice_note))
        .filter(Evidence.source_document_id == document_id)
        .all()
    )


def get_evidence(db: Session, evidence_id: str) -> Evidence:
    ev = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if not ev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found.")
    return ev
