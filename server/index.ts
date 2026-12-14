// Web server for the MoMAH AI Capability & Adoption Accelerator. It serves the built app from dist/
// and the API under /api/. It uses only Node's built-in HTTP module.
//
// Environment (see .env.example):
//   PORT           port to listen on (the host sets it)
//   DATABASE_URL   PostgreSQL connection string; without it records live in memory only
//   DATABASE_SSL   "require" or "off"; default follows the URL's sslmode
//   HISTORY_DAYS   days of history and deleted records kept (default 90)
//   WRITE_LIMIT    save requests per visitor per 10 minutes (default 900)
//   SEED_DEMO      "off" to start without the synthetic demonstration data
//   DEMO_SCENARIO  "off" to park the demonstration scenario (a complete synthetic initiative); shown otherwise
//   ANTHROPIC_API_KEY   optional; switches on Rafeeq's AI drafting (see server/rafeeq.ts)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ConflictError, ID_RE, memoryStore, postgresStore, type Collection, type Store } from './store.ts';
import { randomUUID } from 'node:crypto';
import { USER_TYPES_ID, userTypesProblem } from '../shared/userTypes.ts';
import { STANDARDS_ID, standardsProblem, startingStandards, type StandardsRecord } from '../shared/standards.ts';
import { AGENT_IDS, AGENT_TOPICS, MAX_AGENT_QUESTION, type AgentId, type AgentTopic } from '../shared/authoring.ts';
import { ADOPTION_ID, adoptionProblem, currentAdoption, startingAdoption, type AdoptionRecord } from '../shared/adoption.ts';
import { NEW_DOMAIN_IDS, TAXONOMY_ID, startingRecord, taxonomyAt, taxonomyProblem, withSevenDomains, type TaxonomyRecord } from '../shared/taxonomy.ts';
import { STARTER_USER_TYPES } from '../shared/rules/architecture.ts';
import { demoInitiatives, demoSolutions } from '../shared/seed/demo.ts';
import { SEGMENT_IDS, type Initiative, type Solution } from '../shared/model.ts';
import { aiError, critiqueDesign, draftBrief, draftJourney, draftMessage, draftScenario, translateArabic, rafeeqStatus, readDocument, writeNarration, agentReply, type AgentTurn } from './rafeeq.ts';
import { MAX_DOCUMENT_BYTES, MAX_PDF_PAGES, READ_BY_RAFEEQ, fileKind, pdfPages } from '../shared/files.ts';
import type { ImportKind } from '../shared/import.ts';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_BODY = 1024 * 1024;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.png': 'image/png',
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.vtt': 'text/vtt; charset=utf-8', '.json': 'application/json'
};
// Everything the page loads comes from this server. Nothing is fetched from another site.
// Uploaded media: what it must start with, and how large it may be.
const UPLOADS: Record<string, { max: number; prefix: string; is: (b: Buffer) => boolean }> = {
  'image/png': { max: 4e6, prefix: 'i', is: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/jpeg': { max: 4e6, prefix: 'i', is: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/webp': { max: 4e6, prefix: 'i', is: b => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
  'video/mp4': { max: 16e6, prefix: 'v', is: b => b.subarray(4, 8).toString('latin1') === 'ftyp' }
};
const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
  "connect-src 'self'", "media-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'self'", "form-action 'self'"].join('; ');

const DEMO_SCENARIO_ID = 'demo-permit-licensing';
export interface AppOptions { store: Store; staticDir?: string; writeLimit?: number; aiLimit?: number; scenario?: boolean }

export function createApp({ store, staticDir = path.resolve('dist'), writeLimit = 900, aiLimit = 40, scenario = true }: AppOptions): http.Server {
  // The demonstration scenario (a complete synthetic initiative) can be parked with DEMO_SCENARIO=off.
  // Parked means hidden, not deleted: its record stays in the database exactly as it was.
  if (!scenario) {
    const all = store.initiatives;
    store = { ...store, initiatives: { ...all, list: async () => (await all.list()).filter(r => !(r.id === DEMO_SCENARIO_ID && (r.data as { synthetic?: boolean }).synthetic)) } };
  }
  const hits = new Map<string, number[]>();
  const rateLimited = (ip: string) => {
    const now = Date.now();
    const list = (hits.get(ip) ?? []).filter(t => now - t < WINDOW_MS);
    list.push(now); hits.set(ip, list);
    return list.length > writeLimit;
  };
  setInterval(() => { const now = Date.now(); for (const [ip, l] of hits) if (!l.some(t => now - t < WINDOW_MS)) hits.delete(ip); }, WINDOW_MS).unref();

  const clientIp = (req: http.IncomingMessage) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const isHttps = (req: http.IncomingMessage) => String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  const sendJson = (res: http.ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

  // Writes must come from this site's own pages: they carry the X-MoMAH-Request header (another
  // site cannot add it without permission, which this server never gives), no foreign Origin, and
  // PUT/POST bodies must be JSON.
  function sameSite(req: http.IncomingMessage) {
    if (req.headers['x-momah-request'] !== '1') return false;
    const origin = req.headers.origin;
    if (origin) { try { if (new URL(origin).host !== req.headers.host) return false; } catch { return false; } }
    if (req.method === 'PUT') return /^application\/json\b/.test(req.headers['content-type'] || '');
    return true;
  }

  function readBody(req: http.IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      let size = 0; const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => { size += c.length; if (size <= MAX_BODY) chunks.push(c); });
      req.on('end', () => {
        if (size > MAX_BODY) return reject(Object.assign(new Error('too_large'), { code: 'too_large' }));
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(Object.assign(new Error('bad_request'), { code: 'bad_request' })); }
      });
      req.on('error', reject);
    });
  }

  // The same routes serve both collections: /api/initiatives and /api/solutions.
  async function handleCollection(req: http.IncomingMessage, res: http.ServerResponse, base: string, rest: string, col: Collection, accept?: (data: Record<string, unknown>) => Promise<boolean>) {
    if (req.method !== 'GET') {
      if (!sameSite(req)) return sendJson(res, 403, { error: 'forbidden' });
      if (rateLimited(clientIp(req))) return sendJson(res, 429, { error: 'rate_limited' });
    }
    if (rest === '' && req.method === 'GET') return sendJson(res, 200, { items: await col.list() });
    if (rest === '/deleted' && req.method === 'GET') return sendJson(res, 200, { items: await col.deleted() });
    const m = rest.match(/^\/([^/]+)(\/restore)?$/);
    if (!m || !ID_RE.test(m[1])) return sendJson(res, 404, { error: 'not_found' });
    const id = m[1];
    if (m[2]) {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
      const item = await col.restore(id);
      return item ? sendJson(res, 200, { item }) : sendJson(res, 404, { error: 'not_found' });
    }
    if (req.method === 'PUT') {
      let body: any;
      try { body = await readBody(req); } catch (e: any) { return sendJson(res, e.code === 'too_large' ? 413 : 400, { error: e.code || 'bad_request' }); }
      const data = body.data, baseVersion = body.baseVersion;
      if (!data || typeof data !== 'object' || Array.isArray(data) || data.id !== id || typeof data.name !== 'string') return sendJson(res, 400, { error: 'bad_request' });
      if (!(baseVersion === null || (Number.isInteger(baseVersion) && baseVersion > 0))) return sendJson(res, 400, { error: 'bad_request' });
      if (accept && !(await accept(data))) return sendJson(res, 400, { error: 'bad_request' });
      try { return sendJson(res, 200, await col.save(id, data, baseVersion)); }
      catch (e) {
        if (e instanceof ConflictError) return sendJson(res, 409, { error: 'conflict', current: e.current });
        throw e;
      }
    }
    if (req.method === 'DELETE') return sendJson(res, 200, await col.remove(id));
    return sendJson(res, 405, { error: 'method_not_allowed', base });
  }

  // Rafeeq: suggestions only. Each answer is a proposal the person accepts, edits or dismisses in
  // the browser; nothing here changes a record. AI calls are limited more tightly than saves.
  const aiHits = new Map<string, number[]>();
  const aiLimited = (ip: string) => {
    const now = Date.now(), list = (aiHits.get(ip) ?? []).filter(t => now - t < WINDOW_MS);
    list.push(now); aiHits.set(ip, list);
    return list.length > aiLimit;
  };
  async function handleRafeeq(req: http.IncomingMessage, res: http.ServerResponse, action: string) {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
    const read = /^read\/(tasks|impacts|roles|evidence|cohorts|activities|solution)$/.exec(action);
    if (read) {
      // A document for Rafeeq to read. The body is the file itself; it is checked by its first
      // bytes, kept only for this request, and never stored.
      if (!sameSite(req)) return sendJson(res, 403, { error: 'forbidden' });
      if (!rafeeqStatus().ai) return sendJson(res, 409, { error: 'ai_off' });
      if (aiLimited(clientIp(req))) return sendJson(res, 429, { error: 'rate_limited' });
      const chunks: Buffer[] = []; let size = 0;
      for await (const c of req) { size += (c as Buffer).length; if (size <= MAX_DOCUMENT_BYTES) chunks.push(c as Buffer); }
      if (size > MAX_DOCUMENT_BYTES) return sendJson(res, 413, { error: 'document_too_large' });
      const data = Buffer.concat(chunks);
      let name = 'document';
      try { name = decodeURIComponent(String(req.headers['x-file-name'] || 'document')).replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(0, 120) || 'document'; } catch { /* keep the default */ }
      const type = fileKind(name, data);
      if (!type || !READ_BY_RAFEEQ.includes(type)) return sendJson(res, 415, { error: 'bad_document' });
      if (type === 'pdf' && pdfPages(data) > MAX_PDF_PAGES) return sendJson(res, 413, { error: 'too_many_pages' });
      try { return sendJson(res, 200, await readDocument(read[1] as ImportKind, name, type, data)); }
      catch (e: any) {
        if (e.message === 'too_large' || /^not_/.test(e.message)) return sendJson(res, 415, { error: 'bad_document' });
        return sendJson(res, 502, { error: typeof e.code === 'string' && /^ai_/.test(e.code) ? e.code : 'ai_unavailable' });
      }
    }
    if (!sameSite(req) || !/^application\/json\b/.test(req.headers['content-type'] || '')) return sendJson(res, 403, { error: 'forbidden' });
    if (aiLimited(clientIp(req))) return sendJson(res, 429, { error: 'rate_limited' });
    let body: any;
    try { body = await readBody(req); } catch (e: any) { return sendJson(res, e.code === 'too_large' ? 413 : 400, { error: e.code || 'bad_request' }); }
    try {
      const row = typeof body.initiativeId === 'string' ? (await store.initiatives.list()).find(r => r.id === body.initiativeId) : undefined;
      if (!row) return sendJson(res, 404, { error: 'not_found' });
      const init = row.data as unknown as Initiative;
      if (action === 'journey') {
        if (!init.roles.some(r => r.id === body.roleId)) return sendJson(res, 400, { error: 'bad_request' });
        const solution = (await store.solutions.list()).find(s => s.id === init.solutionId)?.data as unknown as Solution | undefined;
        const tax = (await store.settings.list()).find(r => r.id === TAXONOMY_ID)?.data as unknown as TaxonomyRecord | undefined;
        return sendJson(res, 200, await draftJourney(init, body.roleId, taxonomyAt(tax ?? startingRecord(), init.taxonomyVersion), solution));
      }
      if (action === 'narration') {
        const s = await writeNarration(init, String(body.journeyId), typeof body.milestoneId === 'string' ? body.milestoneId : null);
        return s ? sendJson(res, 200, s) : sendJson(res, 404, { error: 'not_found' });
      }
      if (action === 'scenario' || action === 'critique' || action === 'summary') {
        const solution = (await store.solutions.list()).find(s => s.id === init.solutionId)?.data as unknown as Solution | undefined;
        const tax = (await store.settings.list()).find(r => r.id === TAXONOMY_ID)?.data as unknown as TaxonomyRecord | undefined;
        const taxonomy = taxonomyAt(tax ?? startingRecord(), init.taxonomyVersion);
        if (action === 'critique') return sendJson(res, 200, await critiqueDesign(init, taxonomy, solution));
        if (action === 'summary') return sendJson(res, 200, await draftBrief(init, solution));
        const s = await draftScenario(init, String(body.objectiveId), taxonomy);
        return s ? sendJson(res, 200, s) : sendJson(res, 404, { error: 'not_found' });
      }
      if (action === 'agent') {
        // A question for one member of the authoring engine's team. It explains; it builds nothing.
        const agent = body.agent as AgentId, topic = body.topic as AgentTopic | undefined;
        const question = typeof body.question === 'string' ? body.question.replace(/\s+/g, ' ').trim() : '';
        if (!(AGENT_IDS as readonly string[]).includes(agent) || (topic !== undefined && !(AGENT_TOPICS as readonly string[]).includes(topic))) return sendJson(res, 400, { error: 'bad_request' });
        if (!topic && (question.length < 2 || question.length > MAX_AGENT_QUESTION)) return sendJson(res, 400, { error: question.length > MAX_AGENT_QUESTION ? 'too_long' : 'bad_request' });
        const history = Array.isArray(body.history) ? (body.history as unknown[]).filter((t): t is AgentTurn => !!t && typeof (t as AgentTurn).text === 'string' && ((t as AgentTurn).from === 'you' || (t as AgentTurn).from === 'agent')).slice(-6) : [];
        const settings = await store.settings.list();
        const std = (settings.find(r => r.id === STANDARDS_ID)?.data as unknown as StandardsRecord | undefined) ?? startingStandards();
        const ado = settings.find(r => r.id === ADOPTION_ID)?.data as unknown as AdoptionRecord | undefined;
        try { return sendJson(res, 200, await agentReply(init, std, currentAdoption(ado ?? startingAdoption()), agent, { topic, question, history })); }
        catch (e: any) { if (e.code === 'ai_off') return sendJson(res, 409, { error: 'ai_off' }); if (typeof e.code === 'string' && /^ai_/.test(e.code)) return sendJson(res, 502, { error: e.code }); throw e; }
      }
      if (action === 'message') {
        if (!(SEGMENT_IDS as readonly string[]).includes(body.segment)) return sendJson(res, 400, { error: 'bad_request' });
        const ado = (await store.settings.list()).find(r => r.id === ADOPTION_ID)?.data as unknown as AdoptionRecord | undefined;
        const s = await draftMessage(init, String(body.journeyId), body.segment, String(body.supportId), currentAdoption(ado ?? startingAdoption()));
        return s ? sendJson(res, 200, s) : sendJson(res, 404, { error: 'not_found' });
      }
      if (action === 'arabic') {
        // No rule-based Arabic exists: with AI off a person types it in the panel.
        if (!rafeeqStatus().ai) return sendJson(res, 409, { error: 'ai_off' });
        const keys = Array.isArray(body.keys) && body.keys.every((k: unknown) => typeof k === 'string') ? (body.keys as string[]).slice(0, 200) : null;
        try {
          const r = await translateArabic(init, String(body.journeyId), keys);
          return r ? sendJson(res, 200, r) : sendJson(res, 404, { error: 'not_found' });
        } catch (e) { console.error('rafeeq arabic:', (e as Error).message); return sendJson(res, 502, { error: aiError(e) }); }
      }
      return sendJson(res, 404, { error: 'not_found' });
    } catch (e: any) {
      console.error('rafeeq', action, e.message);
      return sendJson(res, 502, { error: 'unavailable' });
    }
  }

  async function handleApi(req: http.IncomingMessage, res: http.ServerResponse, url: URL) {
    const p = url.pathname;
    if (p === '/api/status' && req.method === 'GET') {
      // Also the host's health check: it fails if the database stops answering.
      try { await store.health(); } catch { return sendJson(res, 503, { error: 'storage_unavailable' }); }
      return sendJson(res, 200, { ok: true, storage: store.kind, rafeeq: rafeeqStatus(), signIn: false });
    }
    if (p.startsWith('/api/media/') && req.method === 'GET') {
      const id = p.slice('/api/media/'.length);
      const m = ID_RE.test(id) ? await store.media.get(id).catch(() => null) : null;
      if (!m) return sendJson(res, 404, { error: 'not_found' });
      res.writeHead(200, { 'content-type': m.type, 'content-length': m.data.length, 'cache-control': 'public, max-age=31536000, immutable' });
      return res.end(m.data);
    }
    if (p === '/api/media' && req.method === 'POST') {
      // A picture or short clip for a journey, uploaded by a designer. The declared type must be
      // one of the allowed ones and the file must really be of that type.
      if (!sameSite(req)) return sendJson(res, 403, { error: 'forbidden' });
      if (aiLimited(clientIp(req))) return sendJson(res, 429, { error: 'rate_limited' });
      const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase(), kind = UPLOADS[type];
      if (!kind) return sendJson(res, 415, { error: 'bad_media' });
      const chunks: Buffer[] = []; let size = 0;
      for await (const c of req) { size += (c as Buffer).length; if (size <= kind.max) chunks.push(c as Buffer); }
      if (size > kind.max) return sendJson(res, 413, { error: 'too_large' });
      const data = Buffer.concat(chunks);
      if (data.length < 16 || !kind.is(data)) return sendJson(res, 415, { error: 'bad_media' });
      const id = `${kind.prefix}${randomUUID().replace(/-/g, '')}`;
      await store.media.put(id, type, data);
      return sendJson(res, 200, { key: `media:${id}` });
    }
    if (p.startsWith('/api/rafeeq/')) return handleRafeeq(req, res, p.slice('/api/rafeeq/'.length));
    try {
      // Loads the demonstration set, or puts it back as it started. Only records tagged Demo are touched.
      if (p === '/api/demo/reset') {
        if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
        if (!sameSite(req)) return sendJson(res, 403, { error: 'forbidden' });
        if (!scenario) return sendJson(res, 409, { error: 'demo_parked' });
        return sendJson(res, 200, await resetDemo(store));
      }
      if (p === '/api/initiatives' || p.startsWith('/api/initiatives/')) return await handleCollection(req, res, 'initiatives', p.slice('/api/initiatives'.length), store.initiatives);
      if (p === '/api/settings' || p.startsWith('/api/settings/')) {
        // Settings holds one record, the taxonomy. It can be read and saved, never deleted, and a
        // save must keep every earlier version exactly as it was.
        const rest = p.slice('/api/settings'.length);
        if (req.method === 'GET' && rest === '') return await handleCollection(req, res, 'settings', rest, store.settings);
        if (req.method === 'PUT' && rest === `/${USER_TYPES_ID}`) return await handleCollection(req, res, 'settings', rest, store.settings, async data => !userTypesProblem(data));
        if (req.method === 'PUT' && rest === `/${STANDARDS_ID}`) return await handleCollection(req, res, 'settings', rest, store.settings, async data => !standardsProblem(data));
        if (req.method === 'PUT' && rest === `/${ADOPTION_ID}`) {
          return await handleCollection(req, res, 'settings', rest, store.settings, async data => {
            if (adoptionProblem(data)) return false;
            const old = ((await store.settings.list()).find(r => r.id === ADOPTION_ID)?.data as unknown as AdoptionRecord | undefined)?.versions ?? [];
            const next = (data as unknown as AdoptionRecord).versions;
            return next.length >= old.length && old.every((v, i) => JSON.stringify(v) === JSON.stringify(next[i]));
          });
        }
        if (req.method !== 'PUT' || rest !== `/${TAXONOMY_ID}`) return sendJson(res, req.method === 'GET' ? 404 : 405, { error: req.method === 'GET' ? 'not_found' : 'method_not_allowed' });
        return await handleCollection(req, res, 'settings', rest, store.settings, async data => {
          if (taxonomyProblem(data)) return false;
          const cur = (await store.settings.list()).find(r => r.id === TAXONOMY_ID)?.data as unknown as TaxonomyRecord | undefined;
          const next = data as unknown as TaxonomyRecord, old = cur?.versions ?? [];
          return next.versions.length >= old.length && old.every((v, i) => JSON.stringify(v) === JSON.stringify(next.versions[i]));
        });
      }
      if (p === '/api/solutions' || p.startsWith('/api/solutions/')) return await handleCollection(req, res, 'solutions', p.slice('/api/solutions'.length), store.solutions);
    } catch (e: any) {
      console.error('storage', req.method, p, e.message);
      return sendJson(res, 503, { error: 'storage_unavailable' });
    }
    return sendJson(res, 404, { error: 'not_found' });
  }

  function serveStatic(req: http.IncomingMessage, res: http.ServerResponse, url: URL) {
    let p: string;
    try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    const hasExt = /\.[a-z0-9]+$/i.test(p);
    // Screen addresses such as /dashboard are handled in the browser, so they all get the app page.
    const file = path.join(staticDir, hasExt ? p : 'index.html');
    if (!file.startsWith(staticDir + path.sep) || !TYPES[path.extname(file)]) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
      const hashed = p.startsWith('/assets/');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  }

  return http.createServer((req, res) => {
    res.setHeader('content-security-policy', CSP);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('x-frame-options', 'SAMEORIGIN');
    res.setHeader('referrer-policy', 'same-origin');
    res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    if (isHttps(req)) res.setHeader('strict-transport-security', 'max-age=31536000');
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname.startsWith('/api/')) handleApi(req, res, url).catch(e => { console.error(e); if (!res.headersSent) sendJson(res, 500, { error: 'unavailable' }); });
    else if (req.method === 'GET' || req.method === 'HEAD') serveStatic(req, res, url);
    else { res.writeHead(405); res.end(); }
  });
}

