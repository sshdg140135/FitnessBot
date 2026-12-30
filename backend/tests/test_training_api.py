from copy import deepcopy
from datetime import datetime, timezone
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from fitnessbot.api.training import repository
from fitnessbot.domain.training import Command, Problem
from fitnessbot.infrastructure.makers_pg.training import PgTraining
from fitnessbot.infrastructure.settings import Settings
from fitnessbot.services.auth import digest, password_hash
from fitnessbot.services.training import TrainingService

ORIGIN = "https://example.test"


class Store:
    def __init__(self):
        self.docs = {}
        self.version = 0
        self.receipts = {}
        self.token = None
        self.pw = password_hash("synthetic")

    def account(self, username):
        return {"id": "me", "password_hash": self.pw}

    def login(self, uid, verified, token, lifetime):
        if not verified:
            return 401
        self.token = token
        return 200

    def logout(self, token):
        assert token == self.token
        self.token = None

    def read(self, token, day, target="", exercise=None, offset=0, receipt=None):
        if token != self.token:
            raise Problem(401, "expired")
        docs = deepcopy(list(self.docs.values()))
        return dict(
            version=self.version, owner="me", docs=docs, history=[], ack=self.receipts.get(receipt)
        )

    def commit(self, token, actor, version, rid, fingerprint, changes, target):
        assert token == self.token and actor == "me" and version == self.version
        self.docs.update({v["id"]: v for v in changes})
        self.version += 1
        result = {"id": target, "version": self.version}
        self.receipts[rid] = {"hash": fingerprint, "result": result}
        return result


def test_api_login_origin_conflicts_and_revocation(app):
    app.state.settings = Settings(origin=ORIGIN)
    store = Store()
    app.state.settings = app.state.settings.model_copy(
        update={"pg_url": "https://db.example", "pg_secret_key": SecretStr("synthetic")}
    )
    with TestClient(app, base_url=ORIGIN) as client:
        assert client.get("/v1/training").status_code == 401
        credentials = {"username": "user", "password": "synthetic"}
        assert client.post("/v1/login", json=credentials).status_code == 403
        bad = client.post(
            "/v1/login", headers={"origin": ORIGIN}, json={"password": "secret-invalid"}
        )
        assert bad.status_code == 422 and "secret-invalid" not in bad.text
        app.dependency_overrides[repository] = lambda: store
        client.headers.update({"origin": ORIGIN})
        assert (
            client.post("/v1/login", json={**credentials, "password": "wrong"}).status_code == 401
        )
        login = client.post("/v1/login", json=credentials)
        assert login.status_code == 200
        cookie = login.headers["set-cookie"].lower()
        assert all(v in cookie for v in ("secure", "httponly", "samesite=strict", "max-age="))
        assert digest(client.cookies["fitness_session"]) == store.token
        command = dict(op="create", expected_version=0, request_id=str(uuid4()))

        def post(**values):
            return client.post("/v1/training", json={**command, **values})

        assert post(owner="fake").status_code == 422
        result = post().json()
        assert result["version"] == 1 and post().json() == result
        assert post(name="changed").status_code == 409
        assert post(request_id=str(uuid4())).status_code == 409
        assert (
            post(
                op="edit", target="foreign", expected_version=1, request_id=str(uuid4())
            ).status_code
            == 404
        )
        page = client.get("/v1/training", params={"receipt": command["request_id"]}).json()
        assert page["ack"] == result and page["workouts"][0]["id"] == result["id"]
        token = store.token
        store.token = None
        assert client.get("/v1/training").status_code == 401
        store.token = token
        assert client.post("/v1/logout").status_code == 200 and store.token is None
        assert post().status_code == 401


