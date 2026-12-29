import { useEffect, useState } from 'react';
import { getHealth } from './api';

type HealthState =
  | { kind: 'loading' }
  | { kind: 'success'; service: string }
  | { kind: 'error'; message: string };

export function SystemPage() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<HealthState>({ kind: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    getHealth(controller.signal)
      .then((health) => {
        if (!controller.signal.aborted)
          setState({ kind: 'success', service: health.service });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            kind: 'error',
            message:
              error instanceof Error
                ? error.message
                : '无法连接服务，请稍后重试。',
          });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  return (
    <section>
      <p className="eyebrow">连接检查</p>
      <h1>系统状态</h1>
      {state.kind === 'loading' && <p role="status">正在检查服务…</p>}
      {state.kind === 'success' && (
        <div className="status-card" role="status">
          <strong>服务运行正常</strong>
          <p>{state.service}</p>
        </div>
      )}
      {state.kind === 'error' && <p role="alert">{state.message}</p>}
      <button
        disabled={state.kind === 'loading'}
        onClick={() => {
          setState({ kind: 'loading' });
          setAttempt((value) => value + 1);
        }}
      >
        重新检查
      </button>
    </section>
  );
}
