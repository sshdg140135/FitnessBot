"""Run only with the local Vite proxy and explicitly approved synthetic test DB."""

import os
import secrets
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import httpx

from fitnessbot.domain.training import Item, Problem, SetRow, Workout, builtins
from fitnessbot.infrastructure.makers_pg.training import PgTraining
from fitnessbot.infrastructure.settings import EnvironmentSettingsSource
from fitnessbot.services.auth import authenticate, digest, password_hash

origin = "http://127.0.0.1:5174"
os.environ.update(FITNESS_ORIGIN=origin, FITNESS_ENV="development", FITNESS_LOG_LEVEL="ERROR")
settings = EnvironmentSettingsSource().load()
assert (
    settings.pg_url
    and settings.pg_url.rstrip("/")
    == "https://makers-bdp5jenm.ap-singapore.pg.edgeone.site/rest/v1"
)
name = "mobile_" + uuid4().hex
password = secrets.token_urlsafe()
with httpx.Client() as client:
    repo = PgTraining(settings, client)
    try:
        repo.request(
            "POST",
            "f4_users",
            {"select": "id"},
            {"username": name, "password_hash": password_hash(password)},
        )
    except Problem:
        if not repo.account(name):
            raise
    user = repo.account(name)
    assert user
    token = digest(authenticate(repo, name, password, 600))
    last = datetime.now(timezone(timedelta(hours=8))) - timedelta(minutes=70)
    sample = Workout(
        day=last.date(),
        name="回顾样本",
        state="active",
        started_by="manual",
        start=last,
        items=[
            Item(
                exercise=builtins()["b011"],
                sets=[SetRow(done=True, reps=8, at=last, source="live"), SetRow(reps=6)],
            )
        ],
    )
    request_id = str(uuid4())
    try:
        repo.commit(
            token, user["id"], 0, request_id, "review", [sample.model_dump(mode="json")], sample.id
        )
    except Problem:
        if not repo.read(token, last.date(), receipt=request_id)["ack"]:
            raise
    server = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "main:app",
            "--port",
            "8014",
            "--no-access-log",
            "--log-level",
            "error",
        ]
    )
    try:
        for _ in range(40):
            time.sleep(0.25)
            assert server.poll() is None
            try:
                if client.get("http://127.0.0.1:8014/health", timeout=1).status_code == 200:
                    break
            except httpx.HTTPError:
                pass
        else:
            raise RuntimeError("API unavailable")
        public = {
            k: v
            for k, v in os.environ.items()
            if k.upper()
            in {
                "PATH",
                "SYSTEMROOT",
                "TEMP",
                "TMP",
                "USERPROFILE",
                "LOCALAPPDATA",
                "PROGRAMFILES",
                "PROGRAMFILES(X86)",
                "APPDATA",
                "COMSPEC",
            }
        }
        subprocess.run(
            ["node", "integration/mobile.mjs"],
            input=name + "\n" + password,
            text=True,
            env=public,
            check=True,
        )
    finally:
        server.terminate()
        server.wait()