// ---- Demonstration data ----
type Data = Record<string, unknown>;
// Saves a demonstration record over whatever is there, bringing it back first if it was deleted.
async function putDemo(col: Collection, id: string, data: Data): Promise<void> {
  let cur = (await col.list()).find(r => r.id === id);
  if (!cur && (await col.deleted()).some(d => d.id === id)) cur = (await col.restore(id)) ?? undefined;
  await col.save(id, data, cur ? cur.version : null);
}
// Puts the demonstration set back as it started: its solutions and initiatives are rewritten, and
// anything else tagged Demo (a design a presenter started during a walk) is removed. Records without
// the tag are never read or changed.
export async function resetDemo(store: Store): Promise<{ solutions: number; initiatives: number; removed: number }> {
  const sols = demoSolutions(), inits = demoInitiatives();
  let removed = 0;
  for (const r of await store.initiatives.list()) if ((r.data as Data).demo === true && !inits.some(i => i.id === r.id)) { await store.initiatives.remove(r.id); removed++; }
  for (const r of await store.solutions.list()) if ((r.data as Data).demo === true && !sols.some(x => x.id === r.id)) { await store.solutions.remove(r.id); removed++; }
  for (const x of sols) await putDemo(store.solutions, x.id, x as unknown as Data);
  for (const i of inits) await putDemo(store.initiatives, i.id, i as unknown as Data);
  return { solutions: sols.length, initiatives: inits.length, removed };
}

