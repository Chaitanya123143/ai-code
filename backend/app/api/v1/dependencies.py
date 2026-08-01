"""Dependency injection wiring for the API layer."""

from fastapi import Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.prompts.prompt_manager import PromptManager, get_prompt_manager
from app.repositories.history_repository import HistoryRepository
from app.router.llm_router import LLMRouter
from app.services.analyze_service import AnalyzeService
from app.services.generate_service import GenerateService
from app.services.history_service import HistoryService
from app.services.stats_service import StatsService


def get_history_repository(
    db: Session = Depends(get_db),
) -> HistoryRepository:
    return HistoryRepository(db)


def get_llm_router() -> LLMRouter:
    return LLMRouter()


def get_prompts() -> PromptManager:
    return get_prompt_manager()


def get_generate_service(
    router: LLMRouter = Depends(get_llm_router),
    prompts: PromptManager = Depends(get_prompts),
    repository: HistoryRepository = Depends(get_history_repository),
) -> GenerateService:
    return GenerateService(router, prompts, repository)


def get_analyze_service(
    router: LLMRouter = Depends(get_llm_router),
    prompts: PromptManager = Depends(get_prompts),
    repository: HistoryRepository = Depends(get_history_repository),
) -> AnalyzeService:
    return AnalyzeService(router, prompts, repository)


def get_history_service(
    repository: HistoryRepository = Depends(get_history_repository),
) -> HistoryService:
    return HistoryService(repository)


def get_stats_service(
    repository: HistoryRepository = Depends(get_history_repository),
) -> StatsService:
    return StatsService(repository)
