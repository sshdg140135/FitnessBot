import { ask } from './ask';
import { useState, useEffect, useRef, type ReactNode } from 'react';
import {
  type Data,
  type Workout,
  type Item,
  type Save,
  summary,
  weighted,
  states,
} from './model';
import { Picker } from './Picker';
import { HistorySheet, Settings, Numbers } from './Panels';

function duration(w: Workout) {
  if (!w.start || (!w.end && w.state === 'ended')) return '—';
  const seconds = Math.max(
    0,
    Math.floor(
      ((w.end ? Date.parse(w.end) : Date.now()) - Date.parse(w.start)) / 1000,
    ),
  );
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
const unfinished = (i: Item) => !i.sets.length || i.stats.done < i.stats.total;

function CardMenu({
  label,
  className,
  children,
}: {
  label: string;
  className: 'actionMenu' | 'setMenu';
  children: ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  function close() {
    trigger.current?.focus();
    if (menu.current) menu.current.open = false;
  }
  return (
    <details
      ref={menu}
      className={className}
      name="cardActions"
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget))
          ev.currentTarget.open = false;
      }}
      onKeyDown={(ev) => {
        if (ev.key === 'Escape' && ev.currentTarget.open) close();
      }}
    >
      <summary ref={trigger} aria-label={label}>
        •••
      </summary>
      <div
        onClickCapture={(ev) => {
          if (!(
            ev.target instanceof Element &&
            ev.target.closest('[data-keep-open]')
          ))
            close();
        }}
      >
        {children}
      </div>
    </details>
  );
}

function SetNumber({
  index,
  field,
  value,
  required,
  saveValue,
}: {
  index: number;
  field: 'kg' | 'reps';
  value: number | null;
  required: boolean;
  saveValue: (value: number | null, saved: () => void) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const weight = field === 'kg';
  return (
    <label className="setNumber">
      <input
        aria-label={`第${index + 1}组${weight ? '重量' : '次数'}`}
        type="number"
        inputMode={weight ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        min={weight ? 0 : 1}
        max={weight ? 1e6 : 100000}
        step={weight ? 'any' : 1}
        required={required}
        placeholder="—"
        value={draft ?? value ?? ''}
        onFocus={(ev) => ev.currentTarget.select()}
        onChange={(ev) => setDraft(ev.currentTarget.value)}
        onBlur={(ev) => {
          const input = ev.currentTarget;
          if (!input.validity.valid) return;
          const next = input.value === '' ? null : input.valueAsNumber;
          if (next === value) setDraft(null);
          else saveValue(next, () => setDraft(null));
        }}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            if (ev.currentTarget.reportValidity()) ev.currentTarget.blur();
          }
        }}
      />
      <small aria-hidden="true">{weight ? 'kg' : '次'}</small>
    </label>
  );
}

