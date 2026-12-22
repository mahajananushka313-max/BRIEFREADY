from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.ai.gemini_client import AIAnalysisError, GeminiClient
from app.core.database import Base, SessionLocal, engine, init_db
from app.main import app
from app.models.user import User
from app.schemas.chat import ChatRequest
from app.services.chat_service import send_chat_message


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


def _register(client: TestClient, email: str) -> dict[str, str]:
    token = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!"},
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_chat_general_project_multiturn_and_isolation(client: TestClient):
    # Unauthenticated -> 401
    assert client.post("/api/v1/chat", json={"message": "Hello"}).status_code == 401

    u1 = _register(client, "c1@example.com")
    u2 = _register(client, "c2@example.com")

    # Empty & oversized messages -> 422
    assert client.post("/api/v1/chat", json={"message": ""}, headers=u1).status_code == 422
    assert client.post("/api/v1/chat", json={"message": "x" * 4001}, headers=u1).status_code == 422

    # General conversation without project_id
    r1 = client.post("/api/v1/chat", json={"message": "What is BriefReady?"}, headers=u1)
    assert r1.status_code == 200
    conv_id = r1.json()["conversation_id"]
    assert len(r1.json()["messages"]) == 2

    # Multi-turn follow-up
    r2 = client.post(
        "/api/v1/chat",
        json={"message": "Tell me more.", "conversation_id": conv_id},
        headers=u1,
    )
    assert r2.status_code == 200
    assert len(r2.json()["messages"]) == 4

    # Cross-user conversation isolation -> 404
    assert client.get(f"/api/v1/chat/conversations/{conv_id}", headers=u2).status_code == 404
    assert client.post(
        "/api/v1/chat",
        json={"message": "Hijack", "conversation_id": conv_id},
        headers=u2,
    ).status_code == 404

    # Project-specific conversation + invalid project_id -> 404
    assert client.post(
        "/api/v1/chat",
        json={"message": "Check project", "project_id": "non-existent"},
        headers=u1,
    ).status_code == 404

    proj_id = client.post("/api/v1/projects", json={"name": "Chat Proj"}, headers=u1).json()["id"]
    client.post(
        f"/api/v1/documents/project/{proj_id}/text",
        json={"filename": "notes.txt", "extracted_text": "Must support SSO."},
        headers=u1,
    )
    r3 = client.post(
        "/api/v1/chat",
        json={"message": "Summarize this project", "project_id": proj_id},
        headers=u1,
    )
    assert r3.status_code == 200


def test_chat_gemini_failure_handling(client: TestClient):
    _register(client, "gchat@example.com")
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "gchat@example.com").first()
        mock_client = MagicMock(spec=GeminiClient)
        mock_client.generate_text.side_effect = AIAnalysisError("503 UNAVAILABLE")
        with pytest.raises(Exception):
            send_chat_message(
                db, user, ChatRequest(message="Hi"), gemini_client=mock_client
            )
    finally:
        db.close()
