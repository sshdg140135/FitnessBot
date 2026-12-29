from datetime import datetime
from uuid import UUID

import httpx
from pydantic import SecretStr

from fitnessbot.domain.deployment_probe import PROBE_MARKER, ProbeRecord
from fitnessbot.domain.errors import (
    ConfigurationError,
    DatabaseNotConfigured,
    DatabaseUnavailable,
    DatabaseWriteOutcomeUnknown,
)
from fitnessbot.infrastructure.makers_pg.repository import DataApiConnection

PROBE_TABLE = "fitnessbot_deployment_probe"


class HttpDeploymentProbeRepository:
    def __init__(self, client: httpx.AsyncClient, url: str | None, key: SecretStr | None) -> None:
        self.client = client
        self.url = url
        self.key = key

    def connection(self) -> DataApiConnection:
        if not self.url or not self.key or not self.key.get_secret_value().startswith("sk_"):
            raise DatabaseNotConfigured("Configure the database URL and private database key.")
        root = self.url.rstrip("/")
        if not root.endswith("/rest/v1"):
            root += "/rest/v1"
        key = self.key.get_secret_value()
        try:
            return DataApiConnection(
                root,
                {"apikey": key, "Authorization": f"Bearer {key}", "Accept": "application/json"},
            )
        except (ConfigurationError, ValueError):
            raise DatabaseNotConfigured("Configure a valid HTTPS Data API URL.") from None

    async def find(self, run_id: UUID) -> ProbeRecord | None:
        connection = self.connection()
        try:
            response = await self.client.get(
                f"{connection.url}/{PROBE_TABLE}",
                headers=connection.headers,
                params={"select": "id,marker,created_at", "id": f"eq.{run_id}", "limit": "2"},
                timeout=5.0,
                follow_redirects=False,
            )
            response.raise_for_status()
            rows = response.json()
            if not isinstance(rows, list) or len(rows) > 1:
                raise DatabaseUnavailable("Data API returned an invalid probe result.")
            if not rows:
                return None
            row = rows[0]
            if not isinstance(row, dict):
                raise DatabaseUnavailable("Data API returned an invalid probe record.")
            return ProbeRecord(
                id=UUID(str(row["id"])),
                marker=str(row["marker"]),
                created_at=datetime.fromisoformat(str(row["created_at"]).replace("Z", "+00:00")),
            )
        except (httpx.RequestError, httpx.HTTPStatusError, ValueError, KeyError, TypeError):
            raise DatabaseUnavailable("Data API probe query failed.") from None

    async def create(self, run_id: UUID) -> bool:
        connection = self.connection()
        try:
            response = await self.client.post(
                f"{connection.url}/{PROBE_TABLE}",
                headers={**connection.headers, "Prefer": "return=representation"},
                json={"id": str(run_id), "marker": PROBE_MARKER},
                timeout=5.0,
                follow_redirects=False,
            )
        except httpx.RequestError:
            raise DatabaseWriteOutcomeUnknown("Data API probe write outcome is unknown.") from None
        if response.status_code == 409:
            return False
        try:
            response.raise_for_status()
        except httpx.HTTPStatusError:
            raise DatabaseUnavailable("Data API probe insert was rejected.") from None
        return True
