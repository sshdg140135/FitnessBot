import hmac
import platform
from asyncio import TimeoutError as AsyncTimeoutError
from asyncio import wait_for
from collections.abc import AsyncIterator
from datetime import datetime
from typing import Annotated, Literal, cast
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict

from fitnessbot.domain.errors import (
    DatabaseNotConfigured,
    DatabaseUnavailable,
    DatabaseWriteOutcomeUnknown,
)
from fitnessbot.infrastructure.app_logging import request_id_context
from fitnessbot.infrastructure.makers_pg.deployment_probe import HttpDeploymentProbeRepository
from fitnessbot.infrastructure.settings import Settings
from fitnessbot.services.deployment_probe import DeploymentProbeService

PROBE_REQUEST_TIMEOUT = 20.0


def require_validation_access(request: Request) -> None:
    settings = cast(Settings, request.app.state.settings)
    supplied = request.headers.get("x-validation-token", "")
    expected = settings.validation_token
    if (
        settings.environment != "test"
        or not settings.validation_enabled
        or expected is None
        or not supplied
        or not hmac.compare_digest(expected.get_secret_value().encode(), supplied.encode())
    ):
        raise HTTPException(status_code=404)


router = APIRouter(
    prefix="/v1/diagnostics",
    tags=["deployment-validation"],
    dependencies=[Depends(require_validation_access)],
    include_in_schema=False,
)


class RuntimeResponse(BaseModel):
    python_version: str
    environment: Literal["test"] = "test"
    configuration_marker: str | None
    database_configured: bool


@router.get("/runtime", response_model=RuntimeResponse)
async def runtime(request: Request) -> RuntimeResponse:
    settings = cast(Settings, request.app.state.settings)
    return RuntimeResponse(
        python_version=platform.python_version(),
        configuration_marker=settings.validation_marker,
        database_configured=bool(settings.pg_url and settings.pg_secret_key),
    )


class ProbeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    run_id: UUID


class ProbeResponse(BaseModel):
    status: Literal["ok"] = "ok"
    run_id: UUID
    inserted: bool
    query_verified: Literal[True] = True
    created_at: datetime


async def get_service(request: Request) -> AsyncIterator[DeploymentProbeService]:
    settings = cast(Settings, request.app.state.settings)
    async with httpx.AsyncClient(trust_env=False, follow_redirects=False) as client:
        repository = HttpDeploymentProbeRepository(client, settings.pg_url, settings.pg_secret_key)
        yield DeploymentProbeService(repository)


def failure(code: str, message: str) -> JSONResponse:
    return JSONResponse(
        {"code": code, "message": message, "request_id": request_id_context.get()},
        status_code=503,
    )


@router.post("/database", response_model=ProbeResponse)
async def probe_database(
    body: ProbeRequest,
    service: Annotated[DeploymentProbeService, Depends(get_service)],
) -> ProbeResponse | JSONResponse:
    try:
        outcome = await wait_for(service.execute(body.run_id), timeout=PROBE_REQUEST_TIMEOUT)
    except AsyncTimeoutError:
        return failure("PROBE_OUTCOME_UNKNOWN", "Query the same run_id before retrying.")
    except DatabaseNotConfigured:
        return failure(
            "DATABASE_NOT_CONFIGURED", "Configure database access in the test environment."
        )
    except DatabaseWriteOutcomeUnknown:
        return failure("PROBE_OUTCOME_UNKNOWN", "Query the same run_id before retrying.")
    except DatabaseUnavailable:
        return failure("DATA_API_UNAVAILABLE", "Deployment probe request failed.")
    return ProbeResponse(
        run_id=outcome.run_id,
        inserted=outcome.inserted,
        created_at=outcome.record.created_at,
    )
