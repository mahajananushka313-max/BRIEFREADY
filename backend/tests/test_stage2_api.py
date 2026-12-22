import io

import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient

from app.core.database import Base, engine, init_db
from app.main import app


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def auth_headers(client: TestClient):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "stage2@example.com", "password": "Password123!"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_openapi_docs_load(client: TestClient):
    docs_res = client.get("/docs")
    assert docs_res.status_code == 200
    schema_res = client.get("/openapi.json")
    assert schema_res.status_code == 200
    assert "/api/v1/projects" in schema_res.json()["paths"]


def test_project_crud_and_not_found(client: TestClient, auth_headers):
    create_res = client.post(
        "/api/v1/projects",
        json={"name": "Stage 2 Project", "client_name": "Beta Inc"},
        headers=auth_headers,
    )
    assert create_res.status_code == 201
    project_id = create_res.json()["id"]

    list_res = client.get("/api/v1/projects", headers=auth_headers)
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    patch_res = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"status": "active"},
        headers=auth_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "active"

    del_res = client.delete(f"/api/v1/projects/{project_id}", headers=auth_headers)
    assert del_res.status_code == 204

    get_missing = client.get(f"/api/v1/projects/{project_id}", headers=auth_headers)
    assert get_missing.status_code == 404


def test_document_upload_docx_and_text_and_evidence_offsets(client: TestClient, auth_headers):
    project_id = client.post(
        "/api/v1/projects", json={"name": "Doc Project"}, headers=auth_headers
    ).json()["id"]

    # Pasted text document
    text_res = client.post(
        f"/api/v1/documents/project/{project_id}/text",
        json={
            "filename": "notes.txt",
            "extracted_text": "Users must authenticate with SSO.",
        },
        headers=auth_headers,
    )
    assert text_res.status_code == 201
    doc_id = text_res.json()["id"]

    # DOCX upload
    docx_buf = io.BytesIO()
    d = DocxDocument()
    d.add_paragraph("System must export PDF briefs.")
    d.save(docx_buf)
    docx_res = client.post(
        f"/api/v1/documents/project/{project_id}/upload",
        files={
            "file": (
                "spec.docx",
                docx_buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=auth_headers,
    )
    assert docx_res.status_code == 201
    assert "export PDF briefs" in docx_res.json()["extracted_text"]

    # Unsupported file
    bad_res = client.post(
        f"/api/v1/documents/project/{project_id}/upload",
        files={"file": ("bad.exe", b"binary", "application/octet-stream")},
        headers=auth_headers,
    )
    assert bad_res.status_code == 415

    # Create requirement & valid evidence
    req_id = client.post(
        "/api/v1/requirements",
        json={"project_id": project_id, "title": "SSO Auth"},
        headers=auth_headers,
    ).json()["id"]

    ev_res = client.post(
        "/api/v1/evidence",
        json={
            "project_id": project_id,
            "requirement_id": req_id,
            "source_document_id": doc_id,
            "excerpt": "authenticate with SSO",
            "start_offset": 11,
            "end_offset": 32,
        },
        headers=auth_headers,
    )
    assert ev_res.status_code == 201

    # Reject fabricated/mismatched evidence
    bad_ev = client.post(
        "/api/v1/evidence",
        json={
            "project_id": project_id,
            "requirement_id": req_id,
            "source_document_id": doc_id,
            "excerpt": "fabricated quote",
            "start_offset": 0,
            "end_offset": 16,
        },
        headers=auth_headers,
    )
    assert bad_ev.status_code == 422


def test_analysis_clarifications_deliverables_and_briefs(client: TestClient, auth_headers):
    project_id = client.post(
        "/api/v1/projects", json={"name": "Workflow Project"}, headers=auth_headers
    ).json()["id"]
    client.post(
        f"/api/v1/documents/project/{project_id}/text",
        json={"filename": "scope.txt", "extracted_text": "The app must support SSO login."},
        headers=auth_headers,
    )

    run1 = client.post(
        "/api/v1/analysis/run", json={"project_id": project_id, "mode": "demo"}, headers=auth_headers
    )
    assert run1.status_code == 201
    assert run1.json()["version"] == 1

    run2 = client.post(
        "/api/v1/analysis/run", json={"project_id": project_id, "mode": "demo"}, headers=auth_headers
    )
    assert run2.status_code == 201
    assert run2.json()["version"] == 2

    status_res = client.get(
        f"/api/v1/analysis/project/{project_id}/status", headers=auth_headers
    )
    assert status_res.status_code == 200
    assert status_res.json()["version"] == 2

    # Clarification create & answer
    clar_id = client.post(
        "/api/v1/clarifications",
        json={"project_id": project_id, "question": "What is the SLA?"},
        headers=auth_headers,
    ).json()["id"]

    ans_res = client.post(
        f"/api/v1/clarifications/{clar_id}/answer",
        json={"answer": "99.9% uptime", "status": "resolved"},
        headers=auth_headers,
    )
    assert ans_res.status_code == 200
    assert ans_res.json()["status"] == "resolved"
    assert ans_res.json()["answered_at"] is not None

    # Deliverable CRUD
    deliv_id = client.post(
        "/api/v1/deliverables",
        json={"project_id": project_id, "title": "API Spec", "due_phase": "Phase 1"},
        headers=auth_headers,
    ).json()["id"]
    assert (
        client.patch(
            f"/api/v1/deliverables/{deliv_id}", json={"status": "completed"}, headers=auth_headers
        ).status_code
        == 200
    )

    # Brief generate & update
    brief_id = client.post(
        "/api/v1/briefs/generate",
        json={"project_id": project_id, "analysis_run_id": run2.json()["id"]},
        headers=auth_headers,
    ).json()["id"]
    brief_patch = client.patch(
        f"/api/v1/briefs/{brief_id}",
        json={"status": "final", "content_markdown": "# Final Brief"},
        headers=auth_headers,
    )
    assert brief_patch.status_code == 200
    assert brief_patch.json()["status"] == "final"
