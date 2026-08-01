"""Shared provider abstractions and retry machinery."""

import time
from abc import ABC, abstractmethod
from typing import Any, Callable, TypeVar

from pydantic import BaseModel

from app.core.config import settings
from app.core.logging import get_logger
from app.providers.exceptions import (ProviderError, ProviderRateLimitError,
                                      ProviderTimeoutError,
                                      ProviderUnavailableError)

logger = get_logger(__name__)

T = TypeVar("T")

_SERVER_ERROR_STATUSES = (500, 502, 503, 504)


def map_sdk_error(exc: Exception, provider_name: str) -> ProviderError:
    """Map a provider SDK exception to the application error hierarchy.

    Handles both the Groq SDK (``APITimeoutError``, ``RateLimitError``,
    ``APIConnectionError``...) and the Google ``google.genai`` SDK which raises
    ``ClientError``/``ServerError`` carrying an HTTP ``code``.
    """
    exc_name = type(exc).__name__
    code = getattr(exc, "code", None) or getattr(exc, "status_code", None)

    if exc_name == "APITimeoutError":
        return ProviderTimeoutError(
            f"{provider_name} request timed out after "
            f"{settings.LLM_TIMEOUT_SECONDS}s"
        )
    if exc_name == "RateLimitError" or code == 429:
        return ProviderRateLimitError(
            f"{provider_name} rate limit hit: {exc}"
        )
    if exc_name in ("APIConnectionError", "NotFoundError", "AuthenticationError"):
        return ProviderUnavailableError(
            f"{provider_name} connection/auth error: {exc}"
        )
    if code in _SERVER_ERROR_STATUSES or code and code >= 500:
        return ProviderUnavailableError(
            f"{provider_name} server error ({code})"
        )
    if code and 400 <= code < 500:
        return ProviderUnavailableError(
            f"{provider_name} request rejected ({code}): {exc}"
        )
    return ProviderUnavailableError(f"{provider_name} error: {exc}")


class ProviderResponse(BaseModel):
    content: str
    model: str
    provider: str


class LLMProvider(ABC):
    name: str = "base"
    model: str = ""

    @property
    @abstractmethod
    def is_configured(self) -> bool: ...

    @abstractmethod
    def complete(self, system_prompt: str, user_prompt: str) -> ProviderResponse: ...

    def _with_retry(self, operation: Callable[[], T]) -> T:
        """Run ``operation`` with exponential backoff on transient failures."""
        max_retries = max(0, settings.LLM_MAX_RETRIES)
        attempt = 0
        while True:
            try:
                return operation()
            except ProviderError:
                if attempt >= max_retries:
                    raise
                attempt += 1
                delay = settings.LLM_RETRY_BACKOFF * attempt
                logger.warning(
                    "%s provider call failed, retrying (%s/%s) in %.1fs",
                    self.name,
                    attempt,
                    max_retries,
                    delay,
                )
                time.sleep(delay)

    def _run(self, operation: Callable[[], str]) -> ProviderResponse:
        """Run a completion operation with retry/backoff and wrap the result."""
        content = self._with_retry(operation)
        return ProviderResponse(
            content=content, model=self.model, provider=self.name
        )


class ChatCompletionProvider(LLMProvider):
    """Base for chat-completions-style SDK providers (e.g. Groq)."""

    model: str = ""

    @abstractmethod
    def _get_client(self) -> Any:
        """Return the configured SDK client, raising if not configured."""

    def complete(self, system_prompt: str, user_prompt: str) -> ProviderResponse:
        logger.info("Calling %s provider (model=%s)", self.name, self.model)

        def _call() -> str:
            client = self._get_client()
            try:
                response = client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=0.3,
                    max_tokens=4096,
                )
            except Exception as exc:  # noqa: BLE001
                raise map_sdk_error(exc, self.name) from exc

            content = response.choices[0].message.content
            if not content:
                raise ProviderUnavailableError(
                    f"{self.name} returned an empty response"
                )
            return content

        return self._run(_call)
