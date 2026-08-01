"""Tests for provider error mapping (HTTP 503/502 paths)."""

import pytest

from app.providers.base import map_sdk_error
from app.providers.exceptions import (ProviderRateLimitError,
                                      ProviderTimeoutError,
                                      ProviderUnavailableError)


class APITimeoutError(Exception):
    pass


class RateLimitError(Exception):
    pass


class APIConnectionError(Exception):
    pass


class ClientError(Exception):
    pass


def test_maps_timeout_to_provider_timeout_error():
    exc = APITimeoutError("slow")
    mapped = map_sdk_error(exc, "groq")
    assert isinstance(mapped, ProviderTimeoutError)
    assert "groq" in str(mapped)


def test_maps_rate_limit_to_provider_rate_limit_error():
    mapped = map_sdk_error(RateLimitError("429"), "gemini")
    assert isinstance(mapped, ProviderRateLimitError)
    assert "gemini" in str(mapped)


def test_maps_connection_error_to_provider_unavailable():
    mapped = map_sdk_error(APIConnectionError("down"), "groq")
    assert isinstance(mapped, ProviderUnavailableError)


def test_maps_server_status_to_provider_unavailable():
    exc = RuntimeError("boom")
    exc.status_code = 503
    mapped = map_sdk_error(exc, "groq")
    assert isinstance(mapped, ProviderUnavailableError)


def test_maps_gemini_rate_limit_code_to_rate_limit_error():
    exc = ClientError("too many requests")
    exc.code = 429
    mapped = map_sdk_error(exc, "gemini")
    assert isinstance(mapped, ProviderRateLimitError)


def test_maps_gemini_server_code_to_provider_unavailable():
    exc = ClientError("internal")
    exc.code = 500
    mapped = map_sdk_error(exc, "gemini")
    assert isinstance(mapped, ProviderUnavailableError)
    assert "server error" in str(mapped)


def test_maps_gemini_bad_request_code_to_provider_unavailable():
    exc = ClientError("bad key")
    exc.code = 400
    mapped = map_sdk_error(exc, "gemini")
    assert isinstance(mapped, ProviderUnavailableError)
    assert "request rejected" in str(mapped)


def test_maps_unknown_error_to_provider_unavailable():
    mapped = map_sdk_error(ValueError("weird"), "groq")
    assert isinstance(mapped, ProviderUnavailableError)
