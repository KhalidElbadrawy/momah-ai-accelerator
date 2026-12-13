// Pictures and short clips for journeys, made inside the builder. The designer describes a scene;
// this server asks ElevenLabs to render it in the house style, keeps the result in its own media
// store and hands back a key. The browser never talks to ElevenLabs and never sees the key.
//   ELEVENLABS_API_KEY        switches this on (set in the host's environment, never in the repository)
//   ELEVENLABS_IMAGE_MODEL    optional, default gpt-image-2.5-sunburst
//   ELEVENLABS_VIDEO_MODEL    optional, default bytedance-seedance-v2-fast
//   MEDIA_DAILY_LIMIT         optional, generations allowed per 24 hours on this server, default 60
import { randomUUID } from 'node:crypto';

const env = process.env;
const API = 'https://api.elevenlabs.io/v1/flows';
export const mediaOn = () => !!env.ELEVENLABS_API_KEY;
export const MAX_SCENE_CHARS = 400;

// Every picture is rendered in the same style, so a journey looks like one piece of work. The
// designer's words only fill the scene; they cannot replace the style or its restrictions.
const STYLE = 'Premium 3D isometric illustration with soft matte clay-like materials. Deep teal (#026B68) to very dark green background, lime green (#88B925) accents, warm white highlights, soft studio lighting, gentle depth of field, clean minimal composition. No text, no letters, no numbers, no logos, no flags, no recognisable real people. Scene: ';
const MOTION = 'Slow, gentle camera push-in. Elements of the scene move subtly and float softly. Calm, seamless, one continuous shot, no cuts. No text, no letters, no logos. ';
export const picturePrompt = (scene: string) => STYLE + scene;
export const clipPrompt = (scene: string, fromPicture: boolean) => fromPicture ? `${MOTION}Keep the look of the first frame exactly. Scene: ${scene}` : `${MOTION}${STYLE}${scene}`;

export type MediaKind = 'picture' | 'clip';
export type JobState = { status: 'working' } | { status: 'done'; key: string } | { status: 'failed'; reason: 'moderated' | 'failed' | 'timeout' };
interface Job { kind: MediaKind; remote: string; at: number; state: JobState; checking?: Promise<JobState> }
type Put = (id: string, type: string, data: Buffer) => Promise<void>;

const fail = (code: string) => Object.assign(new Error(code), { code });
const OUT: Record<string, { prefix: string; max: number }> = {
  'image/png': { prefix: 'i', max: 12e6 }, 'image/jpeg': { prefix: 'i', max: 12e6 }, 'image/webp': { prefix: 'i', max: 12e6 },
  'video/mp4': { prefix: 'v', max: 24e6 }
};
const JOB_LIFE = 60 * 60_000, GIVE_UP = { picture: 5 * 60_000, clip: 12 * 60_000 }, DAY = 24 * 60 * 60_000;

export function mediaStudio(put: Put, dailyLimit = Number(env.MEDIA_DAILY_LIMIT) || 60) {
  const jobs = new Map<string, Job>();
  let starts: number[] = [];

  async function create(path: 'image' | 'video', body: Record<string, unknown>): Promise<string> {
    const res = await fetch(`${API}/${path}`, {
      method: 'POST',
      headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000)
    });
    if (!res.ok) {
      console.error('media create:', res.status, (await res.text()).slice(0, 300));
      throw fail(res.status === 401 || res.status === 403 ? 'media_key_rejected' : res.status === 402 ? 'media_plan' : res.status === 429 ? 'media_busy' : 'media_unavailable');
    }
    const id = ((await res.json()) as { id?: unknown }).id;
    if (typeof id !== 'string' || !/^[\w-]{6,80}$/.test(id)) throw fail('media_unavailable');
    return id;
  }

  async function start(kind: MediaKind, scene: string, opts: { square?: boolean; frame?: { type: string; data: Buffer } } = {}): Promise<string> {
    const now = Date.now();
    starts = starts.filter(t => now - t < DAY);
    if (starts.length >= dailyLimit) throw fail('media_limit');
    for (const [id, j] of jobs) if (now - j.at > JOB_LIFE) jobs.delete(id);
    const remote = kind === 'picture'
      ? await create('image', { model_id: env.ELEVENLABS_IMAGE_MODEL || 'gpt-image-2.5-sunburst', prompt: picturePrompt(scene), aspect_ratio: opts.square ? '1:1' : '16:9', resolution: '1K', quality: 'medium' })
      : await create('video', {
        model_id: env.ELEVENLABS_VIDEO_MODEL || 'bytedance-seedance-v2-fast', prompt: clipPrompt(scene, !!opts.frame), duration_secs: 5, resolution: '720p', generate_audio: false,
        ...(opts.frame ? { start_frame: { type: 'inline_base64', mime_type: opts.frame.type, content_base64: opts.frame.data.toString('base64') } } : { aspect_ratio: '16:9' })
      });
    starts.push(now);
    const id = `g${randomUUID().replace(/-/g, '')}`;
    jobs.set(id, { kind, remote, at: now, state: { status: 'working' } });
    return id;
  }

  async function look(job: Job): Promise<JobState> {
    const res = await fetch(`${API}/${job.kind === 'picture' ? 'image' : 'video'}/${job.remote}`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY! }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) { console.error('media check:', res.status); return job.state; }   // a passing error: the next look tries again
    const g = (await res.json()) as { status?: string; content_url?: string; content_mime_type?: string; failure_reason?: string; error_message?: string };
    if (g.status === 'failed') {
      console.error('media failed:', g.failure_reason, String(g.error_message).slice(0, 200));
      return { status: 'failed', reason: g.failure_reason === 'moderated' ? 'moderated' : 'failed' };
    }
    if (g.status !== 'completed') return Date.now() - job.at > GIVE_UP[job.kind] ? { status: 'failed', reason: 'timeout' } : job.state;
    const type = String(g.content_mime_type || '').split(';')[0].trim().toLowerCase(), out = OUT[type];
    if (!out || out.prefix !== (job.kind === 'picture' ? 'i' : 'v') || !/^https:\/\//.test(g.content_url || '')) return { status: 'failed', reason: 'failed' };
    const file = await fetch(g.content_url!, { signal: AbortSignal.timeout(90_000) });
    if (!file.ok) { console.error('media download:', file.status); return job.state; }
    const data = Buffer.from(await file.arrayBuffer());
    if (data.length < 16 || data.length > out.max) return { status: 'failed', reason: 'failed' };
    const id = `${out.prefix}${randomUUID().replace(/-/g, '')}`;
    await put(id, type, data);
    return { status: 'done', key: `media:${id}` };
  }

  // Asked by the browser every few seconds. Two questions at once share one look.
  async function check(id: string): Promise<JobState | null> {
    const job = jobs.get(id);
    if (!job) return null;
    if (job.state.status !== 'working') return job.state;
    job.checking ??= look(job).catch(e => { console.error('media check:', (e as Error).message); return job.state; }).finally(() => { job.checking = undefined; });
    return (job.state = await job.checking);
  }

  return { start, check };
}
