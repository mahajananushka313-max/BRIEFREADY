from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    client_name: str | None = Field(default=None, max_length=255)
    category: str | None = Field(default=None, max_length=120)
    expected_deliverables: str | None = None
    budget_range: str | None = Field(default=None, max_length=120)
    expected_timeline: str | None = Field(default=None, max_length=120)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    client_name: str | None = Field(default=None, max_length=255)
    category: str | None = Field(default=None, max_length=120)
    expected_deliverables: str | None = None
    budget_range: str | None = Field(default=None, max_length=120)
    expected_timeline: str | None = Field(default=None, max_length=120)
    expected_timeline: str | None = Field(default=None, max_length=120)
    is_published: bool | None = None
    status: str | None = Field(default=None, max_length=50)


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str | None
    client_name: str | None
    category: str | None = None
    expected_deliverables: str | None = None
    budget_range: str | None = None
    expected_timeline: str | None = None
    is_published: bool = False
    status: str
    created_at: datetime
    updated_at: datetime
