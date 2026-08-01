"""Runs ESLint against JavaScript source in a temporary file.

ESLint is executed through a small Node helper located in
``backend/eslint_runner/run_eslint.js`` which produces deterministic JSON.
"""

import json
import os
import subprocess
from pathlib import Path

from app.analysis.base import (RunnerResult, cleanup_temp_dir, run_subprocess,
                               write_temp_file)
from app.core.logging import get_logger

logger = get_logger(__name__)

_RUNNER_DIR = Path(__file__).resolve().parent.parent.parent / "eslint_runner"
_RUNNER_SCRIPT = _RUNNER_DIR / "run_eslint.js"

SEVERITY_MAP = {
    2: "error",
    1: "warning",
}


def _runner_script() -> Path:
    configured = os.environ.get("ESLINT_RUNNER_SCRIPT")
    if configured:
        return Path(configured)
    return _RUNNER_SCRIPT


def _node_available() -> bool:
    try:
        result = subprocess.run(
            ["node", "--version"],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        return result.returncode == 0
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return False


def _run_eslint(tmp_dir: Path, tmp_file: Path) -> str:
    """Execute the Node ESLint helper against the temp file."""
    script = _runner_script()
    if not script.exists():
        raise RuntimeError(
            f"ESLint runner script not found: {script}. "
            "Run `npm install` inside backend/eslint_runner."
        )
    result = run_subprocess(
        ["node", str(script), str(tmp_file)],
        cwd=tmp_dir,
        label="node.js",
    )

    if result.returncode != 0:
        raise RuntimeError(
            f"eslint exited with code {result.returncode}: {result.stderr.strip()}"
        )
    return result.stdout


def run_eslint(code: str) -> RunnerResult:
    if not _node_available():
        return RunnerResult(tool="eslint", error="Node.js is not installed")

    tmp_dir, tmp_file = write_temp_file(code, ".js")
    try:
        stdout = _run_eslint(tmp_dir, tmp_file)
        if not stdout.strip():
            return RunnerResult(tool="eslint")
        try:
            raw = json.loads(stdout)
        except json.JSONDecodeError as exc:
            logger.warning("eslint produced invalid JSON output")
            return RunnerResult(tool="eslint", error=f"Invalid eslint output: {exc}")

        issues = []
        for file_result in raw:
            for message in file_result.get("messages", []):
                if not message.get("message"):
                    continue
                issues.append(
                    {
                        "source": "eslint",
                        "severity": SEVERITY_MAP.get(
                            message.get("severity"), "warning"
                        ),
                        "line": message.get("line"),
                        "column": message.get("column"),
                        "message": message.get("message", ""),
                        "symbol": message.get("ruleId"),
                    }
                )
        return RunnerResult(tool="eslint", issues=issues)
    except RuntimeError as exc:
        logger.error("eslint execution failed: %s", exc)
        return RunnerResult(tool="eslint", error=str(exc))
    finally:
        cleanup_temp_dir(tmp_dir)
