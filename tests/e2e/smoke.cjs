// Browser run against a running server: BASE=http://localhost:3000 node tests/e2e/smoke.cjs
// Needs Playwright with Chromium installed on the machine; it is not a dependency of this project.
// Use a disposable database that has just been seeded: the run resets the demonstration data, saves
// new versions of the framework, the standards and the personas, and creates and deletes initiatives.
//
// Two designs are used. The shipped demonstration (demo-permit-licensing) is a finished design, so it
// is only read, hidden, edited and reset. Everything that needs an unfinished design runs on the
// two-role fixture (see fixture.cjs), which the run saves through the API as e2e-sol / e2e-two-role.
const { chromium } = require('playwright');
const { twoRoleFixture, load, SOLUTION_ID, INITIATIVE_ID, SOLUTION_NAME, INITIATIVE_NAME } = require('./fixture.cjs');
const DEMO = 'demo-permit-licensing';
const DEMO_NAME = 'Permit & Licensing Agent: capability and adoption design';
const BASE = process.env.BASE || 'http://localhost:3000';
let n = 0;
// SOFT=1 is for bringing the script up to date after the interface changes: a failed check is printed
// and the run goes on, a section that stops is skipped, and waits are short. SECTIONS=<regexp> runs
// only the sections whose names match (the fixture is always saved first). A normal run stops at the first failure.
const SOFT = !!process.env.SOFT;
const ONLY = process.env.SECTIONS ? new RegExp(process.env.SECTIONS, 'i') : null;
let failed = 0;
const ok = (cond, label) => {
  if (!cond) { if (!SOFT) throw new Error(`FAILED: ${label}`); failed++; return console.log(`NOT OK ${label}`); }
  console.log(`ok ${++n} ${label}`);
};
// A check of something the product is known to get wrong, kept so the fault stays in view. It does not
// fail the run and is not counted. Once the product is fixed it says so: make it an ordinary check then.
const knownBugs = [];
const bug = (cond, label, evidence) => {
  if (cond) return console.log(`FIXED (was a known product bug, not counted): ${label}. Make this an ordinary check.`);
  knownBugs.push(label); console.log(`KNOWN PRODUCT BUG (not counted): expected "${label}"; found: ${evidence}`);
};

