from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class VoiceNoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    uploaded_by: str
    filename: str
    content_type: str
    file_size_bytes: int
    duration_seconds: float | None = None
    status: str
    detected_language: str | None = None
    transcript_text: str | None = None
    original_transcript_text: str | None = None
    transcript_segments: list[dict[str, Any]] | None = None
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class VoiceNoteTranscriptUpdate(BaseModel):
    transcript_text: str = Field(min_length=1, max_length=100000)
    detected_language: str | None = Field(default=None, max_length=64)


class VoiceNoteTaskRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    document_id: str
    project_id: str
    title: str
    description: str | None = None
    is_completed: bool
    assignee: str | None = None
    due_date: str | None = None
    transcript_reference: str | None = None
    created_at: datetime
    updated_at: datetime


class VoiceNoteTaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    is_completed: bool | None = None
    assignee: str | None = Field(default=None, max_length=120)
    due_date: str | None = Field(default=None, max_length=120)


class VoiceNoteDocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    voice_note_id: str
    project_id: str
    title: str
    language: str = "English"
    content_json: dict[str, Any]
    content_markdown: str
    translations: dict[str, Any] = {}
    is_published: bool
    published_at: datetime | None = None
    revoked_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    tasks: list[VoiceNoteTaskRead] = []


class VoiceNoteDocumentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    content_json: dict[str, Any] | None = None
    content_markdown: str | None = None


class VoiceNoteTranslateRequest(BaseModel):
    target_language: str = Field(min_length=2, max_length=64)


class VoiceNotePublishResponse(BaseModel):
    document_id: str
    is_published: bool
    publish_token: str | None = None
    published_at: datetime | None = None


class PublicVoiceNoteDocumentRead(BaseModel):
    id: str
    title: str
    language: str = "English"
    content_json: dict[str, Any]
    content_markdown: str
    translations: dict[str, Any] = {}
    published_at: datetime | None = None
    tasks: list[VoiceNoteTaskRead] = []
