// Calls to this application's own server. Writes carry the X-MoMAH-Request header the server requires.
export interface Row<T> { id: string; version: number; data: T; updatedAt: string }
export interface DeletedRow { id: string; name: string; deletedAt: string }
export interface Status { ok: boolean; storage: 'postgres' | 'memory'; rafeeq: boolean; signIn: boolean }

export class ApiError extends Error {
  constructor(public status: number, public code: string, public current?: unknown) { super(code); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: method === 'GET' ? {} : { 'x-momah-request': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, json.error || 'unavailable', json.current);
  return json as T;
}

export const api = {
  status: () => call<Status>('GET', '/api/status'),
  list: <T>(col: string) => call<{ items: Row<T>[] }>('GET', `/api/${col}`).then(r => r.items),
  deleted: (col: string) => call<{ items: DeletedRow[] }>('GET', `/api/${col}/deleted`).then(r => r.items),
  save: <T>(col: string, id: string, data: T, baseVersion: number | null) => call<{ version: number }>('PUT', `/api/${col}/${id}`, { data, baseVersion }),
  remove: (col: string, id: string) => call<{ removed: boolean }>('DELETE', `/api/${col}/${id}`),
  restore: <T>(col: string, id: string) => call<{ item: Row<T> }>('POST', `/api/${col}/${id}/restore`).then(r => r.item)
};

export function errorMessage(e: unknown): string {
  const code = e instanceof ApiError ? e.code : '';
  if (code === 'offline') return 'The server could not be reached. Check your connection and try again.';
  if (code === 'conflict') return 'Someone else saved a newer version. The newer version is now shown; make your change again.';
  if (code === 'rate_limited') return 'Too many saves in a short time. Wait a few minutes and try again.';
  if (code === 'storage_unavailable') return 'The database is not answering. Nothing was lost on screen; try again shortly.';
  if (code === 'too_large') return 'This initiative is too large to save.';
  return 'Something went wrong on the server. Try again.';
}