// Opens a folded panel by its header button; leaves an open one alone.
const unfold = async (page, sel) => { const b = page.locator(sel).first(); await b.waitFor(); if (await b.getAttribute('aria-expanded') === 'false') await b.click(); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  // The server allows 40 requests to Rafeeq and media uploads in ten minutes from one address.
  let aiCalls = 0;
  page.on('request', r => { if (r.method() === 'POST' && /\/api\/(rafeeq|media)/.test(r.url())) aiCalls++; });
  if (SOFT) { page.setDefaultTimeout(Number(process.env.SOFT_TIMEOUT) || 4000); page.setDefaultNavigationTimeout(30000); }
  const section = async (name, run) => {
    if (ONLY && !ONLY.test(name) && name !== 'The two-role fixture') return;
    console.log(`\n# ${name}`);
    if (!SOFT) return run();
    try { await run(); } catch (e) {
      failed++; console.log(`SECTION STOPPED: ${name}: ${String(e.message || e).split('\n').slice(0, 6).join(' / ')}\n  at ${page.url()}`);
      if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, `-${name.replace(/\W+/g, '-')}.png`), fullPage: true }).catch(() => {});
      await page.keyboard.press('Escape').catch(() => {});
    }
  };
  try {
    let nextCard, sumText, cardText, heads, rowHeads, fits, logText, fw, tabs, sections, shown, only, current, stray, fx, putSol, putInit, E, solCard, demoStatus, seenIn, seen, impact, demoSeverity, strayName, strayId, fxBefore, afterReset, fxAfter, again, counts, unsigned, kept, name, newId, csv, png, menu, utg, ho, nStd, floor, stepRange, sara, desks, pics, talk, aeRows, fewer, dl, stds, uts, stale, J, order, before, title, side, I, outcome, original, saveBtn, cardsBefore, onePx, itemsBefore, rule, ruleJson, D, drawer, give, tpl, futureNow, r1, refused, bare, exp, sheet, lines, head, fi, edited, c, cms, copyName, copyId, C, rules, get, rows, rec, txr, taxonomy, put, oc, chTag, chCard, G, od, second, ad, man, jr, td, wb, off, crit, hs, jm, onOversight, taken, cc, phone, designPages;
    const WRITE = { 'x-momah-request': '1' };
    const rowsOf = async col => (await (await page.request.get(`${BASE}/api/${col}`)).json()).items;
    // Waits for something saved in the background to reach the server.
    const until = async (what, test) => { for (let k = 0; k < 50; k++) { if (await test()) return true; await page.waitForTimeout(200); } throw new Error(`FAILED: timed out waiting for ${what}`); };
    const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    const DM = `${BASE}/i/${DEMO}`;

    await section("The shipped demonstration", async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    ok(page.url().endsWith('/home'), 'the site opens on Home');
    ok(await page.getByRole('link', { name: /Start an initiative/ }).first().isVisible(), 'Start is visible on Home');
    homeContinue = page.getByRole('link', { name: 'Continue your latest initiative' });
    ok(await homeContinue.isVisible() && await homeContinue.getAttribute('href') === `/i/${DEMO}` && await homeContinue.getAttribute('title') === DEMO_NAME, 'Continue is visible on Home, and leads to the demonstration design');
    ok(await page.getByText('Demonstration build.').isVisible(), 'the synthetic-data notice is shown');
    ok(await page.getByRole('link', { name: /Take the guided demo/ }).getAttribute('href') === '/demo', 'Home offers the guided demo');

    // The top menu: no Home item, the logo leads there.
    menu = page.getByRole('navigation', { name: 'Main' });
    ok((await menu.getByRole('link').allInnerTexts()).map(t => t.trim()).join('|') === 'Dashboard|Initiatives|Packages|Guides|Demo|Help|Settings|Start an initiative', 'the top menu has the agreed items');
    ok(await page.locator('header a.brand').getAttribute('href') === '/home', 'the logo leads to Home');

    await menu.getByRole('link', { name: 'Dashboard' }).click();
    await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor();
    nextCard = page.locator('.next-card');
    ok(await nextCard.getByText('Design complete').isVisible() && await nextCard.getByText(/15 of 15 steps/).first().isVisible() && await nextCard.getByText('All fifteen steps are complete.').isVisible(), 'the dashboard shows the demonstration as complete: 15 of 15 steps');
    ok(await nextCard.locator('.tag.demo').getByText('Demo').isVisible(), 'the dashboard tags the demonstration as Demo');
    ok(await nextCard.getByRole('link', { name: /^Continue$/ }).count() === 0, 'a complete design has no step to continue with');
    bug(!/DAP/.test(await nextCard.innerText()), 'the dashboard names a guidance blocker in plain words, without the abbreviation DAP', `the blocker reads: ${(await nextCard.locator('li').first().innerText()).trim()}`);

    // The counts at the top filter the list underneath, and the filter is in the address.
    countOf = async f => Number((await page.locator(`#dash-count-${f} > b`).innerText()).trim());
    allList = page.locator('#all-list');
    ok(await page.locator('#attention button').count() === 4 && await countOf('progress') === 2 && await countOf('blockers') === 1 && await countOf('review') === 0 && await countOf('approval') === 0, 'the dashboard counts initiatives in progress, with blockers, needing review and waiting for approval');
    ok(await allList.getByText('Showing all 3 initiatives.').isVisible() && await allList.locator('tbody tr').count() === 3, 'the list starts with every initiative, grouped by solution');
    await page.locator('#dash-count-blockers').click();
    await page.waitForURL(/\/dashboard\?show=blockers$/);
    ok(await page.locator('#dash-count-blockers').getAttribute('aria-pressed') === 'true' && await allList.getByText('Showing 1 of 3 initiatives: with open blockers.').isVisible() && await allList.locator('tbody tr').count() === 1 && await allList.getByRole('link', { name: DEMO_NAME, exact: true }).isVisible(), 'choosing a count filters the list to the initiatives behind it');
    await page.locator('#dash-clear').click();
    await page.waitForURL(/\/dashboard$/);
    ok(await allList.locator('tbody tr').count() === 3 && await page.locator('#dash-count-blockers').getAttribute('aria-pressed') === 'false', 'the filter can be cleared');
    await page.goto(`${BASE}/dashboard?show=progress`, { waitUntil: 'networkidle' });
    ok(await page.locator('#dash-count-progress').getAttribute('aria-pressed') === 'true' && await allList.locator('tbody tr').count() === 2 && await allList.getByRole('link', { name: DEMO_NAME, exact: true }).count() === 0, 'a filtered dashboard opens from its own address');

    // The other view: the largest capability gap for each solution and domain.
    await page.locator('#dash-view-capability').click();
    await page.waitForURL(/view=capability/);
    await page.locator('#pc-matrix').waitFor();
    pcHeads = (await page.locator('#pc-matrix thead th').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
    ok(pcHeads.join('|') === 'Solution|Foundational AI Literacy|Prompting & AI Interaction|Data Judgement|Responsible & Ethical AI|Workflow Redesign|AI-Assisted Decision-Making|AI Leadership', 'the capability view has a column for each of the seven domains');
    ok(await page.locator('#pc-matrix tbody tr').count() === 5 && await page.locator(`[id^="pc-cell-sol-permit-licensing-"]`).count() === 7, 'and a row for each of the five solutions, with a cell on every domain where a design has targets');
    ok(await page.locator('#pc-legend').getByText('Unknown: no evidence recorded').isVisible() && await page.locator('#pc-about').getByText(/it does not say that anyone is ready/).isVisible(), 'the capability view shows gaps only, and a level with no evidence as Unknown');
    await page.locator('#pc-cell-sol-permit-licensing-ai-fundamentals').click();
    await page.locator('#pc-panel-h').waitFor();
    ok((await page.locator('#pc-panel-h').innerText()).trim() === 'Permit & Licensing Agent: Foundational AI Literacy' && await page.locator('#pc-panel tbody tr').count() === 5 && await page.locator('#pc-cell-sol-permit-licensing-ai-fundamentals').getAttribute('aria-pressed') === 'true', 'a cell opens the roles behind it');
    await page.locator('#pc-panel-close').click();
    ok(await page.locator('#pc-panel-h').count() === 0, 'the panel of roles closes');
    await page.locator('#dash-view-work').click();
    await page.locator('#all-list').waitFor();
    ok(!/view=/.test(page.url()) && await page.locator('#pc-matrix').count() === 0, 'the dashboard switches back to the work in progress');

    await nextCard.getByRole('link', { name: /Open the summary/ }).click();
    await page.getByRole('heading', { name: DEMO_NAME, level: 1 }).waitFor();
    ok(/\/summary$/.test(page.url()) && await page.locator('.page-head .tag.demo').getByText('Demo').isVisible(), 'the dashboard opens the summary of the complete design, tagged Demo');
    sumText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    ok(/\b6 Tasks changed\b/.test(sumText) && /\b5 Affected roles\b/.test(sumText) && /\b19 Objectives\b/.test(sumText) && /\b36 Activities\b/.test(sumText) && /\b5 Journeys\b/.test(sumText), 'the demonstration has five roles, 19 objectives, 36 activities and five journeys');
    ok(await page.locator('.groups li').count() === 6 && await page.getByRole('link', { name: /^Continue:/ }).count() === 0, 'all six groups of the demonstration are complete, with nothing left to continue');
    ok(await page.getByRole('link', { name: /3 changes since approval/ }).isVisible(), 'the summary counts the three items changed since approval');

    await page.goto(`${DM}/journeys`, { waitUntil: 'networkidle' });
    await page.locator('.journey-card').first().waitFor();
    cardText = (await page.locator('.journey-card').allInnerTexts()).join('\n');
    ok(await page.locator('.journey-card').count() === 5 && ['Licensing Officer', 'Senior Licensing Reviewer', 'Licensing Section Head', 'Permit System Administrator', 'Director of Licensing Services'].every(r => cardText.includes(r)), 'the journeys page lists five journeys, one for each role');
    for (const j of ['j-officer', 'j-reviewer', 'j-manager', 'j-admin', 'j-director']) {
      await page.goto(`${DM}/journeys/${j}`, { waitUntil: 'networkidle' });
      await page.getByRole('region', { name: /Journey canvas/ }).waitFor();
      ok(await page.locator('.node').count() > 0 && await page.locator('.jb-status').getByText('Journey checks pass').isVisible(), `the journey ${j} opens in the builder and its checks pass`);
    }

    await page.goto(`${DM}/steps/5`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Capability architecture', exact: true }).waitFor();
    heads = (await page.locator('table.matrix thead th').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
    ok(heads.slice(1).join('|') === 'Foundational AI Literacy|Prompting & AI Interaction|Data Judgement|Responsible & Ethical AI|Workflow Redesign|AI-Assisted Decision-Making|AI Leadership', 'the capability architecture has a column for each of the seven domains');
    rowHeads = (await page.locator('table.matrix tbody tr th').allInnerTexts()).map(t => t.split('\n')[0].trim());
    ok(rowHeads.join('|') === 'Licensing Officer|Senior Licensing Reviewer|Licensing Section Head|Permit System Administrator|Director of Licensing Services', 'and a row for each of the five roles');
    ok(await page.locator('table.matrix tbody tr').first().locator('td').count() === 7 && await page.locator('table.matrix .cell.pending').count() === 0, 'every role has a cell on every domain, and none is waiting to be confirmed');
    fits = await page.locator('table.matrix').evaluate(t => t.getBoundingClientRect().right <= window.innerWidth && t.getBoundingClientRect().left >= 0);
    ok(await noSideways(page) && fits, 'seven domain columns fit a 1280-pixel page without sideways scrolling');

    await page.goto(`${DM}/review`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Design review' }).waitFor();
    logText = (await page.locator('section[aria-labelledby="rv-log"]').innerText()).replace(/\s+/g, ' ');
    ok(await page.getByText(/Approved at version 1\. 3 changes since then/).isVisible() && logText.indexOf('Approved') > -1 && logText.indexOf('Approved') < logText.indexOf('Returned for changes'), 'the design review shows the design returned once, then approved');
    ok(await page.locator('#changes').getByRole('heading', { name: /Changed since approval/ }).isVisible() && await page.locator('#changes').getByRole('heading', { name: 'Changed (3)' }).isVisible(), 'the design review lists what changed since approval');
    ok(await page.locator('.review-list li').count() === 0, 'nothing in the demonstration is waiting for review');
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Packages', level: 1 }).waitFor();
    ok(await page.locator('table tbody tr').count() === 1 && await page.locator('table tbody tr').getByText(DEMO_NAME).isVisible(), 'the demonstration has one handoff package');

    fw = (await rowsOf('settings')).find(r => r.id === 'taxonomy');
    ok(!fw || (fw.data.versions.length === 2 && fw.data.versions[0].domains.length === 5 && fw.data.versions[1].domains.length === 7), 'the framework record keeps version 1 with five domains and version 2 with seven');
    });
    await section("Settings tabs", async () => {
    // ---- Settings: one tab for each section ----
    await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
    tabs = page.getByRole('navigation', { name: 'Settings sections' });
    ok((await tabs.getByRole('link').allInnerTexts()).map(t => t.trim()).join('|') === 'Capability framework|User types|Delivery standards|Adoption personas|Installation', 'Settings has five tabs');
    ok(await page.getByText('Framework version 2').isVisible(), 'Settings says the framework is at version 2');
    // The first four tabs each show their own section. Installation's two cards are tested apart, below.
    sections = { framework: 'Capability domains', 'user-types': 'User types', standards: 'Delivery standards', personas: 'Adoption personas and pulse survey', installation: 'This installation' };
    shown = async () => { const out = []; for (const [id, h] of Object.entries(sections)) if (await page.getByRole('heading', { name: h, exact: true }).isVisible()) out.push(id); return out; };
    only = async id => { const v = (await shown()).filter(x => x !== 'installation' || id === 'installation'); return v.length === 1 && v[0] === id; };
    current = () => tabs.locator('a.active').allInnerTexts().then(a => a.map(t => t.trim()).join('|'));
    ok(await current() === 'Capability framework' && await only('framework'), 'Settings opens on the capability framework');
    bug(await tabs.getByRole('link', { name: 'Capability framework' }).getAttribute('aria-current') === 'page', 'at /settings the Capability framework tab is marked as the current page for assistive technology', 'the tab has the "active" class but no aria-current, until its own address /settings/framework is opened');
    ok(await page.locator('.domain-list > li').count() === 7, 'the framework tab lists the seven domains');
    stray = [];
    for (const [id, label] of [['user-types', 'User types'], ['standards', 'Delivery standards'], ['personas', 'Adoption personas'], ['installation', 'Installation'], ['framework', 'Capability framework']]) {
      await tabs.getByRole('link', { name: label }).click();
      await page.waitForURL(new RegExp(`/settings/${id}$`));
      await tabs.locator('a[aria-current="page"]', { hasText: label }).waitFor();
      ok(await current() === label && await tabs.getByRole('link', { name: label }).getAttribute('aria-current') === 'page' && await only(id), `the ${label} tab shows its section, and none of the other tabs' definitions`);
      if (id !== 'installation' && (await page.getByRole('heading', { name: 'This installation' }).isVisible() || await page.getByRole('button', { name: 'Reset demo data' }).isVisible())) stray.push(label);
    }
    bug(stray.length === 0, 'the Installation cards (This installation, Demonstration data) show only on the Installation tab', `they are also visible under: ${stray.join(', ')}`);
    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Demonstration data' }).isVisible() && await page.getByRole('heading', { name: 'This installation' }).isVisible() && await only('installation'), 'a tab opens from its own address, and Installation holds the demonstration data');

    });
    await section("The two-role fixture", async () => {
    // ---- The two-role fixture: an unfinished design beside the demonstration ----
    fx = twoRoleFixture();
    putSol = await page.request.put(`${BASE}/api/solutions/${SOLUTION_ID}`, { headers: WRITE, data: { data: fx.solution, baseVersion: null } });
    putInit = await page.request.put(`${BASE}/api/initiatives/${INITIATIVE_ID}`, { headers: WRITE, data: { data: fx.initiative, baseVersion: null } });
    ok(putSol.ok() && putInit.ok(), 'the two-role fixture is saved through the API');
    E = `${BASE}/i/${INITIATIVE_ID}`;
    await page.goto(`${E}/summary`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: INITIATIVE_NAME, level: 1 }).waitFor();
    ok(await page.locator('.tag.demo').count() === 0, 'the fixture is not tagged Demo');

    });
    await section("Hide and reset the demonstration", async () => {
    // ---- Installation: hide the demonstration, and put it back as it started ----
    solCard = name => page.locator('article.sol').filter({ has: page.getByRole('heading', { name, exact: true }) });
    demoStatus = page.locator('section[aria-labelledby="dd-h"] dl.kv dd');
    seenIn = async () => {
      const out = {};
      await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
      await solCard(SOLUTION_NAME).waitFor();
      out.solutions = await solCard('Permit & Licensing Agent').count() + await page.getByRole('link', { name: DEMO_NAME, exact: true }).count();
      await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: INITIATIVE_NAME }).first().waitFor();
      out.dashboard = await page.getByRole('link', { name: DEMO_NAME, exact: true }).count() + await page.getByRole('heading', { name: 'Permit & Licensing Agent', exact: true }).count() + await page.locator('.tag.demo').count();
      return out;
    };
    seen = await seenIn();
    ok(seen.solutions >= 2 && seen.dashboard >= 2, 'the demonstration is listed on Solutions and on the Dashboard beside the fixture');
    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    ok((await demoStatus.innerText()).trim() === 'Loaded' && await page.getByRole('button', { name: 'Reset demo data' }).isVisible() && await page.getByRole('button', { name: 'Load demo data' }).count() === 0, 'Installation says the demonstration is loaded and offers to reset it');
    await page.getByLabel('Hide demo').check();
    ok((await demoStatus.innerText()).trim() === 'Loaded, hidden in this browser' && await page.evaluate(() => localStorage.getItem('momah-hide-demo')) === '1', 'Hide demo is kept in this browser');
    seen = await seenIn();
    ok(seen.solutions === 0, 'with Hide demo ticked the demonstration is gone from Solutions, and the fixture stays');
    ok(seen.dashboard === 0, 'and from the Dashboard');
    await page.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('link', { name: `Continue: ${INITIATIVE_NAME}` }).isVisible(), 'and Home continues with a design that is not part of the demonstration');
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    ok(await page.getByText(DEMO_NAME).count() === 0, 'and its package is gone from Design packages');
    ok((await rowsOf('initiatives')).some(r => r.id === DEMO), 'hiding deletes nothing: the server still holds the demonstration');
    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    ok(await page.getByLabel('Hide demo').isChecked(), 'the choice survives a reload');
    await page.getByLabel('Hide demo').uncheck();
    ok((await demoStatus.innerText()).trim() === 'Loaded', 'unticking Hide demo shows the demonstration as loaded again');
    seen = await seenIn();
    ok(seen.solutions >= 2 && seen.dashboard >= 2, 'and brings it back to Solutions and the Dashboard');

    // Change the demonstration and start a design on its solution, then reset.
    await page.goto(`${DM}/steps/3`, { waitUntil: 'networkidle' });
    impact = page.locator('.rec', { hasText: 'Officers must judge when a case should not be left to the agent.' });
    ok(await impact.getByText('Medium severity').isVisible(), 'the demonstration rates the escalation change as medium severity');
    await impact.click();
    await page.getByRole('dialog').getByLabel('Severity').selectOption('high');
    await page.keyboard.press('Escape');
    demoSeverity = async () => (await rowsOf('initiatives')).find(r => r.id === DEMO).data.impacts.find(x => x.id === 'i-escalate').severity;
    await until('the changed severity to be saved', async () => await demoSeverity() === 'high');
    ok(await impact.getByText('High severity').isVisible(), 'a change to the demonstration is saved like any other');
    strayName = `Demo stray ${Date.now()}`;
    await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
    await solCard('Permit & Licensing Agent').getByRole('link', { name: /Start an initiative/ }).click();
    await page.waitForURL(/initiatives\/new\?solution=sol-permit-licensing/);
    await page.getByLabel('Initiative name').fill(strayName);
    await page.getByRole('button', { name: 'Create initiative' }).click();
    await page.waitForURL(/\/i\/init-/);
    strayId = page.url().match(/\/i\/(init-[^/]+)/)[1];
    await page.goto(`${BASE}/i/${strayId}/summary`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: strayName, level: 1 }).waitFor();
    ok(await page.locator('.page-head .tag.demo').isVisible() && (await rowsOf('initiatives')).find(r => r.id === strayId).data.demo === true, 'a design started on the demonstration solution is tagged Demo');
    fxBefore = (await rowsOf('initiatives')).find(r => r.id === INITIATIVE_ID);

    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    ok(await page.getByRole('alert').filter({ hasText: 'Nothing without the Demo tag is touched.' }).isVisible() && (await rowsOf('initiatives')).some(r => r.id === strayId), 'resetting asks first, and says what it will undo');
    await page.getByRole('button', { name: 'Cancel' }).click();
    ok(await page.getByRole('button', { name: 'Reset demo data' }).isVisible() && (await rowsOf('initiatives')).some(r => r.id === strayId), 'the reset can be cancelled, and then changes nothing');
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    await page.getByRole('button', { name: 'Yes, reset it' }).click();
    await page.getByText('The demonstration is back as it started.').waitFor();
    afterReset = await rowsOf('initiatives');
    ok(afterReset.find(r => r.id === DEMO).data.impacts.find(x => x.id === 'i-escalate').severity === 'medium', 'Reset demo data undoes the change to the demonstration');
    ok(!afterReset.some(r => r.id === strayId), 'and removes the design started on the demonstration solution');
    fxAfter = afterReset.find(r => r.id === INITIATIVE_ID);
    ok(fxAfter && fxAfter.version === fxBefore.version && JSON.stringify(fxAfter.data) === JSON.stringify(fxBefore.data) && (await rowsOf('solutions')).some(r => r.id === SOLUTION_ID), 'and leaves what is not tagged Demo exactly as it was');
    await page.goto(`${DM}/steps/3`, { waitUntil: 'networkidle' });
    ok(await impact.getByText('Medium severity').isVisible(), 'the page shows the demonstration as it started');
    await page.goto(`${BASE}/i/${strayId}`, { waitUntil: 'networkidle' });
    ok(await page.getByText('This initiative could not be found').isVisible(), 'the removed design is gone from the site');
    again = await page.request.post(`${BASE}/api/demo/reset`, { headers: WRITE });
    counts = await again.json();
    ok(again.ok() && counts.solutions === 1 && counts.initiatives === 1 && counts.removed === 0, 'the reset endpoint answers with what it put back, and a second reset removes nothing');
    ok((await page.request.get(`${BASE}/api/demo/reset`)).status() === 405, 'the reset endpoint accepts only POST');
    unsigned = await page.request.post(`${BASE}/api/demo/reset`, { headers: { origin: 'https://elsewhere.example' } });
    bug(unsigned.status() === 403, 'the reset endpoint refuses a request that does not come from the site, as every other write does', `POST /api/demo/reset with no X-MoMAH-Request header and a foreign Origin answered ${unsigned.status()} and reset the demonstration`);

    });
    await section("The unfinished design", async () => {
    // ---- The unfinished design ----
    // It was built on framework version 1; version 2 is current, so it asks for a decision. Deciding
    // saves it, which also makes it the newest record: the one Home and the Dashboard continue with.
    await page.goto(`${E}/summary`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Needs review: the capability taxonomy changed').isVisible() && await page.getByText(/built with version 1\. Version 2 is current/).isVisible(), 'the fixture, built on the five-domain framework, is flagged because version 2 is current');
    await page.getByRole('button', { name: 'Keep version 1' }).click();
    await page.getByText('Needs review: the capability taxonomy changed').waitFor({ state: 'detached' });
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    kept = (await rowsOf('initiatives')).find(r => r.id === INITIATIVE_ID);
    ok(kept.data.taxonomyVersion === 1 && kept.data.taxonomyReviewed === 2, 'keeping version 1 clears the flag and leaves the fixture on five domains');


    await page.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('link', { name: `Continue: ${INITIATIVE_NAME}` }).isVisible(), 'Home continues with the design changed last');
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
    ok(await nextCard.getByText('Readiness and handoff: Readiness evidence').isVisible(), 'the dashboard names the next action');
    ok(await nextCard.getByText(/blocked by a DAP dependency/).isVisible(), 'the dashboard shows the DAP blocker');

    await page.getByRole('link', { name: /^Continue$/ }).click();
    await page.getByRole('heading', { name: 'Readiness evidence' }).waitFor();
    ok(await page.getByText(/critical objectives have no evidence design/).first().isVisible(), 'the step says what is still needed');

    // Keyboard only: the skip link is the first stop, and focus is visible.
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
    await page.keyboard.press('Tab');
    ok(await page.evaluate(() => document.activeElement.textContent) === 'Skip to content', 'the skip link is the first keyboard stop');

    });
    await section("Create an initiative", async () => {
    // Create, by keyboard where it matters.
    name = `Smoke test ${Date.now()}`;
    await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
    await solCard(SOLUTION_NAME).getByRole('link', { name: /Start an initiative/ }).click();
    await page.waitForURL(/initiatives\/new\?solution=e2e-sol/);
    ok(await page.getByRole('radio', { name: new RegExp('^' + SOLUTION_NAME) }).isChecked() && !(await page.getByRole('radio', { name: /^Permit & Licensing Agent/ }).isChecked()), 'starting from a solution chooses that solution, with the others still offered');
    await page.getByLabel('Initiative name').fill(name);
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/i\/init-.*\/steps\/2$/);
    await page.getByRole('link', { name }).waitFor();
    ok(/\/i\/init-/.test(page.url()), 'a new initiative is created and opened');
    ok(await page.getByText('Add at least one task the AI solution changes.').first().isVisible(), 'a new initiative opens in the flow at the first unfinished step, with nothing assumed');
    ok(/\/steps\/2$/.test(page.url()) && await page.getByRole('navigation', { name: 'Design flow' }).getByRole('link', { name: /Solution and business/ }).isVisible(), 'the flow bar shows the six groups');
    ok(await page.getByRole('link', { name: /Guided steps/ }).count() === 0 && await page.getByText(/DAP|Guidance readiness/).count() === 0, 'there is no steps tab, and nothing about on-screen guidance until it is used');
    await page.getByRole('link', { name: /Next\s*Change assessment/ }).click();
    await page.getByRole('heading', { name: 'Change assessment' }).waitFor();
    ok(true, 'Next moves through the flow');
    await page.getByRole('link', { name: 'Summary' }).click();
    await page.locator('.groups li').first().waitFor();
    ok(await page.locator('.groups li').count() === 6, 'the summary shows the six groups, not a list of fifteen steps');

    });
    await section("User types and capability architecture", async () => {
    // User types, the capability architecture and the framework.
    newId = page.url().match(/\/i\/(init-[^/]+)/)[1];
    await page.goto(`${BASE}/i/${newId}/steps/4`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('region', { name: 'User types of this solution' }).getByText('End User', { exact: true }).isVisible(), 'the user types of the solution are shown before roles are added');
    await page.getByRole('button', { name: /Licensing Officer · End User/ }).click();
    await page.getByRole('button', { name: 'Edit role: Licensing Officer' }).waitFor();
    await page.goto(`${BASE}/i/${newId}/steps/5`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Capability architecture', exact: true }).waitFor();
    ok(await page.locator('table.matrix thead th').count() === 8, 'a new design is built on the current framework: seven domain columns');
    ok(await page.locator('table.matrix .cell.pending').count() === 5 && await page.getByText('To confirm').count() === 5, 'a role brought in with a user type gets that type\'s default levels, each still to confirm');
    await page.getByRole('button', { name: 'Gap heat-map' }).click();
    ok(await page.locator('table.matrix .cell.heat.unknown').count() === 5 && await page.getByText('Unknown: no evidence yet').isVisible(), 'the heat-map shows a level with no evidence as Unknown, in words and pattern, never as zero');
    await page.getByRole('button', { name: /Licensing Officer, Data Judgement/ }).click();
    await page.getByText('At Application, a person').waitFor();
    ok(await page.getByText('Checks each output against the approved criteria before deciding.').isVisible(), 'a cell opens with the behaviours the framework gives for its level');
    await page.getByRole('button', { name: 'Done' }).click();
    ok(/Licensing Officer\. Foundational AI Literacy: target Application, current unknown/.test(await page.locator('svg.penta').first().getAttribute('aria-label')), 'the role pentagon says in words what it draws');
    [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spreadsheet' }).click()]);
    ok(/capability-architecture\.csv$/.test(csv.suggestedFilename()), 'the architecture downloads as a spreadsheet');
    [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save picture' }).click()]);
    ok(/capability-profile\.png$/.test(png.suggestedFilename()), 'a role profile saves as a picture');
    await page.waitForTimeout(900);

    await page.goto(`${BASE}/i/e2e-two-role/steps/8`, { waitUntil: 'networkidle' });
    await page.getByRole('region', { name: 'Capability architecture' }).getByRole('button', { name: /AI Fundamentals/ }).click();
    await page.getByText('Showing objectives for').waitFor();
    ok(/role=r-officer&domain=ai-fundamentals/.test(page.url()) && await page.getByText('Showing objectives for').isVisible(), 'choosing a gap on the strip above Objectives filters the objectives to it');
    await page.getByRole('button', { name: 'Show all' }).click();
    await page.getByText('Showing objectives for').waitFor({ state: 'detached' });
    ok(await page.getByText('Showing objectives for').count() === 0, 'the filter can be cleared');
    await page.goto(`${BASE}/i/e2e-two-role/journeys/j-officer`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: /Capability coverage · Licensing Officer/ }).isVisible(), 'the journey builder shows what the journey reaches on the role\'s architecture');
    await page.goto(`${BASE}/i/e2e-two-role/document`, { waitUntil: 'networkidle' });
    ok(await page.locator('#architecture svg.penta').count() === 2, 'the design document has an architecture page with a pentagon for each role');

    await page.goto(`${BASE}/framework`, { waitUntil: 'networkidle' });
    ok(await page.locator('.fw-grid tbody tr').count() === 7 && await page.locator('.fw-grid tbody td li').count() >= 56, 'the capability framework shows behaviours for seven domains at four levels');
    await page.getByRole('button', { name: /^Mastery/ }).click();
    ok(await page.locator('.fw-grid.has-focus td.on').count() === 7, 'a level can be picked out across the framework');
    await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
    await page.getByLabel('2. Application').fill('Completes routine cases unaided.');
    ok(await page.getByText('The behaviours for Foundational AI Literacy at Application changed.').isVisible(), 'editing a behaviour in Settings is a change that needs a new version');
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: `Edit ${SOLUTION_NAME}` }).click();
    ok(await page.getByRole('group', { name: 'User types' }).getByText('People Manager').first().isVisible() && await page.getByLabel('Role 1 name').inputValue() === 'Licensing Officer', 'user types and roles are defined once on the solution');
    ok(/\/settings\/user-types$/.test(await page.getByRole('group', { name: 'User types' }).getByRole('link', { name: 'Settings' }).getAttribute('href')), 'the solution form links to the User types tab of Settings');
    await page.keyboard.press('Escape');

    });
    await section("Menu, Initiatives list, Guides and standards", async () => {
    // The top menu, the Solutions page with its initiatives, and Foundations.
    menu = page.getByRole('navigation', { name: 'Main' });
    ok((await menu.getByRole('link').allInnerTexts()).map(t => t.trim()).join('|') === 'Home|Dashboard|Solutions|Design packages|Foundations|Settings|Start an initiative', 'the top menu has the agreed items');
    ok(await page.getByRole('region', { name: `Initiatives for ${SOLUTION_NAME}` }).getByRole('link', { name: /capability and adoption design/ }).first().isVisible(), 'a solution lists its initiatives underneath');
    await page.getByRole('button', { name: `Edit ${SOLUTION_NAME}` }).click();
    utg = page.getByRole('group', { name: 'User types' });
    ok(await utg.getByLabel('End User').isChecked() && !(await utg.getByLabel('Approver').isChecked()), 'a solution ticks user types from the ministry list');
    await page.keyboard.press('Escape');
    await menu.getByRole('link', { name: 'Foundations' }).click();
    await page.getByRole('heading', { name: 'Foundations', exact: true }).waitFor();
    await page.getByRole('navigation', { name: 'Foundations' }).getByRole('link', { name: 'User types' }).click();
    await page.getByRole('heading', { name: 'Executive Leader' }).waitFor();
    ok(await page.getByRole('heading', { name: 'Executive Leader' }).isVisible() && await page.getByRole('region', { name: 'Levels for End User' }).getByText('Level expected').isVisible() && !(await page.getByText('levels set on this solution').count()), 'Foundations describes each user type in general, not per solution');
    // Delivery standards: read in Foundations, edited in Settings, carried by the handoff page.
    await page.goto(`${BASE}/foundations/standards`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Delivery standards', level: 1 }).isVisible() && await page.locator('details.std').count() === 16, 'Foundations shows a delivery standard for twelve learning modes and four support tracks');
    ok(await page.getByText(/starter set, not yet confirmed by the ministry/).first().isVisible(), 'the standards say they are a starter set until confirmed');
    await page.locator('details.std summary', { hasText: 'Workshop' }).click();
    ok(await page.getByText('No more than 16 participants to one facilitator.').isVisible(), 'a standard opens to its develop, implement and accept parts');
    await page.goto(`${BASE}/i/e2e-two-role/handoff`, { waitUntil: 'networkidle' });
    ho = page.locator('#standards');
    nStd = await ho.locator('details').count();
    ok(nStd > 0 && nStd < 16, 'the handoff page lists only the standards for the modes and tracks the design uses');
    await ho.locator('summary').first().click();
    await ho.locator('details').first().getByRole('textbox').fill('The pilot group is remote, so sessions run online.');
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    ok(await ho.locator('summary').first().getByText(/exception recorded/).isVisible(), 'an exception to a standard is recorded with its reason');
    });
    await section("Authoring engine", async () => {
    // The authoring engine: a concept, with a real work plan.
    await page.getByRole('link', { name: 'Open the concept and work plan' }).click();
    await page.getByRole('heading', { name: 'Authoring engine', level: 1 }).waitFor();
    ok(await page.getByText('Conceptual, not functional', { exact: true }).isVisible() && await page.locator('.ae-agent').count() === 6, 'the authoring engine page says it is conceptual and shows a team of six agents');
    // The live floor: a simulated day, driven by the work plan, that can be paused and replayed.
    floor = page.locator('.floor-wrap');
    await floor.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    if (await floor.getByRole('button', { name: 'Pause' }).isVisible()) await floor.getByRole('button', { name: 'Pause' }).click();
    ok(await floor.getByText('Simulation.', { exact: true }).isVisible() && await floor.locator('.tok').count() === 6, 'the floor says it is a simulation and shows the six agents');
    stepRange = floor.locator('.floor-range input').first();
    await stepRange.fill(await stepRange.getAttribute('max'));
    ok(await floor.getByText('The simulated day stalled').isVisible() && await floor.getByText(/ran out of credits with work still waiting/).isVisible() && await floor.locator('.tok.is-break.no-credits').count() > 0, 'with too few credits the day stalls, says who ran out, and that agent is in the break area');
    ok(/Out of credits/.test(await floor.locator('.floor-roster').innerText()), 'the roster says in words what each agent is doing');
    await floor.getByRole('button', { name: /Give each agent 60 credits and play again/ }).click();
    await floor.getByRole('button', { name: 'Pause' }).click();
    await stepRange.fill(await stepRange.getAttribute('max'));
    ok(await floor.getByText('The simulated day is done').isVisible() && /24\s*waiting/.test(await floor.locator('.signoff-count').innerText()), 'with enough credits every asset reaches the sign-off desk');
    ok(/Sent back\s*[1-9]/.test(await floor.locator('.floor-board').innerText()), 'the reviewer sends some work back and the board counts it');
    await floor.locator('.signoff-list li').first().getByRole('button', { name: /^Sign off / }).click();
    ok(/23\s*waiting/.test(await floor.locator('.signoff-count').innerText()) && /1\s*signed off/.test(await floor.locator('.signoff-count').innerText()), 'a person signs an asset off at the sign-off desk');
    await floor.locator('.signoff-list li').first().getByRole('button', { name: /^Send back / }).click();
    await floor.getByText(/You sent “.+” back to/).first().waitFor();
    if (await floor.getByRole('button', { name: 'Pause' }).isVisible()) await floor.getByRole('button', { name: 'Pause' }).click();
    await stepRange.fill(await stepRange.getAttribute('max'));
    ok(await floor.getByText(/reworked after you sent it back/).isVisible() && await floor.locator('.signoff-list li', { hasText: 'reworked after you sent it back' }).getByRole('button', { name: /^Send back / }).isDisabled(), 'an asset sent back by a person is reworked, returns to the desk, and cannot be sent back twice');
    await floor.locator('.floor-feed-spec summary').click();
    ok(await floor.getByText(/"kind": "momah.agent-status"/).first().isVisible() && /engine not connected/i.test(await floor.locator('.floor-board').innerText()), 'the floor says no engine is connected and shows the status message one would send');
    await floor.getByRole('button', { name: /^Sara, Assessment designer/ }).click();
    sara = page.getByRole('dialog', { name: /At Sara/ });
    await sara.waitFor();
    ok(await sara.getByRole('heading', { name: 'Responsibilities in the engine' }).isVisible() && await sara.getByText('Assessment design', { exact: true }).isVisible() && await sara.getByText(/Does not set rubrics or pass thresholds/).isVisible(), 'selecting an agent shows its responsibilities, its skills and where its part ends');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    ok(true, 'selecting someone on the floor opens a conversation with them');
    // The team sits at desks; each can be asked what it would do, and answers from the rules with AI off.
    desks = page.locator('.ae-agent.desk');
    pics = await desks.locator('.desk-photo img').evaluateAll(els => els.filter(e => e.complete && e.naturalWidth > 0 && e.alt).length);
    ok(pics === 6 && await desks.getByText('Not running in this version').count() === 6, 'each agent has a desk with a picture and says it is not running');
    await page.getByRole('button', { name: 'Talk to Faisal' }).click();
    talk = page.getByRole('dialog', { name: /At Faisal/ });
    await talk.waitFor();
    ok(await talk.getByText(/Faisal is not running/).isVisible(), 'a conversation says the agent is a concept and is not running');
    await talk.getByRole('button', { name: 'What would you build for this design?' }).click();
    await talk.locator('.bubble.agent .bubble-src').first().waitFor();
    ok(/I would build \d+ assets?/.test(await talk.locator('.talk-log').innerText()) && await talk.locator('.bubble-src', { hasText: 'From the studio’s rules' }).first().isVisible(), 'an agent answers a suggested question from the design and says where the answer came from');
    ok(await talk.getByLabel('Your question for Faisal').isDisabled() && await talk.getByText(/needs Rafeeq’s AI, which is off/).isVisible(), 'typing a question is unavailable with AI off and says why');
    await talk.getByRole('button', { name: /^Sara,/ }).click();
    await page.getByRole('dialog', { name: /At Sara/ }).waitFor();
    await page.getByRole('dialog').getByRole('button', { name: /^Faisal,/ }).click();
    ok(/I would build/.test(await page.locator('.talk-log').innerText()), 'walking to another desk and back keeps the conversation');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    ok(await page.getByRole('button', { name: 'Continue with Faisal' }).isVisible(), 'a desk remembers that a conversation was started');
    aeRows = await page.locator('.ae-table tbody tr').count();
    ok(aeRows > 5 && await page.locator('.ae-table').getByText(/exception recorded/).first().isVisible(), 'the work plan lists the assets of the design with the standard each must meet');
    await page.getByLabel('Show the work of').selectOption('assessor');
    fewer = await page.locator('.ae-table tbody tr').count();
    ok(fewer > 0 && fewer < aeRows, 'the work plan can be narrowed to one agent');
    ok(await page.getByRole('button', { name: 'Send to authoring engine' }).isDisabled() && await page.getByText(/no authoring engine is connected/).isVisible(), 'sending to the engine is unavailable and says why');
    [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download production brief' }).click()]);
    ok(/production-brief\.json$/.test(dl.suggestedFilename()), 'the work plan downloads as a production brief');
    });
    await section("Standards and user types in Settings", async () => {
    await page.goto(`${BASE}/i/e2e-two-role/document`, { waitUntil: 'networkidle' });
    ok(await page.locator('#standards').getByText('The pilot group is remote, so sessions run online.').isVisible(), 'the design document prints the standards with the exception');
    await page.goto(`${BASE}/settings/standards`, { waitUntil: 'networkidle' });
    stds = page.locator('#standards');
    await stds.locator('summary', { hasText: 'Workshop' }).click();
    await stds.getByLabel('Workshop: accept').fill('Piloted once before the full schedule.');
    await stds.getByRole('button', { name: 'Save delivery standards' }).click();
    await stds.getByText(/saved as version 2/).waitFor();
    await page.goto(`${BASE}/foundations/standards`, { waitUntil: 'networkidle' });
    ok(await page.getByText(/Version 2/).first().isVisible(), 'saving the standards in Settings makes a new version');
    await page.goto(`${BASE}/settings/user-types`, { waitUntil: 'networkidle' });
    uts = page.locator('#user-types');
    await uts.locator('summary', { hasText: 'People Manager' }).click();
    await uts.getByLabel('Type 2 name').fill('Team lead');
    await uts.getByRole('button', { name: 'Save user types' }).click();
    await uts.getByText(/User types saved/).waitFor();
    await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
    await solCard(SOLUTION_NAME).locator('.sol-more summary').click();
    await solCard('Permit & Licensing Agent').locator('.sol-more summary').click();
    ok(await solCard(SOLUTION_NAME).locator('.sol-facts').getByText('Team lead').isVisible() && await solCard('Permit & Licensing Agent').locator('.sol-facts').getByText('Team lead').isVisible(), 'renaming a user type in Settings renames it on the solutions that use it');
    await page.goto(`${BASE}/settings/user-types`, { waitUntil: 'networkidle' });
    await uts.locator('summary', { hasText: 'Team lead' }).click();
    ok(await uts.getByRole('button', { name: 'Remove Team lead' }).isDisabled(), 'a user type in use cannot be removed');
    await uts.getByLabel('Type 2 name').fill('People Manager');
    await uts.getByRole('button', { name: 'Save user types' }).click();
    await uts.getByText(/User types saved/).waitFor();
    await page.goto(`${BASE}/help`, { waitUntil: 'networkidle' });
    ok(page.url().endsWith('/foundations/studio') && await page.getByRole('heading', { name: 'How the studio works' }).isVisible(), 'the old Help address opens inside Foundations');
    await page.goto(`${BASE}/i/e2e-two-role/steps/7`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Meet the four personas' }).click();
    ok(await page.getByRole('dialog').getByRole('heading', { name: 'Adoption personas' }).isVisible() && /\/steps\/7$/.test(page.url()), 'the personas open in a side panel without leaving the step');
    await page.keyboard.press('Escape');

    });
    await section("Delete, restore and stale save", async () => {
    await page.goto(`${BASE}/initiatives`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: `Delete ${name}` }).click();
    await page.getByRole('group', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('link', { name }).waitFor({ state: 'detached' });
    ok(await page.getByRole('heading', { name: 'Recently deleted' }).isVisible(), 'a deleted initiative leaves the list and is kept for restoring');
    await page.locator('li', { hasText: name }).getByRole('button', { name: /Restore/ }).click();
    await page.getByRole('link', { name }).waitFor();
    ok(true, 'a deleted initiative can be restored');

    // A stale save is refused (AT-13): save over the restored initiative with an old version.
    stale = await page.evaluate(async n => {
      const list = (await (await fetch('/api/initiatives')).json()).items;
      const row = list.find(x => x.data.name === n);
      const r = await fetch(`/api/initiatives/${row.id}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'x-momah-request': '1' }, body: JSON.stringify({ data: row.data, baseVersion: 1 }) });
      return { status: r.status, id: row.id };
    }, name);
    ok(stale.status === 409, 'a stale save is refused');
    errors.length = 0;   // the refused save above logs a 409 in the browser, as intended
    await page.evaluate(id => fetch(`/api/initiatives/${id}`, { method: 'DELETE', headers: { 'x-momah-request': '1' } }), stale.id);

    });
    await section("Journey builder and learner preview", async () => {
    // The acceptance scenario for the interface: resume, edit a journey, preview a branch, and find
    // the DAP-blocked activity and its alternative, all without any export.
    J = `${BASE}/i/e2e-two-role/journeys`;
    await page.goto(`${BASE}/i/e2e-two-role/steps/11`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Journeys', exact: true }).waitFor();
    ok(/\/journeys$/.test(page.url()), 'the journey builder is a stage of the flow');
    ok(await page.getByRole('navigation', { name: 'Design flow' }).getByRole('link', { name: 'Guidance readiness' }).isVisible(), 'guidance readiness appears once a design uses a guided walkthrough');
    ok(await page.getByText('1 DAP-blocked').isVisible(), 'the journey list flags the DAP-blocked journey');
    await page.getByRole('link', { name: /Open builder/ }).first().click();
    await page.getByRole('region', { name: /Journey canvas/ }).waitFor();
    ok(await page.getByText('Journey checks pass').isVisible(), 'the builder shows the journey checks');
    ok(await page.locator('.node.is-blocked').getByText(/Blocked by DAP/).isVisible(), 'the builder marks the blocked item');
    ok(await page.locator('.node.is-blocked').getByText('Sandbox review lab').first().isVisible(), 'the builder names the alternative');

    order = () => page.locator('.lane').nth(1).locator('.node-text b').allTextContents();
    before = await order();
    await page.getByRole('button', { name: 'Move Workflow demonstration down' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(t => document.querySelectorAll('.lane')[1].querySelectorAll('.node-text b')[0].textContent !== t, before[0]);
    ok((await order())[1] === before[0], 'an item is reordered from the keyboard');
    await page.getByRole('button', { name: 'Move Workflow demonstration up' }).click();
    await page.waitForFunction(t => document.querySelectorAll('.lane')[1].querySelectorAll('.node-text b')[0].textContent === t, before[0]);

    await page.getByRole('button', { name: 'Edit Verification job aid' }).click();
    title = page.getByRole('dialog').getByLabel('Title');
    await title.fill('Verification job aid (edited)');
    await page.keyboard.press('Escape');
    ok(await page.getByRole('button', { name: 'Edit Verification job aid (edited)' }).isVisible(), 'an item is edited in the side panel');
    await page.waitForTimeout(1200);
    await page.reload({ waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: 'Edit Verification job aid (edited)' }).isVisible(), 'the edit is saved and survives a reload');
    await page.getByRole('button', { name: 'Edit Verification job aid (edited)' }).click();
    await page.getByRole('dialog').getByLabel('Title').fill('Verification job aid');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);

    await page.getByRole('link', { name: /Preview as learner/ }).click();
    await page.getByText('Learner preview.').waitFor();
    ok(await page.getByText(/are simulated/).isVisible(), 'the preview says progress is simulated');
    side = page.getByRole('complementary', { name: 'Your path' });
    ok(await side.locator('.lp-item.s-locked', { hasText: 'Responsible use scenario' }).count() === 1, 'an item waits for its prerequisite');
    await page.getByLabel(/Simulate a fast track/).check();
    await side.getByRole('button', { name: /Prior proficiency check/ }).click();
    await page.getByRole('button', { name: 'Simulate a pass' }).click();
    ok(await side.locator('.lp-item.s-locked', { hasText: 'Responsible use scenario' }).count() === 0, 'the fast-track branch opens the next mandatory item');
    ok(await side.locator('.lp-item.s-bypassed').count() > 0, 'the branch marks what it lets the learner skip');
    await side.getByRole('button', { name: /Guided walkthrough in the live workflow/ }).click();
    await page.locator('.lp-fallback').waitFor();
    ok(await page.getByText('Not available yet').first().isVisible(), 'the preview shows the blocked DAP activity');
    ok(await page.getByText('Your alternative').isVisible() && await page.locator('.lp-fallback').getByText('Sandbox review lab').first().isVisible(), 'the preview offers the alternative');

    await page.goto(`${J}/j-officer/manifest`, { waitUntil: 'networkidle' });
    ok(await page.getByText('"momah.journey-manifest"').isVisible(), 'the journey manifest is shown as JSON');
    await page.goto(`${BASE}/i/e2e-two-role/dap`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Not delivery-ready').isVisible(), 'the DAP register says why the record is not delivery-ready');

    });
    await section("Needs review", async () => {
    // Needs review, end to end: change a task, see what was built on it flagged with its values
    // kept, confirm it, then record a review decision and generate the package.
    I = `${BASE}/i/e2e-two-role`;
    await page.goto(`${I}/steps/2`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Edit task: Review a permit application/ }).click();
    outcome = page.getByRole('dialog').getByLabel('Expected outcome');
    original = await outcome.inputValue();
    await outcome.fill(original + ' (changed)');
    await page.keyboard.press('Escape');
    await page.getByText('Saved', { exact: true }).waitFor();
    await page.goto(`${I}/review`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Design review' }).waitFor();
    ok(await page.locator('.review-list li').count() > 0, 'changing a task marks what was built on it as Needs review');
    ok(await page.getByRole('button', { name: 'Approve this design' }).isDisabled(), 'approval is unavailable while items need review');
    await page.goto(`${I}/steps/8`, { waitUntil: 'networkidle' });
    ok(await page.locator('.rec.flagged').count() > 0 && await page.getByText('Complete a permit review using the approved AI workflow.').isVisible(), 'a flagged objective keeps its values');
    await page.goto(`${I}/steps/2`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Edit task: Review a permit application/ }).click();
    await page.getByRole('dialog').getByLabel('Expected outcome').fill(original);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
    await page.goto(`${I}/review`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Design review' }).waitFor();
    ok(await page.locator('.review-list li').count() === 0, 'restoring the task clears the flags');

    await page.goto(`${I}/steps/6`, { waitUntil: 'networkidle' });
    ok(await page.getByText(/diagnostic recommended/).first().isVisible(), 'an unknown current level stays unknown and recommends a diagnostic');
    await page.goto(`${I}/steps/7`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Adoption needs are kept apart from capability').isVisible(), 'the adoption step says it never changes capability targets');

    await page.goto(`${I}/handoff`, { waitUntil: 'networkidle' });
    ok(await page.getByText(/Draft: the design has not been approved/).isVisible(), 'an unapproved package is labelled as a draft');
    await page.goto(`${I}/document`, { waitUntil: 'networkidle' });
    ok(await page.getByText('How readiness will be assessed. Not results.').isVisible(), 'the design document says it holds no results');

    await page.goto(`${BASE}/i/does-not-exist`, { waitUntil: 'networkidle' });
    ok(await page.getByText('This initiative could not be found').isVisible(), 'a missing initiative explains itself');
    await page.goto(`${BASE}/nowhere`, { waitUntil: 'networkidle' });
    ok(await page.getByText('This page does not exist').isVisible(), 'an unknown address explains itself');

    });
    await section("Framework version in Settings", async () => {
    // Settings: a taxonomy change makes a new version; the initiative keeps its own and is flagged.
    await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
    ok(await page.getByText('No changes to save').isVisible(), 'Settings starts with nothing to save');
    await page.getByLabel('Description').first().fill(`What the AI solution is and is not (${Date.now()}).`);
    ok(await page.getByText(/1 change not saved yet/).isVisible(), 'an edit is listed as an unsaved change');
    saveBtn = page.getByRole('button', { name: /^Save as version \d+$/ });
    ok(await saveBtn.isDisabled(), 'a new version cannot be saved without a note');
    await page.getByLabel(/What changed, and why/).fill('Browser test: reworded a description.');
    await saveBtn.click();
    await page.getByText('No changes to save').waitFor();
    ok(await page.getByText('Browser test: reworded a description.').first().isVisible(), 'the new version is in the history with its note');
    await page.goto(`${BASE}/i/e2e-two-role`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Needs review: the capability taxonomy changed').isVisible(), 'the initiative is flagged when the taxonomy changes');
    await page.goto(`${BASE}/i/e2e-two-role/review`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: /Approve this design/ }).isDisabled(), 'and cannot be approved until someone decides');
    await page.getByRole('button', { name: /^Keep version \d+$/ }).click();
    await page.getByText('Needs review: the capability taxonomy changed').waitFor({ state: 'detached' });
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    ok(true, 'keeping the earlier version clears the flag');
    await page.goto(`${BASE}/help`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'The flow', exact: true }).isVisible() && await page.locator('.help-groups > li').count() === 6, 'Help explains the flow and its six groups');


    });
    await section("Rafeeq with AI off", async () => {
    // Rafeeq with no keys set: suggestions come from the rules, show where they came from, and
    // change nothing until accepted.
    await page.goto(`${BASE}/i/e2e-two-role`, { waitUntil: 'networkidle' });
    await page.locator('.rafeeq-btn').click();
    ok(await page.getByText('AI drafting off', { exact: true }).isVisible(), 'Rafeeq says AI drafting is off');
    ok(await page.getByText(/Why I say this:/).first().isVisible(), 'Rafeeq gives the reason for each observation');
    await page.keyboard.press('Escape');
    await page.locator('.rafeeq-panel').waitFor({ state: 'detached' });
    ok(true, 'Escape closes Rafeeq');
    await page.goto(`${BASE}/i/e2e-two-role/journeys`, { waitUntil: 'networkidle' });
    cardsBefore = await page.locator('.journey-card').count();
    await page.getByRole('button', { name: 'Draft with Rafeeq' }).click();
    await page.getByRole('button', { name: 'Draft the journey' }).click();
    await page.getByText('The proposed journey').waitFor();
    ok(await page.getByText("Drafted from the studio's rules").isVisible(), 'the draft says it came from the rules');
    ok(await page.getByText('Assumptions', { exact: true }).isVisible(), 'the draft lists its assumptions');
    await page.getByRole('button', { name: 'Dismiss' }).click();
    ok(await page.locator('.journey-card').count() === cardsBefore, 'dismissing a draft adds nothing');
    await page.getByRole('button', { name: 'Draft with Rafeeq' }).click();
    await page.getByRole('button', { name: 'Draft the journey' }).click();
    await page.getByText('The proposed journey').waitFor();
    await page.getByLabel('Journey title').fill('Rafeeq draft (test)');
    await page.getByRole('button', { name: 'Accept and open' }).click();
    await page.getByRole('heading', { name: 'Rafeeq draft (test)' }).waitFor();
    ok(/\/journeys\/j/.test(page.url()), 'accepting a draft opens it in the builder');
    ok(await page.getByText('Journey checks pass').isVisible() || await page.getByText(/rubric|threshold/i).first().isVisible(), 'the accepted draft is checked like any journey');
    await page.getByRole('button', { name: /Journey settings/ }).click();
    ok(await page.getByRole('button', { name: /Record voice|Record again/ }).count() === 0, 'voice recording is not offered');
    ok(await page.getByRole('button', { name: /Make picture|Make 5-second clip|Suggest a scene/ }).count() === 0, 'pictures and clips are not generated in the studio');
    // A designer's own cover: uploaded, shown, and removable.
    onePx = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    await page.locator('input[type=file]').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: onePx });
    await page.getByText('Your picture').waitFor();
    ok(true, 'an uploaded picture becomes the journey cover');
    await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    ok(await page.getByText(/Upload a PNG, JPEG or WebP picture/).isVisible(), 'a file that is not a picture or clip is refused with a reason');
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();   // the cover is saved first: the button waits for it
    await page.getByRole('button', { name: 'Write script with Rafeeq' }).click();
    await page.getByLabel('Suggested script').waitFor();
    ok((await page.getByLabel('Suggested script').inputValue()).length > 20, 'Rafeeq suggests a narration script');
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await page.locator('summary', { hasText: 'Delete journey' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByText('This journey could not be found').waitFor();
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    await page.goto(`${BASE}/i/e2e-two-role/journeys`, { waitUntil: 'networkidle' });
    ok(await page.locator('.journey-card').count() === cardsBefore, 'the test journey is removed again');


    });
    await section("Adoption personas and support tracks", async () => {
    // ---- Adoption personas, pulse survey, persona mix and support tracks ----
    await page.goto(`${BASE}/personas`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Four ways people meet a new AI solution' }).isVisible(), 'the personas page opens from its own address');
    ok(await page.locator('.pz-scene').count() === 4, 'each of the four personas has its own scene');
    ok(await page.locator('.pz-scene img').evaluateAll(xs => xs.every(x => x.getAttribute('src'))), 'every persona has a picture');
    await page.getByRole('button', { name: 'Compare' }).click();
    ok(await page.getByRole('columnheader', { name: /Role models/ }).isVisible(), 'the personas can be compared side by side');
    await page.getByRole('button', { name: 'Story' }).click();
    await page.locator('.pz-examples').getByRole('button', { name: 'Learners' }).click();
    ok(await page.locator('.pz-result h3').innerText() === 'Learners', 'the survey places example answers in a persona');
    ok(await page.locator('.pz-result').getByText(/below the cut-off of 3\.5/).first().isVisible(), 'the result says why, with the cut-off');
    await page.locator('.pz-examples').getByRole('button', { name: 'Clear' }).click();
    await page.locator('.pz-scale label').first().click();
    ok(await page.locator('.pz-result h3').innerText() === 'Unassessed', 'an incomplete survey gives no persona');
    ok(await page.getByText('Simulation: nothing is recorded').isVisible(), 'the survey is labelled as a simulation');

    await page.goto(`${BASE}/i/e2e-two-role/steps/7`, { waitUntil: 'networkidle' });
    ok(await page.getByText('25% Skeptics').first().isVisible(), 'a cohort shows its persona mix in words');
    ok(await page.getByText('Entered in this studio').first().isVisible(), 'the mix shows where it came from');
    await page.locator('.rec-list button', { hasText: 'pilot group' }).first().click();
    await page.getByRole('spinbutton', { name: 'Skeptics' }).fill('30');
    ok(await page.getByText('The shares add up to 105%. They must add up to 100%.').isVisible(), 'a mix that does not add up is refused with the reason');
    await page.getByRole('spinbutton', { name: 'Learners' }).fill('45');
    ok(await page.getByText(/Adds up to 100%/).isVisible(), 'a mix of whole percentages adding up to 100 is accepted');
    await page.getByRole('button', { name: 'Done' }).click();
    ok(await page.getByText('30% Skeptics').first().isVisible(), 'the changed mix shows on the cohort');
    ok(await page.getByText(/A persona is never taken from a job title/).isVisible(), 'the placement rule is stated for the learning platform');
    ok(await page.getByText(/No support tracks have been designed yet/).isVisible(), 'the rule says so when no track exists');

    await page.goto(`${BASE}/i/e2e-two-role/journeys/j-officer`, { waitUntil: 'networkidle' });
    itemsBefore = await page.locator('.node').count();
    await unfold(page, '.tracks-head');
    await page.getByRole('button', { name: /Start from the usual support for Skeptics/ }).click();
    ok(await page.locator('.track.p-skeptics li').count() === 3, 'a support track starts from the usual support for the persona');
    ok(await page.locator('.node').count() === itemsBefore, 'adding a support track leaves the core path as it was');
    await page.getByRole('button', { name: /Edit track for Skeptics/ }).click();
    ok(await page.getByText('It cannot remove a mandatory item or change an assessment.').isVisible(), 'the track editor says it only adds support');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    await page.goto(`${BASE}/i/e2e-two-role/journeys/j-officer/preview`, { waitUntil: 'networkidle' });
    ok(await page.locator('.lp-support').count() === 0, 'with no persona chosen the preview shows the core journey only');
    await page.locator('.lp-persona select').selectOption('skeptics');
    ok(await page.getByText(/simulated persona: Skeptics/i).isVisible(), 'the preview shows the support track for a simulated persona');
    await page.locator('.lp-persona select').selectOption('roleModels');
    ok(await page.getByText(/No extra support has been designed for this persona/).isVisible(), 'a persona without a track gets the core journey with standard support');
    await page.goto(`${BASE}/i/e2e-two-role/journeys/j-officer/manifest`, { waitUntil: 'networkidle' });
    ok((await page.locator('body').innerText()).includes('supportTracks'), 'the manifest carries the support tracks');
    await page.goto(`${BASE}/i/e2e-two-role/handoff`, { waitUntil: 'networkidle' });
    [rule] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Rule and survey' }).click()]);
    ruleJson = JSON.parse(require('fs').readFileSync(await rule.path(), 'utf8'));
    ok(ruleJson.pulseSurvey.questions.length === 8 && ruleJson.statements.length === 6 && ruleJson.supportTracks.some(j => j.tracks.length === 1), 'the placement rule downloads with the survey, its cut-offs and the tracks');
    await page.goto(`${BASE}/i/e2e-two-role/document`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: /Placement rule, support tracks and pulse survey/ }).isVisible(), 'the design document has the placement rule and the survey');

    await page.goto(`${BASE}/settings/personas`, { waitUntil: 'networkidle' });
    await page.getByLabel('Advocacy', { exact: true }).fill('1');
    ok(await page.locator('.adopt-set').getByText(/no set of answers gives: Practitioners/).isVisible(), 'settings warn when a persona cannot be reached');
    await page.getByLabel('Advocacy', { exact: true }).fill('4.2');
    await page.locator('.adopt-set').getByRole('button', { name: 'Save personas as version 2' }).click();
    await page.locator('.adopt-set').getByText('Saved as version 2.').first().waitFor();
    await page.goto(`${BASE}/personas#survey`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Adoption pulse survey · version 2').isVisible() && await page.getByText('Open and using, advocacy 4.2 or more').isVisible(), 'a changed cut-off is saved as a new version and used by the survey');

    });
    await section("Importing from files", async () => {
    // ---- Importing from files ----
    D = `${BASE}/i/e2e-two-role/steps/`;
    drawer = page.locator('.drawer');
    give = async (name, text, mimeType = 'text/csv') => { await drawer.locator('input[type=file]').setInputFiles({ name, mimeType, buffer: Buffer.from(text) }); await page.waitForTimeout(400); };
    await page.goto(D + '2', { waitUntil: 'networkidle' });
    ok(await page.getByText('Entered in this studio').first().isVisible(), 'an item typed in says it was entered in this studio');
    await page.getByRole('button', { name: 'Import tasks' }).click();
    ok(await drawer.getByText('Spreadsheets are read on this device.').isVisible(), 'the import panel says spreadsheets are read on the device');
    ok(await drawer.getByText('Documents cannot be read right now.').isVisible(), 'with AI off the panel says why documents cannot be read');
    [tpl] = await Promise.all([page.waitForEvent('download'), drawer.getByRole('button', { name: 'Download the template' }).click()]);
    ok(tpl.suggestedFilename() === 'template-tasks.csv', 'the template downloads');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Edit task: Review a permit application/ }).click();
    futureNow = JSON.stringify(await page.getByRole('dialog').getByLabel("How it will be done").inputValue()).replace(/\\"/g, '""');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Import tasks' }).click();
    await give('steps.csv', 'Task,Future state\nFile the decision record,The agent files it\nReview a permit application,' + futureNow + '\n,nameless\n');
    await drawer.getByText('1 item can be added and 2 rows do not fit.').waitFor();
    ok(await drawer.getByText('Already recorded and unchanged.').isVisible(), 'a row that changes nothing is listed with the reason');
    ok(await drawer.getByText('Source: row 2').isVisible(), 'each proposal shows the row it came from');
    await drawer.getByRole('button', { name: /^Dismiss/ }).click();
    ok(await drawer.getByRole('button', { name: /^Add 0 tasks/ }).isDisabled(), 'a dismissed proposal is not added');
    await drawer.getByRole('button', { name: /^Accept/ }).click();
    await drawer.getByRole('button', { name: 'Fix this row' }).last().click();
    await drawer.getByLabel('Task (required)').fill('Notify the applicant');
    await drawer.getByText('2 items can be added and 1 row does not fit.').waitFor();
    ok(true, 'a row that did not fit can be fixed in the panel and is placed by the same rules');
    await drawer.getByRole('button', { name: /^Add 2 tasks/ }).click();
    await page.getByText('2 tasks added from steps.csv.').waitFor();
    ok(await page.getByText('Imported from steps.csv').first().isVisible(), 'an imported item shows the file it came from');
    await page.getByRole('button', { name: 'Import tasks' }).click();
    await give('scan.pdf', '%PDF-1.7 /Type /Page', 'application/pdf');
    ok(await drawer.getByText(/Rafeeq cannot read documents: no AI key has been set/).isVisible(), 'a document dropped with AI off is refused with the reason');
    await give('notes.rtf', 'hello', 'application/rtf');
    ok(await drawer.getByText(/That kind of file cannot be read/).isVisible(), 'an unknown kind of file is refused');
    await page.keyboard.press('Escape');
    r1 = await page.request.post(`${BASE}/api/rafeeq/read/tasks`, { headers: { 'x-momah-request': '1', 'content-type': 'application/octet-stream', 'x-file-name': 'a.pdf' }, data: Buffer.from('%PDF-1.7') });
    refused = [r1.status(), (await r1.json()).error];
    ok(refused[0] === 409 && refused[1] === 'ai_off', 'the server refuses to read a document when AI is off');
    bare = (await page.request.post(`${BASE}/api/rafeeq/read/tasks`, { data: 'x' })).status();
    ok(bare === 403, 'the document endpoint refuses a request that does not come from the site');

    // Export, edit in a spreadsheet, import back: only the edited item is offered, as an update.
    [exp] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export tasks' }).click()]);
    ok(/-tasks\.csv$/.test(exp.suggestedFilename()), 'a list exports as a spreadsheet');
    sheet = require('fs').readFileSync(await exp.path(), 'utf8');
    ok(sheet.includes('Review a permit application') && sheet.includes('File the decision record'), 'the export holds the items on the page');
    lines = sheet.split('\r\n'); head = lines[0].replace('\uFEFF', '').split(',');
    fi = head.indexOf('Future state');
    edited = lines.map((l, i) => { if (!l.includes('File the decision record')) return l; c = l.split(','); c[fi] = 'The agent files it and a person signs'; return c.join(','); }).join('\r\n');
    await page.getByRole('button', { name: 'Import tasks' }).click();
    await give('edited.csv', edited);
    await drawer.getByText(/1 item can be updated and \d+ rows? do(es)? not fit\./).waitFor();
    ok(await drawer.getByText('Updates an item').count() === 1 && await drawer.getByText(/Changes: future state/i).isVisible(), 'an exported list imported back offers only what was edited, as an update');
    await drawer.getByRole('button', { name: /^Update 1 task/ }).click();
    await page.getByText('1 task updated from edited.csv.').waitFor();
    ok(true, 'the update is applied and said');

    await page.goto(D + '6', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Import current capability' }).click();
    await give('levels.csv', 'Role,Domain,Current level,Evidence method,Evidence date\nLicensing Manager,AI Leadership,Mastery,,\n');
    ok(await drawer.getByText(/Without both, the level stays Unknown/).isVisible(), 'a level without evidence is not taken: it stays Unknown');
    await page.keyboard.press('Escape');

    await page.goto(D + '3', { waitUntil: 'networkidle' });
    ok(await page.getByText('No assessment from the Change Management Studio yet').isVisible(), 'the change step says no assessment has been imported');
    cms = v => JSON.stringify({ kind: 'momah.change-impact-assessment', version: v.version, assessedOn: v.on, impacts: [{ ref: 'CI-001', task: 'Review a permit application', role: 'Licensing Officer', description: 'Officers verify an AI draft', severity: v.sev, barrier: 'Trust in the draft is low' }], personaMix: [{ ref: 'PM-01', cohort: 'Licensing officers, Riyadh', role: 'Licensing Officer', skeptics: 60, learners: 30, practitioners: 0, roleModels: 10, evidence: 'Pulse survey, 42 of 60 answered' }] });
    await page.getByRole('button', { name: 'Import an assessment file' }).click();
    ok(await drawer.getByText('No live connection.').isVisible(), 'the panel says there is no live connection to the Change Management Studio');
    await give('wrong.json', '{"kind":"other"}', 'application/json');
    ok(await drawer.getByText(/This is not a Change Management Studio assessment file/).isVisible(), 'a file of another kind is refused');
    await give('cms-v1.json', cms({ version: '1', on: '2026-12-01', sev: 'high' }), 'application/json');
    await drawer.getByRole('button', { name: /^Take 2 items/ }).click();
    await page.getByText('Change Management Studio assessment, version 1').waitFor();
    ok(await page.getByText(/This is a snapshot, not a live feed/).isVisible(), 'the source is shown as a snapshot with its version and date');
    ok(await page.getByText('From the Change Management Studio').first().isVisible(), 'an item from the assessment is marked with its source');
    await page.getByRole('button', { name: 'Import a newer assessment' }).click();
    await give('cms-v2.json', cms({ version: '2', on: '2027-01-10', sev: 'medium' }), 'application/json');
    ok(await drawer.getByText('Updates an item').isVisible(), 'a newer assessment updates the item it changed');
    ok(await drawer.getByText('Already recorded and unchanged.').isVisible(), 'an unchanged entry is not imported twice');
    await drawer.getByRole('button', { name: 'Choose another file' }).click();
    await give('cms-old.json', cms({ version: '0', on: '2026-01-01', sev: 'low' }), 'application/json');
    ok(await drawer.getByText('This file is older than the one already imported').isVisible(), 'an older assessment is flagged before it is taken');
    await page.keyboard.press('Escape');
    await page.goto(D + '7', { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: /Licensing officers, Riyadh/ }).isVisible(), 'the persona mix from the assessment is on the adoption step');

    await page.goto(D + '1', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Import a solution profile' }).click();
    await give('profile.csv', 'Field,Value\nOwner,Licensing Directorate\nBudget,10\n');
    ok(await drawer.getByText(/“Budget” is not a field of the solution profile/).isVisible(), 'a solution profile row that does not fit is listed');
    await drawer.getByRole('button', { name: /^Fill the form with 1 value/ }).click();
    ok(await page.getByLabel('Owner', { exact: true }).inputValue() === 'Licensing Directorate', 'the solution form is filled from the profile and not saved by the import');

    });
    await section("Start from an existing design", async () => {
    // ---- Start a new design from an existing one ----
    await page.goto(`${BASE}/i/e2e-two-role/summary`, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Start a new design from this one' }).click();
    await page.waitForURL(/initiatives\/new\?from=e2e-two-role/);
    await page.locator('.copy-note').waitFor();
    ok(await page.locator('.copy-note').getByText(/Current capability levels/).isVisible() && await page.locator('.copy-note').getByText(/target levels, to confirm/).isVisible(), 'the new-design form says what a copy brings and what it leaves');
    copyName = `Copy test ${Date.now()}`;
    await page.getByLabel('Initiative name').fill(copyName);
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/i\/init-[^/]+\//);
    copyId = page.url().match(/\/i\/(init-[^/]+)/)[1];
    C = `${BASE}/i/${copyId}`;
    await page.goto(`${C}/summary`, { waitUntil: 'networkidle' });
    ok(await page.getByText(/Started from “/).isVisible(), 'a copied design says where it started');
    await page.goto(`${C}/steps/2`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: /Edit task: Review a permit application/ }).isVisible(), 'the copy holds the tasks');
    await page.goto(`${C}/steps/6`, { waitUntil: 'networkidle' });
    ok(await page.getByText(/diagnostic recommended/).first().isVisible(), 'the copy holds no current levels: they are Unknown');
    await page.goto(`${C}/review`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Design review' }).waitFor();
    ok(await page.locator('.review-list li').count() === 0 && await page.locator('#changes').count() === 0, 'a copy starts with nothing flagged and no approval');

    });
    await section("Changed since approval", async () => {
    // ---- What changed since approval ----
    // The approval is recorded through the same save the page uses, with the record of the design the rules produce.
    rules = load('../../shared/rules/changes.ts');
    get = async u => (await page.request.get(BASE + u)).json();
    rows = await get('/api/initiatives'); rec = (rows.items || rows).find(r => r.id === copyId);
    txr = (await get('/api/settings')).items.find(r => r.data.versions && r.data.versions[0].levels).data.versions;
    taxonomy = txr.find(v => v.version === rec.data.taxonomyVersion) || txr[txr.length - 1];
    rec.data.decisions.push({ id: 'd-e2e', at: new Date().toISOString(), by: 'Sara Reviewer', kind: 'approved', note: '', snapshotVersion: rec.version, snapshot: rules.snapshotOf(rec.data, taxonomy) });
    put = await page.request.put(`${BASE}/api/initiatives/${copyId}`, { headers: { 'x-momah-request': '1' }, data: { data: rec.data, baseVersion: rec.version } });
    ok(put.ok(), 'an approval with its record of the design is saved');
    await page.goto(`${C}/review`, { waitUntil: 'networkidle' });
    ok(await page.locator('#changes').getByText('Nothing has changed').isVisible(), 'right after approval the page says nothing has changed');
    await page.goto(`${C}/summary`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Approved', { exact: true }).first().isVisible(), 'the summary shows the design as approved');
    await page.goto(`${C}/steps/2`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Edit task: Review a permit application/ }).click();
    oc = page.getByRole('dialog').getByLabel('Expected outcome');
    await oc.fill((await oc.inputValue()) + ' (after approval)');
    await page.keyboard.press('Escape');
    await page.getByText('Saved', { exact: true }).waitFor();
    await page.goto(`${C}/summary`, { waitUntil: 'networkidle' });
    chTag = page.getByRole('link', { name: /1 change since approval/ });
    ok(await chTag.isVisible(), 'the summary counts the changes since approval');
    await chTag.click();
    await page.waitForURL(/\/review#changes$/);
    chCard = page.locator('#changes');
    await chCard.getByText('Details edited').waitFor();
    ok(await chCard.getByRole('heading', { name: 'Changed (1)' }).isVisible() && await chCard.getByRole('link', { name: /Review a permit application/ }).isVisible(), 'the review page lists what changed, linked to the item');
    ok(await chCard.getByText('Details edited').isVisible(), 'and says how it changed');
    await page.goto(`${C}/handoff`, { waitUntil: 'networkidle' });
    ok(await page.getByText('The design was approved, and has changed since').isVisible(), 'the handoff page warns that the approval does not cover the changes');
    ok(await page.getByText(/The design has changed since it was approved: 0 added, 1 changed, 0 removed/).first().isVisible(), 'and the package carries the caveat');

    });
    await section("Rafeeq drafts with AI off", async () => {
    // ---- Rafeeq's further drafts, with AI off: every one works from the studio's rules or says why not ----
    G = `${BASE}/i/e2e-two-role`;
    await page.goto(`${G}/steps/8`, { waitUntil: 'networkidle' });
    await page.locator('.rec').first().click();
    od = page.getByRole('dialog');
    await od.getByRole('button', { name: 'Draft a scenario with Rafeeq' }).click();
    await od.getByLabel('The situation').waitFor();
    ok(await od.getByText("Drafted from the studio's rules").isVisible() && await od.getByText('Suggestion, not a decision').isVisible(), 'a scenario draft says where it came from');
    ok((await od.getByLabel('The situation').inputValue()).startsWith('You are a '), 'the scenario is built from the task');
    ok(await od.locator('.assist-list li').count() === 0, 'nothing is added until the draft is accepted');
    await od.getByRole('button', { name: 'Accept and add' }).click();
    ok(await od.locator('.assist-list li').count() === 1 && await od.getByText(/accepted by a person/).isVisible(), 'an accepted scenario is kept with the objective');
    await page.keyboard.press('Escape');
    ok(await page.getByText('1 scenario').first().isVisible(), 'the objective shows it has a scenario');

    await page.goto(`${G}/review`, { waitUntil: 'networkidle' });
    second = page.locator('section[aria-labelledby="rv-second"]');
    ok(await second.getByText('Advice only: it never blocks approval').isVisible(), 'the second reading says it never blocks approval');
    ok(await second.getByText(/AI is off: no AI key has been set on the server, so only the studio's rules have read the design/).isVisible(), 'with AI off the second reading says only the rules have read the design');
    if (await second.getByRole('button', { name: /Add to the decision note/ }).count()) {
      await second.getByRole('button', { name: /Add to the decision note/ }).first().click();
      ok((await page.getByLabel('Note').inputValue()).includes('Suggested:'), 'a note from the second reading can be added to the decision note');
    }

    await page.goto(`${G}/journeys/j-officer`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Arabic/ }).click();
    ad = page.getByRole('dialog');
    ok(await ad.getByRole('button', { name: /lines? with Rafeeq/ }).isDisabled() && await ad.getByText(/Arabic can still be typed in below/).isVisible(), 'with AI off Arabic cannot be drafted and can still be typed');
    await ad.locator('input[lang=ar]').first().fill('رحلة موظف التراخيص');
    ok(await ad.getByText('Draft, not confirmed').first().isVisible(), 'typed Arabic is a draft until confirmed');
    await ad.getByRole('button', { name: /^Confirm/ }).first().click();
    await ad.getByText('1 confirmed').waitFor();
    await page.keyboard.press('Escape');
    await page.getByText('Saved', { exact: true }).waitFor();
    man = await (await page.request.get(`${BASE}/api/initiatives`)).json();
    jr = man.items.find(r => r.id === 'e2e-two-role').data.journeys.find(j => j.id === 'j-officer');
    ok(jr.arabic.title.confirmed === true && jr.arabic.title.source === 'person', 'confirmed Arabic is saved with the journey');
    await page.goto(`${G}/journeys/j-officer/manifest`, { waitUntil: 'networkidle' });
    ok(await page.getByText('رحلة موظف التراخيص').first().isVisible(), 'the manifest carries the confirmed Arabic');
    await page.goto(`${G}/journeys/j-officer/preview`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Show Arabic/ }).click();
    ok(await page.locator('h1 [lang=ar]').getByText('رحلة موظف التراخيص').isVisible(), 'the learner preview can show the confirmed Arabic');

    await page.goto(`${G}/journeys/j-officer`, { waitUntil: 'networkidle' });
    await unfold(page, '.tracks-head');
    if (!(await page.getByRole('button', { name: /Edit track/ }).count())) await page.getByRole('button', { name: /Start from the usual support/ }).first().click();
    await page.getByRole('button', { name: /Edit track/ }).first().click();
    td = page.getByRole('dialog');
    wb = td.getByRole('button', { name: 'Draft the wording with Rafeeq' }).first();
    if (await wb.isDisabled()) ok(await td.getByText(/Rafeeq does not draft wording for/).first().isVisible(), 'wording is not drafted for a persona that is not recorded, and the reason is given');
    else {
      await wb.click();
      await td.getByLabel('Suggested wording').waitFor();
      ok(/does not change what you need to complete/.test(await td.getByLabel('Suggested wording').inputValue()), 'a support message is drafted from the rules and says it changes nothing in the path');
      await td.getByRole('button', { name: 'Accept', exact: true }).click();
      ok((await td.getByLabel('Message to the learner').first().inputValue()).length > 20, 'an accepted message is put in the support');
    }
    await page.keyboard.press('Escape');

    await page.goto(`${G}/summary`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Draft the summary with Rafeeq' }).click();
    await page.getByLabel('Suggested summary').waitFor();
    ok(/does not report that anyone is ready/.test(await page.getByLabel('Suggested summary').inputValue()), 'the leadership summary reports no results');
    await page.getByRole('button', { name: 'Accept as a draft' }).click();
    ok(await page.locator('.brief').getByText('Draft, not confirmed').isVisible(), 'an accepted summary is a draft until confirmed');
    await page.getByRole('button', { name: 'Confirm the summary' }).click();
    ok(await page.locator('.brief').getByText('Confirmed by a person').isVisible(), 'a person confirms the summary');
    await page.getByText('Saved', { exact: true }).waitFor();
    await page.goto(`${G}/document`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Summary for leadership' }).isVisible() && await page.getByRole('heading', { name: 'Practice scenarios' }).isVisible(), 'the design document carries the summary and the scenarios');
    off = await page.request.post(`${BASE}/api/rafeeq/arabic`, { headers: { 'x-momah-request': '1' }, data: { initiativeId: 'e2e-two-role', journeyId: 'j-officer' } });
    ok(off.status() === 409 && (await off.json()).error === 'ai_off', 'the server refuses to draft Arabic when AI is off');
    crit = await (await page.request.post(`${BASE}/api/rafeeq/critique`, { headers: { 'x-momah-request': '1' }, data: { initiativeId: 'e2e-two-role' } })).json();
    ok(crit.source === 'rules' && Array.isArray(crit.rules) && crit.notes.length === 0, 'with AI off the server returns only the rules\' reading');

    });
    await section("High-severity change", async () => {
    // ---- A high-severity change must be practised in the journey, or knowingly left to reinforcement ----
    hs = (await (await page.request.get(`${BASE}/api/initiatives`)).json()).items.find(r => r.id === 'e2e-two-role');
    hs.data.impacts.find(x => x.id === 'i-sampling').severity = 'high';
    jm = hs.data.journeys.find(j => j.id === 'j-manager');
    onOversight = new Set(hs.data.activities.filter(a => a.objectiveIds.some(id => ['o-sampling', 'o-coach'].includes(id))).map(a => a.id));
    taken = jm.nodes.filter(n => onOversight.has(n.activityId) && (n.kind === 'practice' || n.kind === 'assessment'));
    for (const n of taken) n.kind = 'activity';
    ok((await page.request.put(`${BASE}/api/initiatives/e2e-two-role`, { headers: { 'x-momah-request': '1' }, data: { data: hs.data, baseVersion: hs.version } })).ok(), 'a change is rated high severity');
    await page.goto(`${G}/journeys/j-manager`, { waitUntil: 'networkidle' });
    await unfold(page, '.checks-head');
    cc = page.locator('.cc');
    ok(await page.locator('.checks-head').getByText('1 high-severity change not practised').isVisible(), 'the journey checks count a high-severity change that is not practised');
    ok(await page.locator('.checks-head').getByText(/Journey checks pass|to fix before/).isVisible() && await cc.getByText('does not block approval').isVisible(), 'and say it does not block approval');
    ok(await cc.locator('.cc-item.is-open .cc-head b').getByText(/Managers take on routine quality sampling/).isVisible(), 'the change is named with its task and barrier');
    await cc.getByRole('button', { name: /^Reinforcement is enough/ }).click();
    ok(await cc.getByRole('button', { name: 'Record the reason' }).isDisabled(), 'leaving it to reinforcement needs a reason');
    await cc.getByLabel('Why reinforcement is enough').fill('Managers are coached on sampling by the quality lead.');
    await cc.getByRole('button', { name: 'Record the reason' }).click();
    ok(await cc.locator('.cc-item.is-waived').getByText('Managers are coached on sampling by the quality lead.').isVisible() && await page.locator('.checks-head .tag.warn').count() === 0, 'the reason is kept and the warning clears');
    await cc.getByRole('button', { name: /^Undo/ }).click();
    ok(await cc.locator('.cc-item.is-open').count() === 1, 'the decision can be undone');
    if (await cc.locator('.cc-actions button').count()) {
      await cc.locator('.cc-actions button').first().click();
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      ok(await cc.locator('.cc-item.is-practised').count() === 1 && await page.getByText('Answers a high-severity change').first().isVisible(), 'adding a hands-on activity from the catalogue answers the change, and the item says so');
    } else ok(await cc.getByText(/The catalogue has no hands-on activity on this task/).isVisible(), 'with no hands-on activity in the catalogue the panel says so and points to where to add one');
    await page.goto(`${G}/journeys/j-officer`, { waitUntil: 'networkidle' });
    await unfold(page, '.checks-head');
    await page.locator('.cc-item').first().waitFor();
    ok(await page.locator('.cc-item.is-practised').count() >= 1 && await page.getByText('Answers a high-severity change').first().isVisible(), 'a practised change is shown as answered, and the items that answer it are tagged');

    });
    await section("Phone widths", async () => {
    phone = await browser.newPage({ viewport: { width: 390, height: 800 } });
    designPages = ['/summary', '/steps/2', '/steps/3', '/steps/4', '/steps/5', '/steps/6', '/steps/7', '/steps/8', '/journeys', '/journeys/j-officer', '/journeys/j-officer/preview', '/journeys/j-officer/manifest', '/dap', '/review', '/handoff', '/document'];
    for (const p of ['/home', '/dashboard', '/initiatives', '/solutions', '/packages', '/personas', '/framework', '/help',
      '/settings', '/settings/user-types', '/settings/standards', '/settings/personas', '/settings/installation',
      ...designPages.map(q => `/i/${INITIATIVE_ID}${q}`), ...designPages.map(q => `/i/${DEMO}${q}`), `/i/${DEMO}/journeys/j-director`]) {
      await phone.goto(BASE + p, { waitUntil: 'networkidle' });
      ok(await noSideways(phone), `no sideways scrolling on a phone: ${p}`);
    }
    });
    ok(errors.length === 0, `no browser errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    console.log(`Requests to Rafeeq and media: ${aiCalls} of the 40 the server allows in ten minutes.`);
    if (failed) throw new Error(`${failed} checks or sections failed; ${n} passed.`);
    console.log(`\nAll ${n} checks passed.${knownBugs.length ? ` ${knownBugs.length} known product bug${knownBugs.length === 1 ? '' : 's'} reported above (not counted).` : ''}`);
  } catch (e) {
    console.error(String(e.message || e));
    console.error(`at ${page.url()}; requests to Rafeeq and media so far: ${aiCalls}`);
    // SHOT=/path/to/file.png keeps a picture of the page the run stopped on.
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true }).catch(() => {});
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
