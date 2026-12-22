import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.core.database import Base, SessionLocal, engine, init_db
from app.core.security import validate_upload_file
from app.main import app
from app.models import (
    AnalysisRun,
    Brief,
    Clarification,
    Deliverable,
    Evidence,
    Project,
    Requirement,
    SourceDocument,
)


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    Base.metadata.drop_all(bind=engine)


def test_health_check():
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "demo_mode" in data


def test_database_tables_created():
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    expected = {
        "projects",
        "source_documents",
        "analysis_runs",
        "requirements",
        "evidence",
        "clarifications",
        "deliverables",
        "briefs",
    }
    assert expected.issubset(tables)


def test_sqlite_foreign_keys_enforced():
    db = SessionLocal()
    try:
        if engine.dialect.name == "sqlite":
            fk_status = db.execute(text("PRAGMA foreign_keys")).scalar()
            assert fk_status == 1

        bad_doc = SourceDocument(
            project_id="non-existent-project-id",
            filename="notes.txt",
            extracted_text="Sample text",
        )
        db.add(bad_doc)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    finally:
        db.close()


def test_model_relationships_and_cascade_delete():
    db = SessionLocal()
    try:
        project = Project(name="Acme Portal", client_name="Acme Corp")
        db.add(project)
        db.flush()

        doc = SourceDocument(
            project_id=project.id,
            filename="scope.txt",
            mime_type="text/plain",
            file_size=42,
            checksum="abc123",
            storage_path="storage/uploads/scope.txt",
            source_reference="uploaded_file",
            extracted_text="The system must support SSO login for all users.",
        )
        db.add(doc)
        db.flush()

        run = AnalysisRun(project_id=project.id, version=1, status="completed", mode="demo")
        db.add(run)
        db.flush()

        req = Requirement(
            project_id=project.id,
            analysis_run_id=run.id,
            title="SSO Authentication",
            is_information_gap=False,
        )
        gap_req = Requirement(
            project_id=project.id,
            analysis_run_id=run.id,
            title="Missing SLA Definition",
            is_information_gap=True,
        )
        db.add_all([req, gap_req])
        db.flush()

        ev = Evidence(
            project_id=project.id,
            requirement_id=req.id,
            source_document_id=doc.id,
            excerpt="support SSO login",
            start_offset=20,
            end_offset=37,
            relevance_score=0.95,
        )
        clar = Clarification(
            project_id=project.id,
            analysis_run_id=run.id,
            requirement_id=gap_req.id,
            question="What is the target uptime SLA?",
        )
        deliv = Deliverable(project_id=project.id, analysis_run_id=run.id, title="Auth Module")
        brief = Brief(
            project_id=project.id,
            analysis_run_id=run.id,
            title="Acme Brief v1",
            content_markdown="# Acme Brief",
            version=1,
        )
        db.add_all([ev, clar, deliv, brief])
        db.commit()

        assert len(project.requirements) == 2
        assert len(req.evidence_items) == 1

        # Deleting project cascades to all child records
        db.delete(project)
        db.commit()

        assert db.query(SourceDocument).count() == 0
        assert db.query(AnalysisRun).count() == 0
        assert db.query(Requirement).count() == 0
        assert db.query(Evidence).count() == 0
        assert db.query(Clarification).count() == 0
        assert db.query(Deliverable).count() == 0
        assert db.query(Brief).count() == 0
    finally:
        db.close()


def test_evidence_offset_constraint():
    db = SessionLocal()
    try:
        project = Project(name="Offset Test")
        db.add(project)
        db.flush()

        doc = SourceDocument(project_id=project.id, filename="a.txt", extracted_text="hello world")
        req = Requirement(project_id=project.id, title="Req 1")
        db.add_all([doc, req])
        db.flush()

        invalid_ev = Evidence(
            project_id=project.id,
            requirement_id=req.id,
            source_document_id=doc.id,
            excerpt="hello",
            start_offset=5,
            end_offset=5,
        )
        db.add(invalid_ev)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    finally:
        db.close()


def test_file_upload_validation():
    safe_name, checksum = validate_upload_file("notes.md", b"# Project Notes")
    assert safe_name.endswith("_notes.md")
    assert len(checksum) == 64

    with pytest.raises(HTTPException) as exc_info:
        validate_upload_file("malware.exe", b"binary")
    assert exc_info.value.status_code == 415

    with pytest.raises(HTTPException) as exc_empty:
        validate_upload_file("empty.txt", b"")
    assert exc_empty.value.status_code == 400
