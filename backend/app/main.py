from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.analyze import router as analyze_router
from app.api.v1.generate import router as generate_router
from app.api.v1.health import router as health_router
from app.api.v1.history import router as history_router
from app.api.v1.stats import router as stats_router
from app.core.config import settings
from app.core.logging import configure_logging, get_logger
from app.database.init_db import init_db
from app.providers.exceptions import (ProviderNotConfiguredError,
                                      ProviderRateLimitError,
                                      ProviderTimeoutError,
                                      ProviderUnavailableError)

configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(  # pylint: disable=unused-argument,redefined-outer-name
    application: FastAPI,
):
    init_db()
    logger.info("%s v%s started", settings.APP_NAME, settings.APP_VERSION)
    yield
    logger.info("%s shutting down", settings.APP_NAME)


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Generate and analyse code with multiple LLM providers.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ProviderTimeoutError)
@app.exception_handler(ProviderRateLimitError)
@app.exception_handler(ProviderNotConfiguredError)
async def provider_unavailable_handler(
    request: Request, exc: Exception  # pylint: disable=unused-argument
) -> JSONResponse:
    logger.error("%s: %s", type(exc).__name__, exc)
    return JSONResponse(
        status_code=503,
        content={"error": "LLM provider unavailable", "detail": str(exc)},
    )


@app.exception_handler(ProviderUnavailableError)
async def provider_error_handler(
    request: Request, exc: ProviderUnavailableError  # pylint: disable=unused-argument
) -> JSONResponse:
    logger.error("ProviderUnavailableError: %s", exc)
    return JSONResponse(
        status_code=502,
        content={"error": "LLM provider unavailable", "detail": str(exc)},
    )


app.include_router(health_router)
app.include_router(generate_router)
app.include_router(analyze_router)
app.include_router(history_router)
app.include_router(stats_router)


@app.get("/")
def root() -> dict:
    return {
        "message": "AI Code Platform Backend",
        "version": settings.APP_VERSION,
        "docs": "/docs",
    }
