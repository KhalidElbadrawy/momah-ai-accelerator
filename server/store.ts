// Storage for initiatives and AI solutions. With DATABASE_URL it is PostgreSQL; without it, records
// are kept in memory and lost on restart (for development and tests only).
//
// Each collection has a table and a history table. Every save carries the version the browser last
// saw; if someone else saved in between, the save is refused with a conflict, so nobody silently
// overwrites a colleague's work. Deletes are soft and can be restored for HISTORY_DAYS (default 90).
import pg from 'pg';

export interface Row { id: string; version: number; data: Record<string, unknown>; updatedAt: string }
export interface DeletedRow { id: string; name: string; deletedAt: string }
export class ConflictError extends Error {
  code = 'conflict' as const;
  constructor(public current: Row | null) { super('conflict'); }
}

export interface Collection {
  list(): Promise<Row[]>;
  // baseVersion: the version the browser last loaded, or null when it believes the record is new.
  save(id: string, data: Record<string, unknown>, baseVersion: number | null): Promise<{ version: number }>;
  remove(id: string): Promise<{ removed: boolean }>;
  deleted(): Promise<DeletedRow[]>;
  restore(id: string): Promise<Row | null>;
}
export interface Store {
  kind: 'postgres' | 'memory';
  initiatives: Collection;
  solutions: Collection;
  // One record, 'taxonomy': every version of the capability taxonomy.
  settings: Collection;
  // True the first time only, so demonstration data is seeded once and never re-created after deletion.
  claimSeed(key?: string): Promise<boolean>;
  // Recordings Rafeeq generated. Small binary files, kept beside the records.
  media: { put(id: string, type: string, data: Buffer): Promise<void>; get(id: string): Promise<{ type: string; data: Buffer } | null> };
  health(): Promise<boolean>;
  close(): Promise<void>;
}

export const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const nameOf = (data: Record<string, unknown>) => String(data?.name ?? '').slice(0, 200);

// ---- In memory ----
function memoryCollection(): Collection {
  const rows = new Map<string, Row & { deletedAt: string | null }>();
  const pub = ({ id, version, data, updatedAt }: Row): Row => ({ id, version, data, updatedAt });
  return {
    async list() { return [...rows.values()].filter(r => !r.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(pub); },
    async save(id, data, baseVersion) {
      const cur = rows.get(id);
      const now = new Date().toISOString();
      if (!cur) { rows.set(id, { id, version: 1, data, updatedAt: now, deletedAt: null }); return { version: 1 }; }
      if (cur.deletedAt) throw new ConflictError(null);
      if (baseVersion !== cur.version) throw new ConflictError(pub(cur));
      cur.version += 1; cur.data = data; cur.updatedAt = now;
      return { version: cur.version };
    },
    async remove(id) {
      const cur = rows.get(id);
      if (!cur || cur.deletedAt) return { removed: false };
      cur.deletedAt = new Date().toISOString(); cur.version += 1;
      return { removed: true };
    },
    async deleted() { return [...rows.values()].filter(r => r.deletedAt).map(r => ({ id: r.id, name: nameOf(r.data), deletedAt: r.deletedAt! })); },
    async restore(id) {
      const cur = rows.get(id);
      if (!cur || !cur.deletedAt) return null;
      cur.deletedAt = null; cur.version += 1; cur.updatedAt = new Date().toISOString();
      return pub(cur);
    }
  };
}

export function memoryStore(): Store {
  const seeded = new Set<string>();
  const media = new Map<string, { type: string; data: Buffer }>();
  return {
    kind: 'memory', initiatives: memoryCollection(), solutions: memoryCollection(), settings: memoryCollection(),
    async claimSeed(key = 'demo_seeded') { if (seeded.has(key)) return false; seeded.add(key); return true; },
    media: { async put(id, type, data) { media.set(id, { type, data }); }, async get(id) { return media.get(id) ?? null; } },
    async health() { return true; },
    async close() {}
  };
}

// ---- PostgreSQL ----
const TABLES = ['initiatives', 'solutions', 'settings'] as const;
const migrations = (t: string) => [
  `CREATE TABLE IF NOT EXISTS ${t} (
     id text PRIMARY KEY, data jsonb NOT NULL, name text NOT NULL DEFAULT '', version integer NOT NULL DEFAULT 1,
     created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz)`,
  `CREATE TABLE IF NOT EXISTS ${t}_history (
     seq bigserial PRIMARY KEY, record_id text NOT NULL, version integer NOT NULL,
     action text NOT NULL CHECK (action IN ('save', 'delete', 'restore')), data jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS ${t}_history_by_record ON ${t}_history (record_id, seq DESC)`
];

function sslOption(url: string, mode: string | undefined) {
  if (mode === 'off') return false;
  if (mode === 'require') return { rejectUnauthorized: false };
  return /sslmode=(require|verify-ca|verify-full)/.test(url) ? { rejectUnauthorized: false } : false;
}

function pgCollection(pool: pg.Pool, t: string): Collection {
  const row = (r: any): Row => ({ id: r.id, version: r.version, data: r.data, updatedAt: new Date(r.updated_at).toISOString() });
  const history = (q: pg.Pool | pg.PoolClient, id: string, version: number, action: string, data: unknown) =>
    q.query(`INSERT INTO ${t}_history (record_id, version, action, data) VALUES ($1, $2, $3, $4)`, [id, version, action, JSON.stringify(data)]);
  return {
    async list() {
      return (await pool.query(`SELECT id, version, data, updated_at FROM ${t} WHERE deleted_at IS NULL ORDER BY updated_at DESC`)).rows.map(row);
    },
    async save(id, data, baseVersion) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const cur = (await client.query(`SELECT id, version, data, updated_at, deleted_at FROM ${t} WHERE id = $1 FOR UPDATE`, [id])).rows[0];
        let version: number;
        if (!cur) {
          version = 1;
          await client.query(`INSERT INTO ${t} (id, data, name, version) VALUES ($1, $2, $3, 1)`, [id, JSON.stringify(data), nameOf(data)]);
        } else if (cur.deleted_at) {
          throw new ConflictError(null);            // deleted while this browser still had it open
        } else if (baseVersion !== cur.version) {
          throw new ConflictError(row(cur));
        } else {
          version = cur.version + 1;
          await client.query(`UPDATE ${t} SET data = $2, name = $3, version = $4, updated_at = now() WHERE id = $1`, [id, JSON.stringify(data), nameOf(data), version]);
        }
        await history(client, id, version, 'save', data);
        await client.query('COMMIT');
        return { version };
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { client.release(); }
    },
    async remove(id) {
      const { rows } = await pool.query(`UPDATE ${t} SET deleted_at = now(), version = version + 1 WHERE id = $1 AND deleted_at IS NULL RETURNING version, data`, [id]);
      if (rows[0]) await history(pool, id, rows[0].version, 'delete', rows[0].data);
      return { removed: rows.length > 0 };
    },
    async deleted() {
      const { rows } = await pool.query(`SELECT id, name, deleted_at FROM ${t} WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 50`);
      return rows.map(r => ({ id: r.id, name: r.name, deletedAt: new Date(r.deleted_at).toISOString() }));
    },
    async restore(id) {
      const { rows } = await pool.query(`UPDATE ${t} SET deleted_at = NULL, version = version + 1, updated_at = now() WHERE id = $1 AND deleted_at IS NOT NULL RETURNING id, version, data, updated_at`, [id]);
      if (!rows[0]) return null;
      await history(pool, id, rows[0].version, 'restore', rows[0].data);
      return row(rows[0]);
    }
  };
}

