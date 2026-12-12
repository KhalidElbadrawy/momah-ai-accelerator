// Browser run against a running server: BASE=http://localhost:3000 node tests/e2e/smoke.cjs
// Needs Playwright with Chromium installed on the machine; it is not a dependency of this project.
// It creates one initiative, deletes it and restores it, then deletes it again, so use a disposable database.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
let n = 0;
const ok = (cond, label) => { if (!cond) throw new Error(`FAILED: ${label}`); console.log(`ok ${++n} ${label}`); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    ok(page.url().endsWith('/home'), 'the site opens on Home');
    ok(await page.getByRole('link', { name: /Start a new initiative/ }).first().isVisible(), 'Start is visible on Home');
    ok(await page.getByRole('link', { name: /^Continue:/ }).isVisible(), 'Continue is visible on Home');
    ok(await page.getByText('Demonstration build.').isVisible(), 'the synthetic-data notice is shown');

    await page.getByRole('link', { name: 'Dashboard' }).click();
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
    ok(await page.getByText('Step 13: Readiness evidence design').first().isVisible(), 'the dashboard names the next action');
    ok(await page.getByText(/blocked by a DAP dependency/).isVisible(), 'the dashboard shows the DAP blocker');

    await page.getByRole('link', { name: /Go to step 13/ }).click();
    await page.getByRole('heading', { name: 'Readiness evidence design' }).waitFor();
    ok(await page.getByText(/critical objectives have no evidence design/).isVisible(), 'the step says what is still needed');

    // Keyboard only: the skip link is the first stop, and focus is visible.
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    ok(await page.evaluate(() => document.activeElement.textContent) === 'Skip to content', 'the skip link is the first keyboard stop');

    // Create, by keyboard where it matters.
    const name = `Smoke test ${Date.now()}`;
    await page.goto(`${BASE}/initiatives/new`, { waitUntil: 'networkidle' });
    await page.getByLabel('Initiative name').fill(name);
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name }).waitFor();
    ok(/\/i\/init-/.test(page.url()), 'a new initiative is created and opened');
    ok(await page.getByText('Add at least one task the AI solution changes.').first().isVisible(), 'a new initiative starts at step 2 with nothing assumed');

    await page.goto(`${BASE}/initiatives`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: `Delete ${name}` }).click();
    await page.getByRole('group', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('link', { name }).waitFor({ state: 'detached' });
    ok(await page.getByRole('heading', { name: 'Recently deleted' }).isVisible(), 'a deleted initiative leaves the list and is kept for restoring');
    await page.locator('li', { hasText: name }).getByRole('button', { name: /Restore/ }).click();
    await page.getByRole('link', { name }).waitFor();
    ok(true, 'a deleted initiative can be restored');

    // A stale save is refused (AT-13): save over the restored initiative with an old version.
    const stale = await page.evaluate(async n => {
      const list = (await (await fetch('/api/initiatives')).json()).items;
      const row = list.find(x => x.data.name === n);
      const r = await fetch(`/api/initiatives/${row.id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'x-momah-request': '1' }, body: JSON.stringify({ data: row.data, baseVersion: 1 }) });
      return { status: r.status, id: row.id };
    }, name);
    ok(stale.status === 409, 'a stale save is refused');
    errors.length = 0;   // the refused save above logs a 409 in the browser, as intended
    await page.evaluate(id => fetch(`/api/initiatives/${id}`, { method: 'DELETE', headers: { 'x-momah-request': '1' } }), stale.id);

    await page.goto(`${BASE}/i/does-not-exist`, { waitUntil: 'networkidle' });
    ok(await page.getByText('This initiative could not be found').isVisible(), 'a missing initiative explains itself');
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Packages is not built yet').isVisible(), 'a planned room explains that it is not built');

    const phone = await browser.newPage({ viewport: { width: 390, height: 800 } });
    for (const p of ['/home', '/dashboard', '/initiatives', '/i/demo-permit-licensing', '/i/demo-permit-licensing/steps/11']) {
      await phone.goto(BASE + p, { waitUntil: 'networkidle' });
      ok(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no sideways scrolling on a phone: ${p}`);
    }
    ok(errors.length === 0, `no browser errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    console.log(`\nAll ${n} checks passed.`);
  } catch (e) {
    console.error(String(e.message || e));
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
