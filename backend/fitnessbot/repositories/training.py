from datetime import date
from typing import Any, Protocol

Data = dict[str, Any]


class TrainingRepository(Protocol):
    def account(self, username: str) -> Data | None: ...
    def login(self, uid: str, verified: bool, digest: str, lifetime: int) -> int: ...
    def logout(self, digest: str) -> None: ...
    def read(
        self,
        digest: str,
        day: date,
        target: str = "",
        exercise: str | None = None,
        offset: int = 0,
        receipt: str | None = None,
    ) -> Data: ...
    def commit(
        self,
        digest: str,
        actor: str,
        version: int,
        rid: str,
        fingerprint: str,
        changes: list[Data],
        target: str,
    ) -> Data: ...
    def weights(self, actor: str, days: set[date]) -> dict[date, float]: ...
    def previous(self, actor: str, target: str, keys: set[str]) -> Data: ...
