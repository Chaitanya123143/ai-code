"""Groq (Llama3) LLM provider backed by the Groq SDK."""

from groq import Groq

from app.core.config import settings
from app.core.logging import get_logger
from app.providers.base import ChatCompletionProvider
from app.providers.exceptions import ProviderNotConfiguredError

logger = get_logger(__name__)


class GroqProvider(ChatCompletionProvider):
    name = "groq"

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
    ) -> None:
        self.api_key = api_key or settings.GROQ_API_KEY
        self.model = model or settings.GROQ_MODEL
        self._client: Groq | None = None

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _get_client(self) -> Groq:
        if not self.is_configured:
            raise ProviderNotConfiguredError(
                "GROQ_API_KEY is not configured"
            )
        if self._client is None:
            self._client = Groq(
                api_key=self.api_key,
                timeout=settings.LLM_TIMEOUT_SECONDS,
            )
        return self._client
