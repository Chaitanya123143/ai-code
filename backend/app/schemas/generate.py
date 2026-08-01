from typing import Literal

from pydantic import BaseModel, Field

Language = Literal["python", "javascript"]


class GenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=10_000)
    language: Language = "python"
    task_type: str = Field(..., min_length=1, max_length=50)


class GenerateResponse(BaseModel):
    code: str
    explanation: str
    routed_model: str
    history_id: str | None = None