@pytest.mark.parametrize("ended", [False, True])
def test_apply_down_corrects_completed_groups_and_preserves_metadata(app, ended):
    app.state.settings = Settings(origin=ORIGIN)
    store = Store()
    app.dependency_overrides[repository] = lambda: store
    with TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN}) as client:
        assert (
            client.post("/v1/login", json={"username": "user", "password": "synthetic"}).status_code
            == 200
        )

        def post(op, **fields):
            return client.post(
                "/v1/training",
                json={
                    "op": op,
                    "expected_version": store.version,
                    "request_id": str(uuid4()),
                    **fields,
                },
            )

        target = post("create").json()["id"]
        add = post("add", target=target, ids=["b004"]).json()
        action = client.get("/v1/training", params={"target": target}).json()["workouts"][0][
            "items"
        ][0]["id"]
        assert add["id"] == target
        for kg, reps in [(55, 8), (40, 10), (45, 12), (50, 14)]:
            assert (
                post(
                    "append", target=target, action=action, values={"kg": kg, "reps": reps}
                ).status_code
                == 200
            )
        for index in (0, 1):
            assert post("complete", target=target, action=action, index=index).status_code == 200
        felt = post("feel", target=target, action=action, index=1, feeling="吃力")
        assert felt.status_code == 200
        recorded = felt.json()["update"]["workout"]["items"][0]["sets"][1]
        if ended:
            assert post("finish", target=target, confirmed=True).status_code == 200

        before = store.version
        request = dict(target=target, action=action, index=0)
        assert post("apply_down", **request).status_code == 422
        assert store.version == before
        weight = post("apply_down", field="kg", **request)
        assert weight.status_code == 200
        assert weight.json()["version"] == before + 1
        changed = weight.json()["update"]["workout"]["items"][0]
        rows = changed["sets"]
        assert [(r["kg"], r["reps"], r["done"]) for r in rows] == [
            (55, 8, True),
            (55, 10, True),
            (55, 12, False),
            (55, 14, False),
        ]
        assert changed["stats"]["volume"] == 1980
        reps = post("apply_down", field="reps", **request)
        assert reps.status_code == 200
        changed = reps.json()["update"]["workout"]["items"][0]
        rows = changed["sets"]
        assert [r["reps"] for r in rows] == [8, 8, 8, 8]
        assert changed["stats"]["volume"] == 1760
        for key in ("done", "at", "source", "feeling"):
            assert rows[1][key] == recorded[key]
        assert post("apply_down", **(request | {"index": 3}), field="kg").status_code == 422
        assert store.version == before + 2


def test_transport_read_retry_and_unknown_write():
    calls = []

    def handler(request):
        calls.append(request.url.path)
        assert request.headers["apikey"] == "synthetic"
        raise httpx.ReadTimeout("do not expose")

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        repo = PgTraining(
            Settings(pg_url="https://db.example", pg_secret_key=SecretStr("synthetic")), client
        )
        with pytest.raises(Problem):
            repo.read("hash", datetime.now().date())
        with pytest.raises(Problem):
            repo.commit("hash", "owner", 0, "id", "fingerprint", [], "target")
        assert calls == ["/rest/v1/rpc/f4_read"] * 2 + ["/rest/v1/rpc/f4_commit"]


def test_creation_checks_stale_workouts():
    store = Store()
    store.token = "valid"
    svc = TrainingService(store, "valid", datetime(2026, 12, 30, tzinfo=timezone.utc))

    def send(op, **kw):
        return svc.execute(
            Command(request_id=uuid4(), expected_version=store.version, op=op, **kw)
        )["id"]

    target = send("create")
    send("confirm", target=target)
    send("start", target=target)
    svc.now = svc.now.replace(hour=1)
    previous = store.version
    send("create")
    assert store.docs[target]["state"] == "ready" and store.version == previous + 1
    with pytest.raises(Problem) as caught:
        svc.execute(Command(request_id=uuid4(), expected_version=previous, op="create"))
    assert caught.value.status == 409 and len(store.docs) == 2


@pytest.mark.parametrize(
    ("environment", "host", "origin", "status"),
    [
        (
            "test",
            "fitnessbot-overseas-dp1234567890.edgeone.dev",
            "https://fitnessbot-overseas-dp1234567890.edgeone.dev",
            422,
        ),
        (
            "test",
            "fitnessbot-overseas-dp1234567890.edgeone.dev",
            "https://fitnessbot-overseas-dp1234567891.edgeone.dev",
            403,
        ),
        ("test", "other.edgeone.dev", "https://other.edgeone.dev", 403),
        (
            "production",
            "fitnessbot-overseas-dp1234567890.edgeone.dev",
            "https://fitnessbot-overseas-dp1234567890.edgeone.dev",
            403,
        ),
    ],
)
def test_preview_origin(app, environment, host, origin, status):
    app.state.settings = Settings(
        environment=environment,
        origin="makers-preview",
        pg_url="https://db.example",
        pg_secret_key=SecretStr("synthetic"),
    )
    with TestClient(app, base_url="https://" + host) as client:
        assert client.post("/v1/login", headers={"origin": origin}, json={}).status_code == status


def test_preview_proxy_requires_browser_same_origin_and_project(app):
    app.state.settings = Settings(
        environment="test",
        origin="makers-preview",
        pg_url="https://db.example",
        pg_secret_key=SecretStr("synthetic"),
    )
    with TestClient(app, base_url="https://internal") as client:
        headers = {"origin": "https://fitnessbot-overseas-dp1234567890.edgeone.dev"}
        for mode in ["same-site", "cross-site", "none"]:
            headers["sec-fetch-site"] = mode
            assert client.post("/v1/login", headers=headers, json={}).status_code == 403
        headers["sec-fetch-site"] = "same-origin"
        assert client.post("/v1/login", headers=headers, json={}).status_code == 422
        headers["origin"] = "https://other.edgeone.dev"
        assert client.post("/v1/login", headers=headers, json={}).status_code == 403
