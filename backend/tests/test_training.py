from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

import pytest
from pydantic import ValidationError

from fitnessbot.domain.catalog import ROWS
from fitnessbot.domain.training import (
    Command,
    Definition,
    Item,
    Library,
    Problem,
    SetRow,
    Workout,
    builtins,
)
from fitnessbot.services.workouts import catalog_command, create, mutate

NOW = datetime(2026, 12, 29, 23, 55, tzinfo=timezone(timedelta(hours=8)))


def cmd(op, **kw):
    return Command(request_id=uuid4(), expected_version=0, op=op, **kw)


def apply(w, op, lib=None, now=NOW, **kw):
    if w.items:
        kw.setdefault("action", w.items[0].id)
    mutate(w, lib or Library(), cmd(op, **kw), now, lambda _: None)


def ready():
    w = Workout(day=NOW.date())
    apply(w, "add", ids=["b004"])
    apply(w, "append", values={"kg": 22.5, "reps": 10})
    apply(w, "append")
    apply(w, "confirm")
    return w


def test_catalog_review_and_snapshots():
    items = builtins()
    assert len(items) == len(ROWS) == 120
    doc = (Path(__file__).parents[2] / "docs/features/F-0004-training/catalog.md").read_text(
        encoding="utf8"
    )
    assert all("| " + " | ".join(row.split()) + " |" in doc for row in ROWS)
    lib = Library()
    definition = Definition(name="旧名", gear="哑铃", muscle="胸大肌", rule="双侧")

    def define(key="", **change):
        return catalog_command(
            lib, cmd("define", definition=definition.model_copy(update=change), action=key)
        )

    key = define()
    with pytest.raises(Problem):
        define("b001")
    with pytest.raises(Problem):
        catalog_command(lib, cmd("archive", action="b001"))
    w = create(cmd("backfill", day=NOW.date() - timedelta(days=2)), None, NOW)
    apply(w, "add", lib, ids=[key, key])
    assert not w.items[0].sets and w.items[0].id != w.items[1].id
    assert not lib.locked
    apply(w, "append", lib, values={"kg": 1.25, "reps": 5})
    assert w.completed()[0].source == "backfill" and not w.completed()[0].at
    assert w.end is w.start is None
    apply(w, "undo", lib, index=0)
    for change in [dict(rule="单侧"), dict(muscle="背阔肌"), dict(gear="其他", rule="总重")]:
        with pytest.raises(Problem):
            define(key, **change)
    assert define(key, name="新名", secondary=["肱二头肌"]) == key
    assert w.items[0].exercise.name == "旧名"
    catalog_command(lib, cmd("archive", action=key))
    assert key not in lib.available() and w.items[0].exercise.id == key


def test_zero_draft_automatic_undo_and_corrections():
    w = Workout()
    apply(w, "add", ids=["b001", "b002"])
    with pytest.raises(Problem):
        apply(w, "complete")
    apply(w, "confirm")
    with pytest.raises(Problem):
        apply(w, "complete")
    assert w.state == "ready"
    apply(w, "append")
    with pytest.raises(Problem):
        apply(w, "complete")
    apply(w, "values", index=0, values={"kg": 20, "reps": 4})
    apply(w, "complete")
    apply(w, "feel", index=0, feeling="适中")
    apply(w, "complete", now=NOW + timedelta(minutes=1))
    row = w.completed()[0]
    assert row.at == NOW and row.feeling == "适中" and w.state == "active"
    apply(w, "values", index=0, values={"kg": 22.5, "reps": 5})
    assert w.items[0].stats(None)["volume"] == 112.5
    for op in ("drop", "remove"):
        with pytest.raises(Problem):
            apply(w, op, index=0)
    apply(w, "undo", index=0)
    assert w.state == "ready" and not row.done and row.kg == 22.5 and row.reps == 5
    assert w.items[0].stats(None)["volume"] is None
    apply(w, "move", position=1)
    assert w.items[1].sets[0] == row


def test_manual_start_cancel_timeout_cross_day_and_review():
    w = ready()
    apply(w, "start")
    apply(w, "cancel")
    apply(w, "start")
    assert not w.expire(NOW + timedelta(minutes=59, seconds=59))
    assert w.expire(NOW + timedelta(hours=1)) and w.state == "ready"
    apply(w, "start")
    last = NOW + timedelta(minutes=10)
    apply(w, "complete", index=0, now=last)
    with pytest.raises(Problem):
        apply(w, "finish", now=last)
    assert not w.expire(last + timedelta(minutes=59))
    assert w.expire(last + timedelta(minutes=60)) and w.review
    assert w.day == NOW.date() and w.end == last
    other = w.model_copy(deep=True)
    apply(other, "dismiss")
    assert not other.review and len(other.completed()) == 1
    with pytest.raises(Problem):
        apply(w, "fill")
    apply(w, "fill", confirmed=True, now=NOW + timedelta(days=1))
    assert not w.review and w.completed()[0].at == last and w.completed()[1].source == "backfill"
    assert w.end == last and w.state == "ended"
    apply(w, "values", index=0, values={"kg": 25, "reps": 10})
    assert w.items[0].stats(None)["volume"] == 950


