import { ask } from './ask';
import { useEffect, useState } from 'react';
import { apiClient } from '../../shared/api/client';
import {
  type Workout,
  type Save,
  type Item,
  type History,
  type Fields,
  weighted,
  localTime,
} from './model';
import { Sheet } from './Sheet';

const trainingTextLimit = 200;

function TrainingTime({
  label,
  value,
  readOnly = false,
  onChange,
}: {
  label: '开始' | '结束';
  value: string;
  readOnly?: boolean;
  onChange: (value: string) => void;
}) {
  const [date = '', time = ''] = value.split('T');
  return (
    <fieldset>
      <legend>{label}时间</legend>
      <input
        aria-label={label + '日期'}
        type="date"
        value={date}
        readOnly={readOnly}
        aria-invalid={!date && !!time}
        onChange={(e) =>
          onChange(e.target.value ? e.target.value + 'T' + time : '')
        }
      />
      <input
        aria-label={label + '时间'}
        type="time"
        value={time}
        readOnly={readOnly}
        aria-invalid={!time && !!date}
        onChange={(e) =>
          onChange(e.target.value ? date + 'T' + e.target.value : '')
        }
      />
    </fieldset>
  );
}

export function HistorySheet({
  item,
  target,
  close,
}: {
  item: Item;
  target: string;
  close: () => void;
}) {
  const [history, set] = useState<History>({ history: [], more: false });
  const [status, message] = useState('查询中…');
  function load(offset: number) {
    message('查询中…');
    const query = new URLSearchParams({
      exercise: item.exercise.id,
      target,
      offset: String(offset),
    });
    apiClient
      .get('/v1/training?' + query, (raw) => {
        const result = raw as History;
        if (!Array.isArray(result.history)) throw Error();
        return result;
      })
      .then((result) => {
        set((prev) => ({
          ...result,
          history: offset
            ? [...prev.history, ...result.history]
            : result.history,
        }));
        message(result.history.length ? '' : '还没有历史成绩');
      })
      .catch(() => message('查询失败'));
  }
  useEffect(() => load(0), []);
  return (
    <Sheet half title={item.exercise.name + ' · 历史记录'} close={close}>
      {history.history.map((w) => (
        <div key={w.id} className="tile">
          <strong>
            {w.day} · {w.name}
          </strong>
          <p>
            {w.sets
              .map(
                (s) => (s.kg === null ? '' : s.kg + ' kg × ') + s.reps + ' 次',
              )
              .join('　/　')}
          </p>
        </div>
      ))}
      {status && <p>{status}</p>}
      {(history.more || status === '查询失败') && (
        <button
          disabled={status === '查询中…'}
          onClick={() => load(history.history.length)}
        >
          查看更多
        </button>
      )}
    </Sheet>
  );
}

export function Numbers({
  item,
  index,
  focus,
  save,
  close,
}: {
  item: Item;
  index: number;
  focus: string;
  save: Save;
  close: () => void;
}) {
  const row = item.sets[index];
  const seed = row ?? item.sets.at(-1);
  const [kg, k] = useState(String(seed?.kg ?? ''));
  const [reps, r] = useState(String(seed?.reps ?? ''));
  const weight = weighted(item.exercise);
  function field(
    label: string,
    value: string,
    update: (s: string) => void,
    step: number,
  ) {
    return (
      <label>
        {label}
        <div className="actions">
          <button
            type="button"
            onClick={() => update(String(Math.max(0, Number(value) - step)))}
          >
            −{step}
          </button>
          <input
            autoFocus={label === focus}
            type="number"
            min={step === 1 ? 1 : 0}
            step={step === 1 ? 1 : 'any'}
            inputMode={step === 1 ? 'numeric' : 'decimal'}
            value={value}
            onFocus={(e) => e.target.select()}
            onChange={(e) => update(e.target.value)}
          />
          <button
            type="button"
            onClick={() => update(String(Number(value) + step))}
          >
            +{step}
          </button>
        </div>
      </label>
    );
  }
  return (
    <Sheet
      title={item.exercise.name + ' · 第 ' + (index + 1) + ' 组'}
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(
            {
              op: row ? 'values' : 'append',
              action: item.id,
              index,
              values: {
                kg: kg === '' ? null : Number(kg),
                reps: reps === '' ? null : Number(reps),
              },
            },
            close,
          );
        }}
      >
        {weight && field('重量 kg', kg, k, 1.25)}
        {field('次数', reps, r, 1)}
        {weight && (
          <div className="actions">
            {[-2.5, 2.5, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => k(String(Math.max(0, Number(kg) + n)))}
              >
                {n > 0 ? '+' : ''}
                {n} kg
              </button>
            ))}
          </div>
        )}
        <button
          className="primary wide"
          disabled={(!row || row.done) && (!reps || (weight && !kg))}
        >
          保存数值
        </button>
      </form>
    </Sheet>
  );
}

