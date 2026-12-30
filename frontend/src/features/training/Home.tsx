import { ask } from './ask';
import { useState } from 'react';
import {
  type Data,
  type Save,
  type Workout,
  states,
  summary,
  view,
} from './model';
import { Sheet } from './Sheet';
import { Picker } from './Picker';

function monthDate(day: string, offset: number, n = 1) {
  const base = new Date(day.slice(0, 7) + '-01T00:00Z');
  base.setUTCMonth(base.getUTCMonth() + offset, n);
  return base.toISOString().slice(0, 10);
}
export function Home({
  day,
  data,
  navigate,
  save,
  logout,
}: {
  day: string;
  data: Data;
  navigate: (id?: string, day?: string) => void;
  save: Save;
  logout: () => void;
}) {
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<Workout[]>([]);
  const [lookup, setLookup] = useState('');
  const [status, setStatus] = useState('');
  const all = data.workouts.filter((w) => w.kind === 'workout');
  const today = all.filter((w) => w.day === day);
  const review = all
    .filter((w) => w.review)
    .sort((a, b) => (b.end || '').localeCompare(a.end || ''))[0];
  const templates = data.workouts
    .filter((w) => w.kind === 'template' && w.name.includes(query))
    .sort((a, b) => (b.used || '').localeCompare(a.used || ''));
  const month = day.slice(0, 7);
  const start = (new Date(month + '-01T00:00Z').getUTCDay() + 6) % 7;
  const count = Number(monthDate(day, 1, 0).slice(-2));
  function close() {
    setPanel('');
    setQuery('');
  }
  function open(id: string) {
    navigate(id, day);
  }
  function create(op: string, target = '') {
    save({ op, day, target }, open);
  }
  async function lookupMonth(value: string) {
    setLookup(value);
    setSource([]);
    if (!value) return;
    setStatus('查询中…');
    try {
      const result = await view(value + '-01');
      const past = result.workouts
        .filter((w) => w.state === 'ended' && w.day.startsWith(value))
        .sort((a, b) => b.day.localeCompare(a.day));
      setSource(past);
      setStatus(past.length ? '' : '本月没有已结束的训练');
    } catch {
      setStatus('查询失败，请重新选择月份');
    }
  }
  return (
    <div className="home">
      <div className="bar">
        <div>
          <div className="kicker">FITNESSBOT</div>
          <h1>训练日历</h1>
        </div>
        <button aria-label="我的" onClick={() => setPanel('我的')}>
          我的 ↗
        </button>
      </div>
      <div className="calendar">
        <div className="bar">
          <button
            aria-label="上个月"
            onClick={() => navigate('', monthDate(day, -1))}
          >
            ‹
          </button>
          <strong>{month.replace('-', ' 年 ')} 月</strong>
          <button
            aria-label="下个月"
            onClick={() => navigate('', monthDate(day, 1))}
          >
            ›
          </button>
          <button onClick={() => navigate('', data.today)}>今天</button>
        </div>
        <div className="grid">
          {[...'一二三四五六日'].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length: start }, (_, i) => (
            <span key={i} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const value = monthDate(day, 0, i + 1);
            const marked = all.some((w) => w.day === value);
            return (
              <button
                key={value}
                aria-label={value}
                aria-pressed={value === day}
                className={
                  (marked ? 'marked ' : '') +
                  (value === data.today ? 'today' : '')
                }
                onClick={() => navigate('', value)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      {review && (
        <div className="tile review">
          <strong>训练回顾 · {review.name}</strong>
          <p>
            {review.day}　已完成 {summary(review.items).done}/
            {summary(review.items).total} 组
          </p>
          {review.items
            .filter((i) => i.stats.done < i.stats.total)
            .map((i) => (
              <div key={i.id}>
                {i.exercise.name}　{i.stats.done}/{i.stats.total}
              </div>
            ))}
          <div className="actions">
            <button
              onClick={async () => {
                if (await ask('按当前数值补全剩余组？'))
                  save({ op: 'fill', target: review.id, confirmed: true });
              }}
            >
              按当前数值补全
            </button>
            <button onClick={() => open(review.id)}>查看并修改</button>
            <button onClick={() => save({ op: 'dismiss', target: review.id })}>
              保持现状
            </button>
          </div>
        </div>
      )}
      <div className="bar">
        <h2>
          {day === data.today ? '今天' : day.slice(5).replace('-', ' / ')} ·{' '}
          {today.length} 次训练
        </h2>
        <button onClick={() => setPanel('训练模板')}>模板库</button>
      </div>
      {today.map((w) => {
        const s = summary(w.items);
        return (
          <button
            key={w.id}
            className="tile wide record"
            onClick={() => open(w.id)}
          >
            <div className="bar">
              <strong>{w.name || '未命名训练'}</strong>
              <span className="badge">{states[w.state]}</span>
            </div>
            <p>
              {w.items.map((i) => i.exercise.name).join(' · ') ||
                '添加动作，完善安排'}
            </p>
            {s.total > 0 && (
              <>
                <progress max={s.total} value={s.done} />
                <small>
                  {s.done} / {s.total} 组　{s.volume}
                </small>
              </>
            )}
          </button>
        );
      })}
      {!today.length && (
        <div className="empty">还没有安排，开始一场新训练吧</div>
      )}
      <button className="primary wide" onClick={() => create('create')}>
        ＋ 新建训练
      </button>
      <div className="actions">
        <button
          onClick={() => {
            setPanel('复制历史');
            void lookupMonth(data.today.slice(0, 7));
          }}
        >
          复制历史
        </button>
        {day < data.today && (
          <button onClick={() => create('backfill')}>补录训练</button>
        )}
        <button onClick={() => setPanel('动作库')}>动作库</button>
      </div>
      {panel === '动作库' ? (
        <Picker data={data} close={close} save={save} />
      ) : (
        panel && (
          <Sheet title={panel} close={close}>
            {panel === '我的' && (
              <div className="actions">
                <button onClick={() => setPanel('训练模板')}>训练模板</button>
                <button onClick={logout}>退出登录</button>
              </div>
            )}
            {panel === '复制历史' && (
              <>
                <label>
                  选择历史月份
                  <input
                    type="month"
                    value={lookup}
                    onChange={(e) => void lookupMonth(e.target.value)}
                  />
                </label>
                <p>{status}</p>
                {source.map((w) => (
                  <button
                    className="wide tile"
                    key={w.id}
                    onClick={() => create('copy', w.id)}
                  >
                    {w.day} · {w.name} → {day}
                  </button>
                ))}
              </>
            )}
            {panel === '训练模板' && (
              <>
                <input
                  placeholder="搜索模板"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  className="primary wide"
                  onClick={() => create('template')}
                >
                  ＋ 新建模板
                </button>
                {templates.map((w) => (
                  <div className="tile" key={w.id}>
                    <strong>{w.name || '未命名模板'}</strong>
                    <p>
                      {w.part} · {w.items.length} 个动作
                    </p>
                    <div className="actions">
                      <button onClick={() => create('copy', w.id)}>使用</button>
                      <button onClick={() => open(w.id)}>编辑</button>
                      <button onClick={() => create('template', w.id)}>
                        复制
                      </button>
                      <button
                        onClick={async () => {
                          if (await ask('删除此模板？'))
                            save({
                              op: 'delete',
                              target: w.id,
                              confirmed: true,
                            });
                        }}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </Sheet>
        )
      )}
    </div>
  );
}
