"""Runs Pylint against Python source in a temporary file."""

import json
import sys

from app.analysis.base import RunnerResult, cleanup_temp_dir, run_subprocess, write_temp_file
from app.core.logging import get_logger

logger = get_logger(__name__)

SEVERITY_MAP = {
    "E": "error",
    "W": "warning",
    "C": "convention",
    "R": "refactor",
    "F": "fatal",
    "I": "info",
}


def _run_pylint(tmp_dir, tmp_file) -> str:
    """Execute pylint in JSON mode against the temp file."""
    result = run_subprocess(
        [
            sys.executable,
            "-m",
            "pylint",
            "--output-format=json",
            "--score=no",
            str(tmp_file),
        ],
        cwd=tmp_dir,
        label="pylint",
    )
    return result.stdout


def run_pylint(code: str) -> RunnerResult:
    tmp_dir, tmp_file = write_temp_file(code, ".py")
    try:
        stdout = _run_pylint(tmp_dir, tmp_file)
        if not stdout.strip():
            return RunnerResult(tool="pylint")
        try:
            raw = json.loads(stdout)
        except json.JSONDecodeError as exc:
            logger.warning("pylint produced invalid JSON output")
            return RunnerResult(tool="pylint", error=f"Invalid pylint output: {exc}")

        issues = []
        for item in raw:
            issues.append(
                {
                    "source": "pylint",
                    "severity": SEVERITY_MAP.get(item.get("type", "I"), "info"),
                    "line": item.get("line"),
                    "column": item.get("column"),
                    "message": item.get("message", ""),
                    "symbol": item.get("symbol"),
                }
            )
        return RunnerResult(tool="pylint", issues=issues)
    except RuntimeError as exc:
        logger.error("pylint execution failed: %s", exc)
        return RunnerResult(tool="pylint", error=str(exc))
    finally:
        cleanup_temp_dir(tmp_dir)
