"""Explicit non-production checks. Credentials and synthetic passwords stay in memory."""

import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4

import httpx

from fitnessbot.domain.training import Command, Problem
from fitnessbot.infrastructure.makers_pg.training import PgTraining
from fitnessbot.infrastructure.settings import Settings
from fitnessbot.services.auth import authenticate, digest, password_hash
from fitnessbot.services.training import TrainingService


def check(repo):
    def account():
        name = "test_" + uuid4().hex
        pw = secrets.token_urlsafe()
        actor = repo.request(
            "POST",
            "f4_users",
            {"select": "id"},
            {"username": name, "password_hash": password_hash(pw)},
        )[0]["id"]
        token = digest(authenticate(repo, name, pw, 600))
        assert repo.rpc("actor", token_hash=token) == actor
        return actor, token

    a, t = account()
    b, u = account()
    print("login x2 OK")

    def read(token=t, receipt=None):
        return repo.read(token, date.today(), receipt=receipt)

    def write(version, rid, changes, owner=a, hash_value="a"):
        try:
            return repo.commit(t, owner, version, rid, hash_value, changes, "test")
        except Problem as e:
            return e.status

    assert read()["version"] == 0
    assert write(0, str(uuid4()), [], b) == 401
    key = str(uuid4())
    doc = dict(kind="template", id=str(uuid4()))
    assert write(0, key, [doc, {"kind": "invalid", "id": "failure"}]) == 503
    state = read(receipt=key)
    assert state["version"] == 0 and state["docs"] == [] and not state["ack"]
    print("rollback and wrong owner OK")
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: write(0, key, [doc]), range(2)))
    assert results == [{"version": 1, "id": "test"}] * 2
    conflict = write(1, key, [], hash_value="other")
    print("conflict", conflict if isinstance(conflict, int) else "unexpected")
    assert conflict == 409
    assert read()["docs"] == [doc] and read(u)["docs"] == []
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: write(1, str(uuid4()), []), range(2)))
    assert results.count(409) == 1 and read()["version"] == 2
    print("concurrency/replay/isolation OK")
    svc = TrainingService(repo, u, datetime.now(timezone.utc))
    version = 0

    def cmd(op, **fields):
        nonlocal version
        command = Command(request_id=uuid4(), expected_version=version, op=op, **fields)
        try:
            r = svc.execute(command)
        except Problem as error:
            if error.status != 503:
                raise
            r = svc.execute(command)
        version = r["version"]
        return r["id"]

    target = cmd("create")
    cmd("add", target=target, ids=["b001"])
    action = read(u)["docs"][0]["items"][0]["id"]
    cmd("append", target=target, action=action, values={"kg": 25, "reps": 10})
    assert read(u)["docs"][0]["state"] == "ready"
    cmd("complete", target=target, action=action)
    assert repo.read(u, date.today(), exercise="b001")["history"][0]["id"] == target
    assert (
        svc.view(date.today(), target, None, 0, None)["workouts"][0]["items"][0]["stats"]["volume"]
        == 250
    )
    print("training write/read/history OK")
    other = cmd("create")
    cmd("add", target=other, ids=["b001", "b001"])
    added = next(w for w in read(u)["docs"] if w["id"] == other)
    assert len(added["items"]) == 2
    assert all(i["sets"][0]["kg"] == 25 and not i["sets"][0]["done"] for i in added["items"])
    day = date.today()
    yesterday = day - timedelta(days=1)
    future = day + timedelta(days=1)
    changes = [
        dict(kind="weight", day=str(d), id=str(uuid4()), kg=kg)
        for d, kg in [(yesterday, 75), (future, 80)]
    ]
    repo.commit(u, b, version, str(uuid4()), "body-fixture", changes, "weight")
    assert repo.weights(b, {yesterday, day, future}) == {yesterday: 75, day: 75, future: 80}
    assert repo.weights(a, {day}) == {}
    print("batch history + as-of weights OK")
    expired = digest(secrets.token_urlsafe())
    assert repo.login(a, True, expired, 0) == 200
    try:
        read(expired)
    except Problem as e:
        assert e.status == 401
    else:
        raise AssertionError("expired login allowed")
    for _ in range(5):
        assert repo.login(a, False, digest(secrets.token_urlsafe()), 600) == 401
    assert repo.login(a, True, digest(secrets.token_urlsafe()), 600) == 429
    print("expiry and throttle OK")
    repo.logout(t)
    try:
        read()
    except Problem as e:
        assert e.status == 401
    else:
        raise AssertionError("logout")
    print("logout OK")


if __name__ == "__main__":
    assert (
        os.environ["FITNESS_PG_URL"].rstrip("/")
        == "https://makers-bdp5jenm.ap-singapore.pg.edgeone.site/rest/v1"
    )

    class CheckedPg(PgTraining):
        def request(self, *args, **kwargs):
            try:
                return super().request(*args, **kwargs)
            except Problem as e:
                print("transport", type(e.__context__).__name__)
                raise

    with httpx.Client(
        timeout=20,
        event_hooks={"response": [lambda r: print("HTTP", r.status_code) if r.is_error else None]},
    ) as client:
        repo = CheckedPg(
            Settings(
                pg_url=os.environ["FITNESS_PG_URL"],
                pg_secret_key=os.environ["FITNESS_PG_SECRET_KEY"],
            ),
            client,
        )
        public = os.environ["TEST_PUBLIC"]
        headers = {"apikey": public, "Authorization": "Bearer " + public}
        for table in ["f4_users", "f4_sessions", "f4_records", "f4_receipts"]:
            assert client.get(
                repo.conn.url + "/" + table,
                headers=headers,
                params={"select": "id" if table == "f4_users" else "owner", "limit": 1},
            ).status_code in (401, 403)
        print("anonymous denied OK")
        check(repo)