export async function postgresStore(url: string, env: NodeJS.ProcessEnv = process.env): Promise<Store> {
  const pool = new pg.Pool({ connectionString: url, ssl: sslOption(url, env.DATABASE_SSL), max: 5, idleTimeoutMillis: 30000 });
  pool.on('error', e => console.error('database pool:', e.message));
  for (const t of TABLES) for (const sql of migrations(t)) await pool.query(sql);
  await pool.query(`CREATE TABLE IF NOT EXISTS media (id text PRIMARY KEY, type text NOT NULL, data bytea NOT NULL, at timestamptz NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS app_meta (key text PRIMARY KEY, value text NOT NULL, at timestamptz NOT NULL DEFAULT now())`);

  // History and deleted records older than the retention period are removed once a day.
  const keepDays = Number(env.HISTORY_DAYS) || 90;
  const prune = () => Promise.all(TABLES.flatMap(t => [
    pool.query(`DELETE FROM ${t}_history WHERE at < now() - make_interval(days => $1)`, [keepDays]),
    pool.query(`DELETE FROM ${t} WHERE deleted_at IS NOT NULL AND deleted_at < now() - make_interval(days => $1)`, [keepDays])
  ])).catch(e => console.error('prune:', e.message));
  prune();
  const timer = setInterval(prune, 24 * 3600 * 1000); timer.unref();

  return {
    kind: 'postgres', initiatives: pgCollection(pool, 'initiatives'), solutions: pgCollection(pool, 'solutions'), settings: pgCollection(pool, 'settings'),
    async claimSeed(key = 'demo_seeded') { return ((await pool.query(`INSERT INTO app_meta (key, value) VALUES ($1, 'yes') ON CONFLICT (key) DO NOTHING`, [key])).rowCount ?? 0) > 0; },
    media: {
      async put(id, type, data) { await pool.query(`INSERT INTO media (id, type, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`, [id, type, data]); },
      async get(id) { const r = (await pool.query(`SELECT type, data FROM media WHERE id = $1`, [id])).rows[0]; return r ? { type: r.type, data: r.data } : null; }
    },
    async health() { await pool.query('SELECT 1'); return true; },
    async close() { clearInterval(timer); await pool.end(); }
  };
}
