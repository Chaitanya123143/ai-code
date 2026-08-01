"""Business logic for reading request history."""

from app.core.logging import get_logger
from app.repositories.history_repository import HistoryRepository
from app.schemas.history import HistoryList, HistoryOut

logger = get_logger(__name__)


class HistoryService:
    def __init__(self, history_repository: HistoryRepository) -> None:
        self._history = history_repository

    def list_history(  # pylint: disable=too-many-arguments,too-many-positional-arguments
        self,
        limit: int = 100,
        offset: int = 0,
        q: str | None = None,
        language: str | None = None,
        model: str | None = None,
        task_type: str | None = None,
    ) -> HistoryList:
        records = self._history.list_all(
            limit=limit,
            offset=offset,
            q=q,
            language=language,
            model=model,
            task_type=task_type,
        )
        items = [HistoryOut.model_validate(record) for record in records]
        total = self._history.count(
            q=q, language=language, model=model, task_type=task_type
        )
        return HistoryList(items=items, total=total)

    def get_history(self, record_id: str) -> HistoryOut | None:
        record = self._history.get(record_id)
        if record is None:
            return None
        return HistoryOut.model_validate(record)

    def delete_history(self, record_id: str) -> bool:
        record = self._history.get(record_id)
        if record is None:
            return False
        self._history.delete(record)
        return True
