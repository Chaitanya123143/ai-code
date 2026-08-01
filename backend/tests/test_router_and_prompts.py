from app.prompts.prompt_manager import PromptManager
from app.router.llm_router import COMPLEX_TASKS, SIMPLE_TASKS, LLMRouter


def test_prompt_manager_loads_all_templates():
    manager = PromptManager()
    for name in ("generate", "review", "security"):
        template = manager.load(name)
        assert template.get("system")
        assert template.get("user")


def test_prompt_manager_render_substitutes():
    manager = PromptManager()
    rendered = manager.render(
        "generate",
        TASK_TYPE="boilerplate",
        LANGUAGE="python",
        PROMPT="hello",
    )
    assert "boilerplate" in rendered
    assert "python" in rendered
    assert "hello" in rendered


def test_router_sends_simple_tasks_to_groq():
    router = LLMRouter()
    for task in SIMPLE_TASKS:
        provider = router.route(task)
        assert provider.name == "groq"


def test_router_sends_complex_tasks_to_gemini():
    router = LLMRouter()
    for task in COMPLEX_TASKS:
        provider = router.route(task)
        assert provider.name == "gemini"


def test_router_defaults_unknown_to_groq():
    router = LLMRouter()
    assert router.route("mystery-task").name == "groq"


def test_router_analysis_uses_gemini():
    router = LLMRouter()
    assert router.route_for_analysis().name == "gemini"
