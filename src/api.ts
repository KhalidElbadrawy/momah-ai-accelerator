// Calls to this application's own server. Writes carry the X-MoMAH-Request header the server requires.
export interface Row<T> { id: string; version: number; data: T; updatedAt: string }
export interface DeletedRow { id: string; name: string; deletedAt: string }
export interface Status { ok: boolean; storage: 'postgres' | 'memory'; rafeeq: { ai: boolean; voice: boolean; media: boolean }; signIn: boolean }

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
  // Sends a picture or clip as it is. Returns the key to store on the journey.
  upload: async (file: File): Promise<string> => {
    let res: Response;
    try { res = await fetch('/api/media', { method: 'POST', headers: { 'x-momah-request': '1', 'content-type': file.type }, body: file }); }
    catch { throw new ApiError(0, 'offline'); }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, json.error || 'unavailable');
    return json.key as string;
  },
  // Sends a document for Rafeeq to read. The file goes to the AI model; nothing is stored.
  read: async <T>(kind: string, file: File): Promise<T> => {
    let res: Response;
    try { res = await fetch(`/api/rafeeq/read/${kind}`, { method: 'POST', headers: { 'x-momah-request': '1', 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) }, body: file }); }
    catch { throw new ApiError(0, 'offline'); }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, json.error || 'unavailable');
    return json as T;
  },
  rafeeq: <T>(action: 'journey' | 'narration' | 'voice' | 'scene' | 'picture' | 'clip' | 'scenario' | 'critique' | 'arabic' | 'message' | 'summary', body: unknown) => call<T>('POST', `/api/rafeeq/${action}`, body),
  mediaJob: <T>(job: string) => call<T>('GET', `/api/rafeeq/media/${job}`),
  restore: <T>(col: string, id: string) => call<{ item: Row<T> }>('POST', `/api/${col}/${id}/restore`).then(r => r.item)
};

export function errorMessage(e: unknown): string {
  const code = e instanceof ApiError ? e.code : '';
  if (code === 'offline') return 'The server could not be reached. Check your connection and try again.';
  if (code === 'conflict') return 'Someone else saved a newer version. The newer version is now shown; make your change again.';
  if (code === 'rate_limited') return 'Too many requests in a short time. Wait a few minutes and try again.';
  if (code === 'storage_unavailable') return 'The database is not answering. Nothing was lost on screen; try again shortly.';
  if (code === 'bad_media') return 'That file cannot be used. Upload a PNG, JPEG or WebP picture, or an MP4 clip.';
  if (code === 'voice_off') return 'Voice recording is switched off: no ElevenLabs key has been set on the server.';
  if (code === 'voice_key_rejected') return 'ElevenLabs did not accept the key set on the server.';
  if (code === 'voice_busy') return 'ElevenLabs is busy or out of credits. Try again later.';
  if (code === 'voice_unavailable') return 'The recording could not be made. Try again.';
  if (code === 'media_off') return 'Making pictures and clips is switched off: no ElevenLabs key has been set on the server.';
  if (code === 'media_key_rejected') return 'ElevenLabs did not accept the key set on the server.';
  if (code === 'media_busy') return 'ElevenLabs is busy. Try again shortly.';
  if (code === 'media_plan') return 'The ElevenLabs plan or credits on this account do not cover pictures and clips. Voice recording still works.';
  if (code === 'media_limit') return 'This server has reached its daily limit for new pictures and clips. Try again tomorrow, or upload one.';
  if (code === 'media_unavailable') return 'The picture could not be started. Try again.';
  if (code === 'ai_off') return 'Rafeeq cannot read documents: no AI key has been set on the server. A CSV or Excel file can still be imported, or type the items in.';
  if (code === 'bad_document') return 'That file cannot be read. Use a PDF, Word or PowerPoint file, or a PNG, JPEG or WebP picture.';
  if (code === 'document_too_large') return 'The file is larger than 10 MB.';
  if (code === 'too_many_pages') return 'The PDF has more than 50 pages. Send the pages that matter as a shorter file.';
  if (code === 'ai_declined') return 'The AI model declined to read this file. Type the items in, or use a spreadsheet.';
  if (code === 'ai_key_rejected') return 'The AI service did not accept the key set on the server.';
  if (code === 'ai_busy') return 'The AI service is busy. Try again in a few minutes.';
  if (code === 'ai_unavailable') return 'Rafeeq could not read the file this time. Try again, or use a spreadsheet.';
  if (code === 'too_long') return 'The script is too long to record. Keep it under 1,200 characters.';
  if (code === 'too_large') return 'This initiative is too large to save.';
  return 'Something went wrong on the server. Try again.';
}
