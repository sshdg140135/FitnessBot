import asyncio
import json
from collections.abc import AsyncIterator, Callable
from uuid import UUID

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr

from fitnessbot.api import deployment_validation
from fitnessbot.api.deployment_validation import get_service
from fitnessbot.bootstrap import configure_app
from fitnessbot.domain.deployment_probe import PROBE_MARKER, ProbeRecord
from fitnessbot.infrastructure.makers_pg.deployment_probe import HttpDeploymentProbeRepository
from fitnessbot.infrastructure.settings import Settings
from fitnessbot.services.deployment_probe import DeploymentProbeService

TOKEN = "unit-test-only-validation-token-00000000"
KEY = "sk_unit_test_only_not_real"
RUN_ID = UUID("00000000-0000-4000-8000-000000000002")
ENDPOINT = "/v1/diagnostics/database"


def settings(**changes: object) -> Settings:
    values: dict[str, object] = {
        "environment": "test",
        "validation_enabled": True,
        "validation_token": TOKEN,
        "validation_marker": "unit-test-marker",
        "pg_url": "https://database.example.test",
        "pg_secret_key": KEY,
        **changes,
    }
    return Settings.model_validate(values)


def application(
    configuration: Settings,
    handler: Callable[[httpx.Request], httpx.Response] | None = None,
) -> FastAPI:
    app = FastAPI(docs_url=None, openapi_url=None)
    configure_app(app, configuration)
    if handler is not None:

        async def service() -> AsyncIterator[DeploymentProbeService]:
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                repository = HttpDeploymentProbeRepository(
                    client, configuration.pg_url, configuration.pg_secret_key
                )
                yield DeploymentProbeService(repository)

        app.dependency_overrides[get_service] = service
    return app


def row(marker: str = PROBE_MARKER) -> dict[str, str]:
    return {"id": str(RUN_ID), "marker": marker, "created_at": "2026-12-25T00:00:00Z"}


def send(client: TestClient, token: str = TOKEN) -> httpx.Response:
    return client.post(
        ENDPOINT, headers={"x-validation-token": token}, json={"run_id": str(RUN_ID)}
    )


@pytest.mark.parametrize(
    "configuration",
    [
        Settings(),
        settings(validation_enabled=False),
        settings(environment="production"),
        settings(validation_token=None),
    ],
)
def test_disabled_or_production_diagnostics_make_no_database_calls(configuration: Settings) -> None:
    def unexpected(request: httpx.Request) -> httpx.Response:
        raise AssertionError("Disabled diagnostics must not access the database.")

    with TestClient(application(configuration, unexpected)) as client:
        assert send(client).status_code == 404
        assert client.get("/health").status_code == 200


