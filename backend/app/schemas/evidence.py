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
