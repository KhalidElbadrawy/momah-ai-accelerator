// AT-01 and AT-20: this application shares nothing writable with the CDP Learning Accelerator.
// The build fails if any CDP host, service, header, cookie or database name appears in code or
// configuration. Documentation may mention CDP as a reference; code and settings may not.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCAN = ['server', 'shared', 'src', 'public', 'index.html', 'render.yaml', 'package.json', 'vite.config.ts', '.env.example'];
const FORBIDDEN = /cdp[-_ ]?learning|cdplearningaccelerator|x-cdp-|cdp_session|cdp-entered|onrender\.com/i;

function files(p: string): string[] {
  const full = path.join(ROOT, p);
  if (!fs.existsSync(full)) return [];
  if (fs.statSync(full).isFile()) return [full];
  return fs.readdirSync(full).flatMap(f => files(path.join(p, f)));
}

describe('isolation from the CDP Learning Accelerator', () => {
  it('no CDP resource is named in code or configuration', () => {
    const hits = SCAN.flatMap(files).filter(f => /\.(ts|tsx|mjs|js|json|yaml|yml|html|css|example)$/.test(f) && FORBIDDEN.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map(f => path.relative(ROOT, f))).toEqual([]);
  });
  it('the deployment defines its own service and its own database', () => {
    const y = fs.readFileSync(path.join(ROOT, 'render.yaml'), 'utf8');
    expect(y).toMatch(/name: momah-ai-accelerator\b/);
    expect(y).toMatch(/databases:\s*\n\s*- name: momah-ai-accelerator-db/);
    expect(y).toMatch(/fromDatabase:\s*\n\s*name: momah-ai-accelerator-db/);
  });
});