@pytest.mark.parametrize("token", ["", "wrong-token"])
def test_wrong_token_is_rejected_before_database_access(token: str) -> None:
    calls = []

    def unexpected(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        raise AssertionError("No database call is permitted.")

    with TestClient(application(settings(), unexpected)) as client:
        assert send(client, token).status_code == 404
    assert calls == []


def test_runtime_reports_configuration_without_claiming_connection() -> None:
    with TestClient(application(settings(pg_url=None, pg_secret_key=None))) as client:
        response = client.get("/v1/diagnostics/runtime", headers={"x-validation-token": TOKEN})
    assert response.status_code == 200
    assert response.json()["python_version"].startswith("3.10.")
    assert response.json()["configuration_marker"] == "unit-test-marker"
    assert response.json()["database_configured"] is False
    assert TOKEN not in response.text and KEY not in response.text


@pytest.mark.parametrize("key", [None, "not-a-database-private-key"])
def test_no_database_configuration_fails_without_http(key: str | None) -> None:
    def unexpected(request: httpx.Request) -> httpx.Response:
        raise AssertionError("No configured database request exists.")

    with TestClient(application(settings(pg_secret_key=key), unexpected)) as client:
        response = send(client)
    assert response.status_code == 503
    assert response.json()["code"] == "DATABASE_NOT_CONFIGURED"


@pytest.mark.parametrize(
    "url", ["https://database.example.test", "https://database.example.test/rest/v1/"]
)
def test_insert_query_and_repeat_only_touch_the_fixed_test_table(url: str) -> None:
    stored = []
    methods = []

    def database(request: httpx.Request) -> httpx.Response:
        methods.append(request.method)
        assert request.url.path == "/rest/v1/fitnessbot_deployment_probe"
        assert request.headers["apikey"] == KEY
        assert request.headers["authorization"] == f"Bearer {KEY}"
        assert "x-validation-token" not in request.headers
        if request.method == "GET":
            assert request.url.params["id"] == f"eq.{RUN_ID}"
            assert request.url.params["select"] == "id,marker,created_at"
            return httpx.Response(200, json=stored)
        assert request.method == "POST"
        assert json.loads(request.content) == {"id": str(RUN_ID), "marker": PROBE_MARKER}
        stored.append(row())
        return httpx.Response(201, json=stored)

    with TestClient(application(settings(pg_url=url), database)) as client:
        first = send(client)
        repeat = send(client)
    assert first.status_code == repeat.status_code == 200
    assert first.json()["inserted"] is True
    assert first.json()["query_verified"] is True
    assert repeat.json()["inserted"] is False
    assert methods == ["GET", "POST", "GET", "GET"]


def test_mismatched_existing_record_is_not_modified() -> None:
    methods = []

    def database(request: httpx.Request) -> httpx.Response:
        methods.append(request.method)
        return httpx.Response(200, json=[row("unrelated-marker")])

    with TestClient(application(settings(), database)) as client:
        response = send(client)
    assert response.status_code == 503
    assert methods == ["GET"]


def test_write_timeout_reports_unknown_and_same_run_id_recovers_without_rewriting() -> None:
    stored = []
    methods = []

    def database(request: httpx.Request) -> httpx.Response:
        methods.append(request.method)
        if request.method == "GET":
            return httpx.Response(200, json=stored)
        stored.append(row())
        raise httpx.ReadTimeout("unit-private-provider-message", request=request)

    with TestClient(application(settings(), database)) as client:
        uncertain = send(client)
        recovered = send(client)
    assert uncertain.status_code == 503
    assert uncertain.json()["code"] == "PROBE_OUTCOME_UNKNOWN"
    assert "unit-private-provider-message" not in uncertain.text
    assert recovered.status_code == 200
    assert recovered.json()["inserted"] is False
    assert methods == ["GET", "POST", "GET"]


def test_conflict_then_read_checks_the_committed_record() -> None:
    calls = []

    def database(request: httpx.Request) -> httpx.Response:
        calls.append(request.method)
        if len(calls) == 1:
            return httpx.Response(200, json=[])
        if request.method == "POST":
            return httpx.Response(409, json={"message": "unit-private-conflict"})
        return httpx.Response(200, json=[row()])

    with TestClient(application(settings(), database)) as client:
        response = send(client)
    assert response.status_code == 200
    assert response.json()["inserted"] is False
    assert calls == ["GET", "POST", "GET"]


def test_provider_query_error_is_sanitized_and_does_not_write() -> None:
    calls = []

    def database(request: httpx.Request) -> httpx.Response:
        calls.append(request.method)
        return httpx.Response(403, text="unit-private-provider-message")

    with TestClient(application(settings(), database)) as client:
        response = send(client)
    assert response.status_code == 503
    assert response.json()["code"] == "DATA_API_UNAVAILABLE"
    assert "unit-private-provider-message" not in response.text
    assert calls == ["GET"]


def test_extra_fields_cannot_select_another_table() -> None:
    with TestClient(application(settings())) as client:
        response = client.post(
            ENDPOINT,
            headers={"x-validation-token": TOKEN},
            json={"run_id": str(RUN_ID), "table": "workouts"},
        )
    assert response.status_code == 422


def test_short_diagnostic_token_is_invalid() -> None:
    with pytest.raises(ValueError):
        settings(validation_token=SecretStr("short"))


@pytest.mark.parametrize("url", ["http://database.example.test", "https://["])
def test_invalid_database_url_is_configuration_failure_without_http(url: str) -> None:
    def unexpected(request: httpx.Request) -> httpx.Response:
        raise AssertionError("Invalid configuration must not send credentials.")

    with TestClient(application(settings(pg_url=url), unexpected)) as client:
        response = send(client)
    assert response.status_code == 503
    assert response.json()["code"] == "DATABASE_NOT_CONFIGURED"


def test_overall_deadline_returns_unknown_without_blind_write(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    writes = []

    class SlowRepository:
        async def find(self, run_id: UUID) -> ProbeRecord | None:
            await asyncio.sleep(1)
            return None

        async def create(self, run_id: UUID) -> bool:
            writes.append(run_id)
            return True

    app = application(settings())

    async def service() -> AsyncIterator[DeploymentProbeService]:
        yield DeploymentProbeService(SlowRepository())

    app.dependency_overrides[get_service] = service
    monkeypatch.setattr(deployment_validation, "PROBE_REQUEST_TIMEOUT", 0.01)
    with TestClient(app) as client:
        response = send(client)
    assert response.status_code == 503
    assert response.json()["code"] == "PROBE_OUTCOME_UNKNOWN"
    assert writes == []
