from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: Literal["fitnessbot-api"] = "fitnessbot-api"


class HealthService:
    def check(self) -> HealthResponse:
        """Process liveness only; does not imply database or model readiness."""
        return HealthResponse()
