from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.database import SessionLocal, init_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.project import Project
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
                full_name="Voice Tester",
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


def test_voice_notes_end_to_end_and_isolation(monkeypatch):
    monkeypatch.setattr("app.services.voice_note_service.is_demo_mode", lambda *_: True)
    u1_id, h1 = _user_headers(f"vn_u1_{uuid4().hex[:6]}@example.com")
    _, h2 = _user_headers(f"vn_u2_{uuid4().hex[:6]}@example.com")

    db = SessionLocal()
    try:
        proj = Project(user_id=u1_id, name="Voice Project", status="draft")
        db.add(proj)
        db.commit()
        db.refresh(proj)
        pid = proj.id
    finally:
        db.close()

    # 1. Reject unsupported format
    bad = client.post(
        f"/api/v1/voice-notes/project/{pid}/upload",
        headers=h1,
        files={"file": ("malware.exe", b"MZ", "application/octet-stream")},
    )
    assert bad.status_code == 415

    # 2. Reject empty audio
    empty = client.post(
        f"/api/v1/voice-notes/project/{pid}/upload",
        headers=h1,
        files={"file": ("empty.wav", b"", "audio/wav")},
    )
    assert empty.status_code == 400

    # 2b. Reject video-only MP4 (no 'soun' audio handler atom)
    video_only = client.post(
        f"/api/v1/voice-notes/project/{pid}/upload",
        headers=h1,
        files={"file": ("video_only.mp4", b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00vide", "video/mp4")},
    )
    assert video_only.status_code == 422

    # 2c. Accept valid MP4 with audio stream ('soun' atom)
    mp4_ok = client.post(
        f"/api/v1/voice-notes/project/{pid}/upload",
        headers=h1,
        files={"file": ("voice_note.mp4", b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00soun", "video/mp4")},
    )
    assert mp4_ok.status_code == 201
    assert mp4_ok.json()["content_type"] == "audio/mp4"

    # 3. Upload valid audio
    up = client.post(
        f"/api/v1/voice-notes/project/{pid}/upload",
        headers=h1,
        files={"file": ("call.webm", b"RIFFfakewebmaudio", "audio/webm")},
        data={"duration_seconds": "15.5"},
    )
    assert up.status_code == 201
    note_id = up.json()["id"]
    assert up.json()["status"] == "uploaded"

    # 4. Cross-user isolation & audio playback + Range request
    assert client.get(f"/api/v1/voice-notes/project/{pid}", headers=h2).status_code == 404
    assert client.post(f"/api/v1/voice-notes/{note_id}/transcribe", headers=h2).status_code == 404
    assert client.get(f"/api/v1/voice-notes/{note_id}/audio").status_code == 401
    assert client.get(f"/api/v1/voice-notes/{note_id}/audio", headers=h2).status_code == 404

    audio_ok = client.get(f"/api/v1/voice-notes/{note_id}/audio", headers=h1)
    assert audio_ok.status_code == 200
    assert audio_ok.headers.get("accept-ranges") == "bytes"
    assert audio_ok.content == b"RIFFfakewebmaudio"

    audio_range = client.get(
        f"/api/v1/voice-notes/{note_id}/audio",
        headers={**h1, "Range": "bytes=0-3"},
    )
    assert audio_range.status_code == 206
    assert audio_range.content == b"RIFF"

    # 5. Transcribe (Demo Mode) & edit transcript
    tr = client.post(f"/api/v1/voice-notes/{note_id}/transcribe", headers=h1)
    assert tr.status_code == 200
    assert tr.json()["status"] == "transcribed"
    assert tr.json()["transcript_text"]

    ed = client.patch(
        f"/api/v1/voice-notes/{note_id}/transcript",
        headers=h1,
        json={"transcript_text": "Updated transcript: Client wants SSO login and PDF export."},
    )
    assert ed.status_code == 200
    assert "SSO login" in ed.json()["transcript_text"]

    # 6. Send to analysis -> creates SourceDocument with voice_note_id provenance
    ana = client.post(f"/api/v1/voice-notes/{note_id}/send-to-analysis", headers=h1)
    assert ana.status_code == 200
    assert ana.json()["project_id"] == pid
    src_doc_id = ana.json()["source_document_id"]

    # Create requirement & evidence linked to voice-note SourceDocument
    req_res = client.post(
        "/api/v1/requirements",
        headers=h1,
        json={"project_id": pid, "title": "Auth Goal"},
    )
    assert req_res.status_code == 201
    req_id = req_res.json()["id"]

    ev_res = client.post(
        "/api/v1/evidence",
        headers=h1,
        json={
            "project_id": pid,
            "requirement_id": req_id,
            "source_document_id": src_doc_id,
            "excerpt": "SSO login",
            "start_offset": 33,
            "end_offset": 42,
        },
    )
    assert ev_res.status_code == 201
    assert ev_res.json()["voice_note_id"] == note_id
    assert ev_res.json()["source_filename"] == "voice-note-call.webm.txt"

    # 7. Generate structured notes & tasks
    gen = client.post(f"/api/v1/voice-notes/{note_id}/generate-notes", headers=h1)
    assert gen.status_code == 201
    doc_id = gen.json()["id"]
    assert len(gen.json()["tasks"]) >= 1
    task_id = gen.json()["tasks"][0]["id"]

    # 8. Edit document, translate non-destructively & toggle task
    upd_doc = client.patch(
        f"/api/v1/voice-notes/documents/{doc_id}",
        headers=h1,
        json={"title": "Edited Voice Notes Title"},
    )
    assert upd_doc.status_code == 200
    assert upd_doc.json()["title"] == "Edited Voice Notes Title"

    tr_doc = client.post(
        f"/api/v1/voice-notes/documents/{doc_id}/translate",
        headers=h1,
        json={"target_language": "Hindi"},
    )
    assert tr_doc.status_code == 200
    assert tr_doc.json()["title"] == "Edited Voice Notes Title"  # original preserved
    assert "Hindi" in tr_doc.json()["translations"]

    upd_task = client.patch(
        f"/api/v1/voice-notes/tasks/{task_id}",
        headers=h1,
        json={"is_completed": True},
    )
    assert upd_task.status_code == 200
    assert upd_task.json()["is_completed"] is True

    # 9. Export PDF
    pdf_res = client.get(f"/api/v1/voice-notes/documents/{doc_id}/pdf", headers=h1)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")

    # 10. Publish & revoke
    pub = client.post(f"/api/v1/voice-notes/documents/{doc_id}/publish", headers=h1)
    assert pub.status_code == 200
    tok = pub.json()["publish_token"]
    assert tok

    pub_get = client.get(f"/api/v1/voice-notes/public/{tok}")
    assert pub_get.status_code == 200
    assert pub_get.json()["title"] == "Edited Voice Notes Title"

    rev = client.post(f"/api/v1/voice-notes/documents/{doc_id}/revoke", headers=h1)
    assert rev.status_code == 200
    assert client.get(f"/api/v1/voice-notes/public/{tok}").status_code == 404

    # 11. Delete voice note
    assert client.delete(f"/api/v1/voice-notes/{note_id}", headers=h1).status_code == 204


def test_voice_note_generation_failure_preserves_transcript(monkeypatch):
    from app.ai.gemini_client import AIAnalysisError

    u1_id, h1 = _user_headers(f"vn_fail_{uuid4().hex[:6]}@example.com")
    db = SessionLocal()
    try:
        proj = Project(user_id=u1_id, name="Voice Fail Project", status="draft")
        db.add(proj)
        db.commit()
        db.refresh(proj)
        pid = proj.id
    finally:
        db.close()

    up = client.post(
        f"/api/v1/voice-notes/project/{pid}/upload",
        headers=h1,
        files={"file": ("call.wav", b"RIFFfakewav", "audio/wav")},
    )
    assert up.status_code == 201
    note_id = up.json()["id"]

    # Save transcript directly
    ed = client.patch(
        f"/api/v1/voice-notes/{note_id}/transcript",
        headers=h1,
        json={"transcript_text": "Preserved transcript text."},
    )
    assert ed.status_code == 200

    # Simulate live Gemini ServerError / AIAnalysisError
    monkeypatch.setattr("app.services.voice_note_service.is_demo_mode", lambda *_: False)
    monkeypatch.setattr("app.services.voice_note_service.get_effective_api_key", lambda *_: "fake-key")
    monkeypatch.setattr(
        "app.ai.gemini_client.GeminiClient.generate_text",
        lambda *args, **kwargs: (_ for _ in ()).throw(AIAnalysisError("503 Service Unavailable")),
    )

    fail_res = client.post(f"/api/v1/voice-notes/{note_id}/generate-notes", headers=h1)
    assert fail_res.status_code == 502
    assert "transcript is preserved" in fail_res.json()["detail"].lower()

    # Transcript remains intact for retry
    notes = client.get(f"/api/v1/voice-notes/project/{pid}", headers=h1).json()
    assert notes[0]["transcript_text"] == "Preserved transcript text."
