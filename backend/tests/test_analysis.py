import pytest

from app.analysis.pylint_runner import run_pylint


def test_pylint_runner_returns_result():
    code = "import os\n\ndef broken():\n    pass\n\nbroken()\n"
    result = run_pylint(code)
    assert result.tool == "pylint"
    assert result.error is None or result.issues
    for issue in result.issues:
        assert issue["source"] == "pylint"
        assert "message" in issue


@pytest.mark.skipif(
    not __import__("shutil").which("node"),
    reason="Node.js is not available",
)
def test_eslint_runner_returns_result():
    from app.analysis.eslint_runner import run_eslint

    result = run_eslint("const x = 1;\nconsole.log(x);\n")
    assert result.tool == "eslint"
    assert result.error is None or result.issues
    for issue in result.issues:
        assert issue["source"] == "eslint"
