// The API: saving with version checks, soft delete and restore, write protection, security headers.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startingStandards } from '../shared/standards.ts';
import type { AddressInfo } from 'node:net';
import type http from 'node:http';
import { createApp, seedDemo } from '../server/index.ts';
import { memoryStore, postgresStore, type Store } from '../server/store.ts';

const WRITE = { 'content-type': 'application/json', 'x-momah-request': '1' };

function suite(name: string, open: () => Promise<Store>) {
  describe(name, () => {
    let store: Store, server: http.Server, base: string;
    const id = `test-${Date.now().toString(36)}`;
    const put = (data: unknown, baseVersion: number | null, headers: Record<string, string> = WRITE) =>
      fetch(`${base}/api/initiatives/${id}`, { method: 'PUT', headers, body: JSON.stringify({ data, baseVersion }) });

    beforeAll(async () => {
      store = await open();
      server = createApp({ store, staticDir: '/nonexistent' });
      await new Promise<void>(r => server.listen(0, r));
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    afterAll(async () => { await store.initiatives.remove(id); server.close(); await store.close(); });

    it('reports status and sends security headers', async () => {
      const r = await fetch(`${base}/api/status`);
      expect(r.status).toBe(200);
      expect(await r.json()).toMatchObject({ ok: true, storage: store.kind, rafeeq: { ai: false } });
      expect(r.headers.get('content-security-policy')).toContain("default-src 'self'");
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    });
    it('refuses writes that do not come from the app', async () => {
      expect((await put({ id, name: 'x' }, null, { 'content-type': 'application/json' })).status).toBe(403);
      expect((await put({ id, name: 'x' }, null, { ...WRITE, origin: 'https://elsewhere.invalid' })).status).toBe(403);
    });
    it('rejects malformed saves', async () => {
      expect((await put({ id: 'other', name: 'x' }, null)).status).toBe(400);
      expect((await put({ id, name: 'x' }, 0)).status).toBe(400);
    });
    it('AT-13: a stale save is refused and the newer version is returned', async () => {
      expect(await (await put({ id, name: 'First' }, null)).json()).toEqual({ version: 1 });
      expect(await (await put({ id, name: 'Second' }, 1)).json()).toEqual({ version: 2 });
      const stale = await put({ id, name: 'Stale' }, 1);
      expect(stale.status).toBe(409);
      const body = await stale.json();
      expect(body.error).toBe('conflict');
      expect(body.current).toMatchObject({ id, version: 2, data: { name: 'Second' } });
      const list = await (await fetch(`${base}/api/initiatives`)).json();
      expect(list.items.find((x: any) => x.id === id).data.name).toBe('Second');
    });
    it('deletes softly and restores', async () => {
      expect(await (await fetch(`${base}/api/initiatives/${id}`, { method: 'DELETE', headers: WRITE })).json()).toEqual({ removed: true });
      expect((await (await fetch(`${base}/api/initiatives`)).json()).items.some((x: any) => x.id === id)).toBe(false);
      expect((await (await fetch(`${base}/api/initiatives/deleted`)).json()).items.some((x: any) => x.id === id)).toBe(true);
      expect((await put({ id, name: 'After delete' }, 3)).status).toBe(409);
      const restored = await (await fetch(`${base}/api/initiatives/${id}/restore`, { method: 'POST', headers: WRITE })).json();
      expect(restored.item).toMatchObject({ id, data: { name: 'Second' } });
    });
    it('seeds the demonstration data once only', async () => {
      const first = await seedDemo(store);
      expect(await seedDemo(store)).toBe(false);
      if (first) expect((await store.solutions.list()).some(s => s.id === 'sol-permit-licensing')).toBe(true);
    });
    it('Rafeeq answers from the rules when no AI key is set, and changes nothing', async () => {
      await seedDemo(store);
      const ask = (action: string, body: unknown, headers: Record<string, string> = WRITE) => fetch(`${base}/api/rafeeq/${action}`, { method: 'POST', headers, body: JSON.stringify(body) });
      const before = (await store.initiatives.list()).find(r => r.id === 'demo-permit-licensing')!;
      const role = (before.data as any).roles[0].id;
      const r = await ask('journey', { initiativeId: 'demo-permit-licensing', roleId: role });
      expect(r.status).toBe(200);
      const draft = await r.json();
      expect(draft.source).toBe('rules');
      expect(draft.value.milestones.length).toBeGreaterThan(0);
      expect(draft.rationale).toBeTruthy();
      expect((await ask('journey', { initiativeId: 'demo-permit-licensing', roleId: 'nobody' })).status).toBe(400);
      expect((await ask('journey', { initiativeId: 'missing', roleId: role })).status).toBe(404);
      const j = (before.data as any).journeys[0];
      const n = await (await ask('narration', { initiativeId: 'demo-permit-licensing', journeyId: j.id, milestoneId: j.milestones[0].id })).json();
      expect(n.source).toBe('rules');
      expect(n.value).toContain(j.milestones[0].title);
      expect((await ask('picture', { scene: 'A desk with a permit file' })).status).toBe(404);
      expect((await ask('journey', { initiativeId: 'demo-permit-licensing', roleId: role }, { 'content-type': 'application/json', origin: 'https://elsewhere.invalid' })).status).toBe(403);
      expect((await store.initiatives.list()).find(x => x.id === 'demo-permit-licensing')!.version).toBe(before.version);
    });
    it('parks the demonstration scenario without deleting it', async () => {
      await seedDemo(store);
      const parked = createApp({ store, staticDir: '/nonexistent', scenario: false });
      await new Promise<void>(r => parked.listen(0, r));
      const at = `http://127.0.0.1:${(parked.address() as AddressInfo).port}`;
      const shown = (await (await fetch(`${at}/api/initiatives`)).json()).items as { id: string }[];
      expect(shown.some(r => r.id === 'demo-permit-licensing')).toBe(false);
      expect((await (await fetch(`${at}/api/solutions`)).json()).items.length).toBeGreaterThan(0);
      expect((await fetch(`${at}/api/rafeeq/journey`, { method: 'POST', headers: WRITE, body: JSON.stringify({ initiativeId: 'demo-permit-licensing', roleId: 'x' }) })).status).toBe(404);
      parked.close();
      expect((await store.initiatives.list()).some(r => r.id === 'demo-permit-licensing')).toBe(true);
    });
    it('stores and serves a recording', async () => {
      await store.media.put('atestrecording1', 'audio/mpeg', Buffer.from([1, 2, 3]));
      const r = await fetch(`${base}/api/media/atestrecording1`);
      expect(r.headers.get('content-type')).toBe('audio/mpeg');
      expect(Buffer.from(await r.arrayBuffer())).toEqual(Buffer.from([1, 2, 3]));
      expect((await fetch(`${base}/api/media/nothere`)).status).toBe(404);
    });
    it('the taxonomy is saved as versions that cannot be rewritten or deleted', async () => {
      const { startingRecord } = await import('../shared/taxonomy.ts');
      const putTax = (versions: unknown[], baseVersion: number | null) => fetch(`${base}/api/settings/taxonomy`, { method: 'PUT', headers: WRITE, body: JSON.stringify({ data: { id: 'taxonomy', name: 'Capability taxonomy', versions }, baseVersion }) });
      const cur = (await (await fetch(`${base}/api/settings`)).json()).items.find((x: any) => x.id === 'taxonomy');
      // Nothing saved yet means the starting record: the five-domain version and the seven-domain one.
      const have: any[] = cur?.data.versions ?? startingRecord().versions;
      if (!cur) expect(have.map(v => v.version)).toEqual([1, 2]);
      const next = { ...have[have.length - 1], version: have.length + 1, note: 'test', domains: have[have.length - 1].domains.map((d: any, i: number) => i === 0 ? { ...d, description: `changed ${have.length}` } : d) };
      const saved = await putTax([...have, next], cur?.version ?? null);
      expect(saved.status).toBe(200);
      const v = (await saved.json()).version;
      expect((await putTax([{ ...have[0], domains: have[0].domains.slice(1) }], v)).status).toBe(400);
      expect((await putTax([...have, { ...next, note: 'rewritten' }], v)).status).toBe(400);
      expect((await putTax([...have, next, { ...next, version: have.length + 2, levels: [] }], v)).status).toBe(400);
      expect((await fetch(`${base}/api/settings/taxonomy`, { method: 'DELETE', headers: WRITE })).status).toBe(405);
      expect((await fetch(`${base}/api/settings/other`, { method: 'PUT', headers: WRITE, body: '{}' })).status).toBe(405);
      // The ministry-wide user types: saved when well formed, refused otherwise.
      const putTypes = (types: unknown, baseVersion: number | null) => fetch(`${base}/api/settings/user-types`, { method: 'PUT', headers: WRITE, body: JSON.stringify({ data: { id: 'user-types', name: 'User types', types }, baseVersion }) });
      expect((await putTypes([{ id: 'ut-a', name: 'Operator', description: '', defaults: {}, milestones: [] }, { id: 'ut-b', name: 'operator', description: '', defaults: {}, milestones: [] }], null)).status).toBeGreaterThanOrEqual(400);
      expect((await putTypes([{ id: 'ut-a', name: 'Operator', description: 'Uses it.', defaults: {}, milestones: [] }], null)).status).toBe(200);
      // The delivery standards: saved whole, refused with a part missing.
      const std = startingStandards();
      const putStd = (data: unknown) => fetch(`${base}/api/settings/delivery-standards`, { method: 'PUT', headers: WRITE, body: JSON.stringify({ data, baseVersion: null }) });
      expect((await putStd({ ...std, modes: { ...std.modes, video: { develop: [] } } })).status).toBeGreaterThanOrEqual(400);
      expect((await putStd({ ...std, version: 2, confirmed: true })).status).toBe(200);
    });
    it('lets an agent of the authoring engine answer from the rules, and refuses what it cannot do', async () => {
      await seedDemo(store);
      const ask = (body: unknown, headers: Record<string, string> = WRITE) => fetch(`${base}/api/rafeeq/agent`, { method: 'POST', headers, body: JSON.stringify({ initiativeId: 'demo-permit-licensing', ...(body as object) }) });
      const before = JSON.stringify((await store.initiatives.list()).find(r => r.id === 'demo-permit-licensing')!.data);
      const r = await ask({ agent: 'writer', topic: 'work' });
      expect(r.status).toBe(200);
      const answer = await r.json();
      expect(answer.source).toBe('rules');
      expect(answer.answer).toMatch(/^I would build \d+ assets?/);
      expect((await ask({ agent: 'writer', question: 'How long would the first lesson take you?' })).status).toBe(409);
      expect((await ask({ agent: 'intern', topic: 'work' })).status).toBe(400);
      expect((await ask({ agent: 'writer', topic: 'salary' })).status).toBe(400);
      expect((await ask({ agent: 'writer' })).status).toBe(400);
      expect((await ask({ agent: 'writer', topic: 'work' }, { 'content-type': 'application/json' })).status).toBe(403);
      expect(JSON.stringify((await store.initiatives.list()).find(r => r.id === 'demo-permit-licensing')!.data)).toBe(before);
    });
    it('accepts a real picture upload and refuses anything else', async () => {
      const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
      const up = (body: Buffer, headers: Record<string, string>) => fetch(`${base}/api/media`, { method: 'POST', headers, body: new Uint8Array(body) });
      const ok = await up(png, { 'x-momah-request': '1', 'content-type': 'image/png' });
      expect(ok.status).toBe(200);
      const { key } = await ok.json();
      expect(key).toMatch(/^media:i[0-9a-f]{32}$/);
      expect((await fetch(`${base}/api/media/${key.slice(6)}`)).headers.get('content-type')).toBe('image/png');
      expect((await up(png, { 'content-type': 'image/png' })).status).toBe(403);
      expect((await up(Buffer.from('<script>alert(1)</script>....'), { 'x-momah-request': '1', 'content-type': 'image/png' })).status).toBe(415);
      expect((await up(png, { 'x-momah-request': '1', 'content-type': 'text/html' })).status).toBe(415);
      expect((await up(Buffer.alloc(4_100_000, 1), { 'x-momah-request': '1', 'content-type': 'image/jpeg' })).status).toBe(413);
    });
    it('unknown API routes are not found', async () => {
      expect((await fetch(`${base}/api/nope`)).status).toBe(404);
    });
  });
}

suite('server with memory storage', async () => memoryStore());
// The same tests against PostgreSQL when a disposable database is provided.
if (process.env.TEST_DATABASE_URL) suite('server with PostgreSQL', () => postgresStore(process.env.TEST_DATABASE_URL!));
