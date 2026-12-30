from datetime import date, timedelta
from typing import Any

import httpx

from fitnessbot.domain.training import Problem
from fitnessbot.infrastructure.makers_pg.repository import DataApiConnection
from fitnessbot.infrastructure.settings import Settings
from fitnessbot.repositories.training import Data


class PgTraining:
    def __init__(self, settings: Settings, client: httpx.Client):
        if not settings.pg_url or not settings.pg_secret_key:
            raise Problem(503, "训练数据库未配置")
        key = settings.pg_secret_key.get_secret_value()
        url = settings.pg_url.rstrip("/")
        self.conn = DataApiConnection(
            url if url.endswith("/rest/v1") else url + "/rest/v1",
            {"apikey": key, "Authorization": "Bearer " + key, "Prefer": "return=representation"},
        )
        self.client = client

    def request(
        self, method: str, path: str, params: Data | None = None, body: Data | None = None
    ) -> Any:
        try:
            response = self.client.request(
                method,
                self.conn.url + "/" + path,
                params=params,
                json=body,
                headers=self.conn.headers,
                timeout=6,
                follow_redirects=False,
            )
            response.raise_for_status()
            return response.json() if response.content else None
        except (httpx.HTTPError, ValueError):
            raise Problem(503, "数据库暂不可用，请核对提交结果") from None

    def rpc(self, fn: str, **params: Any) -> Any:
        try:
            return self.request("POST", "rpc/f4_" + fn, body=params)
        except Problem as exc:
            if fn != "read" or not isinstance(exc.__context__, httpx.TransportError):
                raise
            return self.request("POST", "rpc/f4_read", body=params)

    def account(self, username: str) -> Data | None:
        rows = self.request(
            "GET",
            "f4_users",
            {
                "username": "eq." + username,
                "enabled": "eq.true",
                "select": "id,password_hash",
                "limit": 1,
            },
        )
        return dict(rows[0]) if rows else None

    def login(self, uid: str, verified: bool, digest: str, lifetime: int) -> int:
        return int(
            self.rpc("login", uid=uid, verified=verified, token_hash=digest, lifetime=lifetime)
        )

    def logout(self, digest: str) -> None:
        self.request(
            "PATCH",
            "f4_sessions",
            {"digest": "eq." + digest, "select": "revoked"},
            {"revoked": True},
        )

    def read(
        self,
        digest: str,
        day: date,
        target: str = "",
        exercise: str | None = None,
        offset: int = 0,
        receipt: str | None = None,
    ) -> Data:
        if day.year == 9999 and day.month == 12:
            raise Problem(422, "日期超出范围")
        first = day.replace(day=1)
        until = (first + timedelta(days=32)).replace(day=1)
        result = self.rpc(
            "read",
            token_hash=digest,
            first_day=str(first),
            until_day=str(until),
            target=target,
            exercise=exercise,
            page_offset=offset,
            receipt=receipt,
        )
        if not result:
            raise Problem(401, "请重新登录")
        return dict(result)

    def commit(
        self,
        digest: str,
        actor: str,
        version: int,
        rid: str,
        fingerprint: str,
        changes: list[Data],
        target: str,
    ) -> Data:
        result = self.rpc(
            "commit",
            token_hash=digest,
            actor=actor,
            expected=version,
            rid=rid,
            payload_hash=fingerprint,
            changes=changes,
            object_id=target,
        )
        if not result:
            raise Problem(503, "请核对提交结果")
        if "error" in result:
            raise Problem(result["error"], "会话或版本已变化，请刷新核对")
        return dict(result)

    def weights(self, actor: str, days: set[date]) -> dict[date, float]:
        values = self.rpc("weights", actor=actor, days=[str(day) for day in days])
        return {date.fromisoformat(d): float(kg) for d, kg in values.items()}

    def previous(self, actor: str, target: str, keys: set[str]) -> Data:
        return dict(self.rpc("previous", actor=actor, target=target, exercises=list(keys)))
