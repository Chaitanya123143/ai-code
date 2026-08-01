"""Aggregate statistics over the request history."""

from app.core.logging import get_logger
from app.repositories.history_repository import HistoryRepository
from app.schemas.stats import CountItem, RecentItem, StatsResponse

logger = get_logger(__name__)

GENERATE_ENDPOINT = "/api/v1/generate"
ANALYZE_ENDPOINT = "/api/v1/analyze"


class StatsService:
    def __init__(self, history_repository: HistoryRepository) -> None:
        self._history = history_repository

    def get_stats(self) -> StatsResponse:
        endpoints = self._history.count_by_endpoint()
        endpoint_map = dict(endpoints)

        recent = self._history.list_all(limit=5, offset=0)

        return StatsResponse(
            total_history=sum(endpoint_map.values()),
            total_generations=endpoint_map.get(GENERATE_ENDPOINT, 0),
            total_analyses=endpoint_map.get(ANALYZE_ENDPOINT, 0),
            languages=[
                CountItem(key=key, count=count)
                for key, count in self._history.count_by_language()
            ],
            models=[
                CountItem(key=key, count=count)
                for key, count in self._history.count_by_model()
            ],
            endpoints=[
                CountItem(key=key, count=count)
                for key, count in endpoints
            ],
            recent_activity=[
                RecentItem(
                    id=item.id,
                    endpoint_used=item.endpoint_used,
                    language=item.language,
                    task_type=item.task_type,
                    model_routed_to=item.model_routed_to,
                    created_at=item.created_at,
                )
                for item in recent
            ],
        )
