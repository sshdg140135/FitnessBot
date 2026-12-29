export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId: string | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ApiClient {
  constructor(private readonly baseUrl = '/api') {
    if (!/^\/(?!\/)[^\\\s?#]*$/.test(baseUrl)) {
      throw new Error('API base URL must be a same-origin path.');
    }
  }

  async get<T>(
    path: string,
    decode: (value: unknown) => T,
    signal?: AbortSignal,
  ): Promise<T> {
    if (!/^\/(?!\/)[^\\\s?#]*$/.test(path))
      throw new Error('API endpoint must be a relative path.');
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
      signal,
    });
    const requestId = response.headers.get('x-request-id');
    if (!response.ok) {
      throw new ApiError(
        `接口请求失败（HTTP ${response.status}）`,
        response.status,
        requestId,
      );
    }
    try {
      const body: unknown = await response.json();
      return decode(body);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      throw new ApiError('接口返回格式不正确', response.status, requestId);
    }
  }
}

export const apiClient = new ApiClient(
  import.meta.env.VITE_API_BASE_URL || '/api',
);
