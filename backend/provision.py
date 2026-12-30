"""Interactive, insert-only account initialization for an explicitly approved target."""

from getpass import getpass
from urllib.parse import urlsplit

import httpx

from fitnessbot.domain.training import Problem
from fitnessbot.infrastructure.makers_pg.training import PgTraining
from fitnessbot.infrastructure.settings import EnvironmentSettingsSource
from fitnessbot.services.auth import password_hash


def main() -> None:
    settings = EnvironmentSettingsSource().load()
    host = urlsplit(settings.pg_url or "").hostname
    if not host or input("输入已核准数据库的主机名以核对目标：").strip() != host:
        raise SystemExit("目标不匹配")
    name = input("新账号：").strip()
    if not name or len(name) > 80:
        raise SystemExit("账号长度须为 1–80")
    password = getpass("新密码：")
    if not password or len(password) > 256 or password != getpass("确认密码："):
        raise SystemExit("密码无效或两次输入不一致")
    with httpx.Client() as client:
        repo = PgTraining(settings, client)
        if repo.account(name):
            raise SystemExit("账号已存在，未覆盖")
        try:
            result = repo.request(
                "POST",
                "f4_users",
                {"select": "id"},
                {"username": name, "password_hash": password_hash(password)},
            )
        except Problem:
            raise SystemExit("未确认写入结果，请先核对账号是否已创建") from None
        if not result or not result[0].get("id"):
            raise SystemExit("返回数据异常，请先核对写入结果")
        print("账号已创建")


if __name__ == "__main__":
    main()
