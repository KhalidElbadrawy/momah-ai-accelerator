// Making pictures and clips: what is sent to ElevenLabs, how the result is kept, and the limits.
// ElevenLabs itself is replaced by a stand-in here; nothing leaves this machine.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clipPrompt, mediaStudio, picturePrompt } from '../server/media.ts';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('media studio', () => {
  let calls: { url: string; init?: RequestInit }[], answers: ((url: string) => Response)[];
  const kept = new Map<string, { type: string; data: Buffer }>();
  const put = async (id: string, type: string, data: Buffer) => { kept.set(id, { type, data }); };
  beforeEach(() => {
    calls = []; answers = []; kept.clear();
    process.env.ELEVENLABS_API_KEY = 'test-key';
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => { calls.push({ url: String(url), init }); return answers.shift()!(String(url)); });
  });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.ELEVENLABS_API_KEY; });

  it('wraps the scene in the house style and keeps the restrictions', () => {
    const p = picturePrompt('a desk with a permit file');
    expect(p).toContain('isometric');
    expect(p).toContain('No text');
    expect(p.endsWith('a desk with a permit file')).toBe(true);
    expect(clipPrompt('x', true)).not.toContain('isometric');
    expect(clipPrompt('x', false)).toContain('isometric');
  });

  it('starts a picture, waits, then keeps the file in its own store', async () => {
    const studio = mediaStudio(put);
    answers.push(() => json({ id: 'gen_12345678', status: 'pending' }));
    const job = await studio.start('picture', 'a desk with a permit file');
    expect(calls[0].url).toBe('https://api.elevenlabs.io/v1/flows/image');
    expect((calls[0].init!.headers as Record<string, string>)['xi-api-key']).toBe('test-key');
    const sent = JSON.parse(String(calls[0].init!.body));
    expect(sent).toMatchObject({ aspect_ratio: '16:9', resolution: '1K' });
    expect(sent.prompt).toContain('a desk with a permit file');

    answers.push(() => json({ id: 'gen_12345678', status: 'generating' }));
    expect(await studio.check(job)).toEqual({ status: 'working' });
    answers.push(() => json({ id: 'gen_12345678', status: 'completed', content_mime_type: 'image/png', content_url: 'https://files.example/x.png' }), () => new Response(PNG));
    const done = await studio.check(job) as { status: string; key: string };
    expect(done.status).toBe('done');
    expect(done.key).toMatch(/^media:i[0-9a-f]{32}$/);
    expect(kept.get(done.key.slice(6))).toEqual({ type: 'image/png', data: PNG });
    expect(calls[3].init?.headers).toBeUndefined();   // the key is not sent to the file host
    const n = calls.length;
    expect(await studio.check(job)).toEqual(done);    // asked again: no new call, no second copy
    expect(calls.length).toBe(n);
    expect(await studio.check('gunknown')).toBeNull();
  });

  it('animates a picture from its first frame, without sound', async () => {
    const studio = mediaStudio(put);
    answers.push(() => json({ id: 'gen_abcdefgh', status: 'pending' }));
    await studio.start('clip', 'a desk', { frame: { type: 'image/png', data: PNG } });
    expect(calls[0].url).toBe('https://api.elevenlabs.io/v1/flows/video');
    expect(JSON.parse(String(calls[0].init!.body))).toMatchObject({ duration_secs: 5, generate_audio: false, start_frame: { type: 'inline_base64', mime_type: 'image/png', content_base64: PNG.toString('base64') } });
  });

  it('reports a declined scene and a wrong file type as failures', async () => {
    const studio = mediaStudio(put);
    answers.push(() => json({ id: 'gen_11111111' }), () => json({ status: 'failed', failure_reason: 'moderated', error_message: 'no' }));
    expect(await studio.check(await studio.start('picture', 'a scene'))).toEqual({ status: 'failed', reason: 'moderated' });
    answers.push(() => json({ id: 'gen_22222222' }), () => json({ status: 'completed', content_mime_type: 'video/mp4', content_url: 'https://files.example/x.mp4' }));
    expect(await studio.check(await studio.start('picture', 'a scene'))).toEqual({ status: 'failed', reason: 'failed' });
    expect(kept.size).toBe(0);
  });

  it('names a rejected key, and stops at the daily limit without calling out', async () => {
    const studio = mediaStudio(put, 1);
    answers.push(() => json({ detail: 'bad key' }, 401));
    await expect(studio.start('picture', 'a scene')).rejects.toMatchObject({ code: 'media_key_rejected' });
    answers.push(() => json({ id: 'gen_33333333' }));
    await studio.start('picture', 'a scene');
    const n = calls.length;
    await expect(studio.start('picture', 'a scene')).rejects.toMatchObject({ code: 'media_limit' });
    expect(calls.length).toBe(n);
  });

  it('tells a plan that does not cover pictures apart from a busy service', async () => {
    const studio = mediaStudio(put);
    answers.push(() => json({ detail: { code: 'paid_plan_required' } }, 402));
    await expect(studio.start('picture', 'a scene')).rejects.toMatchObject({ code: 'media_plan' });
    answers.push(() => json({ detail: 'slow down' }, 429));
    await expect(studio.start('clip', 'a scene')).rejects.toMatchObject({ code: 'media_busy' });
  });
});
