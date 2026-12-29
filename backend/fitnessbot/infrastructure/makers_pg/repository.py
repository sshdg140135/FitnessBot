from collections.abc import Mapping
from dataclasses import dataclass, field
from urllib.parse import urlsplit

import httpx

from fitnessbot.domain.errors import (
    ConfigurationError,
    DatabaseAccessDenied,
    DatabaseNotConfigured,
    DatabaseUnavailable,
)


@dataclass(frozen=True)
class DataApiConnection:
    # Caller supplies the verified REST root; never guess whether /rest/v1 is present.
    url: str
    headers: Mapping[str, str] = field(repr=False)

    def __post_init__(self) -> None:
        parts = urlsplit(self.url)
        if (
            parts.scheme != "https"
            or not parts.hostname
            or parts.username
            or parts.password
            or parts.query
            or parts.fragment
        ):
            raise ConfigurationError(
                "Data API requires an HTTPS REST root without credentials in the URL."
            )


class HttpDataApiRepository:
    def __init__(
        self, client: httpx.AsyncClient, connection: DataApiConnection | None = None
    ) -> None:
        self.client = client
        self.connection = connection

    async def verify_access(self) -> None:
        if self.connection is None or not self.connection.headers:
            raise DatabaseNotConfigured("Database connection is not configured.")
        try:
            response = await self.client.get(
                self.connection.url,
                headers={**self.connection.headers, "Accept": "application/openapi+json"},
                timeout=5.0,
                follow_redirects=False,
            )
            if response.status_code in (401, 403):
                raise DatabaseAccessDenied("Data API access was denied.")
            response.raise_for_status()
            schema = response.json()
            if not isinstance(schema, dict) or not ("swagger" in schema or "openapi" in schema):
                raise DatabaseUnavailable("Data API returned an invalid schema response.")
        except (httpx.RequestError, httpx.HTTPStatusError, ValueError):
            raise DatabaseUnavailable("Data API request failed.") from None
