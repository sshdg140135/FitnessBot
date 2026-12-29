from typing import Protocol


class PostgresRepository(Protocol):
    async def verify_access(self) -> None:
        """Verify an explicitly configured HTTP schema request, or raise a domain error.

        No business CRUD is defined before the corresponding Feature is approved.
        A successful request is not evidence of row isolation or transaction correctness.
        """
        ...
