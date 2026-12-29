from uuid import UUID

from fitnessbot.domain.deployment_probe import PROBE_MARKER, ProbeOutcome, ProbeRecord
from fitnessbot.domain.errors import DatabaseUnavailable, DatabaseWriteOutcomeUnknown
from fitnessbot.repositories.deployment_probe import DeploymentProbeRepository


class DeploymentProbeService:
    def __init__(self, repository: DeploymentProbeRepository) -> None:
        self.repository = repository

    @staticmethod
    def validate(record: ProbeRecord, run_id: UUID) -> None:
        if record.id != run_id or record.marker != PROBE_MARKER:
            raise DatabaseUnavailable("Deployment probe record did not match.")

    async def execute(self, run_id: UUID) -> ProbeOutcome:
        record = await self.repository.find(run_id)
        if record is not None:
            self.validate(record, run_id)
            return ProbeOutcome(run_id, False, record)
        inserted = await self.repository.create(run_id)
        try:
            record = await self.repository.find(run_id)
            if record is None:
                raise DatabaseUnavailable("Deployment probe record was not returned.")
            self.validate(record, run_id)
        except DatabaseUnavailable:
            raise DatabaseWriteOutcomeUnknown("Query the same run_id before retrying.") from None
        return ProbeOutcome(run_id, inserted, record)
