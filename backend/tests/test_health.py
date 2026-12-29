import json
import logging
from io import StringIO
from uuid import UUID

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_health_is_process_liveness_without_database(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "fitnessbot-api"}
    assert UUID(response.headers["x-request-id"])
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("path", ["/missing", "/fitnessbot/services/health", "/api/health"])
def test_unknown_internal_paths_are_json_404(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"
    assert response.json()["request_id"] == response.headers["x-request-id"]


def test_request_logs_do_not_include_credentials_or_query(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    stream = StringIO()
    monkeypatch.setattr(logging.getLogger("fitnessbot").handlers[0], "stream", stream)
    response = client.get(
        "/health?token=test-query-secret", headers={"Authorization": "test-header-secret"}
    )
    output = stream.getvalue()
    assert "test-query-secret" not in output
    assert "test-header-secret" not in output
    entry = json.loads(output.strip().splitlines()[-1])
    assert entry["route"] == "/health"
    assert entry["status"] == 200
    assert entry["request_id"] == response.headers["x-request-id"]


def test_unhandled_errors_are_sanitized(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    stream = StringIO()
    monkeypatch.setattr(logging.getLogger("fitnessbot").handlers[0], "stream", stream)

    @app.get("/explode")
    async def explode() -> None:
        raise RuntimeError("test-sensitive-error")

    with TestClient(app) as test_client:
        response = test_client.get("/explode")
    output = stream.getvalue()
    assert response.status_code == 500
    assert response.json()["code"] == "INTERNAL_ERROR"
    assert "test-sensitive-error" not in response.text
    assert "test-sensitive-error" not in output
    assert "RuntimeError" in output
