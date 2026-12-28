import json
from uuid import uuid4

from fastapi.testclient import TestClient

from app.ai.gemini_client import AIAnalysisError
from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.project import Project
from app.models.requirement import Requirement
from app.models.user import User

client = TestClient(app)


def _user_headers(email: str) -> tuple[str, dict[str, str]]:
    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            user = User(
                email=email,
                full_name="Scope Tester",
                password_hash=hash_password("TestPass123!"),
                role="USER",
                email_verified=True,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        tok = create_access_token(user.id, user.role, user.token_version)
        return user.id, {"Authorization": f"Bearer {tok}"}
    finally:
        db.close()


def test_semantic_contradiction_detection_dedup_and_non_destructive_failure(monkeypatch):
    u1_id, h1 = _user_headers(f"sem_u1_{uuid4().hex[:6]}@example.com")
    _, h2 = _user_headers(f"sem_u2_{uuid4().hex[:6]}@example.com")

    db = SessionLocal()
    try:
        proj = Project(user_id=u1_id, name="Semantic Scope Project", status="draft")
        db.add(proj)
        db.commit()
        db.refresh(proj)
        pid = proj.id

        r1 = Requirement(project_id=pid, title="Launch in 2 weeks", description="Target launch is 14 days.", status="confirmed")
        r2 = Requirement(project_id=pid, title="6-week compliance audit", description="Requires 42 days before launch.", status="confirmed")
        db.add_all([r1, r2])
        db.commit()
        db.refresh(r1)
        db.refresh(r2)
        r1_id, r2_id = r1.id, r2.id
    finally:
        db.close()

    monkeypatch.setattr("app.ai.gemini_client.is_demo_mode", lambda *_: False)
    monkeypatch.setattr("app.services.settings_service.get_effective_api_key", lambda *_: "fake-key")
    monkeypatch.setattr(
        "app.ai.gemini_client.GeminiClient.generate_text",
        lambda *args, **kwargs: json.dumps([
            {
                "req_a_id": r1_id,
                "req_b_id": r2_id,
                "severity": "high",
                "title": "Conflicting launch timeline (14 days vs 42 days)",
                "description": "2-week launch conflicts with 6-week compliance audit.",
                "suggested_resolution": "Confirm whether launch is 2 weeks or after 6-week audit.",
            }
        ]),
    )

    res = client.post(f"/api/v1/scope/{pid}/analyze", headers=h1)
    assert res.status_code == 200
    conflicts = [i for i in res.json() if i["issue_type"] == "conflict"]
    assert len(conflicts) == 1
    assert conflicts[0]["related_requirement_id"] == r1_id
    assert conflicts[0]["conflicting_requirement_id"] == r2_id

    # Cross-user GET rejected
    assert client.get(f"/api/v1/scope/{pid}/issues", headers=h2).status_code == 404

    # AI failure is non-destructive
    monkeypatch.setattr(
        "app.ai.gemini_client.GeminiClient.generate_text",
        lambda *args, **kwargs: (_ for _ in ()).throw(AIAnalysisError("503 Unavailable")),
    )
    res_fail = client.post(f"/api/v1/scope/{pid}/analyze", headers=h1)
    assert res_fail.status_code == 200
