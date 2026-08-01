from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.v1.dependencies import get_history_service
from app.schemas.history import HistoryList, HistoryOut
from app.services.history_service import HistoryService

router = APIRouter(
    prefix="/api/v1/history",
    tags=["History"],
)


@router.get("/", response_model=HistoryList)
def list_history(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    q: str | None = Query(default=None, max_length=200, description="Search text in user input"),
    language: str | None = Query(default=None, description="Filter by code language"),
    model: str | None = Query(default=None, description="Filter by routed model"),
    task_type: str | None = Query(default=None, description="Filter by task type"),
    service: HistoryService = Depends(get_history_service),
) -> HistoryList:
    return service.list_history(
        limit=limit,
        offset=offset,
        q=q,
        language=language,
        model=model,
        task_type=task_type,
    )


@router.get("/{history_id}", response_model=HistoryOut)
def get_history(
    history_id: str,
    service: HistoryService = Depends(get_history_service),
) -> HistoryOut:
    item = service.get_history(history_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="History record not found",
        )
    return item


@router.delete("/{history_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_history(
    history_id: str,
    service: HistoryService = Depends(get_history_service),
) -> None:
    if not service.delete_history(history_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="History record not found",
        )
