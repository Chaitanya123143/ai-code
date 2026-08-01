"""Loads and renders prompt templates stored as YAML files.

Prompts are never hardcoded in services; they live in ``app/prompts/*.yaml``
and are rendered through this manager using ``$PLACEHOLDER`` substitution.
"""

from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from app.core.logging import get_logger

logger = get_logger(__name__)

_PROMPTS_DIR = Path(__file__).parent


class PromptNotFoundError(FileNotFoundError):
    pass


class PromptManager:
    def __init__(self, prompts_dir: Path | None = None) -> None:
        self._prompts_dir = prompts_dir or _PROMPTS_DIR
        self._cache: dict[str, dict[str, Any]] = {}

    def load(self, name: str) -> dict[str, Any]:
        if name not in self._cache:
            path = self._prompts_dir / f"{name}.yaml"
            if not path.exists():
                raise PromptNotFoundError(f"Prompt template not found: {path}")
            with path.open("r", encoding="utf-8") as handle:
                self._cache[name] = yaml.safe_load(handle) or {}
        return self._cache[name]

    def render(self, name: str, **variables: str) -> str:
        template = self.load(name)
        user_template = str(template.get("user", ""))
        rendered = user_template
        for key, value in variables.items():
            rendered = rendered.replace(f"${key}", str(value))
        return rendered

    def system_prompt(self, name: str) -> str:
        return str(self.load(name).get("system", ""))


@lru_cache
def get_prompt_manager() -> PromptManager:
    return PromptManager()