export function Detail({
  data,
  workout: w,
  save,
  navigate,
  day,
}: {
  data: Data;
  workout: Workout;
  save: Save;
  navigate: (id?: string, day?: string) => void;
  day: string;
}) {
  const template = w.kind === 'template';
  const canEditInline =
    !template && (w.state === 'active' || w.state === 'ended');
  const canRecord = !template && w.state !== 'draft';
  const { done, total, volume } = summary(w.items);
  const [open, setOpen] = useState<string[]>(() => {
    const last = sessionStorage.getItem('position-' + w.id)?.split(':')[0];
    const initial =
      w.items.find((i) => i.id === last) || w.items.find(unfinished);
    return initial ? [initial.id] : [];
  });
  const [sheet, setSheet] = useState('');
  const [active, setActive] = useState('');
  const [index, setIndex] = useState(0);
  const [feeling, setFeeling] = useState('');
  const [clock, tick] = useState(duration(w));
  const moving = useRef<
    | {
        id: string;
        y: number;
        pointer: number;
        top: number;
        position: number;
        frame: number;
      }
    | undefined
  >(undefined);
  const [drag, setDrag] = useState<{
    id: string;
    offset: number;
    position: number;
  }>();
  function stopDrag() {
    if (moving.current) cancelAnimationFrame(moving.current.frame);
    moving.current = undefined;
    setDrag(undefined);
  }
  useEffect(
    () => () => {
      if (moving.current) cancelAnimationFrame(moving.current.frame);
    },
    [],
  );
  function follow() {
    const m = moving.current;
    if (!m) return;
    const bottom = window.innerHeight - 90;
    const speed = m.y < 100 ? -10 : m.y > bottom ? 10 : 0;
    if (speed) window.scrollBy(0, speed);
    const offset = m.y + window.scrollY - m.top;
    for (const card of document.querySelectorAll<HTMLElement>(
      '.details article[data-position]',
    )) {
      const rect = card.getBoundingClientRect();
      const shift = card.id === m.id ? m.y + window.scrollY - m.top : 0;
      if (m.y >= rect.top - shift && m.y <= rect.bottom - shift)
        m.position = Number(card.dataset.position);
    }
    setDrag({ id: m.id, offset, position: m.position });
    m.frame = requestAnimationFrame(follow);
  }
  const current = w.items.find((i) => i.id === active);
  const zone = data.now.endsWith('Z') ? '+00:00' : data.now.slice(-6);
  useEffect(() => {
    tick(duration(w));
    if (w.state === 'active') {
      const interval = setInterval(() => tick(duration(w)), 1000);
      return () => clearInterval(interval);
    }
  }, [w]);
  useEffect(() => {
    const id = sessionStorage.getItem('position-' + w.id);
    if (id)
      (
        document.getElementById(id) ??
        document.getElementById(id.split(':')[0] || '')
      )?.scrollIntoView?.({ block: 'center' });
  }, [w.id]);
  function close() {
    setSheet('');
  }
  function remember(id: string) {
    sessionStorage.setItem('position-' + w.id, id);
  }
  function expand(id: string) {
    remember(id);
    setOpen((prev) =>
      prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id],
    );
  }
  function focus(id: string, remove = '') {
    setOpen((prev) => [...new Set([...prev.filter((k) => k !== remove), id])]);
    if (id) {
      remember(id);
      requestAnimationFrame(() =>
        document
          .getElementById(id)
          ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }),
      );
    }
  }
  function complete(item: Item, n?: number) {
    const invalid = document
      .getElementById(n === undefined ? item.id : item.id + ':' + n)
      ?.querySelector<HTMLInputElement>('.setNumber input:invalid');
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    save({ op: 'complete', action: item.id, index: n }, () => {
      remember(item.id + ':' + (n ?? item.sets.findLastIndex((s) => !s.done)));
      setFeeling(
        item.id + ':' + (n ?? item.sets.findLastIndex((s) => !s.done)),
      );
    });
  }
  function numbers(item: Item, n: number, key: string) {
    remember(item.id + ':' + n);
    setActive(item.id);
    setIndex(n);
    setSheet(key);
  }
  return (
    <div className="details">
      <div className="top">
        <div className="bar">
          <button aria-label="返回" onClick={() => navigate('', w.day || day)}>
            ‹
          </button>
          <div className="grow">
            <small>
              {template ? '我的模板' : w.day + ' · ' + states[w.state]}
            </small>
            <strong>{w.name || (template ? '未命名模板' : '新训练')}</strong>
          </div>
          <button onClick={() => setSheet('settings')}>更多</button>
        </div>
        {!template && (
          <div className="metrics">
            <div>
              时长<strong>{clock}</strong>
            </div>
            <div>
              完成组
              <strong>
                {done} / {total}
              </strong>
            </div>
            <div>
              容量<strong>{volume}</strong>
            </div>
          </div>
        )}
      </div>
      {w.note && <p>{w.note}</p>}
      {w.feeling && <p>感受 · {w.feeling}</p>}
      {!w.items.length && <div className="empty">先添加动作，再安排每一组</div>}
      {w.items.map((item, pos) => {
        const e = item.exercise,
          s = item.stats;
        const expanded = open.includes(item.id);
        const action = item.id;
        return (
          <article
            className={
              'tile ' +
              (drag?.id === action
                ? 'drag'
                : drag?.position === pos
                  ? 'dragTarget'
                  : '')
            }
            style={
              drag?.id === action
                ? { transform: `translateY(${drag.offset}px)` }
                : undefined
            }
            id={action}
            key={action}
            data-position={pos}
          >
            <div className="bar">
              <button
                className="handle"
                aria-label="拖动排序"
                aria-keyshortcuts="ArrowUp ArrowDown"
                onKeyDown={(ev) => {
                  if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
                  ev.preventDefault();
                  const position = pos + (ev.key === 'ArrowUp' ? -1 : 1);
                  if (position >= 0 && position < w.items.length)
                    save({ op: 'move', action, position });
                }}
                onPointerDown={(ev) => {
                  if (moving.current || ev.button !== 0) return;
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                  moving.current = {
                    id: action,
                    y: ev.clientY,
                    pointer: ev.pointerId,
                    top: ev.clientY + window.scrollY,
                    position: pos,
                    frame: 0,
                  };
                }}
                onPointerMove={(ev) => {
                  const m = moving.current;
                  if (!m || m.pointer !== ev.pointerId) return;
                  m.y = ev.clientY;
                  if (!m.frame && Math.abs(m.y + window.scrollY - m.top) > 4)
                    follow();
                }}
                onPointerCancel={stopDrag}
                onLostPointerCapture={stopDrag}
                onPointerUp={(ev) => {
                  const m = moving.current;
                  if (!m || m.pointer !== ev.pointerId) return;
                  stopDrag();
                  if (m.position !== pos)
                    save({ op: 'move', action, position: m.position });
                }}
              >
                ⠿
              </button>
              <button
                className="grow plain"
                aria-expanded={expanded}
                onClick={() => expand(action)}
              >
                <div className="bar">
                  <strong>{e.name}</strong>
                  <span>
                    {template
                      ? s.total + ' 组'
                      : (unfinished(item) ? '' : '✓ ') +
                        s.done +
                        '/' +
                        s.total}{' '}
                    {expanded ? '⌃' : '⌄'}
                  </span>
                </div>
                <small>
                  {template
                    ? e.gear + ' · ' + e.muscle
                    : s.done
                      ? s.done +
                        ' 组 · ' +
                        s.reps +
                        ' 次' +
                        (s.volume === null ? '' : ' · ' + s.volume + ' kg')
                      : s.total
                        ? '尚未完成'
                        : '手动添加第一组'}
                </small>
              </button>
              <CardMenu label={e.name + '动作设置'} className="actionMenu">
                <button
                  className="danger"
                  onClick={async () => {
                    if (!s.done || (await ask('删除动作及已完成的组？')))
                      save({ op: 'remove', action, confirmed: !!s.done });
                  }}
                >
                  移除动作
                </button>
              </CardMenu>
            </div>
            {expanded && (
              <>
                <div className="bar meta">
                  <small>
                    {data.muscles[e.muscle]} · {e.gear} · {e.rule}
                  </small>
                  <button
                    onClick={() => {
                      setActive(action);
                      setSheet('history');
                    }}
                  >
                    历史记录
                  </button>
                </div>
                {item.sets.map((r, n) => {
                  const id = action + ':' + n;
                  const canApplyDown =
                    canEditInline && n + 1 < item.sets.length;
                  function numberField(field: 'kg' | 'reps') {
                    const label = field === 'kg' ? '重量 kg' : '次数';
                    if (!canEditInline)
                      return (
                        <button onClick={() => numbers(item, n, label)}>
                          {r[field] ?? '—'} {field === 'kg' ? 'kg' : '次'}
                        </button>
                      );
                    return (
                      <SetNumber
                        index={n}
                        field={field}
                        value={r[field]}
                        required={r.done}
                        saveValue={(value, saved) => {
                          remember(id);
                          save(
                            {
                              op: 'values',
                              action,
                              index: n,
                              values: {
                                kg: r.kg,
                                reps: r.reps,
                                [field]: value,
                              },
                            },
                            saved,
                          );
                        }}
                      />
                    );
                  }
                  return (
                    <div key={n} id={id}>
                      <div className={'setrow ' + (r.done ? 'finished' : '')}>
                        <span>{n + 1}</span>
                        {weighted(e) ? numberField('kg') : <small>自重</small>}
                        {numberField('reps')}
                        {canRecord && (
                          <button
                            aria-pressed={r.done}
                            className={r.done ? 'checked' : ''}
                            aria-label={r.done ? '撤销完成' : '完成组'}
                            onClick={() =>
                              r.done
                                ? save({ op: 'undo', action, index: n })
                                : complete(item, n)
                            }
                          >
                            ✓
                          </button>
                        )}
                        <CardMenu
                          className="setMenu"
                          label={`第${n + 1}组操作`}
                        >
                          <button
                            onClick={() =>
                              save({ op: 'duplicate', action, index: n }, () =>
                                setFeeling(''),
                              )
                            }
                          >
                            复制组
                          </button>
                          {r.done && (
                            <button onClick={() => setFeeling(id)}>感受</button>
                          )}
                          {canApplyDown &&
                            (['kg', 'reps'] as const).map((field) => {
                              if (
                                r[field] === null ||
                                (field === 'kg' && !weighted(e))
                              )
                                return null;
                              return (
                                <button
                                  key={field}
                                  data-keep-open
                                  onClick={() =>
                                    save({
                                      op: 'apply_down',
                                      action,
                                      index: n,
                                      field,
                                    })
                                  }
                                >
                                  {field === 'kg'
                                    ? '重量向下应用'
                                    : '次数向下应用'}
                                </button>
                              );
                            })}
                          <button
                            className="danger"
                            onClick={async () => {
                              if (
                                !r.done ||
                                (await ask('删除这组已完成记录？'))
                              )
                                save(
                                  {
                                    op: 'drop',
                                    action,
                                    index: n,
                                    confirmed: r.done,
                                  },
                                  () => setFeeling(''),
                                );
                            }}
                          >
                            删除组
                          </button>
                        </CardMenu>
                      </div>
                      {r.done &&
                        (feeling === id ? (
                          <div
                            className="feelingOptions"
                            role="group"
                            aria-label="本组感受"
                          >
                            {['轻松', '适中', '吃力', '力竭'].map((v) => (
                              <button
                                key={v}
                                aria-pressed={v === r.feeling}
                                onClick={() =>
                                  save(
                                    {
                                      op: 'feel',
                                      action,
                                      index: n,
                                      feeling: v === r.feeling ? '' : v,
                                    },
                                    () => setFeeling(''),
                                  )
                                }
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button
                            className="plain mood"
                            onClick={() => setFeeling(id)}
                          >
                            ☺ {r.feeling || '感受'}
                          </button>
                        ))}
                    </div>
                  );
                })}
                <div className="actions">
                  <button
                    onClick={() =>
                      w.state === 'ended'
                        ? numbers(
                            item,
                            item.sets.length,
                            weighted(e) ? '重量 kg' : '次数',
                          )
                        : save({ op: 'append', action }, () => remember(action))
                    }
                  >
                    ＋ {w.state === 'ended' ? '补录组' : '添加组'}
                  </button>
                  {canRecord && (
                    <button
                      disabled={!s.total || s.done === s.total}
                      onClick={() => complete(item)}
                    >
                      整动作完成
                    </button>
                  )}
                </div>
              </>
            )}
          </article>
        );
      })}
      <button className="wide" onClick={() => setSheet('picker')}>
        ＋ 添加动作
      </button>
      <div className="bottom actions">
        {template ? (
          <button className="primary" onClick={() => navigate()}>
            完成编辑
          </button>
        ) : w.state === 'draft' ? (
          <button className="primary" onClick={() => save({ op: 'confirm' })}>
            保存训练
          </button>
        ) : w.state === 'ready' ? (
          <button
            className="primary"
            onClick={() =>
              save({ op: 'start' }, () => {
                const next = w.items.find(unfinished);
                if (next) focus(next.id);
              })
            }
          >
            开始训练
          </button>
        ) : w.state === 'active' ? (
          <>
            {!done && (
              <button onClick={() => save({ op: 'cancel' })}>取消开始</button>
            )}
            <button
              className="primary"
              onClick={async () => {
                if (
                  done === total ||
                  (await ask('还有未完成组，确认提前结束？'))
                )
                  save({ op: 'finish', confirmed: true });
              }}
            >
              结束训练
            </button>
          </>
        ) : (
          <button className="primary" onClick={() => setSheet('settings')}>
            感受与时间
          </button>
        )}
      </div>
      {sheet === 'settings' && (
        <Settings
          w={w}
          save={save}
          day={day}
          navigate={navigate}
          close={close}
          zone={zone}
        />
      )}
      {sheet === 'picker' && (
        <Picker
          data={data}
          save={save}
          close={close}
          workout={w.items.map((i) => i.exercise.id)}
        />
      )}
      {sheet === 'history' && current && (
        <HistorySheet item={current} target={w.id} close={close} />
      )}
      {['次数', '重量 kg'].includes(sheet) && current && (
        <Numbers
          item={current}
          index={index}
          focus={sheet}
          save={save}
          close={close}
        />
      )}
    </div>
  );
}
