"""Routes requests between LLM providers based on task complexity.

Simple tasks (boilerplate, comments, unit tests) go to Groq (Llama 3).
Complex tasks (architecture, security, optimization, bug fixing, review)
go to Google Gemini.
"""

from app.core.logging import get_logger
from app.providers.base import LLMProvider
from app.providers.gemini_provider import GeminiProvider
from app.providers.groq_provider import GroqProvider

logger = get_logger(__name__)

SIMPLE_TASKS = {
    "boilerplate",
    "comments",
    "commenting",
    "documentation",
    "unit-tests",
    "unit_test",
    "unittests",
    "simple",
    "explain",
    "convert",
    "translate",
}

COMPLEX_TASKS = {
    "architecture",
    "security",
    "optimization",
    "optimise",
    "optimize",
    "performance",
    "bug-fixing",
    "bug_fixing",
    "bugfix",
    "debug",
    "review",
    "refactor",
    "refactoring",
    "complex",
    "test-generation",
}


TASK_TYPES: dict[str, list[str]] = {
    "simple": [
        "boilerplate",
        "comments",
        "documentation",
        "unit-tests",
        "explain",
        "simple",
    ],
    "complex": [
        "architecture",
        "security",
        "optimization",
        "bug-fixing",
        "review",
        "refactor",
    ],
}


def normalize_task_type(task_type: str) -> str:
    return task_type.strip().lower().replace(" ", "-")


class LLMRouter:
    def __init__(
        self,
        groq_provider: LLMProvider | None = None,
        gemini_provider: LLMProvider | None = None,
    ) -> None:
        self.groq = groq_provider or GroqProvider()
        self.gemini = gemini_provider or GeminiProvider()

    def route(self, task_type: str) -> LLMProvider:
        normalized = normalize_task_type(task_type)
        if normalized in COMPLEX_TASKS:
            logger.info("Routing task '%s' -> gemini", task_type)
            return self.gemini
        logger.info("Routing task '%s' -> groq", task_type)
        return self.groq

    def route_for_analysis(self) -> LLMProvider:
        """Code review is a complex task and is always routed to Gemini."""
        logger.info("Routing analysis review -> gemini")
        return self.gemini
