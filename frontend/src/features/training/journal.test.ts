import { afterEach, describe, it, expect, vi } from 'vitest';
import { Journal, preview } from './journal';
import { type Data, type Workout } from './model';

const w: Workout = {
  id: 'q1',
  name: '测试',
  kind: 'workout',
  day: '2026-12-31',
  state: 'ready',
  part: '',
  note: '',
  start: null,
  end: null,
  started_by: '',
  feeling: '',
  used: null,
  review: false,
  items: [
    {
      id: 'a',
      exercise: {
        id: 'b001',
        name: '卧推',
        alias: '',
        gear: '',
        rule: '总重',
        muscle: '',
        secondary: [],
        note: '',
        builtin: true,
      },
      sets: [{ kg: 12, reps: 6, done: false, at: null, feeling: '' }],
      stats: { total: 1, done: 0, reps: 0, volume: null },
    },
  ],
};
const base: Data = {
  today: w.day,
  now: '2026-12-31T00:00:00Z',
  version: 10,
  exercises: [],
  muscles: {},
  gear: [],
  locked: [],
  favorites: [],
  recent: [],
  workouts: [w],
  ack: null,
};
const first = { op: 'complete', action: 'a', index: 0 };
const second = { op: 'duplicate', action: 'a', index: 0 };
const completed = preview(w, first, w.day);
const copied = preview(completed, second, w.day);
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status });
const ack = (workout: Workout, version: number) =>
  json({ id: w.id, version, update: { ...base, workout } });
const journal = (change = vi.fn(), fail = vi.fn()) =>
  new Journal(w.id, w.day, base, change, fail);
afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
});
describe('training journal', () => {
  it('projects corrections to completed groups after training ends', () => {
    const finished: Workout = {
      ...completed,
      state: 'ended',
      items: completed.items.map((item) => ({
        ...item,
        sets: [
          ...item.sets,
          { ...item.sets[0]!, kg: 20, reps: 4, feeling: '吃力' },
        ],
      })),
    };
    const command = { op: 'apply_down', action: 'a', index: 0 };
    const heavier = preview(finished, { ...command, field: 'kg' }, w.day);
    expect(heavier.items[0]!.sets[1]).toMatchObject({
      kg: 12,
      reps: 4,
      done: true,
      feeling: '吃力',
    });
    expect(heavier.items[0]!.stats.volume).toBe(120);
    const updated = preview(heavier, { ...command, field: 'reps' }, w.day);
    expect(updated.items[0]!.sets[1]).toMatchObject({
      kg: 12,
      reps: 6,
      at: finished.items[0]!.sets[1]!.at,
    });
    expect(updated.items[0]!.stats.volume).toBe(144);
  });

  it('keeps the next operation visible while serializing revisions', async () => {
    let release!: (r: Response) => void;
    const fetch = vi
      .fn()
      .mockReturnValueOnce(
        new Promise((r) => {
          release = r;
        }),
      )
      .mockResolvedValueOnce(ack(copied, 12));
    vi.stubGlobal('fetch', fetch);
    const changed = vi.fn();
    const q = journal(changed);
    q.enqueue(first, w);
    q.enqueue(second, completed);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(changed.mock.lastCall?.[0].workouts[0].items[0].sets).toHaveLength(
      2,
    );
    release(ack(completed, 11));
    expect(await q.drain()).toBe(true);
    expect(
      fetch.mock.calls.map((c) => JSON.parse(c[1].body).expected_version),
    ).toEqual([10, 11]);
    expect(q.base.version).toBe(12);
    expect(q.entries).toHaveLength(0);
  });
  it('checks a lost receipt after reload before sending the dependent operation', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(
        json({
          ...base,
          version: 11,
          workouts: [completed],
          ack: { id: w.id, version: 11 },
        }),
      )
      .mockResolvedValueOnce(ack(copied, 12));
    vi.stubGlobal('fetch', fetch);
    const q = journal();
    q.enqueue(first, w);
    q.enqueue(second, completed);
    expect(await q.drain()).toBe(false);
    const restored = journal();
    expect(restored.restore()).toBe(true);
    expect(await restored.drain(true)).toBe(true);
    expect(fetch.mock.calls.map((c) => c[1].method)).toEqual([
      'POST',
      'GET',
      'POST',
    ]);
    expect(JSON.parse(fetch.mock.calls[2]![1].body).op).toBe('duplicate');
    expect(journal().restore()).toBe(false);
  });
  it('reuses the same request when the server did not commit', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(json(base))
      .mockResolvedValueOnce(ack(completed, 11));
    vi.stubGlobal('fetch', fetch);
    const q = journal();
    q.enqueue(first, w);
    await q.drain();
    expect(await q.drain(true)).toBe(true);
    expect(fetch.mock.calls[0]![1].body).toBe(fetch.mock.calls[2]![1].body);
  });
  it('does not rebase row indexes after concurrent changes', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({}, 409))
      .mockImplementation(async () => json({ ...base, version: 15 }));
    vi.stubGlobal('fetch', fetch);
    const q = journal();
    q.enqueue(first, w);
    q.enqueue(second, completed);
    await q.drain();
    expect(await q.drain(true)).toBe(false);
    expect(q.conflict).toBe(true);
    expect(q.entries).toHaveLength(2);
    expect(fetch.mock.calls.map((c) => c[1].method)).toEqual(['POST', 'GET']);
    await q.discard();
    expect(q.base.version).toBe(15);
    expect(journal().restore()).toBe(false);
  });
  it('rejects invalid completion before it enters the queue', () => {
    const q = journal();
    const empty = preview(
      w,
      { op: 'values', action: 'a', index: 0, values: { kg: null, reps: null } },
      w.day,
    );
    expect(() => q.enqueue(first, empty)).toThrow();
    expect(q.entries).toHaveLength(0);
  });
});
