"""Repository for the History model (CRUD + aggregates)."""

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.models.history import History

logger = get_logger(__name__)


def _count(column):
    """``func.count`` wrapper that silences pylint's ``not-callable`` false positive."""
    return func.count(column)  # pylint: disable=not-callable


class HistoryRepository:
    def __init__(self, db: Session) -> None:
        self._db = db

    def create(  # pylint: disable=too-many-arguments,too-many-positional-arguments
        self,
        endpoint_used: str,
        language: str,
        task_type: str,
        user_input: str,
        model_routed_to: str,
        response_payload: dict,
        primary_provider: str | None = None,
        fallback_provider: str | None = None,
        provider_used: str | None = None,
        fallback_triggered: bool = False,
        llm_error: str | None = None,
    ) -> History:
        record = History(
            endpoint_used=endpoint_used,
            language=language,
            task_type=task_type,
            user_input=user_input,
            model_routed_to=model_routed_to,
            response_payload=response_payload,
            primary_provider=primary_provider,
            fallback_provider=fallback_provider,
            provider_used=provider_used,
            fallback_triggered=fallback_triggered,
            llm_error=llm_error,
        )
        self._db.add(record)
        self._db.commit()
        self._db.refresh(record)
        logger.info("Persisted history record %s", record.id)
        return record

    def get(self, record_id: str) -> History | None:
        return self._db.get(History, record_id)

    def list_all(  # pylint: disable=too-many-arguments,too-many-positional-arguments
        self,
        limit: int = 100,
        offset: int = 0,
        q: str | None = None,
        language: str | None = None,
        model: str | None = None,
        task_type: str | None = None,
    ) -> list[History]:
        query = self._db.query(History)
        query = self._apply_filters(query, q, language, model, task_type)
        return (
            query.order_by(History.created_at.desc(), History.id.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )

    def count(  # pylint: disable=too-many-arguments,too-many-positional-arguments
        self,
        q: str | None = None,
        language: str | None = None,
        model: str | None = None,
        task_type: str | None = None,
    ) -> int:
        query = self._db.query(History)
        query = self._apply_filters(query, q, language, model, task_type)
        return query.count()

    @staticmethod
    def _apply_filters(
        query,
        q: str | None,
        language: str | None,
        model: str | None,
        task_type: str | None,
    ):
        if q:
            query = query.filter(History.user_input.ilike(f"%{q}%"))
        if language:
            query = query.filter(History.language == language)
        if model:
            query = query.filter(History.model_routed_to == model)
        if task_type:
            query = query.filter(History.task_type == task_type)
        return query

    def delete(self, record: History) -> None:
        self._db.delete(record)
        self._db.commit()
        logger.info("Deleted history record %s", record.id)

    def count_by_endpoint(self) -> list[tuple[str, int]]:
        rows = (
            self._db.query(History.endpoint_used, _count(History.id))
            .group_by(History.endpoint_used)
            .order_by(_count(History.id).desc())
            .all()
        )
        return list(rows)

    def count_by_language(self) -> list[tuple[str, int]]:
        rows = (
            self._db.query(History.language, _count(History.id))
            .group_by(History.language)
            .order_by(_count(History.id).desc())
            .all()
        )
        return list(rows)

    def count_by_model(self) -> list[tuple[str, int]]:
        rows = (
            self._db.query(History.model_routed_to, _count(History.id))
            .group_by(History.model_routed_to)
            .order_by(_count(History.id).desc())
            .all()
        )
        return list(rows)
