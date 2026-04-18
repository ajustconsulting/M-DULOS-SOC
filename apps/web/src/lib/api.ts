const TOKEN_KEY = 'dns_mgr_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export type ApiError = { error: string };

async function parseBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function resolveAuthHeaderToken(
  init: RequestInit & { token?: string | null; skipAuth?: boolean },
): string | null {
  if (init.skipAuth) return null;
  if (Object.prototype.hasOwnProperty.call(init, 'token')) {
    return init.token ?? null;
  }
  return getStoredToken();
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { token?: string | null; skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth: _skip, token: _explicitToken, ...fetchInit } = init;
  const headers = new Headers(fetchInit.headers);
  const token = resolveAuthHeaderToken(init);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(path, { ...fetchInit, headers });
  const body = await parseBody(res);
  if (!res.ok) {
    const msg =
      typeof body === 'object' && body !== null && 'error' in body
        ? String((body as ApiError).error)
        : `Erro HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body as T;
}
