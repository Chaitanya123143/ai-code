"""Shared provider failover metadata for response schemas.

Used by both the analyze response and the history output so the failover
attributes stay consistent in one place.
"""

from pydantic import BaseModel


class ProviderFailover(BaseModel):
    """Optional provider failover metadata attached to a response."""

    primary_provider: str | None = None
    fallback_provider: str | None = None
    provider_used: str | None = None
    fallback_triggered: bool = False
    llm_error: str | None = None
