"""Business logic for the code generation endpoint."""

from app.core.logging import get_logger
from app.prompts.prompt_manager import PromptManager
from app.repositories.history_repository import HistoryRepository
from app.router.llm_router import LLMRouter
from app.schemas.generate import GenerateRequest, GenerateResponse
from app.utils.helpers import parse_generation

logger = get_logger(__name__)

ENDPOINT_USED = "/api/v1/generate"


class GenerateService:
    def __init__(
        self,
        router: LLMRouter,
        prompt_manager: PromptManager,
        history_repository: HistoryRepository,
    ) -> None:
        self._router = router
        self._prompts = prompt_manager
        self._history = history_repository

    def generate(self, request: GenerateRequest) -> GenerateResponse:
        provider = self._router.route(request.task_type)

        user_prompt = self._prompts.render(
            "generate",
            TASK_TYPE=request.task_type,
            LANGUAGE=request.language,
            PROMPT=request.prompt,
        )
        system_prompt = self._prompts.system_prompt("generate")

        response = provider.complete(system_prompt, user_prompt)
        code, explanation = parse_generation(response.content)

        if not code:
            logger.warning("Generation returned no code, falling back to raw text")
            code = response.content.strip()

        record = self._history.create(
            endpoint_used=ENDPOINT_USED,
            language=request.language,
            task_type=request.task_type,
            user_input=request.prompt,
            model_routed_to=response.model,
            response_payload={
                "code": code,
                "explanation": explanation,
            },
        )

        return GenerateResponse(
            code=code,
            explanation=explanation,
            routed_model=response.model,
            history_id=record.id,
        )
