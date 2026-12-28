import hashlib
import json
import logging
import secrets
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from fpdf import FPDF, XPos, YPos
from google import genai
from google.genai import types
from sqlalchemy.orm import Session, selectinload

from app.ai.gemini_client import AIAnalysisError, _strip_markdown_fences, is_demo_mode
from app.core.config import settings
from app.models.source_document import SourceDocument
from app.models.voice_note import VoiceNote, VoiceNoteDocument, VoiceNoteTask
from app.schemas.voice_note import (
    PublicVoiceNoteDocumentRead,
    VoiceNoteDocumentUpdate,
    VoiceNoteTaskUpdate,
    VoiceNoteTranscriptUpdate,
)
from app.services.settings_service import get_effective_api_key, get_or_create_settings

logger = logging.getLogger(__name__)

MAX_AUDIO_BYTES = 25 * 1024 * 1024  # 25 MB
ALLOWED_AUDIO_EXTS = {".mp3", ".m4a", ".mp4", ".wav", ".webm"}
EXT_TO_MIME = {
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
    ".wav": "audio/wav",
    ".webm": "audio/webm",
}
STORAGE_ROOT = Path(__file__).resolve().parent.parent.parent / "storage" / "voice_notes"
FONTS_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
FONT_REGULAR = FONTS_DIR / "mangal.ttf"
FONT_BOLD = FONTS_DIR / "mangalb.ttf"


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _safe_text(value: str) -> str:
    if FONT_REGULAR.exists():
        return value
    return value.encode("latin-1", errors="replace").decode("latin-1")


