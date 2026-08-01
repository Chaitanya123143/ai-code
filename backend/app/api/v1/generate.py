from fastapi import APIRouter, Depends

from app.api.v1.dependencies import get_generate_service
from app.router.llm_router import TASK_TYPES
from app.schemas.generate import GenerateRequest, GenerateResponse
from app.services.generate_service import GenerateService

router = APIRouter(
    prefix="/api/v1/generate",
    tags=["Generate"],
)


@router.post("/", response_model=GenerateResponse)
def generate_code(
    payload: GenerateRequest,
    service: GenerateService = Depends(get_generate_service),
) -> GenerateResponse:
    return service.generate(payload)


@router.get("/task-types")
def list_task_types() -> dict:
    return TASK_TYPES
