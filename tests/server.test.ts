// The API: saving with version checks, soft delete and restore, write protection, security headers.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
      expect(await r.json()).toMatchObject({ ok: true, storage: store.kind, rafeeq: false });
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
    it('unknown API routes are not found', async () => {
      expect((await fetch(`${base}/api/nope`)).status).toBe(404);
    });
  });
}

suite('server with memory storage', async () => memoryStore());
// The same tests against PostgreSQL when a disposable database is provided.
if (process.env.TEST_DATABASE_URL) suite('server with PostgreSQL', () => postgresStore(process.env.TEST_DATABASE_URL!));