async def upload_voice_note(
    db: Session,
    *,
    project_id: str,
    user_id: str,
    file: UploadFile,
    duration_seconds: float | None = None,
) -> VoiceNote:
    filename = Path(file.filename or "recording.webm").name
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_AUDIO_EXTS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_AUDIO_EXTS))}.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio file is empty.")
    if len(raw_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio file exceeds the 25 MB limit.",
        )
    if ext == ".mp4" and b"soun" not in raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Uploaded MP4 file does not contain an audio track (video-only files are not supported).",
        )

    proj_dir = STORAGE_ROOT / project_id
    proj_dir.mkdir(parents=True, exist_ok=True)
    note_id = str(uuid4())
    dest = proj_dir / f"{note_id}{ext}"
    dest.write_bytes(raw_bytes)

    mime = EXT_TO_MIME.get(ext, file.content_type or "audio/webm")
    note = VoiceNote(
        id=note_id,
        project_id=project_id,
        uploaded_by=user_id,
        filename=filename,
        content_type=mime,
        file_size_bytes=len(raw_bytes),
        storage_path=str(dest),
        duration_seconds=duration_seconds,
        status="uploaded",
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


def list_voice_notes(db: Session, project_id: str) -> list[VoiceNote]:
    return (
        db.query(VoiceNote)
        .filter(VoiceNote.project_id == project_id)
        .order_by(VoiceNote.created_at.desc())
        .all()
    )


def get_voice_note(db: Session, voice_note_id: str) -> VoiceNote:
    note = db.query(VoiceNote).filter(VoiceNote.id == voice_note_id).first()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice note not found.")
    return note


def delete_voice_note(db: Session, voice_note_id: str) -> None:
    note = get_voice_note(db, voice_note_id)
    try:
        p = Path(note.storage_path)
        if p.exists() and p.is_file():
            p.unlink()
    except OSError:
        logger.warning("Could not remove audio file for voice note %s", voice_note_id)
    db.delete(note)
    db.commit()


def transcribe_voice_note(db: Session, voice_note_id: str) -> VoiceNote:
    note = get_voice_note(db, voice_note_id)
    audio_path = Path(note.storage_path)
    if not audio_path.exists():
        note.status = "failed"
        note.error_message = "Stored audio file is no longer available."
        db.commit()
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=note.error_message)

    note.status = "transcribing"
    note.error_message = None
    db.commit()

    app_cfg = get_or_create_settings(db)
    effective_key = get_effective_api_key(app_cfg)
    use_demo = is_demo_mode(app_cfg.ai_mode) or not effective_key

    try:
        if use_demo:
            note.detected_language = "English"
            note.original_transcript_text = (
                f"[Demo Original Transcript for {note.filename}] "
                "Client discussed core project goals: user authentication, dashboard reporting, "
                "and mobile responsiveness. Payment gateway selection is still open, and target launch is 4 weeks."
            )
            note.transcript_text = (
                f"[Demo Transcript for {note.filename}] "
                "Client discussed core project goals: user authentication, dashboard reporting, "
                "and mobile responsiveness. Payment gateway selection is still open, and target launch is 4 weeks."
            )
            note.transcript_segments = [
                {"start": "00:00", "end": "00:15", "text": "Client discussed core project goals: user authentication and dashboard."},
                {"start": "00:15", "end": "00:30", "text": "Payment gateway selection is still open; target launch is 4 weeks."},
            ]
        else:
            raw_audio = audio_path.read_bytes()
            client = genai.Client(api_key=effective_key)
            prompt = (
                "Transcribe this audio recording accurately in the ORIGINAL language(s) spoken "
                "(supporting English, Hindi, Hinglish, and other Gemini-supported languages), "
                "AND translate it into clear, natural English. "
                "Do not invent words not spoken in the audio. "
                "Return ONLY valid JSON with keys: "
                '{"detected_language": "string", "original_transcript_text": "string", '
                '"transcript_text": "string (clear natural English translation)", '
                '"segments": [{"start": "MM:SS", "end": "MM:SS", "text": "string (English)", "original_text": "string (original spoken)"}]}.'
            )
            resp = client.models.generate_content(
                model=app_cfg.gemini_model or settings.GEMINI_MODEL,
                contents=[
                    types.Part.from_bytes(data=raw_audio, mime_type=note.content_type),
                    prompt,
                ],
                config=types.GenerateContentConfig(temperature=0.1, response_mime_type="application/json"),
            )
            raw_text = _strip_markdown_fences(getattr(resp, "text", "") or "")
            parsed = json.loads(raw_text)
            note.detected_language = str(parsed.get("detected_language") or "Unknown")[:64]
            note.original_transcript_text = str(
                parsed.get("original_transcript_text") or parsed.get("transcript_text") or ""
            ).strip()
            note.transcript_text = str(
                parsed.get("transcript_text") or parsed.get("original_transcript_text") or ""
            ).strip()
            segs = parsed.get("segments")
            note.transcript_segments = segs if isinstance(segs, list) else []

        note.status = "transcribed"
        note.error_message = None
        db.commit()
        db.refresh(note)
        return note
    except Exception as exc:
        logger.warning("Voice note transcription failed for %s: %s", voice_note_id, type(exc).__name__)
        note.status = "failed"
        note.error_message = "Transcription failed. Please retry or edit the transcript manually."
        db.commit()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=note.error_message) from exc


def update_transcript(db: Session, voice_note_id: str, payload: VoiceNoteTranscriptUpdate) -> VoiceNote:
    note = get_voice_note(db, voice_note_id)
    note.transcript_text = payload.transcript_text.strip()
    if payload.detected_language is not None:
        note.detected_language = payload.detected_language
    if note.status in ("uploaded", "failed"):
        note.status = "transcribed"
        note.error_message = None
    db.commit()
    db.refresh(note)
    return note


def _render_markdown(title: str, sections: dict) -> str:
    lines = [f"# {title}", ""]
    mapping = [
        ("overview", "Overview / Executive Summary"),
        ("discussion_notes", "Detailed Discussion Notes"),
        ("key_points", "Key Points"),
        ("confirmed_requirements", "Confirmed Requirements"),
        ("decisions_made", "Decisions Made"),
        ("open_questions", "Open Questions & Clarifications"),
        ("dates_budgets_deadlines", "Important Dates, Budgets & Deadlines"),
        ("additional_observations", "Additional Observations"),
    ]
    for key, heading in mapping:
        val = sections.get(key)
        if not val:
            continue
        lines.append(f"## {heading}")
        if isinstance(val, list):
            for item in val:
                lines.append(f"- {item}")
        else:
            lines.append(str(val))
        lines.append("")
    return "\n".join(lines).strip()


