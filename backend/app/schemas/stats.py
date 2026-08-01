from datetime import datetime

from pydantic import BaseModel


class CountItem(BaseModel):
    key: str
    count: int


class RecentItem(BaseModel):
    id: str
    endpoint_used: str
    language: str
    task_type: str
    model_routed_to: str
    created_at: datetime


class StatsResponse(BaseModel):
    total_history: int
    total_generations: int
    total_analyses: int
    languages: list[CountItem]
    models: list[CountItem]
    endpoints: list[CountItem]
    recent_activity: list[RecentItem]