// The framework moved from five domains to seven. A database that holds a saved framework or a
// saved list of user types gains the two new domains once; what people wrote is kept.
async function sevenDomains(store: Store): Promise<void> {
  const rows = await store.settings.list();
  const tax = rows.find(r => r.id === TAXONOMY_ID);
  const next = tax && withSevenDomains(tax.data as unknown as TaxonomyRecord);
  if (tax && next && !taxonomyProblem(next)) { await store.settings.save(tax.id, next as unknown as Data, tax.version); console.log('Capability framework brought up to seven domains.'); }
  const uts = rows.find(r => r.id === USER_TYPES_ID);
  const types = (uts?.data as { types?: { id: string; defaults?: Record<string, string> }[] } | undefined)?.types;
  if (uts && Array.isArray(types)) {
    let changed = false;
    for (const t of types) {
      const std = STARTER_USER_TYPES.find(u => u.id === t.id);
      if (!std || !t.defaults) continue;
      for (const d of NEW_DOMAIN_IDS) if (t.defaults[d] === undefined) { t.defaults[d] = std.defaults[d]; changed = true; }
    }
    if (changed && !userTypesProblem(uts.data)) await store.settings.save(uts.id, uts.data, uts.version);
  }
}

// Adds the synthetic demonstration set, once per database. When the demonstration itself is
// rebuilt (SEED_REVISION), a database seeded with an earlier one is brought up to date once.
const SEED_REVISION = 'demo_seed_r7';
export async function seedDemo(store: Store): Promise<boolean> {
  const first = await store.claimSeed();
  const fresh = await store.claimSeed(SEED_REVISION);
  if (await store.claimSeed('framework_seven_domains')) await sevenDomains(store);
  if (first || fresh) { await resetDemo(store); if (!first) console.log('Synthetic demonstration data brought up to date.'); }
  return first;
}

