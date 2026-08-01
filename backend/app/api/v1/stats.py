from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_stats_service
from app.schemas.stats import StatsResponse
from app.services.stats_service import StatsService

router = APIRouter(
    prefix="/api/v1/stats",
    tags=["Stats"],
)


@router.get("/", response_model=StatsResponse)
def get_stats(
    service: StatsService = Depends(get_stats_service),
) -> StatsResponse:
    return service.get_stats()
