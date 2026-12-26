from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class MeetingImportRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    raw_text: str = Field(..., min_length=5, max_length=100000)


class MeetingExtractionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    project_id: str
    speaker: str | None = None
    statement: str
    excerpt: str
    category: str
    reconciliation_status: str
    related_requirement_id: str | None = None
    review_status: str
    created_at: datetime


class MeetingTranscriptRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    title: str
    speaker_count: int
    status: str
    created_at: datetime
    extractions: list[MeetingExtractionRead] = []


class MeetingExtractionReviewRequest(BaseModel):
    review_status: Literal["pending", "accepted", "rejected", "clarification"]
    statement: str | None = Field(default=None, min_length=1, max_length=3000)