// With DATABASE_URL set, the server starts only once the database answers, so it never silently
// falls back to memory. It retries for about a minute, then exits so the host keeps the previous
// version running.
async function start() {
  let store: Store;
  const url = process.env.DATABASE_URL;
  if (url) {
    for (let attempt = 1; ; attempt++) {
      try { store = await postgresStore(url); break; }
      catch (e: any) {
        console.error(`database not ready (attempt ${attempt}): ${e.message}`);
        if (attempt >= 12) { console.error('Giving up: check DATABASE_URL.'); process.exit(1); }
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  } else {
    store = memoryStore();
    console.warn('DATABASE_URL is not set: records are kept in memory and will be lost on restart.');
  }
  if (process.env.SEED_DEMO !== 'off' && await seedDemo(store)) console.log('Synthetic demonstration data added.');
  const port = Number(process.env.PORT) || 3000;
  createApp({ store, writeLimit: Number(process.env.WRITE_LIMIT) || 900, scenario: process.env.DEMO_SCENARIO !== 'off' }).listen(port, () =>
    console.log(`MoMAH AI Capability & Adoption Accelerator on port ${port}. Storage: ${store.kind}. Rafeeq AI: ${rafeeqStatus().ai ? 'on' : 'off'}. Demonstration scenario: ${process.env.DEMO_SCENARIO !== 'off' ? 'shown' : 'parked'}. Sign-in: off.`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) start();
