from datetime import date, datetime
from hashlib import sha256
from uuid import uuid4

from fitnessbot.domain.training import (
    GEAR,
    MUSCLES,
    Command,
    Item,
    Library,
    Problem,
    Workout,
    require,
)
from fitnessbot.repositories.training import Data, TrainingRepository
from fitnessbot.services.workouts import catalog_command, create, mutate


class TrainingService:
    def __init__(self, repo: TrainingRepository, token: str, now: datetime):
        self.repo = repo
        self.token = token
        self.now = now

    def load(
        self,
        day: date,
        target: str = "",
        exercise: str | None = None,
        offset: int = 0,
        receipt: str | None = None,
        pending: list[Data] | None = None,
    ) -> Data:
        snapshot = self.repo.read(self.token, day, target, exercise, offset, receipt)
        changed = []
        for doc in snapshot["docs"]:
            if doc.get("state") == "active":
                workout = Workout.model_validate(doc)
                if workout.expire(self.now):
                    doc.update(workout.model_dump(mode="json"))
                    changed.append(doc)
        if pending is not None:
            pending.extend(changed)
        elif changed:
            result = self.repo.commit(
                self.token,
                snapshot["owner"],
                snapshot["version"],
                str(uuid4()),
                "timeout",
                changed,
                "",
            )
            snapshot["version"] = result["version"]
        return snapshot

    def view(
        self, day: date, target: str, exercise: str | None, offset: int, receipt: str | None
    ) -> Data:
        s = self.load(day, target, exercise, offset, receipt)
        history = []
        if exercise:
            for raw in s["history"][:5]:
                past = Workout.model_validate(raw)
                sets = [
                    r for i in past.items if i.exercise.id == exercise for r in i.sets if r.done
                ]
                if sets:
                    history.append(dict(id=past.id, day=past.day, name=past.name, sets=sets))
            return dict(history=history, more=len(s["history"]) > 5)
        lib = Library()
        workouts = []
        for doc in s["docs"]:
            if doc["kind"] == "library":
                lib = Library.model_validate(doc)
            else:
                workouts.append(doc)
        self.add_stats(s, workouts)
        return dict(
            version=s["version"],
            workouts=workouts,
            today=self.now.date(),
            now=self.now,
            exercises=list(lib.available().values()),
            gear=GEAR,
            muscles=MUSCLES,
            favorites=lib.favorites,
            locked=lib.locked,
            recent=lib.recent,
            ack=s["ack"]["result"] if s["ack"] else None,
        )

    def execute(self, c: Command) -> Data:
        rid = str(c.request_id)
        fingerprint = sha256(c.model_dump_json(exclude_unset=True).encode()).hexdigest()
        # Independent creation can persist unrelated expirations in the same CAS.
        changes: list[Data] = []
        creating = c.op in ("create", "template", "copy", "backfill")
        s = self.load(
            c.day or self.now.date(), c.target, receipt=rid, pending=changes if creating else None
        )
        if s["ack"]:
            require(s["ack"]["hash"] == fingerprint, "请求标识已用于其他操作", 409)
            return dict(s["ack"]["result"])
        require(s["version"] == c.expected_version, "数据已更新，请核对最新记录", 409)
        docs = {v["id"]: v for v in s["docs"]}
        lib = Library.model_validate(docs.get("library", {}))
        before = lib.model_copy(deep=True)
        raw = docs.get(c.target)
        w = Workout.model_validate(raw) if raw and raw["kind"] != "library" else None
        if c.op in ("define", "favorite", "archive"):
            key = catalog_command(lib, c)
        else:
            if creating:
                source = w
                w = create(c, source, self.now)
                if source and source.used == self.now:
                    changes.append(source.model_dump(mode="json"))
            else:
                if not w:
                    raise Problem(404, "训练不存在")
                keys = set(c.ids) & lib.locked if c.op == "add" else set()
                prior = self.repo.previous(s["owner"], "", keys) if keys else {}

                def recent(key: str) -> Item | None:
                    if key not in prior:
                        return None
                    past = Workout.model_validate(prior[key])
                    return next(
                        (
                            i
                            for i in reversed(past.items)
                            if i.exercise.id == key and any(r.done for r in i.sets)
                        ),
                        None,
                    )

                mutate(w, lib, c, self.now, recent)
            key = w.id
            changes.append(w.model_dump(mode="json"))
        if lib != before:
            changes.append(lib.model_dump(mode="json"))
        result = self.repo.commit(
            self.token, s["owner"], s["version"], rid, fingerprint, changes, key
        )
        if w and c.op in {
            "append",
            "duplicate",
            "drop",
            "values",
            "apply_down",
            "complete",
            "undo",
            "feel",
            "move",
            "remove",
            "start",
            "cancel",
        }:
            doc = w.model_dump(mode="json")
            self.add_stats(s, [doc])
            return dict(
                result,
                update=dict(
                    workout=doc,
                    locked=lib.locked,
                    recent=lib.recent,
                    today=self.now.date(),
                    now=self.now,
                ),
            )
        return result

    def add_stats(self, s: Data, docs: list[Data]) -> None:
        weight_days: set[date] = set()
        parsed = []
        for doc in docs:
            if doc["kind"] == "library":
                continue
            w = Workout.model_validate(doc)
            if (
                w.day
                and w.day not in weight_days
                and any(
                    i.exercise.rule in ("体重", "加重", "辅助") and any(r.done for r in i.sets)
                    for i in w.items
                )
            ):
                weight_days.add(w.day)
            parsed.append((w, doc))
        weights = self.repo.weights(s["owner"], weight_days) if weight_days else {}
        for w, doc in parsed:
            for item, raw in zip(w.items, doc["items"], strict=True):
                raw["stats"] = item.stats(weights.get(w.day) if w.day else None)
