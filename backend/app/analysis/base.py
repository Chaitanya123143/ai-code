"""Shared types and helpers for static analysis runners."""

import subprocess
import tempfile
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class RunnerResult(BaseModel):
    """Result of a single static analysis tool run."""

    tool: str
    issues: list[dict[str, Any]] = []
    error: str | None = None


def run_subprocess(
    args: list[str],
    cwd: Path,
    label: str,
    timeout: int = 120,
) -> subprocess.CompletedProcess:
    """Run a subprocess with standard timeout/not-installed error mapping."""
    try:
        return subprocess.run(
            args,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError(f"{label} timed out") from exc
    except FileNotFoundError as exc:
        raise RuntimeError(f"{label} is not installed") from exc


def write_temp_file(code: str, suffix: str) -> tuple[Path, Path]:
    """Create a temporary directory + file, returning (dir, file)."""
    tmp_dir = Path(
        tempfile.mkdtemp(prefix=settings.ANALYSIS_TMP_PREFIX)
    )
    tmp_file = tmp_dir / f"source{suffix}"
    tmp_file.write_text(code, encoding="utf-8")
    return tmp_dir, tmp_file


def cleanup_temp_dir(tmp_dir: Path) -> None:
    try:
        for child in tmp_dir.iterdir():
            child.unlink(missing_ok=True)
        tmp_dir.rmdir()
    except OSError:
        logger.warning("Could not clean up temp dir %s", tmp_dir)
