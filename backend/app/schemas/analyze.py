from pydantic import BaseModel, Field

from app.schemas.generate import Language
from app.schemas.provider_failover import ProviderFailover


class AnalyzeRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=100_000)
    language: Language = "python"
    include_security: bool = False


class StaticIssue(BaseModel):
    source: str
    severity: str
    line: int | None = None
    column: int | None = None
    message: str
    symbol: str | None = None


class StaticAnalysis(BaseModel):
    tool: str
    issues: list[StaticIssue] = []
    issue_count: int = 0
    summary: str


class AnalyzeResponse(ProviderFailover):
    static_analysis: list[StaticAnalysis]
    llm_feedback: str
    ai_review_available: bool = True
    ai_review_error: str | None = None
    routed_model: str
    history_id: str | None = None
