from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.ai.gemini_client import AIAnalysisError, GeminiClient
from app.models.brief import Brief
from app.models.chat import ChatConversation, ChatMessage
from app.models.clarification import Clarification
from app.models.requirement import Requirement
from app.models.source_document import SourceDocument
from app.models.user import User
from app.schemas.chat import ChatMessageRead, ChatRequest, ChatResponse
from app.services.project_service import get_project
from app.services.settings_service import get_effective_api_key, get_or_create_settings


def _build_project_context(db: Session, project_id: str) -> str:
    docs = (
        db.query(SourceDocument)
        .filter(SourceDocument.project_id == project_id)
        .order_by(SourceDocument.created_at.desc())
        .limit(3)
        .all()
    )
    reqs = (
        db.query(Requirement)
        .filter(Requirement.project_id == project_id)
        .limit(15)
        .all()
    )
    clars = (
        db.query(Clarification)
        .filter(Clarification.project_id == project_id)
        .limit(10)
        .all()
    )
    brief = (
        db.query(Brief)
        .filter(Brief.project_id == project_id)
        .order_by(Brief.version.desc())
        .first()
    )

    parts: list[str] = []
    if docs:
        doc_snippets = "\n".join(
            f"- {d.filename}: {d.extracted_text[:800]}" for d in docs
        )
        parts.append(f"SOURCE DOCUMENTS:\n{doc_snippets}")
    if reqs:
        req_lines = "\n".join(
            f"- [{r.status}] {r.title} ({r.category})" for r in reqs
        )
        parts.append(f"REQUIREMENTS:\n{req_lines}")
    if clars:
        clar_lines = "\n".join(
            f"- [{c.status}] {c.question} (Answer: {c.answer or 'Pending'})"
            for c in clars
        )
        parts.append(f"CLARIFICATIONS:\n{clar_lines}")
    if brief:
        parts.append(f"LATEST BRIEF ({brief.title}):\n{brief.content_markdown[:800]}")

    return "\n\n".join(parts)[:3500]


def send_chat_message(
    db: Session,
    user: User,
    payload: ChatRequest,
    gemini_client: GeminiClient | None = None,
) -> ChatResponse:
    is_admin = user.role == "ADMIN"
    if payload.project_id:
        get_project(db, payload.project_id, user_id=user.id, is_admin=is_admin)

    if payload.conversation_id:
        conv = (
            db.query(ChatConversation)
            .filter(
                ChatConversation.id == payload.conversation_id,
                ChatConversation.user_id == user.id,
            )
            .first()
        )
        if not conv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )
    else:
        title = payload.message.strip()[:60]
        conv = ChatConversation(
            user_id=user.id,
            project_id=payload.project_id,
            title=title or "New Conversation",
        )
        db.add(conv)
        db.flush()

    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conv.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(10)
        .all()
    )
    history.reverse()

    app_cfg = get_or_create_settings(db)
    effective_key = get_effective_api_key(app_cfg)
    use_demo = app_cfg.ai_mode != "live" or not effective_key

    project_ctx = (
        _build_project_context(db, conv.project_id) if conv.project_id else ""
    )
    history_text = "\n".join(
        f"{m.role.upper()}: {m.content[:500]}" for m in history
    )

    prompt_parts = [
        "You are BriefReady's AI Requirements Assistant. Be concise, accurate, and grounded in the provided project context. Never fabricate client statements."
    ]
    if project_ctx:
        prompt_parts.append(f"PROJECT CONTEXT:\n{project_ctx}")
    if history_text:
        prompt_parts.append(f"CONVERSATION HISTORY:\n{history_text}")
    prompt_parts.append(f"USER: {payload.message.strip()}")
    full_prompt = "\n\n".join(prompt_parts)

    if use_demo and gemini_client is None:
        mode = "demo"
        reply = (
            f"[Demo Mode] Received your question: \"{payload.message.strip()[:120]}\". "
            + (
                "I have reviewed your project's source documents and requirements."
                if conv.project_id
                else "Ask about any project requirements, clarifications, or briefs."
            )
        )
    else:
        mode = "gemini"
        try:
            client = gemini_client or GeminiClient(
                api_key=effective_key, model=app_cfg.gemini_model
            )
            reply = client.generate_text(full_prompt)
        except AIAnalysisError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

    user_msg = ChatMessage(
        conversation_id=conv.id, role="user", content=payload.message.strip()
    )
    assistant_msg = ChatMessage(
        conversation_id=conv.id, role="assistant", content=reply
    )
    db.add_all([user_msg, assistant_msg])
    db.commit()

    all_msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conv.id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    return ChatResponse(
        conversation_id=conv.id,
        reply=reply,
        mode=mode,
        messages=[ChatMessageRead.model_validate(m) for m in all_msgs],
    )


def list_conversations(db: Session, user_id: str) -> list[ChatConversation]:
    return (
        db.query(ChatConversation)
        .filter(ChatConversation.user_id == user_id)
        .order_by(ChatConversation.updated_at.desc())
        .limit(20)
        .all()
    )


def get_conversation_messages(
    db: Session, user_id: str, conversation_id: str
) -> list[ChatMessage]:
    conv = (
        db.query(ChatConversation)
        .filter(
            ChatConversation.id == conversation_id,
            ChatConversation.user_id == user_id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == conv.id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )


def delete_conversation(db: Session, user_id: str, conversation_id: str) -> None:
    conv = (
        db.query(ChatConversation)
        .filter(
            ChatConversation.id == conversation_id,
            ChatConversation.user_id == user_id,
        )
        .first()
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )
    db.delete(conv)
    db.commit()
