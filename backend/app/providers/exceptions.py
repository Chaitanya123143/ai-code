"""Provider-level exceptions mapped to HTTP responses by the API layer."""


class ProviderError(Exception):
    """Base class for all LLM provider failures."""


class ProviderTimeoutError(ProviderError):
    """The provider did not respond within the configured timeout."""


class ProviderRateLimitError(ProviderError):
    """The provider is throttling requests (HTTP 429)."""


class ProviderUnavailableError(ProviderError):
    """The provider returned a server error or is unreachable."""


class ProviderNotConfiguredError(ProviderError):
    """No API key was configured for the requested provider."""
