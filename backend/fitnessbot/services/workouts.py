from collections.abc import Callable
from datetime import datetime

from fitnessbot.domain.training import (
    MUSCLES,
    Command,
    Exercise,
    Item,
    Library,
    Problem,
    SetRow,
    Workout,
    new_id,
    require,
)


def catalog_command(lib: Library, c: Command) -> str:
    current = lib.available().get(c.action)
    if c.op == "define" and c.definition:
        if c.action:
            require(current and not current.builtin, "内置或已删除动作不可编辑", 409)
            if current and current.id in lib.locked:
                require(
                    current.signature() == c.definition.signature(),
                    "已有实绩，请复制为新动作后修改",
                    409,
                )
        key = c.action or new_id()
        lib.custom[key] = Exercise(id=key, **c.definition.model_dump())
        return key
    if current is None:
        raise Problem(404, "动作不存在")
    if c.op == "favorite":
        lib.favorites.symmetric_difference_update({current.id})
    elif c.op == "archive":
        require(not current.builtin, "内置动作不能删除", 409)
        lib.removed.add(current.id)
        lib.favorites.discard(current.id)
    else:
        raise Problem(422, "缺少动作定义")
    return current.id


def create(c: Command, source: Workout | None, now: datetime) -> Workout:
    template = c.op == "template"
    if c.target and source is None:
        raise Problem(404, "来源不存在")
    if c.op == "copy":
        require(source, "请选择来源")
    w = Workout(
        kind="template" if template else "workout",
        state="draft" if template else "ready",
        day=None if template else c.day or now.date(),
        name=c.name or "",
        part=c.part or "",
        note=c.note or "",
    )
    if source:
        w.name = c.name or source.name
        w.part = c.part or source.part
        w.items = [i.reset() for i in source.items]
        if c.plan is not None:
            require(template and len(c.plan) == len(w.items), "模板动作数量不一致")
            for item, rows in zip(w.items, c.plan, strict=True):
                require(
                    item.exercise.weighted or all(row.kg is None for row in rows),
                    "自重动作只填次数",
                )
                item.sets = [SetRow(**row.model_dump()) for row in rows]
        if source.kind == "template" and not template:
            source.used = now
    if c.op == "backfill":
        require(w.day and w.day < now.date(), "补录请选择过去日期")
        w.started_by = w.ended_by = "backfill"
        w.state = "ended"
        w.start = c.start
        w.end = c.end
        validate_time(w, now)
    return w


def validate_time(w: Workout, now: datetime) -> None:
    for t in [w.start, w.end]:
        if t:
            require(t.tzinfo and t <= now, "时间须带时区且不能晚于现在")
    if w.start:
        require(w.start.astimezone(now.tzinfo).date() == w.day, "起始日期与归档日期不符")
    if w.end and w.start:
        require(w.end >= w.start, "结束不得早于开始")
    if w.end and w.day:
        require(w.end.astimezone(now.tzinfo).date() >= w.day, "结束不得早于归档日期")


def edit(w: Workout, c: Command, now: datetime) -> None:
    if c.name is not None:
        w.name = c.name
    if c.part is not None:
        w.part = c.part
    if c.note is not None:
        w.note = c.note
    if c.feeling is not None:
        require(w.state == "ended")
        w.feeling = c.feeling
    if c.day and w.day:
        delta = c.day - w.day
        w.day = c.day
        if w.start:
            w.start += delta
        if w.end:
            w.end += delta
        for r in w.completed():
            if r.at:
                r.at += delta
    if "end" in c.model_fields_set:
        require(w.state == "ended")
        w.end = c.end
    if "start" in c.model_fields_set:
        require(w.started_by == "backfill")
        w.start = c.start
    validate_time(w, now)


def transition(w: Workout, c: Command, now: datetime) -> None:
    require(w.kind == "workout")
    if c.op == "confirm":
        require(w.state in ("draft", "ready"))
        w.state = "ready"
    elif c.op == "start":
        require(w.state == "ready")
        w.start = now
        w.day = now.date()
        w.started_by = "manual"
        w.state = "active"
    elif c.op == "cancel":
        require(w.state == "active" and not w.completed() and w.started_by == "manual")
        w.cancel()
    elif c.op == "finish":
        require(w.state == "active")
        require(
            c.confirmed or all(r.done for i in w.items for r in i.sets),
            "还有未完成组，请确认提前结束",
            409,
        )
        w.state = "ended"
        w.end = now
        w.ended_by = "manual"
    elif c.op == "dismiss":
        require(w.review)
        w.review = False


