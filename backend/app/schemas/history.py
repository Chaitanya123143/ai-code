from datetime import datetime

from pydantic import BaseModel

from app.schemas.provider_failover import ProviderFailover


class HistoryOut(ProviderFailover):
    id: str
    endpoint_used: str
    language: str
    task_type: str
    user_input: str
    model_routed_to: str
    response_payload: dict
    created_at: datetime

    model_config = {"from_attributes": True}


class HistoryList(BaseModel):
    items: list[HistoryOut]
    total: int
