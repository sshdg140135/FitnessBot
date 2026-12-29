from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

PROBE_MARKER = "fitnessbot-cloud-validation"


@dataclass(frozen=True)
class ProbeRecord:
    id: UUID
    marker: str
    created_at: datetime


@dataclass(frozen=True)
class ProbeOutcome:
    run_id: UUID
    inserted: bool
    record: ProbeRecord
