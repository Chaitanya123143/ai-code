"""Reusable helpers shared across the application."""

import json
import re
from datetime import datetime, timezone
from typing import Any

from app.core.logging import get_logger

logger = get_logger(__name__)

LANGUAGE_EXTENSIONS = {
    "python": "py",
    "javascript": "js",
    "typescript": "ts",
}

_FENCE_LINE = re.compile(r"^\s*```.*$", re.MULTILINE)
_BLOCK_PATTERN = re.compile(r"```[a-zA-Z0-9_-]*\n(.*?)```", re.DOTALL)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def language_to_extension(language: str) -> str:
    return LANGUAGE_EXTENSIONS.get(language.lower(), "txt")


def strip_markdown_code_blocks(text: str) -> str:
    """Remove fenced code block markers (```lang and ```) from a string."""
    return _FENCE_LINE.sub("", text).strip()


def extract_first_code_block(text: str) -> str | None:
    match = _BLOCK_PATTERN.search(text)
    if match:
        return match.group(1).strip("\n")
    return None


def _loads_json_lenient(text: str) -> Any | None:
    """Parse JSON, tolerating literal newlines left inside string values.

    The outer ``json.loads`` converts the model's ``\\n`` escapes into real
    newlines inside the ``code`` field. That makes the nested payload invalid
    JSON, so real newlines are re-escaped before the retry.
    """
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    if "\n" in text or "\r" in text:
        re_escaped = (
            text.replace("\r\n", "\\n").replace("\r", "\\n").replace("\n", "\\n")
        )
        try:
            return json.loads(re_escaped)
        except json.JSONDecodeError:
            return None
    return None


def _parse_json_payload(text: str) -> dict[str, Any] | None:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else ""
        cleaned = re.sub(r"```\s*$", "", cleaned).strip()

    payload = _loads_json_lenient(cleaned)
    if isinstance(payload, dict):
        return payload

    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        payload = _loads_json_lenient(match.group(0))
        if isinstance(payload, dict):
            return payload
    return None


_NESTED_OBJ_RE = re.compile(
    r'\\"code\\":\s*\\"((?:\\.|[^"\\])*)\s*\\",\s*\\"explanation\\":\s*\\"((?:\\.|[^"\\])*)\s*\\"'
)


def _unwrap_double_encoded(text: str) -> dict[str, Any] | None:
    """Extract the nested object from a double-encoded LLM response.

    Both Groq and Gemini occasionally wrap the requested ``{"code", "explanation"}``
    object inside the ``code`` field as an escaped JSON string. A plain
    ``json.loads`` on the decoded ``code`` value would already have unescaped the
    inner quotes (``\\"`` -> ``"``) and newlines (``\\n`` -> real newlines),
    corrupting the nested document. This regex captures the inner keys in their
    still-escaped form from the raw text and unescapes each one separately.
    """
    match = _NESTED_OBJ_RE.search(text)
    if not match:
        return None
    try:
        code = json.loads('"' + match.group(1) + '"')
        explanation = json.loads('"' + match.group(2) + '"')
    except json.JSONDecodeError:
        return None
    return {"code": code, "explanation": explanation}


def parse_generation(text: str) -> tuple[str, str]:
    """Split an LLM response into (code, explanation)."""
    payload = _parse_json_payload(text)

    if payload and ("code" in payload or "explanation" in payload):
        code = str(payload.get("code", "")).strip()
        explanation = str(payload.get("explanation", "")).strip()

        if code.startswith("{") and code.endswith("}"):
            nested = _unwrap_double_encoded(text) or _loads_json_lenient(code)
            if isinstance(nested, dict):
                inner_code = str(nested.get("code", "")).strip()
                if inner_code:
                    code = inner_code
                    if isinstance(nested.get("explanation"), str) and not explanation:
                        explanation = nested["explanation"].strip()

        if code:
            return code, explanation

    block = extract_first_code_block(text)
    if block:
        return block.strip(), strip_markdown_code_blocks(text.replace(block, "")).strip()

    return strip_markdown_code_blocks(text), ""


def summarize_issues(issues: list[dict[str, Any]], tool: str) -> str:
    errors = sum(1 for i in issues if i.get("severity") == "error")
    warnings = sum(1 for i in issues if i.get("severity") in ("warning", "convention"))
    if not issues:
        return f"{tool}: no issues detected."
    return (
        f"{tool}: {len(issues)} issue(s) found "
        f"({errors} error(s), {warnings} warning(s))."
    )
