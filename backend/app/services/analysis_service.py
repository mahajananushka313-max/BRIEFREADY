from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.clarification_engine import deduplicate_and_format_clarifications
from app.ai.classification import classify_requirement
from app.ai.evidence_mapping import map_quotes_to_documents
from app.ai.extraction import run_demo_extraction, run_gemini_extraction
from app.ai.gemini_client import AIAnalysisError, GeminiClient, is_demo_mode
from app.models.analysis_run import AnalysisRun
from app.models.clarification import Clarification
from app.models.deliverable import Deliverable
from app.models.evidence import Evidence
from app.models.requirement import Requirement
from app.models.source_document import SourceDocument
from app.schemas.analysis import AnalysisRunCreate
from app.services.project_service import get_project
from app.services.settings_service import get_effective_api_key, get_or_create_settings


def create_analysis_run(
    db: Session,
    payload: AnalysisRunCreate,
    gemini_client: GeminiClient | None = None,
) -> AnalysisRun:
    """Execute the full requirement analysis pipeline for a project."""
    get_project(db, payload.project_id)

    documents = (
        db.query(SourceDocument)
        .filter(SourceDocument.project_id == payload.project_id)
        .order_by(SourceDocument.created_at.asc())
        .all()
    )
    usable_docs = [d for d in documents if d.extracted_text and d.extracted_text.strip()]
    if not usable_docs:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No usable source documents found for this project. Upload or paste text first.",
        )

    max_version = (
        db.query(func.max(AnalysisRun.version))
        .filter(AnalysisRun.project_id == payload.project_id)
        .scalar()
        or 0
    )
    app_cfg = get_or_create_settings(db)
    if payload.mode:
        use_demo = is_demo_mode(payload.mode)
    else:
        use_demo = app_cfg.ai_mode != "live"
    mode = "demo" if use_demo else "gemini"

    run = AnalysisRun(
        project_id=payload.project_id,
        version=max_version + 1,
        status="running",
        mode=mode,
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        active_client = gemini_client
        if not use_demo and active_client is None:
            active_client = GeminiClient(
                api_key=get_effective_api_key(app_cfg),
                model=app_cfg.gemini_model,
            )
        output = (
            run_demo_extraction(usable_docs)
            if use_demo
            else run_gemini_extraction(usable_docs, client=active_client)
        )

        req_title_to_id: dict[str, str] = {}
        for raw_req in output.requirements:
            classified = classify_requirement(raw_req)
            req = Requirement(
                project_id=payload.project_id,
                analysis_run_id=run.id,
                title=classified.title,
                description=classified.description,
                category=classified.category,
                priority=classified.priority,
                status=classified.status,
                is_information_gap=classified.is_information_gap,
                confidence_score=classified.confidence_score,
            )
            db.add(req)
            db.flush()
            req_title_to_id[req.title] = req.id

            spans = map_quotes_to_documents(classified.evidence_quotes, usable_docs)
            for span in spans:
                db.add(
                    Evidence(
                        project_id=payload.project_id,
                        requirement_id=req.id,
                        source_document_id=span.source_document_id,
                        excerpt=span.excerpt,
                        start_offset=span.start_offset,
                        end_offset=span.end_offset,
                        relevance_score=span.relevance_score,
                    )
                )

        clarifications = deduplicate_and_format_clarifications(output.clarifications)
        for clar in clarifications:
            related_id = (
                req_title_to_id.get(clar.related_requirement_title)
                if clar.related_requirement_title
                else None
            )
            db.add(
                Clarification(
                    project_id=payload.project_id,
                    analysis_run_id=run.id,
                    requirement_id=related_id,
                    question=clar.question,
                    priority=clar.priority,
                    status="open",
                )
            )

        for deliv in output.deliverables:
            db.add(
                Deliverable(
                    project_id=payload.project_id,
                    analysis_run_id=run.id,
                    title=deliv.title,
                    description=deliv.description,
                    due_phase=deliv.due_phase,
                    status="planned",
                )
            )

        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)
        from app.services.scope_service import analyze_project_scope

        analyze_project_scope(db, payload.project_id)
        db.commit()
        db.refresh(run)
        return run

    except AIAnalysisError as exc:
        db.rollback()
        run.status = "failed"
        run.error_message = str(exc)
        run.completed_at = datetime.now(timezone.utc)
        db.add(run)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI analysis failed: {exc}",
        ) from exc
    except Exception as exc:
        db.rollback()
        run.status = "failed"
        run.error_message = str(exc)
        run.completed_at = datetime.now(timezone.utc)
        db.add(run)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Analysis pipeline failed unexpectedly.",
        ) from exc


def list_project_runs(db: Session, project_id: str) -> list[AnalysisRun]:
    get_project(db, project_id)
    return (
        db.query(AnalysisRun)
        .filter(AnalysisRun.project_id == project_id)
        .order_by(AnalysisRun.version.desc())
        .all()
    )


def get_analysis_run(db: Session, run_id: str) -> AnalysisRun:
    run = db.query(AnalysisRun).filter(AnalysisRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis run not found.")
    return run


def get_latest_status(db: Session, project_id: str) -> dict:
    get_project(db, project_id)
    latest = (
        db.query(AnalysisRun)
        .filter(AnalysisRun.project_id == project_id)
        .order_by(AnalysisRun.version.desc())
        .first()
    )
    if not latest:
        return {"project_id": project_id, "status": "idle", "version": 0, "run_id": None}
    return {
        "project_id": project_id,
        "status": latest.status,
        "version": latest.version,
        "run_id": latest.id,
        "mode": latest.mode,
    }
