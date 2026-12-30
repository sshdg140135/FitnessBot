import { ask } from './ask';
import { useState } from 'react';
import { Sheet } from './Sheet';
import { type Data, type Definition, type Exercise, type Save } from './model';

const rules: Record<string, string> = {
  总重: '重量 · 总重 × 次数',
  双侧: '同步哑铃 · 单只重量 × 2',
  单侧: '单侧重量和次数 · 两侧算一组',
  仅次数: '自重 · 只计次数',
  体重: '自重 · 体重 × 次数',
  加重: '自重 + 额外负重',
  辅助: '自重 − 辅助重量',
};
function Editor({
  data,
  initial,
  save,
  close,
  chosen,
}: {
  data: Data;
  initial: Partial<Exercise>;
  save: Save;
  close: () => void;
  chosen: (id: string) => void;
}) {
  const { id, builtin, ...values } = initial;
  const [form, set] = useState<Definition>({
    name: '',
    alias: '',
    muscle: '胸大肌',
    gear: '杠铃',
    rule: '总重',
    note: '',
    secondary: [],
    ...values,
  });
  const locked = !!builtin || data.locked.includes(id || '');
  const [copy, setCopy] = useState(false);
  const frozen = locked && !copy;
  const read = !!builtin && !copy;
  const muscles = Object.keys(data.muscles);
  async function submit() {
    const editing = copy ? '' : id || '';
    if (
      data.exercises.some(
        (e) => e.id !== editing && e.name === form.name.trim(),
      ) &&
      !(await ask('已有同名动作，仍要保存？'))
    )
      return;
    save({ op: 'define', action: editing, definition: form }, (key) => {
      if (!editing) chosen(key);
      close();
    });
  }
  return (
    <Sheet
      title={copy ? '复制为自定义动作' : id ? '动作详情' : '新建动作'}
      close={close}
    >
      {frozen && (
        <p>
          {read ? '内置动作' : '已有完成记录，计量、主肌群和器械锁定'} ·
          可复制后修改
        </p>
      )}
      <label>
        名称
        <input
          disabled={read}
          value={form.name}
          onChange={(e) => set({ ...form, name: e.target.value })}
        />
      </label>
      <label>
        别名
        <input
          disabled={read}
          value={form.alias}
          onChange={(e) => set({ ...form, alias: e.target.value })}
        />
      </label>
      <label>
        主要肌群
        <select
          disabled={frozen}
          value={form.muscle}
          onChange={(e) =>
            set({
              ...form,
              muscle: e.target.value,
              secondary: form.secondary.filter((s) => s !== e.target.value),
            })
          }
        >
          {muscles.map((m) => (
            <option key={m} value={m}>
              {data.muscles[m]} · {m}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>次要肌群 · {form.secondary.join('、') || '选填'}</summary>
        <div className="chips">
          {muscles
            .filter((m) => m !== form.muscle)
            .map((m) => (
              <button
                key={m}
                disabled={read}
                aria-pressed={form.secondary.includes(m)}
                onClick={() =>
                  set({
                    ...form,
                    secondary: form.secondary.includes(m)
                      ? form.secondary.filter((s) => s !== m)
                      : [...form.secondary, m],
                  })
                }
              >
                {m}
              </button>
            ))}
        </div>
      </details>
      <label>
        器械
        <select
          disabled={frozen}
          value={form.gear}
          onChange={(e) =>
            set({
              ...form,
              gear: e.target.value,
              rule: form.rule === '双侧' ? '总重' : form.rule,
            })
          }
        >
          {data.gear.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <label>
        记录与容量
        <select
          disabled={frozen}
          value={form.rule}
          onChange={(e) => set({ ...form, rule: e.target.value })}
        >
          {Object.entries(rules)
            .filter(([r]) => r !== '双侧' || form.gear === '哑铃')
            .map(([r, n]) => (
              <option key={r} value={r}>
                {n}
              </option>
            ))}
        </select>
      </label>
      <label>
        备注
        <input
          disabled={read}
          value={form.note}
          onChange={(e) => set({ ...form, note: e.target.value })}
        />
      </label>
      <div className="actions">
        {id && !copy && (
          <button
            onClick={() => {
              setCopy(true);
              set({ ...form, name: form.name + ' 副本' });
            }}
          >
            复制为自定义
          </button>
        )}
        {id && !copy && !builtin && (
          <button
            onClick={async () => {
              if (await ask('从动作库移除？历史记录将保留。'))
                save({ op: 'archive', action: id }, close);
            }}
          >
            删除
          </button>
        )}
        {!read && (
          <button
            className="primary"
            disabled={!form.name.trim()}
            onClick={submit}
          >
            保存动作
          </button>
        )}
      </div>
    </Sheet>
  );
}
export function Picker({
  data,
  save,
  close,
  workout,
}: {
  data: Data;
  save: Save;
  close: () => void;
  workout?: string[];
}) {
  const [query, setQuery] = useState('');
  const [part, setPart] = useState('');
  const [gear, setGear] = useState('');
  const [tab, setTab] = useState('全部');
  const [selected, select] = useState<string[]>([]);
  const [editor, edit] = useState<Partial<Exercise>>();
  const [tip, setTip] = useState('');
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  const list = (
    tab === '最近'
      ? data.recent.flatMap((id) => byId.get(id) || [])
      : data.exercises
  ).filter(
    (e) =>
      (!gear || e.gear === gear) &&
      (!part || data.muscles[e.muscle] === part) &&
      (e.name + e.alias).toLowerCase().includes(query.trim().toLowerCase()) &&
      (tab !== '收藏' || data.favorites.includes(e.id)) &&
      (tab !== '自建' || !e.builtin),
  );
  function add(id: string) {
    setTip(
      selected.includes(id) || workout?.includes(id)
        ? '已重复选择，将分别记录'
        : '',
    );
    select([...selected, id]);
  }
  const ids = selected.filter((id) => byId.has(id));
  return (
    <Sheet title={workout ? '选择动作' : '动作库'} close={close}>
      <div className="filters">
        <input
          placeholder="搜索名称或别名"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="actions">
          <select
            aria-label="部位"
            value={part}
            onChange={(e) => setPart(e.target.value)}
          >
            <option value="">全部部位</option>
            {[...new Set(Object.values(data.muscles))].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select
            aria-label="器械"
            value={gear}
            onChange={(e) => setGear(e.target.value)}
          >
            <option value="">全部器械</option>
            {data.gear.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
        <div className="actions">
          {['全部', '最近', '收藏', '自建'].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
          <button onClick={() => edit({ name: query })}>＋ 新建</button>
        </div>
      </div>
      <div className="exerciseList">
        {list.map((e) => (
          <div key={e.id} className="pick">
            <button
              aria-label={'收藏' + e.name}
              onClick={() => save({ op: 'favorite', action: e.id })}
            >
              {data.favorites.includes(e.id) ? '★' : '☆'}
            </button>
            <button
              className="grow"
              onClick={() => (workout ? add(e.id) : edit(e))}
            >
              {e.name}
              <small>
                {e.muscle} · {e.gear} · {e.rule}
              </small>
            </button>
            <button aria-label={e.name + '详情'} onClick={() => edit(e)}>
              ···
            </button>
          </div>
        ))}
        {!list.length && <p>没有匹配的动作</p>}
      </div>
      {workout && (
        <div className="selection">
          <small>{tip}</small>
          <div className="strip">
            {ids.map((id, n) => (
              <button
                key={n}
                onClick={() => select(ids.filter((_, i) => i !== n))}
              >
                {byId.get(id)?.name} ×
              </button>
            ))}
          </div>
          <button
            className="primary wide"
            disabled={!ids.length}
            onClick={() => save({ op: 'add', ids }, close)}
          >
            添加所选 · {ids.length}
          </button>
        </div>
      )}
      {editor && (
        <Editor
          data={data}
          initial={editor}
          save={save}
          close={() => edit(undefined)}
          chosen={add}
        />
      )}
    </Sheet>
  );
}
