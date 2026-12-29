import asyncio
from collections.abc import Callable

import httpx
import pytest

from fitnessbot.domain.errors import (
    ConfigurationError,
    DatabaseAccessDenied,
    DatabaseNotConfigured,
    DatabaseUnavailable,
)
from fitnessbot.infrastructure.makers_pg.repository import DataApiConnection, HttpDataApiRepository
from fitnessbot.repositories.postgres import PostgresRepository


def verify(
    connection: DataApiConnection | None,
    handler: Callable[[httpx.Request], httpx.Response],
) -> None:
    async def operation() -> None:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            repository: PostgresRepository = HttpDataApiRepository(client, connection)
            await repository.verify_access()

    asyncio.run(operation())


def test_no_credentials_fails_before_any_http_request() -> None:
    def unexpected_request(request: httpx.Request) -> httpx.Response:
        raise AssertionError("No HTTP request should run without configuration.")

    with pytest.raises(DatabaseNotConfigured):
        verify(None, unexpected_request)
    with pytest.raises(DatabaseNotConfigured):
        verify(DataApiConnection("https://data-api.example.test/rest/v1/", {}), unexpected_request)


def test_http_adapter_uses_explicit_rest_root_and_injected_headers() -> None:
    def schema(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == "https://data-api.example.test/rest/v1/"
        assert request.headers["apikey"] == "test-only-key"
        return httpx.Response(200, json={"swagger": "2.0"})

    verify(
        DataApiConnection("https://data-api.example.test/rest/v1/", {"apikey": "test-only-key"}),
        schema,
    )


@pytest.mark.parametrize("status", [401, 403, 302, 429, 503])
def test_http_failures_do_not_expose_provider_body(status: int) -> None:
    expected = DatabaseAccessDenied if status in (401, 403) else DatabaseUnavailable
    with pytest.raises(expected) as error:
        verify(
            DataApiConnection("https://data-api.example.test/", {"apikey": "test-only-key"}),
            lambda request: httpx.Response(status, text="test-private-provider-error"),
        )
    assert "test-private-provider-error" not in str(error.value)


def test_timeout_is_not_success() -> None:
    def timeout(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("test-secret-in-timeout", request=request)

    with pytest.raises(DatabaseUnavailable) as error:
        verify(
            DataApiConnection("https://data-api.example.test/", {"apikey": "test-only-key"}),
            timeout,
        )
    assert "test-secret-in-timeout" not in str(error.value)


def test_non_schema_200_is_not_success() -> None:
    with pytest.raises(DatabaseUnavailable):
        verify(
            DataApiConnection("https://data-api.example.test/", {"apikey": "test-only-key"}),
            lambda request: httpx.Response(200, json={"status": "ok"}),
        )


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://host/db",
        "http://host/",
        "https://user:password@host/",
        "https://host/?token=value",
    ],
)
def test_unsafe_urls_are_rejected(url: str) -> None:
    with pytest.raises(ConfigurationError):
        DataApiConnection(url, {"apikey": "test-only-key"})


def test_credential_headers_are_not_in_connection_repr() -> None:
    assert "test-only-key" not in repr(
        DataApiConnection("https://host/", {"apikey": "test-only-key"})
    )
