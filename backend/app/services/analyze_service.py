"""Business logic for the code analysis endpoint.

Runs real static analysis tools (pylint / eslint) against the submitted code
and then asks an LLM for a review and optionally a security review.

The endpoint is resilient: static analysis is always produced and returned,
even when the LLM review is unavailable (quota, timeout, network, invalid
credentials, provider outage). Reviews are attempted on a primary provider
(Gemini) and, on failure, fail over exactly once to a fallback provider
(Groq). When both providers fail the response is still HTTP 200 and
``ai_review_available`` is ``False`` with the real reason in
``ai_review_error``.
"""

import json
import time
from dataclasses import dataclass

from app.analysis.eslint_runner import run_eslint
from app.analysis.pylint_runner import run_pylint
from app.core.logging import get_logger
from app.prompts.prompt_manager import PromptManager
from app.providers.base import LLMProvider
from app.providers.exceptions import ProviderError
from app.repositories.history_repository import HistoryRepository
from app.router.llm_router import LLMRouter
from app.schemas.analyze import (AnalyzeRequest, AnalyzeResponse,
                                 StaticAnalysis, StaticIssue)
from app.utils.helpers import summarize_issues

logger = get_logger(__name__)

ENDPOINT_USED = "/api/v1/analyze"


@dataclass
class ReviewOutcome:
    """Outcome of a review attempt, including provider failover metadata."""

    feedback: str | None = None
    error: str | None = None
    provider_used: str | None = None
    fallback_triggered: bool = False
    llm_error: str | None = None