def generate_document(db: Session, voice_note_id: str) -> VoiceNoteDocument:
    note = get_voice_note(db, voice_note_id)
    if not note.transcript_text or not note.transcript_text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Transcript is required before generating documentation.",
        )

    app_cfg = get_or_create_settings(db)
    effective_key = get_effective_api_key(app_cfg)
    use_demo = is_demo_mode(app_cfg.ai_mode) or not effective_key

    if use_demo:
        title = f"Voice Notes: {note.filename}"
        content_json = {
            "overview": "Structured summary generated from the recorded client conversation.",
            "discussion_notes": note.transcript_text[:800],
            "key_points": [
                "Explicitly stated: Core login and dashboard features discussed.",
                "Unclear: Payment gateway selection remains open.",
            ],
            "confirmed_requirements": ["User authentication", "Project dashboard"],
            "decisions_made": [],
            "open_questions": ["Which payment gateway should be integrated?"],
            "dates_budgets_deadlines": ["Target launch: 4 weeks (if stated in transcript)"],
            "additional_observations": ["AI interpretation: Confirm acceptance criteria before build."],
        }
        tasks_data = [
            {
                "title": "Confirm payment gateway selection with client",
                "description": "Follow up on the open payment gateway question.",
                "assignee": None,
                "due_date": None,
                "transcript_reference": "Payment gateway selection is still open",
            }
        ]
    else:
        try:
            from app.ai.gemini_client import GeminiClient

            gemini = GeminiClient(api_key=effective_key, model=app_cfg.gemini_model or settings.GEMINI_MODEL)
            prompt = (
                "You are BriefReady's AI Documentation Assistant. Convert this voice transcript into structured project documentation "
                "written in clear, natural English. "
                "NEVER invent decisions, owners, dates, deadlines, budgets, or requirements not explicitly mentioned. "
                "Distinguish explicitly stated facts from reasonable interpretations and unclear/missing items.\n\n"
                f"TRANSCRIPT:\n{note.transcript_text[:15000]}\n\n"
                "Return ONLY valid JSON with keys:\n"
                '{"title": "string", "overview": "string", "discussion_notes": "string", '
                '"key_points": ["string"], "confirmed_requirements": ["string"], "decisions_made": ["string"], '
                '"open_questions": ["string"], "dates_budgets_deadlines": ["string"], "additional_observations": ["string"], '
                '"tasks": [{"title": "string", "description": "string|null", "assignee": "string|null", "due_date": "string|null", "transcript_reference": "string|null"}]}'
            )
            raw_text = gemini.generate_text(prompt)
            parsed = json.loads(_strip_markdown_fences(raw_text))
            title = str(parsed.get("title") or f"Voice Notes: {note.filename}")[:255]
            content_json = {
                "overview": parsed.get("overview", ""),
                "discussion_notes": parsed.get("discussion_notes", ""),
                "key_points": parsed.get("key_points", []),
                "confirmed_requirements": parsed.get("confirmed_requirements", []),
                "decisions_made": parsed.get("decisions_made", []),
                "open_questions": parsed.get("open_questions", []),
                "dates_budgets_deadlines": parsed.get("dates_budgets_deadlines", []),
                "additional_observations": parsed.get("additional_observations", []),
            }
            tasks_data = parsed.get("tasks", []) if isinstance(parsed.get("tasks"), list) else []
        except (AIAnalysisError, json.JSONDecodeError, Exception) as exc:
            logger.warning("Structured note generation failed for %s: %s", voice_note_id, type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="AI service is temporarily unavailable or returned an invalid response. Your transcript is preserved—please retry.",
            ) from exc

    doc = VoiceNoteDocument(
        voice_note_id=note.id,
        project_id=note.project_id,
        title=title,
        language="English",
        content_json=content_json,
        content_markdown=_render_markdown(title, content_json),
        translations={},
    )
    db.add(doc)
    db.flush()

    for t in tasks_data[:25]:
        t_title = str(t.get("title") or "").strip()
        if not t_title:
            continue
        db.add(
            VoiceNoteTask(
                document_id=doc.id,
                project_id=note.project_id,
                title=t_title[:255],
                description=t.get("description"),
                is_completed=False,
                assignee=t.get("assignee"),
                due_date=t.get("due_date"),
                transcript_reference=t.get("transcript_reference"),
            )
        )

    db.commit()
    return get_document(db, doc.id)