export function Settings({
  w,
  zone,
  save,
  close,
  navigate,
  day,
}: {
  w: Workout;
  zone: string;
  save: Save;
  close: () => void;
  navigate: (id?: string, day?: string) => void;
  day: string;
}) {
  const template = w.kind === 'template';
  const ended = !template && w.state === 'ended';
  const canEditStart = ended && w.started_by === 'backfill';
  const savedStart = localTime(w.start, zone);
  const savedEnd = localTime(w.end, zone);
  const [asTemplate, setTemplate] = useState(false);
  const [name, setName] = useState(w.name);
  const [part, setPart] = useState(w.part);
  const [note, setNote] = useState(w.note);
  const [date, setDate] = useState(w.day);
  const [start, setStart] = useState(savedStart);
  const [end, setEnd] = useState(savedEnd);
  const [feel, setFeel] = useState(w.feeling);
  const [plan, setPlan] = useState(
    w.items.map((i) => i.sets.map((r) => ({ kg: r.kg, reps: r.reps }))),
  );
  const startDay = ended ? start.split('T')[0] : '';
  const trainingDay = startDay || date;
  const incompleteTime = [start, end].some(
    (value) => value.startsWith('T') || value.endsWith('T'),
  );
  function submit() {
    if (asTemplate) {
      save({ op: 'template', name, part, plan }, (id) => navigate(id, day));
      return;
    }
    const fields: Fields = { op: 'edit', name, part, note };
    if (!template) fields.day = trainingDay;
    if (ended) {
      fields.feeling = feel;
      // The service shifts existing timestamps when the record moves to another day.
      if (end !== savedEnd || (startDay && trainingDay !== w.day && end))
        fields.end = end ? end + zone : null;
      if (canEditStart && start !== savedStart)
        fields.start = start ? start + zone : null;
    }
    save(fields, () => {
      close();
      if (trainingDay && trainingDay !== w.day) navigate(w.id, trainingDay);
    });
  }
  const actions = (
    <>
      <button
        className="primary wide"
        onClick={submit}
        disabled={ended && !asTemplate && incompleteTime}
      >
        {asTemplate ? '确认保存模板' : '保存修改'}
      </button>
      {!asTemplate && (
        <div className="actions">
          {!template && (
            <button onClick={() => setTemplate(true)}>保存为模板</button>
          )}
          <button
            onClick={() =>
              save({ op: template ? 'template' : 'copy', day }, (id) =>
                navigate(id, day),
              )
            }
          >
            复制{template ? '模板' : '训练'}
          </button>
          <button
            className="danger"
            onClick={async () => {
              if (await ask('确认删除整份记录？'))
                save({ op: 'delete', confirmed: true }, () => navigate());
            }}
          >
            删除{template ? '模板' : '训练'}
          </button>
        </div>
      )}
    </>
  );
  return (
    <Sheet
      title={asTemplate ? '保存为模板' : template ? '编辑模板' : '训练设置'}
      close={close}
      footer={ended ? actions : undefined}
    >
      <div className="settingsIdentity">
        <label>
          名称
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          训练部位
          <input value={part} onChange={(e) => setPart(e.target.value)} />
        </label>
      </div>
      {asTemplate ? (
        w.items.map((i, n) => (
          <div key={i.id}>
            <strong>{i.exercise.name}</strong>
            {plan[n]?.map((s, j) => (
              <div key={j} className="actions">
                {(['kg', 'reps'] as const).map((key) =>
                  key === 'kg' && !weighted(i.exercise) ? null : (
                    <input
                      aria-label={key}
                      key={key}
                      type="number"
                      placeholder={key}
                      value={s[key] ?? ''}
                      onChange={(e) => {
                        const next = structuredClone(plan);
                        const value = next[n]?.[j];
                        if (value)
                          value[key] =
                            e.target.value === ''
                              ? null
                              : Number(e.target.value);
                        setPlan(next);
                      }}
                    />
                  ),
                )}
                <button
                  onClick={() => {
                    const next = structuredClone(plan);
                    next[n]?.splice(j, 1);
                    setPlan(next);
                  }}
                >
                  删除组
                </button>
              </div>
            ))}
          </div>
        ))
      ) : (
        <>
          {!template && !startDay && (
            <label>
              训练日期
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          )}
          {ended && (
            <div className="settingsTimes">
              <TrainingTime
                label="开始"
                value={start}
                readOnly={!canEditStart}
                onChange={setStart}
              />
              <TrainingTime label="结束" value={end} onChange={setEnd} />
            </div>
          )}
          <div className="settingsNotes">
            <label>
              备注
              <textarea
                value={note}
                maxLength={
                  ended ? Math.max(trainingTextLimit, note.length) : undefined
                }
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            {ended && (
              <label>
                整次训练感受
                <textarea
                  value={feel}
                  maxLength={Math.max(trainingTextLimit, feel.length)}
                  onChange={(e) => setFeel(e.target.value)}
                />
              </label>
            )}
          </div>
        </>
      )}
      {!ended && actions}
    </Sheet>
  );
}