class AnalyzeService:
    def __init__(
        self,
        router: LLMRouter,
        prompt_manager: PromptManager,
        history_repository: HistoryRepository,
    ) -> None:
        self._router = router
        self._prompts = prompt_manager
        self._history = history_repository

    def _run_tools(self, request: AnalyzeRequest) -> list[StaticAnalysis]:
        if request.language == "python":
            results = [run_pylint(request.code)]
        else:
            results = [run_eslint(request.code)]

        static: list[StaticAnalysis] = []
        for result in results:
            issues = [
                StaticIssue(
                    source=issue["source"],
                    severity=issue["severity"],
                    line=issue.get("line"),
                    column=issue.get("column"),
                    message=issue["message"],
                    symbol=issue.get("symbol"),
                )
                for issue in result.issues
            ]
            if result.error:
                summary = f"{result.tool}: {result.error}"
            else:
                summary = summarize_issues(
                    result.issues, result.tool
                )
            static.append(
                StaticAnalysis(
                    tool=result.tool,
                    issues=issues,
                    issue_count=len(issues),
                    summary=summary,
                )
            )
        return static

    def _llm_review(
        self,
        prompt_name: str,
        request: AnalyzeRequest,
        static: list[StaticAnalysis],
        provider: LLMProvider | None = None,
    ) -> str:
        provider = provider or self._router.route_for_analysis()
        static_payload = json.dumps(
            [item.model_dump() for item in static], indent=2
        )
        user_prompt = self._prompts.render(
            prompt_name,
            LANGUAGE=request.language,
            STATIC_ANALYSIS=static_payload,
            CODE=request.code,
        )
        system_prompt = self._prompts.system_prompt(prompt_name)
        response = provider.complete(system_prompt, user_prompt)
        return response.content.strip()

    def _attempt_review(
        self,
        provider: LLMProvider,
        prompt_name: str,
        request: AnalyzeRequest,
        static: list[StaticAnalysis],
    ) -> tuple[str | None, str | None, float]:
        """Run one provider attempt, returning ``(feedback, error, latency)``."""
        started = time.perf_counter()
        try:
            feedback = self._llm_review(prompt_name, request, static, provider)
            return feedback, None, time.perf_counter() - started
        except ProviderError as exc:
            return None, str(exc), time.perf_counter() - started

    def _llm_review_safe(
        self,
        prompt_name: str,
        request: AnalyzeRequest,
        static: list[StaticAnalysis],
    ) -> ReviewOutcome:
        """Attempt an LLM review with provider failover.

        The primary provider (Gemini) is tried first; on any ``ProviderError``
        the fallback provider (Groq) is tried exactly once. LLM outages never
        propagate — static analysis must remain usable.
        """
        primary = self._router.route_for_analysis()
        fallback = self._router.groq

        feedback, primary_error, primary_latency = self._attempt_review(
            primary, prompt_name, request, static
        )
        if feedback is not None:
            logger.info(
                "AI review (%s) via primary provider %s in %.2fs",
                prompt_name,
                primary.name,
                primary_latency,
            )
            return ReviewOutcome(
                feedback=feedback, provider_used=primary.name
            )

        logger.warning(
            "AI review (%s) primary provider %s failed after %.2fs (%s); "
            "failing over to %s",
            prompt_name,
            primary.name,
            primary_latency,
            primary_error,
            fallback.name,
        )

        feedback, fallback_error, fallback_latency = self._attempt_review(
            fallback, prompt_name, request, static
        )
        if feedback is not None:
            logger.info(
                "AI review (%s) via fallback provider %s in %.2fs "
                "(primary=%s, primary_latency=%.2fs, reason=%s)",
                prompt_name,
                fallback.name,
                fallback_latency,
                primary.name,
                primary_latency,
                primary_error,
            )
            return ReviewOutcome(
                feedback=feedback,
                provider_used=fallback.name,
                fallback_triggered=True,
                llm_error=primary_error,
            )

        logger.warning(
            "AI review (%s) unavailable: primary=%s and fallback=%s both "
            "failed (fallback_latency=%.2fs, reason=%s)",
            prompt_name,
            primary.name,
            fallback.name,
            fallback_latency,
            fallback_error,
        )
        return ReviewOutcome(
            error=fallback_error,
            fallback_triggered=True,
            llm_error=fallback_error,
        )

    def analyze(self, request: AnalyzeRequest) -> AnalyzeResponse:
        static = self._run_tools(request)
        primary = self._router.route_for_analysis()
        fallback = self._router.groq

        review_outcome = self._llm_review_safe("review", request, static)

        security: str | None = None
        security_error: str | None = None
        if request.include_security:
            security_outcome = self._llm_review_safe(
                "security", request, static
            )
            security = security_outcome.feedback
            security_error = security_outcome.error

        parts: list[str] = []
        if review_outcome.feedback is not None:
            parts.append(review_outcome.feedback)
        elif review_outcome.error is not None:
            parts.append(
                f"AI Review unavailable.\n\nReason:\n{review_outcome.error}"
            )

        if request.include_security:
            if security is not None:
                parts.append(f"## Security Review\n\n{security}")
            elif security_error is not None:
                parts.append(
                    "## Security Review\n\n"
                    "AI Security Review unavailable.\n\n"
                    f"Reason:\n{security_error}"
                )

        llm_feedback = "\n\n".join(parts).strip()
        ai_review_available = review_outcome.feedback is not None

        record = self._history.create(
            endpoint_used=ENDPOINT_USED,
            language=request.language,
            task_type="review",
            user_input=request.code,
            model_routed_to=primary.model,
            response_payload={
                "static_analysis": [
                    item.model_dump() for item in static
                ],
                "llm_feedback": llm_feedback,
                "ai_review_available": ai_review_available,
                "ai_review_error": review_outcome.error,
            },
            primary_provider=primary.name,
            fallback_provider=fallback.name,
            provider_used=review_outcome.provider_used,
            fallback_triggered=review_outcome.fallback_triggered,
            llm_error=review_outcome.llm_error,
        )

        return AnalyzeResponse(
            static_analysis=static,
            llm_feedback=llm_feedback,
            ai_review_available=ai_review_available,
            ai_review_error=review_outcome.error,
            routed_model=primary.model,
            primary_provider=primary.name,
            fallback_provider=fallback.name,
            provider_used=review_outcome.provider_used,
            fallback_triggered=review_outcome.fallback_triggered,
            llm_error=review_outcome.llm_error,
            history_id=record.id,
        )
