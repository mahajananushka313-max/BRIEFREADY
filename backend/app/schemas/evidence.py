from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class EvidenceCreate(BaseModel):
    project_id: str
    requirement_id: str
    source_document_id: str
    excerpt: str = Field(..., min_length=1)
    start_offset: int = Field(..., ge=0)
    end_offset: int = Field(..., gt=0)
    relevance_score: float | None = Field(default=None, ge=0.0, le=1.0)

    @model_validator(mode="after")
    def validate_offsets(self):
        if self.end_offset <= self.start_offset:
            raise ValueError("end_offset must be greater than start_offset")
        return self


class EvidenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    requirement_id: str
    source_document_id: str
    excerpt: str
    start_offset: int
    end_offset: int
    relevance_score: float | None
    verification_status: str = "unverified"
    location_label: str | None = None
    verified_at: datetime | None = None
    source_filename: str | None = None
    voice_note_id: str | None = None
    audio_timestamp: str | None = None
    original_excerpt: str | None = None


class EvidenceVerifyRequest(BaseModel):
    verification_status: Literal["verified", "unverified", "unsupported", "needs_review"]
    excerpt: str | None = None
    start_offset: int | None = Field(default=None, ge=0)
    end_offset: int | None = Field(default=None, gt=0)
    location_label: str | None = Field(default=None, max_length=255)
