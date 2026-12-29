import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}
describe('basic routes and health page', () => {
  it('renders the home route', () => {
    renderRoute('/');
    expect(
      screen.getByRole('heading', { name: '从这里开始' }),
    ).toBeInTheDocument();
  });
  it('renders client-side 404', () => {
    renderRoute('/missing');
    expect(
      screen.getByRole('heading', { name: '页面不存在' }),
    ).toBeInTheDocument();
  });
  it('renders the decoded health result', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ status: 'ok', service: 'fitnessbot-api' }),
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderRoute('/system');
    expect(await screen.findByText('服务运行正常')).toBeInTheDocument();
    expect(screen.getByText('fitnessbot-api')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.any(Object));
  });
  it('shows failure and can retry successfully', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status: 'ok', service: 'fitnessbot-api' }),
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderRoute('/system');
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503');
    fireEvent.click(screen.getByRole('button', { name: '重新检查' }));
    expect(await screen.findByText('服务运行正常')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
