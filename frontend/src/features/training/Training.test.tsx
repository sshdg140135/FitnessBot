import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { Training } from './Training';
import { Picker } from './Picker';
import { Detail } from './Detail';
import { Settings } from './Panels';
import type { Data, Exercise, Workout } from './model';

const exercise: Exercise = {
  name: '杠铃卧推',
  alias: '平板卧推',
  gear: '杠铃',
  muscle: '胸大肌',
  rule: '总重',
  id: 'b001',
  secondary: [],
  note: '',
  builtin: true,
};
const data: Data = {
  today: '2026-12-30',
  now: '2026-12-30T11:01:00+08:00',
  version: 1,
  workouts: [],
  exercises: [exercise],
  muscles: { 胸大肌: '胸部' },
  favorites: [],
  locked: [],
  recent: [],
  gear: ['杠铃'],
  ack: null,
};
const w: Workout = {
  id: 'test',
  day: data.today,
  name: '胸部训练',
  note: '',
  part: '胸部',
  state: 'draft',
  kind: 'workout',
  items: [
    {
      exercise,
      sets: [],
      stats: { done: 0, total: 0, reps: 0, volume: null },
      id: 'item',
    },
  ],
  start: null,
  end: null,
  started_by: '',
  feeling: '',
  used: null,
  review: false,
};
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status });
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('mobile training', () => {
  it('requests the calendar, checks a lost response and never sends a second create when acknowledged', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(data))
      .mockRejectedValueOnce(Error('offline'))
      .mockResolvedValueOnce(json({ ...data, ack: { id: w.id, version: 2 } }))
      .mockImplementation(() =>
        Promise.resolve(
          json({ ...data, workouts: [{ ...w, state: 'ready' }], version: 2 }),
        ),
      );
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <Training />
      </MemoryRouter>,
    );
    await screen.findByText('训练日历');
    click('＋ 新建训练');
    await screen.findByRole('alert');
    click('重试');
    await screen.findByText('开始训练');
    expect(screen.queryByText('确认安排')).toBeNull();
    const sent = JSON.parse(fetch.mock.calls[1]![1].body);
    expect(fetch.mock.calls[2]![0]).toContain('receipt=' + sent.request_id);
    expect(fetch.mock.calls.filter((c) => c[1].method === 'POST')).toHaveLength(
      1,
    );
  });
  it('retries the same key when no receipt exists', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(data))
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json(data))
      .mockResolvedValueOnce(json({ version: 2, id: w.id }))
      .mockImplementation(() =>
        Promise.resolve(
          json({ ...data, workouts: [{ ...w, state: 'ready' }] }),
        ),
      );
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <Training />
      </MemoryRouter>,
    );
    await screen.findByText('训练日历');
    click('＋ 新建训练');
    await screen.findByRole('alert');
    click('重试');
    await screen.findByText('开始训练');
    expect(screen.queryByText('确认安排')).toBeNull();
    expect(fetch.mock.calls[3]![1].body).toEqual(fetch.mock.calls[1]![1].body);
  });
  it('filters aliases, repeats and deselects independently', () => {
    const save = vi.fn();
    render(<Picker data={data} save={save} close={vi.fn()} workout={[]} />);
    fireEvent.change(screen.getByPlaceholderText('搜索名称或别名'), {
      target: { value: '平板' },
    });
    fireEvent.click(screen.getByText('杠铃卧推'));
    fireEvent.click(screen.getByText('杠铃卧推'));
    expect(screen.getByText(/重复选择/)).toBeVisible();
    fireEvent.click(screen.getAllByText('杠铃卧推 ×')[0]!);
    click('添加所选 · 1');
    expect(save.mock.calls[0]![0].ids).toEqual(['b001']);
  });
  it('keeps used attributes locked until copied', () => {
    const custom = { ...exercise, builtin: false };
    render(
      <Picker
        data={{ ...data, locked: [custom.id], exercises: [custom] }}
        save={vi.fn()}
        close={vi.fn()}
      />,
    );
    click('杠铃卧推详情');
    expect(screen.getByLabelText(/主要肌群/)).toBeDisabled();
    expect(screen.getByLabelText(/记录与容量/)).toBeDisabled();
    click('复制为自定义');
    expect(screen.getByLabelText(/主要肌群/)).not.toBeDisabled();
  });
  it('hides draft completion and loads history only on demand', async () => {
    const fetch = vi.fn().mockResolvedValue(json({ history: [], more: false }));
    vi.stubGlobal('fetch', fetch);
    const props = { data, save: vi.fn(), navigate: vi.fn(), day: data.today };
    const { rerender } = render(<Detail {...props} workout={w} />);
    expect(screen.queryByText('整动作完成')).toBeNull();
    rerender(<Detail {...props} workout={{ ...w, state: 'ready' }} />);
    expect(screen.getByText('整动作完成')).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
    click('历史记录');
    await waitFor(() =>
      expect(screen.getByText('还没有历史成绩')).toBeVisible(),
    );
    expect(fetch.mock.calls[0]![0]).toContain('exercise=b001');
  });

  it('archives a completed workout by the edited start date while preserving the displayed end time', () => {
    const save = vi.fn<Parameters<typeof Settings>[0]['save']>(
      (_fields, saved) => saved?.(w.id),
    );
    const navigate = vi.fn();
    render(
      <Settings
        w={{
          ...w,
          state: 'ended',
          started_by: 'backfill',
          start: '2026-12-30T18:00:00+08:00',
          end: '2026-12-30T19:00:00+08:00',
        }}
        save={save}
        navigate={navigate}
        close={vi.fn()}
        day={w.day}
        zone="+08:00"
      />,
    );
    expect(screen.queryByLabelText('训练日期')).not.toBeInTheDocument();
    expect(screen.getByLabelText('备注')).toHaveAttribute('maxlength', '200');
    expect(screen.getByLabelText('整次训练感受')).toHaveAttribute(
      'maxlength',
      '200',
    );
    const start = screen.getByLabelText('开始日期');
    fireEvent.change(start, { target: { value: '' } });
    expect(screen.getByLabelText('训练日期')).toHaveValue('2026-12-30');
    fireEvent.change(start, { target: { value: '2026-12-29' } });
    expect(screen.getByRole('button', { name: '保存修改' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('开始时间'), {
      target: { value: '18:00' },
    });
    click('保存修改');
    expect(save.mock.lastCall?.[0]).toMatchObject({
      op: 'edit',
      day: '2026-12-29',
      start: '2026-12-29T18:00+08:00',
      end: '2026-12-30T19:00+08:00',
    });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(w.id, '2026-12-29');
  });

  it.each(['workout', 'template'] as const)(
    'removes only the selected action from a collapsed %s card',
    (kind) => {
      const save = vi.fn();
      const workout: Workout = {
        ...w,
        kind,
        state: 'active',
        items: [...w.items, { ...w.items[0]!, id: 'second-item' }],
      };
      render(
        <Detail
          data={data}
          workout={workout}
          save={save}
          navigate={vi.fn()}
          day={data.today}
        />,
      );
      const [, collapsed] = screen.getAllByRole('article');
      const card = within(collapsed!);
      expect(card.getByRole('button', { expanded: false })).toBeVisible();
      expect(screen.queryByText('上移')).not.toBeInTheDocument();
      expect(screen.queryByText('下移')).not.toBeInTheDocument();
      const trigger = card.getByLabelText('杠铃卧推动作设置');
      fireEvent.click(trigger);
      fireEvent.click(card.getByText('移除动作'));
      expect(trigger.closest('details')).not.toHaveAttribute('open');
      expect(save).toHaveBeenCalledExactlyOnceWith({
        op: 'remove',
        action: 'second-item',
        confirmed: false,
      });
    },
  );

  it('offers four feelings after completing a set and clears a repeated selection', () => {
    const item = w.items[0]!;
    const row = { kg: 25, reps: 8, done: false, feeling: '', at: null };
    const workout: Workout = {
      ...w,
      state: 'active',
      items: [{ ...item, sets: [row], stats: { ...item.stats, total: 1 } }],
    };
    const save = vi.fn<Parameters<typeof Detail>[0]['save']>((_fields, saved) =>
      saved?.(workout.id),
    );
    const props = { data, save, navigate: vi.fn(), day: data.today };
    const { rerender } = render(<Detail {...props} workout={workout} />);
    click('完成组');
    function showCompleted(feeling: string) {
      rerender(
        <Detail
          {...props}
          workout={{
            ...workout,
            items: [
              {
                ...workout.items[0]!,
                sets: [{ ...row, done: true, feeling }],
                stats: { done: 1, total: 1, reps: 8, volume: 200 },
              },
            ],
          }}
        />,
      );
    }
    showCompleted('');
    const group = within(screen.getByRole('group', { name: '本组感受' }));
    expect(
      group.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['轻松', '适中', '吃力', '力竭']);
    click('适中');
    expect(save.mock.lastCall?.[0]).toMatchObject({
      op: 'feel',
      action: item.id,
      index: 0,
      feeling: '适中',
    });
    showCompleted('适中');
    click('☺ 适中');
    expect(
      screen.getByRole('button', { name: '适中', pressed: true }),
    ).toBeVisible();
    click('适中');
    expect(save.mock.lastCall?.[0]).toMatchObject({
      op: 'feel',
      action: item.id,
      index: 0,
      feeling: '',
    });
  });

  it.each(['active', 'ended'] as const)(
    'saves a completed group on blur and offers separate downward commands for a %s workout',
    (state) => {
      const item = w.items[0]!;
      const row = { kg: 25, reps: 8, done: true, feeling: '', at: null };
      const workout: Workout = {
        ...w,
        id: 'inline-' + state,
        state,
        items: [
          {
            ...item,
            sets: [row, row, row],
            stats: { ...item.stats, total: 3, done: 3 },
          },
        ],
      };
      const save = vi.fn();
      render(
        <Detail
          data={data}
          workout={workout}
          save={save}
          navigate={vi.fn()}
          day={data.today}
        />,
      );
      fireEvent.click(
        screen.getByRole('button', { name: /杠铃卧推/, expanded: false }),
      );
      const weight = screen.getByLabelText('第1组重量');
      fireEvent.change(weight, { target: { value: '27.5' } });
      expect(save).not.toHaveBeenCalled();
      fireEvent.blur(weight);
      expect(save.mock.calls[0]?.[0]).toEqual({
        op: 'values',
        action: item.id,
        index: 0,
        values: { kg: 27.5, reps: 8 },
      });
      const reps = screen.getByLabelText('第1组次数');
      fireEvent.change(reps, { target: { value: '2.5' } });
      fireEvent.blur(reps);
      expect(save).toHaveBeenCalledTimes(1);

      const trigger = screen.getByLabelText('第2组操作');
      fireEvent.click(trigger);
      const menu = within(trigger.closest('details')!);
      fireEvent.click(menu.getByRole('button', { name: '重量向下应用' }));
      fireEvent.click(menu.getByRole('button', { name: '次数向下应用' }));
      expect(save.mock.calls.slice(1).map(([request]) => request)).toEqual([
        { op: 'apply_down', action: item.id, index: 1, field: 'kg' },
        { op: 'apply_down', action: item.id, index: 1, field: 'reps' },
      ]);
    },
  );

  it('keeps distinct cards on one day and loads the selected future date', async () => {
    const fetch = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(
          json({ ...data, workouts: [w, { ...w, id: 'b', name: '第二次' }] }),
        ),
      );
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <Training />
      </MemoryRouter>,
    );
    await screen.findByText('第二次');
    expect(screen.getByText('胸部训练')).toBeVisible();
    click('2026-12-31');
    await waitFor(() => expect(screen.queryByText('第二次')).toBeNull());
    expect(screen.queryByText('补录训练')).toBeNull();
    expect(fetch.mock.calls.at(-1)![0]).toContain('day=2026-12-31');
  });
  it('shows conflicts and reloads without resubmitting an old version', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(data))
      .mockResolvedValueOnce(json({ message: '版本冲突' }, 409))
      .mockResolvedValueOnce(json({ ...data, version: 2, workouts: [w] }));
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <Training />
      </MemoryRouter>,
    );
    await screen.findByText('训练日历');
    click('＋ 新建训练');
    expect(await screen.findByRole('alert')).toHaveTextContent('版本冲突');
    expect(screen.getByText('胸部训练')).toBeVisible();
    expect(fetch.mock.calls.filter((c) => c[1].method === 'POST')).toHaveLength(
      1,
    );
  });
  it('does not write or block the calendar when an automatic review is ignored', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        json({ ...data, workouts: [{ ...w, review: true, state: 'ended' }] }),
      );
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <Training />
      </MemoryRouter>,
    );
    await screen.findByText('保持现状');
    expect(screen.getByText('＋ 新建训练')).toBeEnabled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('reopens the last edited action and scrolls to its saved set', () => {
    const saved = {
      ...w,
      items: [
        ...w.items,
        {
          ...w.items[0]!,
          id: 'second-item',
          sets: [{ kg: 25, reps: 8, done: false, feeling: '', at: null }],
          stats: { done: 0, total: 1, reps: 0, volume: null },
        },
      ],
    };
    const scroll = vi.fn();
    const original = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'scrollIntoView',
    );
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      value: scroll,
      configurable: true,
    });
    sessionStorage.setItem('position-' + saved.id, 'second-item:0');
    try {
      render(
        <Detail
          data={data}
          workout={saved}
          save={vi.fn()}
          navigate={vi.fn()}
          day={data.today}
        />,
      );
      expect(screen.getByRole('button', { name: '25 kg' })).toBeVisible();
      expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(1);
      expect(scroll.mock.contexts[0]).toBe(
        document.getElementById('second-item:0'),
      );
    } finally {
      sessionStorage.removeItem('position-' + saved.id);
      if (original)
        Object.defineProperty(Element.prototype, 'scrollIntoView', original);
      else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
  });
});
