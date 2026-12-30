import { ApiError } from '../../shared/api/client';
import {
  commit,
  view,
  weighted,
  type Data,
  type Fields,
  type Row,
  type Workout,
} from './model';

type Entry = {
  request: Fields & {
    request_id: string;
    expected_version: number;
    target: string;
  };
  label: string;
};
export const quickOps = new Set([
  'append',
  'duplicate',
  'drop',
  'complete',
  'undo',
  'values',
  'apply_down',
  'feel',
  'move',
  'remove',
  'start',
  'cancel',
]);
const labels: Record<string, string> = {
  append: '添加组',
  duplicate: '复制',
  drop: '删除',
  complete: '完成',
  undo: '撤销',
  values: '修改',
  apply_down: '向下应用',
  feel: '感受',
  move: '排序',
  remove: '移除动作',
  start: '开始',
  cancel: '取消开始',
};
function describe(w: Workout, f: Fields) {
  const item = w.items.find((i) => i.id === f.action);
  const v = f.values as Row | undefined;
  return [
    item?.exercise.name,
    typeof f.index === 'number' ? '第' + (f.index + 1) + '组' : '',
    labels[String(f.op)],
    v
      ? [
          v.kg == null ? '' : v.kg + ' kg',
          v.reps == null ? '' : v.reps + ' 次',
        ].join(' ')
      : f.op === 'apply_down'
        ? f.field === 'kg'
          ? '重量'
          : '次数'
        : f.feeling,
    typeof f.position === 'number' ? '第' + (f.position + 1) + '位' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

// Temporary display only. The final receipt replaces all estimates.
export function preview(
  source: Workout,
  fields: Fields,
  today: string,
): Workout {
  const w = structuredClone(source);
  const { op, action } = fields;
  const item = w.items.find((i) => i.id === action);
  const n = fields.index as number;
  const now = new Date().toISOString();
  function start(mode: string) {
    w.state = 'active';
    w.start = now;
    w.started_by = mode;
    w.day = today;
  }
  if (op === 'start') start('manual');
  else if (op === 'cancel') {
    w.state = 'ready';
    w.start = null;
    w.started_by = '';
  } else if (!item) throw Error('请重新选择动作');
  else if (op === 'move' || op === 'remove') {
    w.items.splice(w.items.indexOf(item), 1);
    if (op === 'move') w.items.splice(Number(fields.position), 0, item);
  } else {
    const rows = item.sets;
    const row = rows[n];
    const values = fields.values as Row | undefined;
    if (values && ((values.kg ?? 0) > 1e6 || (values.reps ?? 1) > 100000))
      throw Error('重量或次数超出范围');
    const valid = (r: Row) =>
      r.reps && (!weighted(item.exercise) || r.kg != null);
    if (op === 'append' || op === 'duplicate') {
      const src = op === 'duplicate' ? row : (values ?? rows.at(-1));
      const done = w.state === 'ended' && !!values && op === 'append';
      const next = {
        kg: src?.kg ?? null,
        reps: src?.reps ?? null,
        done,
        at: null,
        feeling: '',
      };
      if (done && !valid(next)) throw Error('请先填写重量和次数');
      rows.splice(op === 'duplicate' ? n + 1 : rows.length, 0, next);
    } else if (op === 'complete') {
      const selected = n === undefined ? rows : rows.slice(n, n + 1);
      if (!selected.length || selected.some((r) => !valid(r)))
        throw Error('请先填写有效的次数和适用的重量');
      if (w.state === 'ready') start('auto');
      for (const r of selected)
        if (!r.done) {
          r.done = true;
          r.at = w.state === 'ended' ? null : now;
        }
    } else if (row) {
      if (op === 'drop') rows.splice(n, 1);
      if (op === 'values' && values) {
        if (row.done && !valid(values))
          throw Error('已完成组需要有效重量和次数');
        row.kg = values.kg;
        row.reps = values.reps;
      }
      if (op === 'apply_down') {
        const field = fields.field;
        if (
          w.kind !== 'workout' ||
          (w.state !== 'active' && w.state !== 'ended')
        )
          throw Error('仅进行中或已结束的训练可向下应用');
        if (
          (field !== 'kg' && field !== 'reps') ||
          (field === 'kg' && !weighted(item.exercise)) ||
          row[field] == null
        )
          throw Error('来源组没有可应用的数值');
        const targets = rows.slice(n + 1);
        if (!targets.length) throw Error('下方没有其他组');
        for (const target of targets) target[field] = row[field];
      }
      if (op === 'feel') row.feeling = String(fields.feeling);
      if (op === 'undo') {
        row.done = false;
        row.at = null;
        row.feeling = '';
      }
    } else throw Error('组号无效');
    const done = rows.filter((r) => r.done);
    const rule = item.exercise.rule;
    item.stats = {
      total: rows.length,
      done: done.length,
      reps: done.reduce((a, r) => a + (r.reps ?? 0), 0),
      volume:
        done.length && ['单侧', '双侧', '总重'].includes(rule)
          ? done.reduce((a, r) => a + (r.kg ?? 0) * (r.reps ?? 0), 0) *
            (rule === '总重' ? 1 : 2)
          : null,
    };
  }
  if (
    w.state === 'active' &&
    w.started_by === 'auto' &&
    !w.items.some((i) => i.sets.some((r) => r.done))
  ) {
    w.state = 'ready';
    w.start = null;
    w.started_by = '';
  }
  return w;
}

export class Journal {
  entries: Entry[] = [];
  running?: Promise<boolean>;
  paused = false;
  conflict = false;
  private key: string;
  constructor(
    readonly target: string,
    readonly day: string,
    public base: Data,
    private change: (data: Data) => void,
    private fail: (error: unknown) => void,
  ) {
    this.key = 'training-outbox:' + target;
  }
  restore() {
    const raw = sessionStorage.getItem(this.key);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Entry[];
    if (
      !saved.length ||
      saved.some(
        (e) =>
          e.request.target !== this.target ||
          !quickOps.has(String(e.request.op)),
      )
    )
      throw Error('待保存记录异常');
    this.entries = saved;
    this.paused = true;
    return true;
  }
  private persist(entries: Entry[]) {
    if (entries.length)
      sessionStorage.setItem(this.key, JSON.stringify(entries));
    else sessionStorage.removeItem(this.key);
    this.entries = entries;
  }
  enqueue(fields: Fields, current: Workout) {
    const w = preview(current, fields, this.base.today);
    const request = {
      ...fields,
      target: this.target,
      request_id: crypto.randomUUID(),
      expected_version: this.base.version + this.entries.length,
    };
    this.persist([
      ...this.entries,
      { request, label: describe(current, fields) },
    ]);
    this.change({
      ...this.base,
      workouts: this.base.workouts.map((i) => (i.id === this.target ? w : i)),
    });
    void this.drain();
  }
  drain(check = false): Promise<boolean> {
    if (this.running) return this.running;
    if (this.paused && !check) return Promise.resolve(false);
    this.running = this.send(check).finally(() => {
      this.running = undefined;
    });
    return this.running;
  }
  private async send(check: boolean) {
    try {
      while (this.entries.length) {
        const request = this.entries[0]!.request;
        let next: Data | undefined;
        if (check) {
          const fresh = await view(this.day, this.target, request.request_id);
          if (
            fresh.ack?.id === this.target &&
            fresh.ack.version === request.expected_version + 1
          )
            next = fresh;
          else if (
            fresh.version !== request.expected_version ||
            !fresh.workouts.some((w) => w.id === this.target)
          )
            throw new ApiError('训练已变更，待保存操作已暂停', 409, null);
        }
        if (!next) {
          if (this.base.version !== request.expected_version)
            throw new ApiError('版本已变化，请核对待保存操作', 409, null);
          const ack = await commit(request);
          const patch = ack.update;
          next =
            patch &&
            patch.workout.id === this.target &&
            ack.version === request.expected_version + 1
              ? {
                  ...this.base,
                  version: ack.version,
                  locked: patch.locked,
                  recent: patch.recent,
                  today: patch.today,
                  now: patch.now,
                  workouts: this.base.workouts.map((w) =>
                    w.id === this.target ? patch.workout : w,
                  ),
                }
              : await view(this.day, this.target);
        }
        this.persist(this.entries.slice(1));
        this.base = next;
        if (!this.entries.length) {
          this.paused = false;
          this.conflict = false;
          this.change(next);
        } else {
          if (next.version !== this.entries[0]!.request.expected_version)
            throw new ApiError('其他操作已更新训练，请核对剩余内容', 409, null);
          const w = next.workouts.find((w) => w.id === this.target);
          if (!w) throw new ApiError('训练已不存在', 404, null);
          const projected = this.entries.reduce(
            (acc, e) => preview(acc, e.request, next.today),
            w,
          );
          this.change({
            ...next,
            workouts: next.workouts.map((i) =>
              i.id === this.target ? projected : i,
            ),
          });
        }
        check = false;
      }
      return true;
    } catch (e) {
      this.paused = true;
      this.conflict =
        e instanceof ApiError && [403, 404, 409, 422].includes(e.status);
      this.fail(e);
      return false;
    }
  }
  async discard() {
    const fresh = await view(this.day, this.target);
    this.persist([]);
    this.paused = false;
    this.conflict = false;
    this.base = fresh;
    this.change(fresh);
  }
}
