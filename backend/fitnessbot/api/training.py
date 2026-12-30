import re
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from typing import Annotated
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from fitnessbot.domain.training import Command, Problem, require
from fitnessbot.infrastructure.makers_pg.training import PgTraining
from fitnessbot.infrastructure.settings import Settings
from fitnessbot.repositories.training import Data, TrainingRepository
from fitnessbot.services.auth import authenticate, digest
from fitnessbot.services.training import TrainingService

router = APIRouter(prefix="/v1")
COOKIE = "fitness_session"


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(min_length=1, max_length=80)
    password: SecretStr = Field(min_length=1, max_length=256)


@lru_cache(maxsize=1)
def transport() -> httpx.Client:
    # Reuse TLS connections across warm requests. Credentials are per request.
    return httpx.Client(limits=httpx.Limits(max_connections=12, max_keepalive_connections=6))


def repository(request: Request) -> TrainingRepository:
    settings: Settings = request.app.state.settings
    if request.method != "GET":
        expected = settings.origin
        if expected == "makers-preview":
            host = request.headers.get("host", "")
            pattern = r"fitnessbot-overseas-dp[a-z0-9]{10}\.edgeone\.dev"
            require(settings.environment == "test", "预览配置不可用", 403)
            if not re.fullmatch(pattern, host):
                # Makers can replace Host at the function boundary. Require browser
                # same-origin metadata in addition to the exact project URL shape.
                require(
                    request.headers.getlist("sec-fetch-site") == ["same-origin"],
                    "缺少同源请求标记",
                    403,
                )
                host = request.headers.get("origin", "").removeprefix("https://")
                require(re.fullmatch(pattern, host), "预览来源未获允许", 403)
            expected = "https://" + host
        require(
            expected and request.headers.getlist("origin") == [expected],
            "来源未获允许",
            403,
        )
    return PgTraining(settings, transport())


Repo = Annotated[TrainingRepository, Depends(repository)]


def session(request: Request) -> str:
    token = request.cookies.get(COOKIE)
    if not token:
        raise Problem(401, "请登录")
    return digest(token)


def service(
    request: Request, token: Annotated[str, Depends(session)], repo: Repo
) -> TrainingService:
    settings: Settings = request.app.state.settings
    return TrainingService(repo, token, datetime.now(timezone(timedelta(minutes=settings.offset))))


Service = Annotated[TrainingService, Depends(service)]


@router.post("/login")
def login(body: Login, request: Request, response: Response, repo: Repo) -> Data:
    settings: Settings = request.app.state.settings
    token = authenticate(repo, body.username, body.password.get_secret_value(), settings.lifetime)
    local = (
        settings.origin
        in ("http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://localhost:5173")
        and settings.environment == "development"
    )
    response.set_cookie(
        COOKIE,
        token,
        max_age=settings.lifetime,
        httponly=True,
        secure=not local,
        samesite="strict",
        path="/",
    )
    return {"ok": True}


@router.post("/logout")
def logout(request: Request, response: Response, repo: Repo) -> Data:
    if request.cookies.get(COOKIE):
        repo.logout(session(request))
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.get("/training")
def view(
    s: Service,
    day: date | None = None,
    target: str = "",
    exercise: str | None = None,
    offset: Annotated[int, Query(ge=0)] = 0,
    receipt: UUID | None = None,
) -> Data:
    return s.view(day or s.now.date(), target, exercise, offset, str(receipt) if receipt else None)


@router.post("/training")
def execute(c: Command, s: Service) -> Data:
    return s.execute(c)
