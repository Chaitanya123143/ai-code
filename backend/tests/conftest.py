import os

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["GROQ_API_KEY"] = "test-groq-key"
os.environ["GEMINI_API_KEY"] = "test-gemini-key"
os.environ["LLM_MAX_RETRIES"] = "0"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.api.v1.dependencies import get_llm_router
from app.database.base import Base
from app.database.session import get_db
from app.main import app
from app.providers.base import LLMProvider, ProviderResponse
from app.providers.exceptions import ProviderRateLimitError
from app.router.llm_router import LLMRouter


class FakeProvider(LLMProvider):
    name = "fake"

    def __init__(self, content: str, model: str, name: str = "fake") -> None:
        self._content = content
        self.model = model
        self.name = name

    @property
    def is_configured(self) -> bool:
        return True

    def complete(self, system_prompt: str, user_prompt: str) -> ProviderResponse:
        return ProviderResponse(
            content=self._content,
            model=self.model,
            provider=self.name,
        )


class FailingProvider(LLMProvider):
    name = "failing"

    def __init__(
        self, model: str, error: Exception, name: str = "failing"
    ) -> None:
        self.model = model
        self._error = error
        self.name = name

    @property
    def is_configured(self) -> bool:
        return True

    def complete(self, system_prompt: str, user_prompt: str) -> ProviderResponse:
        raise self._error


@pytest.fixture()
def db_session(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=engine,
    )
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    groq_content = "```python\nprint('hello')\n```"
    gemini_content = "```python\nprint('complex')\n```"
    router = LLMRouter(
        groq_provider=FakeProvider(
            groq_content, "llama-3.3-70b-versatile", name="groq"
        ),
        gemini_provider=FakeProvider(
            gemini_content, "gemini-flash-latest", name="gemini"
        ),
    )

    def override_router() -> LLMRouter:
        return router

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_llm_router] = override_router

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.fixture()
def degraded_client(db_session):
    """Client where both LLM providers raise a rate-limit error.

    Analyzes must still return HTTP 200 with static analysis and an
    ``ai_review_available: false`` flag plus the real reason.
    """

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    error = ProviderRateLimitError(
        "429 RESOURCE_EXHAUSTED: daily quota exhausted (gemini-3.6-flash)"
    )
    fallback_error = ProviderRateLimitError(
        "429 RESOURCE_EXHAUSTED: groq quota exhausted (llama-3.3-70b-versatile)"
    )
    router = LLMRouter(
        groq_provider=FailingProvider(
            "llama-3.3-70b-versatile", fallback_error, name="groq"
        ),
        gemini_provider=FailingProvider(
            "gemini-flash-latest", error, name="gemini"
        ),
    )

    def override_router() -> LLMRouter:
        return router

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_llm_router] = override_router

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.fixture()
def failover_client(db_session):
    """Client where the primary provider fails and the fallback succeeds.

    Analyzes must fail over from Gemini to Groq, still return HTTP 200 with an
    AI review, and report ``fallback_triggered: true`` with ``provider_used``
    equal to the fallback provider.
    """

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    error = ProviderRateLimitError(
        "429 RESOURCE_EXHAUSTED: daily quota exhausted (gemini-3.6-flash)"
    )
    fallback_content = "Review: fell back to Groq successfully."
    router = LLMRouter(
        groq_provider=FakeProvider(
            fallback_content, "llama-3.3-70b-versatile", name="groq"
        ),
        gemini_provider=FailingProvider(
            "gemini-flash-latest", error, name="gemini"
        ),
    )

    def override_router() -> LLMRouter:
        return router

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_llm_router] = override_router

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.fixture()
def analysis_client(db_session):
    """Client that overrides the router with review-text fake providers."""

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    review_content = "Review: the code looks clean."
    router = LLMRouter(
        groq_provider=FakeProvider(
            review_content, "llama-3.3-70b-versatile", name="groq"
        ),
        gemini_provider=FakeProvider(
            review_content, "gemini-flash-latest", name="gemini"
        ),
    )

    def override_router() -> LLMRouter:
        return router

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_llm_router] = override_router

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
