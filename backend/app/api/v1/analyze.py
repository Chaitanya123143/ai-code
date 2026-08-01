from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_analyze_service
from app.schemas.analyze import AnalyzeRequest, AnalyzeResponse
from app.services.analyze_service import AnalyzeService

router = APIRouter(
    prefix="/api/v1/analyze",
    tags=["Analyze"],
)


@router.post("/", response_model=AnalyzeResponse)
def analyze_code(
    payload: AnalyzeRequest,
    service: AnalyzeService = Depends(get_analyze_service),
) -> AnalyzeResponse:
    return service.analyze(payload)
