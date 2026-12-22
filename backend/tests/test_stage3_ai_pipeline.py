from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.ai.clarification_engine import deduplicate_and_format_clarifications
from app.ai.classification import classify_requirement
from app.ai.evidence_mapping import map_quotes_to_documents
from app.ai.extraction import ExtractedClarificationItem, ExtractedRequirementItem
from app.ai.gemini_client import AIAnalysisError, GeminiClient, is_demo_mode
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine, init_db
from app.main import app
from app.models.source_document import SourceDocument
from app.schemas.analysis import AnalysisRunCreate
from app.services.analysis_service import create_analysis_run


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
        json={"email": "stage3@example.com", "password": "Password123!"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_demo_mode_without_api_key(client: TestClient, auth_headers):
    project_id = client.post(
        "/api/v1/projects", json={"name": "Demo Project"}, headers=auth_headers
    ).json()["id"]
    client.post(
        f"/api/v1/documents/project/{project_id}/text",
        json={
            "filename": "brief.txt",
            "extracted_text": "The platform must support role-based access control. Budget is $50k.",
        },
        headers=auth_headers,
    )

    res = client.post(
        "/api/v1/analysis/run", json={"project_id": project_id, "mode": "demo"}, headers=auth_headers
    )
    assert res.status_code == 201
    data = res.json()
    assert data["mode"] == "demo"
    assert data["status"] == "completed"
    assert data["version"] == 1

    reqs = client.get(f"/api/v1/requirements/project/{project_id}", headers=auth_headers).json()
    assert len(reqs) == 3
    assert any(r["is_information_gap"] is True and r["status"] == "missing" for r in reqs)
    confirmed = [r for r in reqs if r["status"] == "confirmed"]
    assert len(confirmed) == 1

    ev = client.get(
        f"/api/v1/evidence/requirement/{confirmed[0]['id']}", headers=auth_headers
    ).json()
    assert len(ev) == 1
    assert ev[0]["excerpt"] == "The platform must support role-based access control"
    assert ev[0]["start_offset"] == 0


def test_missing_source_documents_rejected(client: TestClient, auth_headers):
    project_id = client.post(
        "/api/v1/projects", json={"name": "Empty Project"}, headers=auth_headers
    ).json()["id"]
    res = client.post("/api/v1/analysis/run", json={"project_id": project_id}, headers=auth_headers)
    assert res.status_code == 422


def test_classification_invariants():
    ai_suggestion = ExtractedRequirementItem(
        title="AI Suggested Cache",
        status="confirmed",
        is_ai_suggestion=True,
    )
    classified = classify_requirement(ai_suggestion)
    assert classified.status == "needs_clarification"

    missing_req = ExtractedRequirementItem(
        title="Missing Auth Spec",
        status="missing",
    )
    classified_gap = classify_requirement(missing_req)
    assert classified_gap.is_information_gap is True
    assert classified_gap.status == "missing"


def test_evidence_mapping_never_fabricates():
    doc = SourceDocument(
        id="doc-1",
        project_id="proj-1",
        filename="notes.txt",
        extracted_text="Users can export reports as PDF.",
    )
    spans = map_quotes_to_documents(
        ["export reports as PDF", "completely fabricated quote"],
        [doc],
    )
    assert len(spans) == 1
    assert spans[0].start_offset == 10
    assert spans[0].end_offset == 31


def test_clarification_deduplication():
    items = [
        ExtractedClarificationItem(
            question="What is the budget?",
            why_necessary="Not specified",
            decision_or_risk_affected="Scope",
        ),
        ExtractedClarificationItem(
            question="  what is the   budget? ",
            why_necessary="Duplicate",
        ),
    ]
    deduped = deduplicate_and_format_clarifications(items)
    assert len(deduped) == 1
    assert "Why needed: Not specified" in deduped[0].question


def test_gemini_configuration_and_mocked_pipeline(monkeypatch, client: TestClient, auth_headers):
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-fake-key")
    assert is_demo_mode() is False

    project_id = client.post(
        "/api/v1/projects", json={"name": "Gemini Project"}, headers=auth_headers
    ).json()["id"]
    client.post(
        f"/api/v1/documents/project/{project_id}/text",
        json={
            "filename": "notes.txt",
            "extracted_text": "Must launch by Q3. Must launch by Q2.",
        },
        headers=auth_headers,
    )

    mock_client = MagicMock(spec=GeminiClient)
    mock_client.generate_json.return_value = {
        "requirements": [
            {
                "title": "Conflicting Launch Timeline",
                "description": "Q3 vs Q2 conflict detected.",
                "category": "conflict",
                "priority": "critical",
                "status": "needs_clarification",
                "is_information_gap": False,
                "is_ai_suggestion": False,
                "confidence_score": 0.9,
                "evidence_quotes": ["Must launch by Q3", "Must launch by Q2"],
            }
        ],
        "clarifications": [
            {
                "question": "Is the target launch Q2 or Q3?",
                "why_necessary": "Conflicting dates in source notes.",
                "related_requirement_title": "Conflicting Launch Timeline",
                "priority": "high",
                "decision_or_risk_affected": "Release schedule",
            }
        ],
        "deliverables": [],
    }

    db = SessionLocal()
    try:
        run = create_analysis_run(
            db,
            AnalysisRunCreate(project_id=project_id, mode="gemini"),
            gemini_client=mock_client,
        )
        assert run.mode == "gemini"
        assert run.status == "completed"
        assert run.version == 1
    finally:
        db.close()

    # Invalid AI output marks run failed without corrupting previous run
    mock_client.generate_json.side_effect = AIAnalysisError("Malformed JSON")
    db = SessionLocal()
    try:
        with pytest.raises(Exception):
            create_analysis_run(
                db,
                AnalysisRunCreate(project_id=project_id, mode="gemini"),
                gemini_client=mock_client,
            )
    finally:
        db.close()

    runs = client.get(
        f"/api/v1/analysis/project/{project_id}/runs", headers=auth_headers
    ).json()
    assert len(runs) == 2
    assert runs[0]["version"] == 2
    assert runs[0]["status"] == "failed"
    assert runs[1]["version"] == 1
    assert runs[1]["status"] == "completed"


def test_gemini_client_strips_fences_and_retries_once():
    mock_sdk = MagicMock()
    bad_resp = MagicMock(text="{invalid_json: true,}")
    good_resp = MagicMock(
        text='```json\n{"requirements": [{"title": "Quote \\"SSO\\" & \'Auth\'\\nLine2"}], "clarifications": [], "deliverables": []}\n```'
    )
    mock_sdk.models.generate_content.side_effect = [bad_resp, good_resp]

    client = GeminiClient(api_key="test-key", model="gemini-3.5-flash-lite")
    client._client = mock_sdk
    result = client.generate_json("Extract requirements")
    assert result["requirements"][0]["title"] == 'Quote "SSO" & \'Auth\'\nLine2'
    assert mock_sdk.models.generate_content.call_count == 2


def test_gemini_503_retry_and_fallback(monkeypatch):
    monkeypatch.setattr("app.ai.gemini_client.time.sleep", lambda _s: None)
    mock_sdk = MagicMock()

    class Transient503(Exception):
        code = 503

    good_resp = MagicMock(text='{"requirements": [], "clarifications": [], "deliverables": []}')
    # 4 failures on primary (initial + 3 retries), then success on fallback
    mock_sdk.models.generate_content.side_effect = [
        Transient503("503 UNAVAILABLE"),
        Transient503("503 UNAVAILABLE"),
        Transient503("503 UNAVAILABLE"),
        Transient503("503 UNAVAILABLE"),
        good_resp,
    ]

    client = GeminiClient(
        api_key="test-key",
        model="gemini-3.5-flash-lite",
        fallback_model="gemini-2.5-flash",
    )
    client._client = mock_sdk
    res = client.generate_json("Extract")
    assert res == {"requirements": [], "clarifications": [], "deliverables": []}
    assert mock_sdk.models.generate_content.call_count == 5
