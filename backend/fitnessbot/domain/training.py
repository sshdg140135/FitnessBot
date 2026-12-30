from datetime import date, datetime, timedelta
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .catalog import ROWS


class Problem(Exception):
    def __init__(self, status: int, message: str):
        self.status = status
        self.message = message
        super().__init__(message)


def require(ok: object, message: str = "操作与当前状态不匹配", status: int = 422) -> None:
    if not ok:
        raise Problem(status, message)


def new_id() -> str:
    return str(uuid4())


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


MUSCLES = {r.split()[4]: r.split()[3] for r in ROWS}
GEAR = list(dict.fromkeys(r.split()[6] for r in ROWS))
Rule = Literal["双侧", "单侧", "总重", "仅次数", "体重", "加重", "辅助"]


class Definition(Model):
    name: str = Field(min_length=1, max_length=80)
    alias: str = Field(default="", max_length=250)
    muscle: str
    secondary: list[str] = Field(default_factory=list)
    gear: str
    rule: Rule
    note: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def valid(self) -> "Definition":
        if (
            self.muscle not in MUSCLES
            or self.gear not in GEAR
            or self.muscle in self.secondary
            or not set(self.secondary) <= MUSCLES.keys()
            or (self.rule == "双侧" and self.gear != "哑铃")
        ):
            raise ValueError("分类或计量不匹配")
        return self

    def signature(self) -> tuple[str, str, str]:
        return self.muscle, self.gear, self.rule


class Exercise(Definition):
    id: str
    builtin: bool = False

    @property
    def weighted(self) -> bool:
        return self.rule not in ("仅次数", "体重")


def builtins() -> dict[str, Exercise]:
    result = {}
    for row in ROWS:
        key, name, alias, _, primary, secondary, gear, rule = row.split()
        result[key] = Exercise.model_validate(
            dict(
                id=key,
                name=name,
                alias="" if alias == "-" else alias,
                muscle=primary,
                secondary=[] if secondary == "-" else secondary.split(","),
                gear=gear,
                rule=rule,
                builtin=True,
            )
        )
    return result


class Library(Model):
    id: Literal["library"] = "library"
    kind: Literal["library"] = "library"
    custom: dict[str, Exercise] = {}
    locked: set[str] = set()
    favorites: set[str] = set()
    removed: set[str] = set()
    recent: list[str] = []

    def available(self) -> dict[str, Exercise]:
        return {k: v for k, v in (builtins() | self.custom).items() if k not in self.removed}


class Values(Model):
    kg: float | None = Field(default=None, ge=0, le=1e6, strict=True)
    reps: int | None = Field(default=None, gt=0, le=100000, strict=True)


class SetRow(Values):
    done: bool = False
    at: datetime | None = None
    source: Literal["live", "backfill"] | None = None
    feeling: Literal["", "轻松", "适中", "吃力", "力竭"] = ""


class Item(Model):
    exercise: Exercise
    sets: list[SetRow] = []
    id: str = Field(default_factory=new_id)

    def reset(self) -> "Item":
        return Item(exercise=self.exercise, sets=[SetRow(kg=r.kg, reps=r.reps) for r in self.sets])

    def validate_row(self, row: SetRow) -> None:
        require(
            row.reps and (row.kg is not None) == self.exercise.weighted,
            "请先填写有效的次数和适用的重量",
        )

    def stats(self, weight: float | None) -> dict[str, int | float | None]:
        done = [r for r in self.sets if r.done]
        reps = sum(r.reps or 0 for r in done)
        load = sum((r.kg or 0) * (r.reps or 0) for r in done)
        rule = self.exercise.rule
        volume: float | None = None
        if done:
            if rule in ("双侧", "单侧", "总重"):
                volume = load * (1 if rule == "总重" else 2)
            elif rule != "仅次数" and weight is not None:
                volume = weight * reps + (-load if rule == "辅助" else load)
        return dict(
            done=len(done),
            total=len(self.sets),
            reps=reps,
            volume=None if volume is None else round(volume, 6),
        )


class Workout(Model):
    id: str = Field(default_factory=new_id)
    kind: Literal["workout", "template"] = "workout"
    day: date | None = None
    name: str = ""
    part: str = ""
    note: str = ""
    feeling: str = ""
    state: Literal["draft", "ready", "active", "ended"] = "draft"
    start: datetime | None = None
    end: datetime | None = None
    started_by: Literal["manual", "auto", "backfill"] | None = None
    ended_by: Literal["manual", "timeout", "backfill"] | None = None
    review: bool = False
    deleted: bool = False
    used: datetime | None = None
    items: list[Item] = []

    def completed(self) -> list[SetRow]:
        return [r for i in self.items for r in i.sets if r.done]

    def cancel(self) -> None:
        self.state = "ready"
        self.start = None
        self.started_by = None

    def expire(self, now: datetime) -> bool:
        if self.state != "active" or self.start is None:
            return False
        last = max((r.at for r in self.completed() if r.at), default=None)
        if now - (last or self.start) < timedelta(hours=1):
            return False
        if last is None:
            self.cancel()
        else:
            self.state = "ended"
            self.end = last
            self.ended_by = "timeout"
            self.review = any(not r.done for i in self.items for r in i.sets)
        return True


class Command(Model):
    request_id: UUID
    expected_version: int = Field(ge=0)
    op: Literal[
        "create",
        "copy",
        "template",
        "backfill",
        "edit",
        "delete",
        "confirm",
        "start",
        "cancel",
        "finish",
        "add",
        "move",
        "remove",
        "append",
        "drop",
        "duplicate",
        "values",
        "apply_down",
        "complete",
        "undo",
        "feel",
        "dismiss",
        "fill",
        "define",
        "favorite",
        "archive",
    ]
    target: str = ""
    action: str = ""
    ids: list[str] = Field(default_factory=list, max_length=120)
    definition: Definition | None = None
    day: date | None = None
    name: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=2000)
    part: str | None = Field(default=None, max_length=60)
    feeling: str | None = Field(default=None, max_length=2000)
    start: datetime | None = None
    end: datetime | None = None
    confirmed: bool = False
    index: int | None = Field(default=None, ge=0)
    position: int = Field(default=0, ge=0)
    values: Values | None = None
    field: Literal["kg", "reps"] | None = None
    plan: list[list[Values]] | None = None