def test_copy_template_isolation_and_manual_finish():
    w = ready()
    apply(w, "complete", index=0)
    apply(w, "finish", confirmed=True)
    assert w.ended_by == "manual" and len(w.completed()) == 1
    t = create(cmd("template"), w, NOW)
    with pytest.raises(Problem):
        apply(t, "confirm")
    copy = create(cmd("copy", day=NOW.date() + timedelta(days=1)), t, NOW)
    assert t.used == NOW and copy.day > NOW.date()
    assert len(copy.items[0].sets) == 2 and not copy.completed() and not copy.start
    apply(t, "drop", index=0)
    assert len(copy.items[0].sets) == 2 and copy.items[0].sets[0].kg == 22.5
    apply(copy, "edit", day=NOW.date())
    assert w.id != copy.id and copy.day == NOW.date()
    t2 = create(cmd("template", plan=[[{"kg": 17, "reps": 6}]]), w, NOW)
    assert len(t2.items[0].sets) == 1 and t2.items[0].sets[0].kg == 17
    with pytest.raises(Problem):
        create(cmd("backfill", day=NOW.date()), None, NOW)
    with pytest.raises(ValidationError):
        cmd("append", values={"reps": 1.2})


@pytest.mark.parametrize(
    ("rule", "kg", "weight", "expected"),
    [
        ("双侧", 25, None, 500),
        ("单侧", 20, None, 400),
        ("总重", 25, None, 250),
        ("仅次数", None, 75, None),
        ("体重", None, None, None),
        ("加重", 10, None, None),
        ("辅助", 20, 75, 550),
        ("体重", None, 75, 750),
        ("加重", 10, 75, 850),
    ],
)
def test_stats(rule, kg, weight, expected):
    exercise = next(v for v in builtins().values() if v.rule == rule)
    item = Item(exercise=exercise, sets=[SetRow(kg=kg, reps=10, done=True), SetRow(kg=kg, reps=16)])
    assert item.stats(weight) == dict(done=1, total=2, reps=10, volume=expected)


def test_actual_time_and_logical_delete_are_independent_of_copies():
    day = NOW.date() - timedelta(days=1)
    w = create(
        cmd("backfill", day=day, start=NOW - timedelta(days=1), end=NOW - timedelta(hours=23)),
        None,
        NOW,
    )
    apply(w, "add", ids=["b011"])
    apply(w, "append", values={"reps": 8})
    assert w.completed()[0].at is None
    apply(w, "edit", end=NOW - timedelta(hours=22), feeling="轻松")
    assert w.end == NOW - timedelta(hours=22)
    template = create(cmd("template"), w, NOW)
    future = create(cmd("copy", day=NOW.date() + timedelta(days=7)), template, NOW)
    for source in [w, template]:
        with pytest.raises(Problem):
            apply(source, "delete")
        apply(source, "delete", confirmed=True)
        assert source.deleted
    assert not future.deleted and not future.feeling and not future.completed()
    assert future.items[0].sets[0].reps == 8
    with pytest.raises(Problem):
        create(cmd("backfill", day=day, start=NOW, end=NOW - timedelta(minutes=1)), None, NOW)


def test_repeated_completion_keeps_first_time_and_adds_only_missing():
    w = ready()
    apply(w, "complete", index=1)
    later = NOW + timedelta(minutes=7)
    apply(w, "complete", now=later)
    assert [s.at for s in w.completed()] == [later, NOW]
    assert w.expire(later + timedelta(hours=1)) and w.end == later and not w.review
    apply(w, "drop", index=0, confirmed=True)
    assert len(w.completed()) == 1
    apply(w, "remove", confirmed=True)
    assert not w.items


def test_favorites_do_not_mutate_builtin_or_deleted_history():
    lib = Library()
    catalog_command(lib, cmd("favorite", action="b001"))
    assert "b001" in lib.favorites
    catalog_command(lib, cmd("favorite", action="b001"))
    assert not lib.favorites
    definition = Definition(name="杠铃卧推", gear="杠铃", muscle="胸大肌", rule="总重")
    key = catalog_command(lib, cmd("define", definition=definition))
    assert key != "b001" and not lib.custom[key].builtin
    assert lib.available()["b001"].builtin


def test_duplicate_inserts_only_values_after_source():
    w = ready()
    apply(w, "complete", index=0)
    apply(w, "feel", index=0, feeling="轻松")
    last = w.items[0].sets[-1]
    apply(w, "duplicate", index=0)
    original, copy, tail = w.items[0].sets
    assert tail is last and original.done and original.feeling
    assert (copy.kg, copy.reps) == (22.5, 10)
    assert not (copy.done or copy.at or copy.source or copy.feeling)
    with pytest.raises(Problem):
        apply(w, "duplicate", index=3)


def test_manual_creation_and_copy_are_ready_without_confirmation():
    w = create(cmd("create"), None, NOW)
    assert w.state == "ready"
    apply(w, "add", ids=["b001"])
    apply(w, "append", values={"kg": 10, "reps": 2})
    copy = create(cmd("copy"), w, NOW)
    assert copy.state == "ready"
    apply(copy, "complete", index=0)
    assert copy.state == "active" and w.state == "ready"
