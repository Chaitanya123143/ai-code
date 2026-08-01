"""Google Gemini LLM provider backed by the official google-genai SDK.

The ``_call`` closure mirrors ``ChatCompletionProvider``'s shape even though
each provider invokes a different SDK method; the duplication is intentional.
"""
# pylint: disable=duplicate-code

from google import genai
from google.genai import types as genai_types

from app.core.config import settings
from app.core.logging import get_logger
from app.providers.base import LLMProvider, ProviderResponse, map_sdk_error
from app.providers.exceptions import (ProviderNotConfiguredError,
                                      ProviderUnavailableError)

logger = get_logger(__name__)

_MAX_OUTPUT_TOKENS = 8192


class GeminiProvider(LLMProvider):
    name = "gemini"

    def __init__(
        self,
        api_key: str | None = None,
        model: str | None = None,
    ) -> None:
        self.api_key = api_key or settings.GEMINI_API_KEY
        self.model = model or settings.GEMINI_MODEL
        self._client: genai.Client | None = None

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _get_client(self) -> genai.Client:
        if not self.is_configured:
            raise ProviderNotConfiguredError(
                "GEMINI_API_KEY is not configured"
            )
        if self._client is None:
            self._client = genai.Client(
                api_key=self.api_key,
                http_options=genai_types.HttpOptions(
                    timeout=int(settings.LLM_TIMEOUT_SECONDS * 1000)
                ),
            )
        return self._client

    def complete(self, system_prompt: str, user_prompt: str) -> ProviderResponse:
        logger.info("Calling %s provider (model=%s)", self.name, self.model)

        def _call() -> str:
            client = self._get_client()
            try:
                response = client.models.generate_content(
                    model=self.model,
                    contents=user_prompt,
                    config=genai_types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=0.3,
                        max_output_tokens=_MAX_OUTPUT_TOKENS,
                    ),
                )
            except Exception as exc:  # noqa: BLE001
                raise map_sdk_error(exc, self.name) from exc

            if response.prompt_feedback and response.prompt_feedback.block_reason:
                raise ProviderUnavailableError(
                    f"{self.name} blocked the request "
                    f"({response.prompt_feedback.block_reason})"
                )
            if not response.candidates or not response.candidates[0].content:
                raise ProviderUnavailableError(
                    f"{self.name} returned an empty response"
                )

            parts = response.candidates[0].content.parts or []
            content = "".join(
                part.text
                for part in parts
                if part.text and not getattr(part, "thought", False)
            ).strip()
            if not content:
                raise ProviderUnavailableError(
                    f"{self.name} returned an empty response"
                )
            return content

        return self._run(_call)
