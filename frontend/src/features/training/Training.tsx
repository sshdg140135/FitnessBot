import { Journal, quickOps } from './journal';
import { ask } from './ask';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiClient, ApiError } from '../../shared/api/client';
import { commit, view, type Data, type Save } from './model';
import { Home } from './Home';
import { Detail } from './Detail';
import './training.css';

function Login({
  submit,
}: {
  submit: (name: string, password: string) => void;
}) {
  function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    submit(String(fields.get('name')), String(fields.get('password')));
  }
  return (
    <div className="login">
      <form onSubmit={login}>
        <div className="mark">↗</div>
        <p className="kicker">FITNESSBOT　 /　训练日志</p>
        <h1>从这里开始</h1>
        <p>登录后查看你的训练日历</p>
        <label>
          账号
          <input name="name" autoComplete="username" required />
        </label>
        <label>
          密码
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <button className="primary wide">登录</button>
      </form>
    </div>
  );
}
export function Training() {
  const [params, setParams] = useSearchParams();
  const target = params.get('id') || '';
  const dayParam = params.get('day') || '';
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(dayParam) &&
    Number.isFinite(Date.parse(dayParam)) &&
    dayParam < '9999-12-01'
      ? dayParam
      : '';
  const [data, setData] = useState<Data>();
  const [auth, setAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const retry = useRef<(() => void) | undefined>(undefined);
  const lock = useRef(false);
  const generation = useRef(0);
  const journal = useRef<Journal | undefined>(undefined);
  const [pending, setPending] = useState(0);
  const [paused, setPaused] = useState(false);
  const [checking, setChecking] = useState(false);
  function bind(next: Data) {
    const q = new Journal(
      target,
      day,
      next,
      (data) => {
        if (journal.current !== q) return;
        setPending(q.entries.length);
        setPaused(q.paused);
        setData(data);
      },
      (e) => {
        if (journal.current !== q) return;
        setPending(q.entries.length);
        setPaused(true);
        if (e instanceof ApiError && e.status === 401) failed(e);
        else
          setError(
            q.conflict && e instanceof ApiError
              ? e.message
              : '网络异常，待保存操作已保留',
          );
      },
    );
    journal.current = q;
    setData(next);
    setPaused(false);
    setPending(0);
    if (target && next.workouts.some((w) => w.id === target) && q.restore()) {
      setPaused(true);
      setPending(q.entries.length);
      void recover(q);
    }
  }
  async function recover(q: Journal) {
    setChecking(true);
    setError('');
    try {
      await q.drain(true);
    } finally {
      setChecking(false);
    }
  }
  useEffect(() => {
    if (!pending) return;
    function warn(ev: BeforeUnloadEvent) {
      ev.preventDefault();
      ev.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);
  const selected = day || data?.today || '';
  function navigate(id = '', date = selected) {
    if (journal.current?.entries.length) {
      const q = journal.current;
      void run(async () => {
        if (await q.drain())
          setParams({ ...(date && { day: date }), ...(id && { id }) });
      });
      return;
    }
    setParams({ ...(date && { day: date }), ...(id && { id }) });
  }
  useEffect(() => {
    function expired() {
      setAuth(true);
    }
    window.addEventListener('fitness-session-expired', expired);
    return () => window.removeEventListener('fitness-session-expired', expired);
  }, []);
  function failed(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      setAuth(true);
      setError('');
      return;
    }
    setError(e instanceof ApiError ? e.message : '连接中断，请重试');
  }
  async function refresh() {
    const key = ++generation.current;
    try {
      const next = await view(day, target);
      if (key === generation.current) bind(next);
    } catch (e) {
      if (key === generation.current) failed(e);
    }
  }
  useEffect(() => {
    const previous = journal.current;
    if (previous?.entries.length && !previous.paused) {
      setBusy(true);
      let active = true;
      void previous.drain().then((ok) => {
        if (!active) return;
        setBusy(false);
        if (ok) void refresh();
        else
          setParams(
            { day: previous.day, id: previous.target },
            { replace: true },
          );
      });
      return () => {
        active = false;
        generation.current++;
      };
    } else void refresh();
    return () => {
      generation.current++;
    };
  }, [day, target]);
  useEffect(() => {
    function resume() {
      if (
        !lock.current &&
        !journal.current?.entries.length &&
        !document.hidden &&
        !auth &&
        !retry.current &&
        !document.querySelector('[role=dialog]')
      )
        void refresh();
    }
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, [day, target, auth]);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    generation.current++;
    try {
      await fn();
    } catch (e) {
      failed(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const save: Save = (fields, saved) => {
    if (!data || lock.current || retry.current) return;
    const current = data.workouts.find((w) => w.id === target);
    if (paused || checking) return;
    if (current && quickOps.has(String(fields.op))) {
      generation.current++;
      let q = journal.current;
      if (!q || q.target !== target || (!q.entries.length && q.base !== data)) {
        bind(data);
        q = journal.current;
      }
      if (!q || q.paused) return;
      try {
        q.enqueue(fields, current);
        setError('');
        saved?.(target);
      } catch (e) {
        setError(
          e instanceof DOMException
            ? '浏览器无法暂存，请检查存储空间'
            : e instanceof Error
              ? e.message
              : '操作未保存',
        );
      }
      return;
    }
    const request = {
      target,
      ...fields,
      request_id: crypto.randomUUID(),
      expected_version: data.version,
    };
    async function send(check = false) {
      await run(async () => {
        try {
          const q = journal.current;
          if (!check && q?.entries.length) {
            if (!(await q.drain())) return;
            request.expected_version = q.base.version;
          }
          let ack = check
            ? (await view(day, target, request.request_id)).ack
            : null;
          ack = ack || (await commit(request));
          const next = await view(
            day,
            ['define', 'favorite', 'archive'].includes(String(fields.op))
              ? target
              : ack.id || target,
          );
          bind(next);
          retry.current = undefined;
          saved?.(ack.id);
        } catch (e) {
          if (
            e instanceof ApiError &&
            [409, 422, 404, 403].includes(e.status)
          ) {
            retry.current = undefined;
            if (e.status === 409) await refresh();
            throw e;
          }
          retry.current = () => void send(true);
          if (e instanceof ApiError && e.status === 401) throw e;
          setError('保存结果待核对，重试会先检查收据');
        }
      });
    }
    void send();
  };
  function login(username: string, password: string) {
    void run(async () => {
      try {
        await apiClient.post('/v1/login', { username, password }, Boolean);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : '连接失败');
        return;
      }
      setAuth(false);
      await refresh();
      if (retry.current) setError('登录已恢复，请重试原操作');
    });
  }
  function logout() {
    void run(async () => {
      await apiClient.post('/v1/logout', {}, Boolean);
      retry.current = undefined;
      setData(undefined);
      setAuth(true);
      navigate('', '');
    });
  }
  const workout = data?.workouts.find((w) => w.id === target);
  return (
    <div className="training">
      <div
        hidden={auth}
        inert={busy || auth || paused || checking || !!retry.current}
      >
        {data ? (
          target ? (
            workout ? (
              <Detail
                key={target}
                data={data}
                workout={workout}
                save={save}
                navigate={navigate}
                day={selected}
              />
            ) : (
              <button onClick={() => navigate()}>返回日历</button>
            )
          ) : (
            <Home
              data={data}
              day={selected}
              navigate={navigate}
              logout={logout}
              save={save}
            />
          )
        ) : (
          <h1>从这里开始</h1>
        )}
      </div>
      {auth && (
        <div inert={busy}>
          <Login submit={login} />
        </div>
      )}
      {!!pending && !auth && !paused && (
        <small role="status" className="pending">
          {pending} 项待保存
        </small>
      )}
      {checking && !auth && <small className="pending">核对保存结果…</small>}
      {busy && (
        <div role="status" className="busy">
          同步中…
        </div>
      )}
      {error && (
        <div role="alert" className="alert">
          {error}{' '}
          {paused && journal.current && !auth ? (
            <>
              <p>以下操作待核对，暂未继续提交</p>
              <ol>
                {journal.current.entries.map((e) => (
                  <li key={e.request.request_id}>{e.label}</li>
                ))}
              </ol>
              <button
                disabled={checking}
                onClick={() => void recover(journal.current!)}
              >
                重试
              </button>
              {journal.current.conflict && (
                <button
                  disabled={checking}
                  onClick={async () => {
                    const q = journal.current;
                    if (
                      q &&
                      (await ask('放弃以上未保存操作，加载服务器最新记录？'))
                    ) {
                      setChecking(true);
                      try {
                        await q.discard();
                        setError('');
                      } catch (e) {
                        failed(e);
                      } finally {
                        setChecking(false);
                      }
                    }
                  }}
                >
                  放弃待保存操作
                </button>
              )}
            </>
          ) : retry.current && !auth ? (
            <button onClick={retry.current}>重试</button>
          ) : !data && !auth ? (
            <button
              onClick={() => {
                setError('');
                void refresh();
              }}
            >
              重新加载
            </button>
          ) : (
            <button onClick={() => setError('')}>知道了</button>
          )}
        </div>
      )}
    </div>
  );
}