def complete(w: Workout, lib: Library, item: Item, rows: list[SetRow], now: datetime) -> None:
    require(w.state != "draft" and rows, "请先保存训练并添加组")
    for row in rows:
        if row.done:
            continue
        item.validate_row(row)
        if w.state == "ready":
            w.started_by = "auto"
            w.start = now
            w.day = now.date()
            w.state = "active"
        row.source = "backfill" if w.state == "ended" else "live"
        row.at = None if w.state == "ended" else now
        row.done = True
        lib.locked.add(item.exercise.id)
        lib.recent = [item.exercise.id] + [k for k in lib.recent if k != item.exercise.id]


def change_item(w: Workout, lib: Library, c: Command, now: datetime) -> None:
    item = next((i for i in w.items if i.id == c.action), None)
    if not item:
        raise Problem(404, "训练动作不存在")
    rows = item.sets
    if c.op == "move":
        require(c.position < len(w.items))
        w.items.remove(item)
        w.items.insert(c.position, item)
    elif c.op == "remove":
        require(c.confirmed or not any(r.done for r in rows), "请确认删除实绩", 409)
        w.items.remove(item)
    elif c.op == "append":
        row = SetRow()
        if rows:
            row.kg, row.reps = rows[-1].kg, rows[-1].reps
        if c.values:
            require(item.exercise.weighted or c.values.kg is None, "自重动作只填次数")
            row = SetRow(**c.values.model_dump())
        rows.append(row)
        if w.state == "ended" and c.values:
            complete(w, lib, item, [row], now)
    elif c.op == "complete" and c.index is None:
        complete(w, lib, item, rows, now)
    else:
        if c.index is None or c.index >= len(rows):
            raise Problem(422, "组号无效")
        r = rows[c.index]
        if c.op == "duplicate":
            rows.insert(c.index + 1, SetRow(kg=r.kg, reps=r.reps))
        elif c.op == "drop":
            require(not r.done or c.confirmed, "请确认删除实绩", 409)
            rows.pop(c.index)
        elif c.op == "values" and c.values:
            require(item.exercise.weighted or c.values.kg is None, "自重动作只填次数")
            r.kg, r.reps = c.values.kg, c.values.reps
            if r.done:
                item.validate_row(r)
        elif c.op == "apply_down":
            require(
                w.kind == "workout" and w.state in ("active", "ended"),
                "仅进行中或已结束的训练可向下应用",
            )
            targets = rows[c.index + 1 :]
            require(bool(targets), "下方没有其他组")
            if c.field == "kg":
                require(item.exercise.weighted and r.kg is not None, "来源组没有适用重量")
                for row in targets:
                    row.kg = r.kg
            else:
                require(c.field == "reps" and r.reps is not None, "来源组没有有效次数")
                for row in targets:
                    row.reps = r.reps
        elif c.op == "complete":
            complete(w, lib, item, [r], now)
        elif c.op == "undo" and r.done:
            r.done = False
            r.source = None
            r.at = None
            r.feeling = ""
        elif c.op == "feel" and r.done and c.feeling in ("", "轻松", "适中", "吃力", "力竭"):
            r.feeling = SetRow.model_validate({"feeling": c.feeling}).feeling
        else:
            raise Problem(422, "无效的组操作")


def mutate(
    w: Workout, lib: Library, c: Command, now: datetime, recent: Callable[[str], Item | None]
) -> None:
    if c.op == "edit":
        edit(w, c, now)
    elif c.op == "delete":
        require(c.confirmed, "请确认删除", 409)
        w.deleted = True
    elif c.op in ("confirm", "start", "cancel", "finish", "dismiss"):
        transition(w, c, now)
    elif c.op == "fill":
        require(w.review and c.confirmed, "请确认补全", 409)
        for i in w.items:
            if i.sets:
                complete(w, lib, i, i.sets, now)
    elif c.op == "add":
        require(c.ids, "请选择动作")
        available = lib.available()
        for key in c.ids:
            if key not in available:
                raise Problem(404, "动作不可用")
            exercise = available[key]
            previous = recent(key) if key in lib.locked else None
            item = Item(exercise=exercise)
            if previous and previous.exercise.signature() == exercise.signature():
                item.sets = previous.reset().sets
            w.items.append(item)
        if not w.part:
            w.part = MUSCLES[w.items[0].exercise.muscle]
        if not w.name:
            w.name = w.part + "训练"
    else:
        change_item(w, lib, c, now)
    if w.started_by == "auto" and w.state == "active" and not w.completed():
        w.cancel()
    if w.review and all(r.done for i in w.items for r in i.sets):
        w.review = False
