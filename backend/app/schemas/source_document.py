from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SourceDocumentTextCreate(BaseModel):
    filename: str = Field(default="pasted_notes.txt", min_length=1, max_length=255)
    extracted_text: str = Field(..., min_length=1)
    source_reference: str = Field(default="pasted_text", max_length=500)


class SourceDocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    filename: str
    mime_type: str | None
    file_size: int
    checksum: str | None
    source_reference: str
    extracted_text: str
    created_at: datetime