def list_project_documents(db: Session, project_id: str) -> list[VoiceNoteDocument]:
    return (
        db.query(VoiceNoteDocument)
        .options(selectinload(VoiceNoteDocument.tasks))
        .filter(VoiceNoteDocument.project_id == project_id)
        .order_by(VoiceNoteDocument.created_at.desc())
        .all()
    )


def get_document(db: Session, document_id: str) -> VoiceNoteDocument:
    doc = (
        db.query(VoiceNoteDocument)
        .options(selectinload(VoiceNoteDocument.tasks))
        .filter(VoiceNoteDocument.id == document_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Voice note document not found.")
    return doc


def update_document(db: Session, document_id: str, payload: VoiceNoteDocumentUpdate) -> VoiceNoteDocument:
    doc = get_document(db, document_id)
    if payload.title is not None:
        doc.title = payload.title
    if payload.content_json is not None:
        doc.content_json = payload.content_json
        if payload.content_markdown is None:
            doc.content_markdown = _render_markdown(doc.title, doc.content_json)
    if payload.content_markdown is not None:
        doc.content_markdown = payload.content_markdown
    db.commit()
    return get_document(db, doc.id)


def translate_document(db: Session, document_id: str, target_language: str) -> VoiceNoteDocument:
    doc = get_document(db, document_id)
    lang = target_language.strip()
    if not lang:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Target language is required.")

    existing = dict(doc.translations or {})
    if lang in existing:
        return doc

    app_cfg = get_or_create_settings(db)
    effective_key = get_effective_api_key(app_cfg)
    use_demo = is_demo_mode(app_cfg.ai_mode) or not effective_key

    if use_demo:
        translated_title = f"[{lang}] {doc.title}"
        translated_md = f"[{lang} Translation]\n\n{doc.content_markdown}"
    else:
        try:
            from app.ai.gemini_client import GeminiClient

            gemini = GeminiClient(api_key=effective_key, model=app_cfg.gemini_model or settings.GEMINI_MODEL)
            prompt = (
                f"Translate the following project documentation accurately into {lang}. "
                "Preserve all markdown headings, bullet lists, numbers, dates, budgets, and meaning. "
                "Do NOT invent or omit any information.\n\n"
                f"TITLE: {doc.title}\n\nMARKDOWN:\n{doc.content_markdown[:15000]}\n\n"
                'Return ONLY valid JSON: {"title": "string", "content_markdown": "string"}'
            )
            parsed = json.loads(_strip_markdown_fences(gemini.generate_text(prompt)))
            translated_title = str(parsed.get("title") or doc.title)[:255]
            translated_md = str(parsed.get("content_markdown") or doc.content_markdown)
        except Exception as exc:
            logger.warning("Document translation failed for %s: %s", document_id, type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Translation failed. Original document and transcript are preserved.",
            ) from exc

    existing[lang] = {"title": translated_title, "content_markdown": translated_md}
    doc.translations = existing
    db.commit()
    return get_document(db, doc.id)


def update_task(db: Session, task_id: str, payload: VoiceNoteTaskUpdate) -> VoiceNoteTask:
    task = db.query(VoiceNoteTask).filter(VoiceNoteTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    for field in ("title", "description", "is_completed", "assignee", "due_date"):
        val = getattr(payload, field)
        if val is not None:
            setattr(task, field, val)
    db.commit()
    db.refresh(task)
    return task


def send_to_analysis(db: Session, voice_note_id: str) -> SourceDocument:
    note = get_voice_note(db, voice_note_id)
    if not note.transcript_text or not note.transcript_text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Transcript is required before sending to project analysis.",
        )
    src_doc = SourceDocument(
        project_id=note.project_id,
        filename=f"voice-note-{note.filename}.txt",
        extracted_text=note.transcript_text,
        voice_note_id=note.id,
    )
    db.add(src_doc)
    db.commit()
    db.refresh(src_doc)
    return src_doc


def publish_document(db: Session, document_id: str) -> tuple[VoiceNoteDocument, str]:
    doc = get_document(db, document_id)
    raw_token = secrets.token_urlsafe(32)
    doc.publish_token_hash = _hash_token(raw_token)
    doc.is_published = True
    doc.published_at = datetime.now(timezone.utc)
    doc.revoked_at = None
    db.commit()
    return get_document(db, doc.id), raw_token


def revoke_document(db: Session, document_id: str) -> VoiceNoteDocument:
    doc = get_document(db, document_id)
    doc.is_published = False
    doc.revoked_at = datetime.now(timezone.utc)
    doc.publish_token_hash = None
    db.commit()
    return get_document(db, doc.id)


def get_published_document(db: Session, raw_token: str) -> PublicVoiceNoteDocumentRead:
    token_hash = _hash_token(raw_token)
    doc = (
        db.query(VoiceNoteDocument)
        .options(selectinload(VoiceNoteDocument.tasks))
        .filter(
            VoiceNoteDocument.publish_token_hash == token_hash,
            VoiceNoteDocument.is_published.is_(True),
            VoiceNoteDocument.revoked_at.is_(None),
        )
        .first()
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Published voice note document not found or access has been revoked.",
        )
    return PublicVoiceNoteDocumentRead(
        id=doc.id,
        title=doc.title,
        content_json=doc.content_json,
        content_markdown=doc.content_markdown,
        published_at=doc.published_at,
        tasks=doc.tasks,
    )


def export_document_pdf(db: Session, document_id: str) -> tuple[bytes, str]:
    doc = get_document(db, document_id)
    pdf = FPDF()
    font_family = "Helvetica"
    if FONT_REGULAR.exists():
        pdf.add_font("Mangal", "", str(FONT_REGULAR))
        if FONT_BOLD.exists():
            pdf.add_font("Mangal", "B", str(FONT_BOLD))
        font_family = "Mangal"

    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    pdf.set_font(font_family, "B" if FONT_BOLD.exists() or font_family == "Helvetica" else "", 16)
    pdf.multi_cell(0, 9, _safe_text(doc.title), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(3)

    for line in (doc.content_markdown or "").splitlines():
        stripped = line.strip()
        if stripped.startswith("# "):
            continue
        if stripped.startswith("## "):
            pdf.ln(2)
            pdf.set_font(font_family, "B" if FONT_BOLD.exists() or font_family == "Helvetica" else "", 12)
            pdf.multi_cell(0, 7, _safe_text(stripped[3:]), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        elif stripped.startswith("- "):
            pdf.set_font(font_family, "", 10)
            pdf.multi_cell(0, 6, _safe_text(f"  • {stripped[2:]}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        elif stripped:
            pdf.set_font(font_family, "", 10)
            pdf.multi_cell(0, 6, _safe_text(stripped), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    if doc.tasks:
        pdf.ln(4)
        pdf.set_font(font_family, "B" if FONT_BOLD.exists() or font_family == "Helvetica" else "", 12)
        pdf.multi_cell(0, 7, _safe_text("Action Items / Tasks"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font(font_family, "", 10)
        for t in doc.tasks:
            mark = "[x]" if t.is_completed else "[ ]"
            pdf.multi_cell(0, 6, _safe_text(f"  {mark} {t.title}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    safe_name = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in doc.title)[:50] or "voice_notes"
    return bytes(pdf.output()), f"{safe_name}.pdf"
