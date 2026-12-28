from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MilestoneCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    target_date: datetime | None = None
    order_index: int = Field(default=0, ge=0)


class MilestoneUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    target_date: datetime | None = None
    order_index: int | None = Field(default=None, ge=0)
    status: str | None = None  # Only planned -> in_progress allowed via PATCH; completed/approved use dedicated endpoints


class MilestoneDeliverableLink(BaseModel):
    deliverable_id: str


class MilestoneRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    title: str
    description: str | None = None
    target_date: datetime | None = None
    order_index: int
    status: str
    progress_percentage: int = 0
    is_overdue: bool = False
    linked_deliverable_ids: list[str] = []
    created_at: datetime
    updated_at: datetime
