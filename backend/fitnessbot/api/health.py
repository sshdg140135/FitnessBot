from typing import Annotated

from fastapi import APIRouter, Depends

from fitnessbot.services.health import HealthResponse, HealthService

router = APIRouter(tags=["system"])


def get_health_service() -> HealthService:
    return HealthService()


@router.get("/health", response_model=HealthResponse)
async def health(service: Annotated[HealthService, Depends(get_health_service)]) -> HealthResponse:
    return service.check()
