from typing import Protocol
from uuid import UUID

from fitnessbot.domain.deployment_probe import ProbeRecord


class DeploymentProbeRepository(Protocol):
    """Only the dedicated engineering test table; no business CRUD or arbitrary SQL."""

    async def find(self, run_id: UUID) -> ProbeRecord | None: ...

    async def create(self, run_id: UUID) -> bool: ...
