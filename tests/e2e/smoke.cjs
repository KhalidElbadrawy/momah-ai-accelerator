// Browser run against a running server: BASE=http://localhost:3000 node tests/e2e/smoke.cjs
// Needs Playwright with Chromium installed on the machine; it is not a dependency of this project.
// Run it from a directory where require('playwright') resolves (or set NODE_PATH); the fixture and
// the project files it reads are found from this file's own place.
// Start the server fresh for every run, with the demonstration loaded (DEMO_SCENARIO not "off") and
// no AI key: the run changes data, and counts on the memory store starting clean.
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
    // Values that one section sets and a later one reads.
    let C, D, G, I, J, WALK, ad, adBar, aeRows, aeTabs, afterReset, again, againJson, bare, before, brief, c, canvasView, cardText, cardsBefore, cc, chCard, chTag, cms, copyId, copyName, copyPkgs, counts, crit, csv, current, deleted, demoSeverity, demoStatus, designPages, dl, docHeads, docToc, downloads, edited, exp, exported, fewer, fi, firstPkg, firstStd, fits, floor, futureNow, fw, fwBar, fwPanel, fx, fxAfter, fxBefore, gd, gdChecks, genCard, generate, get, give, groupsText, guideTabs, head, heads, ho, hs, impact, impactDrawer, itemsBefore, jbStatus, jm, jr, kept, lastChanged, leave, lines, logText, lp, man, more, nStd, name, needs, needsDialog, newId, nextRegion, noPkg, nodeBox, notedPoint, oc, od, off, onOversight, onePx, only, order, original, outcome, pcHeads, phone, pkgDl, pkgJson, pkgRow, pkgTable, pkgs, png, put, putInit, putSol, r1, rec, refused, robot, robotCount, rowHeads, rowMenu, rows, rq, rule, ruleJson, rules, sara, saveBtn, secNames, second, secs, sections, seen, seenIn, sheet, shown, side, sizes, stale, startCount, stdBar, stds, stepRange, stray, strayId, strayName, strip, sumText, taken, talk, tall, taxonomy, td, tiles, title, tpl, txr, undoBtn, unsigned, utg, uts, walkPath, walked, wb, whyApprove, whyReturn, wide;
    const WRITE = { 'x-momah-request': '1' };
    const rowsOf = async col => (await (await page.request.get(`${BASE}/api/${col}`)).json()).items;
    // Waits for something saved in the background to reach the server.
    const until = async (what, test) => { for (let k = 0; k < 50; k++) { if (await test()) return true; await page.waitForTimeout(200); } throw new Error(`FAILED: timed out waiting for ${what}`); };
    const noSideways = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    const DM = `${BASE}/i/${DEMO}`;
    const E = `${BASE}/i/${INITIATIVE_ID}`;
    // Parts of the frame and of the lists that several sections use.
    const menu = page.getByRole('navigation', { name: 'Main' });
    const homeContinue = page.getByRole('link', { name: 'Continue your latest initiative' });
    const nextCard = page.locator('.next-card');
    const allList = page.locator('#all-list');
    const countOf = async f => Number((await page.locator(`#dash-count-${f} > b`).innerText()).trim());
    const tabs = page.getByRole('navigation', { name: 'Settings sections' });
    const solCard = name => page.locator('article.sol').filter({ has: page.getByRole('heading', { name, exact: true }) });
    const drawer = page.locator('.drawer');

    await section("The shipped demonstration", async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    ok(page.url().endsWith('/home'), 'the site opens on Home');
    ok(await page.getByRole('link', { name: /Start an initiative/ }).first().isVisible(), 'Start is visible on Home');
    ok(await homeContinue.isVisible() && await homeContinue.getAttribute('href') === `/i/${DEMO}` && await homeContinue.getAttribute('title') === DEMO_NAME, 'Continue is visible on Home, and leads to the demonstration design');
    ok(await page.getByText('Demonstration build.').isVisible(), 'the synthetic-data notice is shown');
    ok(await page.getByRole('link', { name: /Take the guided demo/ }).getAttribute('href') === '/demo', 'Home offers the guided demo');

    // The top menu: no Home item, the logo leads there.
    ok((await menu.getByRole('link').allInnerTexts()).map(t => t.trim()).join('|') === 'Dashboard|Initiatives|Packages|Guides|Demo|Help|Settings|Start an initiative', 'the top menu has the agreed items');
    ok(await page.locator('header a.brand').getAttribute('href') === '/home', 'the logo leads to Home');

    await menu.getByRole('link', { name: 'Dashboard' }).click();
    await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor();
    ok(await nextCard.getByText('Design complete').isVisible() && await nextCard.getByText(/15 of 15 steps/).first().isVisible() && await nextCard.getByText('All fifteen steps are complete.').isVisible(), 'the dashboard shows the demonstration as complete: 15 of 15 steps');
    ok(await nextCard.locator('.tag.demo').getByText('Demo').isVisible(), 'the dashboard tags the demonstration as Demo');
    ok(await nextCard.getByRole('link', { name: /^Continue$/ }).count() === 0, 'a complete design has no step to continue with');
    ok(await nextCard.getByText(/1 activity is blocked by on-screen guidance that is not validated \(1 with an alternative in place\)/).isVisible() && !/DAP/.test(await nextCard.innerText()), 'the dashboard names the guidance blocker in plain words');

    // The counts at the top filter the list underneath, and the filter is in the address.
    ok(await page.locator('#attention button').count() === 4 && await countOf('progress') === 2 && await countOf('blockers') === 1 && await countOf('review') === 0 && await countOf('approval') === 0, 'the dashboard counts initiatives in progress, with blockers, needing review and waiting for approval');
    ok(await allList.getByText('Showing all 3 initiatives.').isVisible() && await allList.locator('tbody tr').count() === 3, 'the list starts with every initiative, grouped by solution');
    await page.locator('#dash-count-blockers').click();
    await page.locator('#dash-clear').waitFor();
    ok(/\/dashboard\?show=blockers$/.test(page.url()), 'the filter is in the address');
    ok(await page.locator('#dash-count-blockers').getAttribute('aria-pressed') === 'true' && await allList.getByText('Showing 1 of 3 initiatives: with open blockers.').isVisible() && await allList.locator('tbody tr').count() === 1 && (await allList.locator('tbody tr').innerText()).includes(DEMO_NAME), 'choosing a count filters the list to the initiatives behind it');
    await page.locator('#dash-clear').click();
    await page.locator('#dash-clear').waitFor({ state: 'detached' });
    ok(/\/dashboard$/.test(page.url()) && await allList.locator('tbody tr').count() === 3 && await page.locator('#dash-count-blockers').getAttribute('aria-pressed') === 'false', 'the filter can be cleared');
    await page.goto(`${BASE}/dashboard?show=progress`, { waitUntil: 'networkidle' });
    ok(await page.locator('#dash-count-progress').getAttribute('aria-pressed') === 'true' && await allList.locator('tbody tr').count() === 2 && !(await allList.locator('tbody').allInnerTexts()).join(' ').includes(DEMO_NAME), 'a filtered dashboard opens from its own address');

    // The other view: the largest capability gap for each solution and domain.
    await page.locator('#dash-view-capability').click();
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
    ok(await page.locator('#pc-matrix').count() === 0 && !/view=/.test(page.url()), 'the dashboard switches back to the work in progress');

    await nextCard.getByRole('link', { name: /Open the summary/ }).click();
    await page.getByRole('heading', { name: DEMO_NAME, level: 1 }).waitFor();
    ok(/\/summary$/.test(page.url()) && await page.locator('.page-head .tag.demo').getByText('Demo').isVisible(), 'the dashboard opens the summary of the complete design, tagged Demo');
    sumText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    ok(/\b6 Tasks changed\b/.test(sumText) && /\b5 Affected roles\b/.test(sumText) && /\b19 Objectives\b/.test(sumText) && /\b36 Activities\b/.test(sumText) && /\b5 Journeys\b/.test(sumText), 'the demonstration has five roles, 19 objectives, 36 activities and five journeys');
    tiles = await page.locator('.sum-counts li a').evaluateAll(xs => xs.map(a => a.getAttribute('href').replace(/^.*\/i\/[^/]+/, '')));
    ok(tiles.join('|') === '/steps/2|/steps/4|/steps/8|/steps/10|/journeys', 'each count on the summary is a link to the step that holds it');
    await page.locator('.sum-counts').getByRole('link', { name: '19 objectives' }).click();
    await page.getByRole('heading', { name: 'Objectives', level: 1 }).waitFor();
    ok(/\/steps\/8$/.test(page.url()), 'the objectives count opens the objectives step');
    await page.goBack();
    await page.locator('.sum-groups li').first().waitFor();
    groupsText = (await page.locator('.sum-groups li').allInnerTexts()).map(x => x.replace(/\s+/g, ' '));
    nextRegion = page.locator('section[aria-labelledby="where-h"]');
    ok(groupsText.length === 6 && groupsText.every(x => /All steps complete/.test(x)) && await nextRegion.getByText('All fifteen steps are complete.').isVisible() && await nextRegion.getByRole('link', { name: 'Open the handoff package' }).isVisible(), 'all six groups of the demonstration are complete, and the next action is the handoff package');
    lastChanged = page.locator('.sum-facts time[title]');
    ok(/^Saved \d+ times?$/.test(await lastChanged.getAttribute('title')) && await page.locator('.sum-facts').getByRole('link', { name: 'Permit & Licensing Agent' }).isVisible(), 'the summary says when the design last changed and how often it was saved');
    ok(await page.getByRole('region', { name: 'Blockers' }).getByRole('link', { name: /blocked by on-screen guidance that is not validated/ }).isVisible() && !/\bDAP\b|\bgate\b/.test(await page.locator('main').innerText()), 'the summary links to its blocker, in plain words');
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
    pkgs = page.getByRole('region', { name: 'Design packages by initiative' });
    pkgRow = pkgs.locator('tbody tr').first();
    ok(await pkgs.locator('tbody').count() === 1 && await pkgs.locator('tbody tr:not(.pkg-older)').count() === 1 && await pkgRow.getByRole('link', { name: DEMO_NAME, exact: true }).getAttribute('href') === `/i/${DEMO}/handoff`, 'the demonstration has one handoff package, listed under its initiative');
    ok((await pkgs.locator('thead th').allInnerTexts()).map(x => x.trim()).slice(0, 5).join('|') === 'Initiative|Latest package|Generated|Recipient|Caveats', 'the packages table names its columns');
    ok(await pkgRow.getByText('Version 1', { exact: true }).isVisible() && await pkgRow.getByText('Approved design').isVisible() && await pkgRow.getByText('Current', { exact: true }).isVisible() && await pkgRow.getByText('Synthetic demonstration data. Not approved MoMAH content.').isVisible() && await pkgRow.getByText('+1 more').first().isVisible(), 'the package row says its version, that the design was approved, that it is current, and its caveats in words');
    [pkgDl] = await Promise.all([page.waitForEvent('download'), pkgRow.getByRole('button', { name: /^Download the package as JSON/ }).click()]);
    pkgJson = JSON.parse(require('fs').readFileSync(await pkgDl.path(), 'utf8'));
    ok(/\.json$/.test(pkgDl.suggestedFilename()) && JSON.stringify(pkgJson).includes('Licensing Officer') && JSON.stringify(pkgJson).length > 5000, 'a package row downloads the package as JSON');
    ok(/\/document$/.test(await pkgRow.getByRole('link', { name: /^Open the design document/ }).getAttribute('href')), 'and links to the design document');
    noPkg = page.getByRole('region', { name: /^Initiatives without a package \(2\)/ });
    ok(await noPkg.locator('li').count() === 2 && await noPkg.getByRole('link', { name: /^Open step 8: Citizen Enquiry Assistant/ }).isVisible() && await noPkg.getByRole('link', { name: /^Open step 3: Inspection Triage Model/ }).isVisible(), 'initiatives without a package are listed with the step to open next');

    fw = (await rowsOf('settings')).find(r => r.id === 'taxonomy');
    ok(!fw || (fw.data.versions.length === 2 && fw.data.versions[0].domains.length === 5 && fw.data.versions[1].domains.length === 7), 'the framework record keeps version 1 with five domains and version 2 with seven');
    });
    await section("The guided demo", async () => {
    // The walk is read from the source, so the run follows the steps the product ships with.
    WALK = load('../../src/demo/walk.ts').WALK;
    await page.goto(`${BASE}/demo`, { waitUntil: 'networkidle' });
    ok(await menu.getByRole('link', { name: 'Demo' }).getAttribute('aria-current') === 'page' && await page.getByRole('heading', { level: 1 }).isVisible() && await page.getByRole('heading', { name: 'Demonstration data' }).isVisible(), 'the Demo page introduces the guided demo and holds the demonstration data');
    strip = page.locator('aside.guide-strip');
    ok(await strip.count() === 0 && WALK.length >= 10, 'no guide is shown until the demo is started');
    errors.length = 0;
    await page.getByRole('button', { name: 'Start the demo' }).click();
    await strip.waitFor();
    walkPath = to => to.split('?')[0];
    for (let k = 0; k < WALK.length; k++) {
      const s = WALK[k];
      await strip.locator('.guide-count').getByText(`Step ${k + 1} of ${WALK.length}`, { exact: true }).waitFor();
      await page.waitForURL(u => u.pathname === walkPath(s.to));
      await page.waitForLoadState('networkidle');
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      const query = s.to.split('?')[1];
      ok((await strip.locator('.guide-title b').innerText()).trim() === s.title && (!query || page.url().includes(query)) && await page.getByRole('heading', { level: 1 }).first().isVisible() && errors.length === 0,
        `demo step ${k + 1} of ${WALK.length}, “${s.title}”, lands on ${s.to} with a heading and no browser error${errors.length ? ': ' + errors.join(' | ') : ''}`);
      errors.length = 0;
      if (k === 0) ok(await strip.getByRole('button', { name: 'Back', exact: true }).isDisabled() && await strip.getByRole('link', { name: s.more.label }).getAttribute('href') === s.more.to, 'the first step has no step to go back to, and offers its extra place');
      if (s.id === 'review') {
        const said = (/(\w+) things changed after the approval/.exec(s.notice) || [])[1], listed = Number(((await page.locator('#changes h3').first().innerText()).match(/\((\d+)\)/) || [])[1]);
        bug(['Zero', 'One', 'Two', 'Three', 'Four', 'Five'][listed] === said, 'the guide counts the changes since approval as the review page lists them', `the guide says “${said} things changed after the approval”; the page lists ${listed} under “Changed (${listed})”`);
      }
      if (k < WALK.length - 1) await strip.getByRole('button', { name: 'Next' }).click();
    }
    ok(await strip.getByRole('button', { name: 'Next' }).count() === 0 && await strip.locator('.guide-parts li.got').count() === 3, 'the last step offers Finish, with the three parts of the answer found');
    await strip.getByRole('button', { name: 'Finish' }).click();
    await strip.waitFor({ state: 'detached' });
    ok(await page.locator('aside.guide-strip').count() === 0 && !(await page.evaluate(() => document.body.classList.contains('walk-on'))) && /\/demo$/.test(page.url()), 'Finish removes the guide and leaves the page as it is');
    await page.reload({ waitUntil: 'networkidle' });
    ok(await page.locator('aside.guide-strip').count() === 0 && await page.getByRole('button', { name: /^Resume at step/ }).count() === 0, 'a finished demo does not come back after a reload');
    // The walk changes nothing by itself: the demonstration is as it started.
    walked = (await rowsOf('initiatives')).find(r => r.id === DEMO);
    ok(walked.version === 1, 'walking the demo saves nothing');
    });
    await section("Learner preview of the demonstration", async () => {
    await page.goto(`${DM}/journeys/j-officer`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: 'Arabic for learner text · 48 of 48' }).isVisible(), 'the Officer journey of the demonstration has all 48 lines in Arabic');
    await page.getByRole('link', { name: /Preview as learner/ }).click();
    await page.getByText('Learner preview.').waitFor();
    side = page.getByRole('complementary', { name: 'Your path' });
    ok(await side.locator('.lp-item.s-available', { hasText: 'Responsible use of the agent: policy and data rules' }).count() === 1 && await side.locator('.lp-item.s-locked', { hasText: 'Knowledge check' }).count() === 1, 'the mandatory responsible-use item is open from the start, and the check after it waits for it');
    lp = page.locator('.lp');
    sizes = page.getByRole('group', { name: 'Preview size' });
    wide = (await page.locator('.lp-frame').boundingBox()).width;
    await sizes.getByRole('button', { name: 'Phone' }).click();
    ok(await sizes.getByRole('button', { name: 'Phone' }).getAttribute('aria-pressed') === 'true' && /\bphone\b/.test(await lp.getAttribute('class')) && (await page.locator('.lp-frame').boundingBox()).width <= 410 && wide > 800 && await noSideways(page), 'the preview can be shown at the width of a phone');
    await sizes.getByRole('button', { name: 'Desktop' }).click();
    ok(!/\bphone\b/.test(await lp.getAttribute('class')) && Math.abs((await page.locator('.lp-frame').boundingBox()).width - wide) < 2, 'and at desktop width again');
    await page.getByRole('button', { name: 'Show Arabic (48 of 48 lines confirmed)' }).click();
    ok(await page.locator('.lp-frame').getAttribute('dir') === 'rtl' && await page.locator('.lp-stage h1 [lang=ar]').isVisible() && await page.getByRole('button', { name: 'Show English' }).getAttribute('aria-pressed') === 'true', 'the preview shows the confirmed Arabic, right to left');
    await page.getByRole('button', { name: 'Show English' }).click();
    await page.getByRole('button', { name: 'Present', exact: true }).click();
    await page.getByRole('button', { name: 'Exit' }).waitFor();
    ok(/[?&]present=1/.test(page.url()) && /\bpresent\b/.test(await lp.getAttribute('class')) && await page.getByText('Simulated preview').isVisible() && await page.getByText('Learner preview.').count() === 0, 'Present fills the screen with the preview, still marked as simulated, and is in the address');
    await page.keyboard.press('Escape');
    await page.getByText('Learner preview.').waitFor();
    ok(!/present=1/.test(page.url()) && !/\bpresent\b/.test(await lp.getAttribute('class')), 'Escape leaves present mode');
    await page.goto(`${DM}/journeys/j-officer/preview?present=1&item=n-lab`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: 'Exit' }).isVisible() && await page.locator('.lp-stage').getByRole('heading', { name: 'Sandbox review lab', level: 1 }).isVisible(), 'a link can open the preview in present mode on one item');
    });
    await section("Settings tabs", async () => {
    // ---- Settings: one tab for each section ----
    await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
    ok((await tabs.getByRole('link').allInnerTexts()).map(t => t.trim()).join('|') === 'Capability framework|User types|Delivery standards|Adoption personas|Installation', 'Settings has five tabs');
    ok((await page.locator('.settings .page-head .tag').innerText()).trim() === 'Framework version 2', 'Settings says the framework is at version 2');
    // The first four tabs each show their own section. Installation's two cards are tested apart, below.
    sections = { framework: 'Capability domains', 'user-types': 'User types', standards: 'Delivery standards', personas: 'Adoption personas and pulse survey', installation: 'This installation' };
    shown = async () => { const out = []; for (const [id, h] of Object.entries(sections)) if (await page.getByRole('heading', { name: h, exact: true }).isVisible()) out.push(id); return out; };
    only = async id => { const v = (await shown()).filter(x => x !== 'installation' || id === 'installation'); return v.length === 1 && v[0] === id; };
    current = () => tabs.locator('a.active').allInnerTexts().then(a => a.map(t => t.trim()).join('|'));
    ok(await current() === 'Capability framework' && await only('framework'), 'Settings opens on the capability framework');
    ok(await tabs.getByRole('link', { name: 'Capability framework' }).getAttribute('aria-current') === 'page', 'at /settings the Capability framework tab is marked as the current page for assistive technology');
    ok(await page.locator('.domain-list > li').count() === 7, 'the framework tab lists the seven domains');
    stray = [];
    for (const [id, label] of [['user-types', 'User types'], ['standards', 'Delivery standards'], ['personas', 'Adoption personas'], ['installation', 'Installation'], ['framework', 'Capability framework']]) {
      await tabs.getByRole('link', { name: label }).click();
      await page.waitForURL(new RegExp(`/settings/${id}$`));
      await tabs.locator('a[aria-current="page"]', { hasText: label }).waitFor();
      ok(await current() === label && await tabs.getByRole('link', { name: label }).getAttribute('aria-current') === 'page' && await only(id), `the ${label} tab shows its section, and none of the other tabs' definitions`);
      if (id !== 'installation' && (await page.getByRole('heading', { name: 'This installation' }).isVisible() || await page.getByRole('button', { name: 'Reset demo data' }).isVisible())) stray.push(label);
    }
    bug(stray.length === 0, 'the Installation cards (This installation, Demonstration data) show only on the Installation tab', `they are also visible under: ${stray.join(', ')} (the element has the hidden attribute, but the .settings-grid rule sets display: grid)`);
    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Demonstration data' }).isVisible() && await page.getByRole('heading', { name: 'This installation' }).isVisible() && await only('installation'), 'a tab opens from its own address, and Installation holds the demonstration data');

    });
    await section("The two-role fixture", async () => {
    // ---- The two-role fixture: an unfinished design beside the demonstration ----
    fx = twoRoleFixture();
    putSol = await page.request.put(`${BASE}/api/solutions/${SOLUTION_ID}`, { headers: WRITE, data: { data: fx.solution, baseVersion: null } });
    putInit = await page.request.put(`${BASE}/api/initiatives/${INITIATIVE_ID}`, { headers: WRITE, data: { data: fx.initiative, baseVersion: null } });
    ok(putSol.ok() && putInit.ok(), 'the two-role fixture is saved through the API');
    await page.goto(`${E}/summary`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: INITIATIVE_NAME, level: 1 }).waitFor();
    ok(await page.locator('.tag.demo').count() === 0, 'the fixture is not tagged Demo');

    });
    await section("Hide and reset the demonstration", async () => {
    // ---- Installation: hide the demonstration, and put it back as it started ----
    demoStatus = page.locator('section[aria-labelledby="dd-h"] dl.kv dd');
    seenIn = async () => {
      const out = {};
      await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
      await solCard(SOLUTION_NAME).waitFor();
      out.solutions = await solCard('Permit & Licensing Agent').count() + await page.getByRole('link', { name: DEMO_NAME, exact: true }).count();
      out.cards = await page.locator('article.sol').count(); out.demoTags = await page.locator('article.sol .tag.demo').count();
      await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
      await page.getByRole('link', { name: INITIATIVE_NAME }).first().waitFor();
      out.dashboard = await page.getByRole('link', { name: DEMO_NAME, exact: true }).count() + await page.getByRole('heading', { name: 'Permit & Licensing Agent', exact: true }).count() + await page.locator('.tag.demo').count();
      return out;
    };
    seen = await seenIn();
    ok(seen.solutions >= 2 && seen.dashboard >= 2 && seen.cards === 6 && seen.demoTags === 5, 'the five demonstration solutions are listed on Initiatives, tagged Demo, and on the Dashboard beside the fixture');
    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    ok((await demoStatus.innerText()).trim() === 'Loaded' && await page.getByRole('button', { name: 'Reset demo data' }).isVisible() && await page.getByRole('button', { name: 'Load demo data' }).count() === 0, 'Installation says the demonstration is loaded and offers to reset it');
    await page.getByLabel('Hide demo').check();
    ok((await demoStatus.innerText()).trim() === 'Loaded, hidden in this browser' && await page.evaluate(() => localStorage.getItem('momah-hide-demo')) === '1', 'Hide demo is kept in this browser');
    seen = await seenIn();
    ok(seen.solutions === 0 && seen.demoTags === 0, 'with Hide demo ticked every demonstration solution is gone from Initiatives, and the fixture stays');
    ok(seen.dashboard === 0, 'and from the Dashboard');
    await page.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
    ok(await homeContinue.getAttribute('title') === INITIATIVE_NAME && await homeContinue.getAttribute('href') === `/i/${INITIATIVE_ID}`, 'and Home continues with a design that is not part of the demonstration');
    await page.goto(`${BASE}/demo`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: 'Start the demo' }).isDisabled() && await page.locator('#demo-why').getByText('Demo records are hidden in this browser. Show them to start.').isVisible() && await page.getByRole('button', { name: 'Show demo records' }).isVisible(), 'and the guided demo cannot start, and says why');
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Packages', level: 1 }).isVisible() && await page.getByText(DEMO_NAME).count() === 0 && await page.getByText('Citizen Enquiry Assistant').count() === 0, 'and its package is gone from Packages, with the other demonstration designs');
    ok((await rowsOf('initiatives')).some(r => r.id === DEMO), 'hiding deletes nothing: the server still holds the demonstration');
    await page.goto(`${BASE}/settings/installation`, { waitUntil: 'networkidle' });
    ok(await page.getByLabel('Hide demo').isChecked(), 'the choice survives a reload');
    await page.getByLabel('Hide demo').uncheck();
    ok((await demoStatus.innerText()).trim() === 'Loaded', 'unticking Hide demo shows the demonstration as loaded again');
    seen = await seenIn();
    ok(seen.solutions >= 2 && seen.dashboard >= 2 && seen.cards === 6, 'and brings it back to Initiatives and the Dashboard');

    // Change the demonstration and start a design on its solution, then reset.
    await page.goto(`${DM}/steps/3`, { waitUntil: 'networkidle' });
    impact = page.locator('.rec', { hasText: 'Officers must judge when a case should not be left to the agent.' });
    ok(await impact.getByText('Medium severity').isVisible(), 'the demonstration rates the escalation change as medium severity');
    await impact.click();
    impactDrawer = page.getByRole('dialog');
    ok(await impactDrawer.getByRole('group', { name: 'Move between change impacts' }).getByText('2 of 6').isVisible() && await impactDrawer.getByRole('button', { name: 'Previous change impact' }).isEnabled() && await impactDrawer.getByRole('button', { name: 'Next change impact' }).isEnabled(), 'an item opens in a side panel that can move to the previous and the next item');
    await impactDrawer.getByRole('button', { name: 'Next change impact' }).click();
    ok(await impactDrawer.getByText('3 of 6').isVisible() && /^Senior reviewers judge/.test(await impactDrawer.getByLabel('What changes').inputValue()), 'Next shows the next item in the same panel');
    await impactDrawer.getByRole('button', { name: 'Previous change impact' }).click();
    await impactDrawer.getByText('2 of 6').waitFor();
    await impactDrawer.getByLabel('Severity').selectOption('high');
    await impactDrawer.locator('.drawer-status').filter({ hasText: /Saved/ }).waitFor();
    ok(true, 'the side panel says when the change is saved');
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
    ok(again.ok() && counts.solutions === 5 && counts.initiatives === 3 && counts.removed === 0, 'the reset endpoint answers with what it put back, and a second reset removes nothing');
    ok((await page.request.get(`${BASE}/api/demo/reset`)).status() === 405, 'the reset endpoint accepts only POST');
    unsigned = await page.request.post(`${BASE}/api/demo/reset`, { headers: { origin: 'https://elsewhere.example' } });
    bug(unsigned.status() === 403, 'the reset endpoint refuses a request that does not come from the site, as every other write does', `POST /api/demo/reset with no X-MoMAH-Request header and a foreign Origin answered ${unsigned.status()} and reset the demonstration`);

    });
    await section("The unfinished design", async () => {
    // ---- The unfinished design ----
    // It was built on framework version 1; version 2 is current, so it asks for a decision. Deciding
    // saves it, which also makes it the newest record: the one Home and the Dashboard continue with.
    await page.goto(`${E}/summary`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Needs review: the capability framework changed').isVisible() && await page.getByText(/built with version 1\. Version 2 is current/).isVisible(), 'the fixture, built on the five-domain framework, is flagged because version 2 is current');
    await page.getByRole('button', { name: 'Keep version 1' }).click();
    await page.getByText('Needs review: the capability framework changed').waitFor({ state: 'detached' });
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    kept = (await rowsOf('initiatives')).find(r => r.id === INITIATIVE_ID);
    ok(kept.data.taxonomyVersion === 1 && kept.data.taxonomyReviewed === 2, 'keeping version 1 clears the flag and leaves the fixture on five domains');


    await page.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
    ok(await homeContinue.getAttribute('title') === INITIATIVE_NAME, 'Home continues with the design changed last');
    await menu.getByRole('link', { name: 'Dashboard' }).click();
    await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor();
    ok(await nextCard.getByText('Readiness and handoff: Readiness evidence').isVisible(), 'the dashboard names the next action');
    ok(await nextCard.getByText(/1 activity is blocked by on-screen guidance that is not validated/).isVisible(), 'the dashboard shows the guidance blocker');
    ok(await countOf('blockers') === 2 && await countOf('progress') === 3, 'the counts at the top include the fixture');

    await nextCard.getByRole('link', { name: /^Continue$/ }).click();
    await page.getByRole('heading', { name: 'Readiness evidence', level: 1 }).waitFor();
    needs = page.locator('section.needs');
    ok(await needs.getByRole('heading', { name: 'Still needed to complete this step' }).isVisible() && await needs.getByText(/3 critical objectives have no evidence design/).isVisible(), 'the step says what is still needed');
    ok((await page.getByRole('navigation', { name: 'Breadcrumb' }).innerText()).replace(/\s+/g, ' ').trim().endsWith('Step 13 of 15') && !/\bgate\b/i.test(await page.locator('main').innerText()), 'the breadcrumb ends with the step number, and the step status is in plain words');
    await needs.getByRole('button', { name: 'Design the evidence' }).first().click();
    ok(await page.getByRole('dialog').isVisible(), 'a fix button in the list opens the editor for the item that needs it');
    needsDialog = (await page.getByRole('dialog').innerText());
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });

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
    ok(await page.getByRole('radio', { name: new RegExp('^' + SOLUTION_NAME) }).isChecked() && await page.getByRole('radio', { name: /^Permit & Licensing Agent/ }).count() === 0, 'starting from a solution chooses that solution');
    await page.getByRole('button', { name: 'Choose a different solution' }).click();
    ok(await page.getByRole('radio', { name: new RegExp('^' + SOLUTION_NAME) }).isChecked() && !(await page.getByRole('radio', { name: /^Permit & Licensing Agent/ }).isChecked()), 'with the others still offered');
    ok(await page.locator('input[name="start"]').count() === 3 && await page.locator('input[name="start"][value="empty"]').isChecked() && await page.getByRole('status', { name: 'What this start brings' }).getByText('Nothing.').isVisible(), 'a new design starts empty unless something else is chosen, and the page says what that brings');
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
    await page.locator('.sum-groups li').first().waitFor();
    ok(await page.locator('.sum-groups li').count() === 6, 'the summary shows the six groups, not a list of fifteen steps');

    });
    await section("User types and capability architecture", async () => {
    // User types, the capability architecture and the framework.
    newId = page.url().match(/\/i\/(init-[^/]+)/)[1];
    // Step 1 folds its solution profile into sections; step 12 waits for the change impacts of step 3.
    await page.goto(`${BASE}/i/${newId}/steps/1`, { waitUntil: 'networkidle' });
    secs = page.locator('details.sol-sec');
    await secs.first().waitFor();
    secNames = (await secs.locator('> summary').allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim());
    ok(secNames.length === 4 && /^Name and purpose/.test(secNames[0]) && /^User types 2 of 5 apply/.test(secNames[2]) && /^Roles that use this solution 2 roles/.test(secNames[3]) && (await secs.evaluateAll(xs => xs.map(x => x.open))).join() === 'true,false,false,false', 'step 1 keeps the solution profile in folding sections that say what each holds');
    await secs.nth(3).locator('> summary').click();
    ok(await secs.nth(3).evaluate(x => x.open) && await page.getByLabel('Role 1 name').inputValue() === 'Licensing Officer', 'a section opens to its fields');
    await page.goto(`${BASE}/i/${newId}/steps/12`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Adoption reinforcement', level: 1 }).waitFor();
    ok(await page.locator('section.needs').getByText('Reinforcement is planned against the change impacts. Record them in step 3 first.').isVisible() && (await rowsOf('initiatives')).find(r => r.id === newId).data.impacts.length === 0, 'reinforcement is not complete while no change impact is recorded, and the step says so');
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
    // The Initiatives page with each solution's initiatives, and Guides.
    await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
    await menu.getByRole('link', { name: 'Initiatives' }).click();
    ok(await page.getByRole('heading', { name: 'Initiatives', level: 1 }).isVisible() && /\/solutions$/.test(page.url()) && await menu.getByRole('link', { name: 'Initiatives' }).getAttribute('aria-current') === 'page', 'Initiatives in the menu opens the list of solutions and their initiatives');
    ok(await page.getByRole('region', { name: `Initiatives for ${SOLUTION_NAME}` }).getByRole('link', { name: /capability and adoption design/ }).first().isVisible(), 'a solution lists its initiatives underneath');
    await page.getByRole('button', { name: `Edit ${SOLUTION_NAME}` }).click();
    utg = page.getByRole('group', { name: 'User types' });
    ok(await utg.getByLabel('End User').isChecked() && !(await utg.getByLabel('Approver').isChecked()), 'a solution ticks user types from the ministry list');
    await page.keyboard.press('Escape');
    await menu.getByRole('link', { name: 'Guides' }).click();
    await page.getByRole('heading', { name: 'Guides', exact: true, level: 1 }).waitFor();
    guideTabs = page.getByRole('navigation', { name: 'Guides' });
    ok(/\/foundations$/.test(page.url()) && (await guideTabs.getByRole('link').allInnerTexts()).map(x => x.trim()).join('|') === 'Overview|Capability framework|User types|Adoption personas|Delivery standards|How the studio works', 'Guides has six tabs');
    await guideTabs.getByRole('link', { name: 'User types' }).click();
    await page.getByRole('heading', { name: 'Executive Leader' }).waitFor();
    ok(await page.getByRole('heading', { name: 'Executive Leader' }).isVisible() && await page.getByRole('region', { name: 'Levels for End User' }).getByText('Level expected').isVisible() && !(await page.getByText('levels set on this solution').count()), 'Guides describes each user type in general, not per solution');
    // Delivery standards: read in Guides, edited in Settings, carried by the handoff page.
    await page.goto(`${BASE}/foundations/standards`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'Delivery standards', level: 1 }).isVisible() && await page.locator('details.std').count() === 16, 'Guides shows a delivery standard for twelve learning modes and four support tracks');
    ok(await page.getByText(/starter set, not yet confirmed by the ministry/).first().isVisible(), 'the standards say they are a starter set until confirmed');
    await page.locator('details.std summary', { hasText: 'Workshop' }).click();
    ok(await page.getByText('No more than 16 participants to one facilitator.').isVisible(), 'a standard opens to its develop, implement and accept parts');
    await page.goto(`${BASE}/i/e2e-two-role/handoff`, { waitUntil: 'networkidle' });
    ho = page.locator('#standards');
    nStd = await ho.locator('details.std-apply').count();
    ok(nStd > 0 && nStd < 16 && await ho.getByText(`${nStd} standards apply`).isVisible() && await ho.getByText('The design follows all of them as written.').isVisible(), 'the handoff page lists only the standards for the modes and tracks the design uses');
    await ho.locator('details.std-rest > summary').click();
    firstStd = (await ho.locator('details.std-apply > summary b').first().innerText()).trim();
    await ho.locator('details.std-apply > summary').first().click();
    await ho.getByLabel(`Exception for ${firstStd}`).fill('The pilot group is remote, so sessions run online.');
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    ok(await ho.locator('details.std-apply > summary', { hasText: firstStd }).getByText('Exception recorded').isVisible() && await ho.getByText('1 has an exception recorded.').isVisible(), 'an exception to a standard is recorded with its reason');
    await page.reload({ waitUntil: 'networkidle' });
    ok(await ho.getByRole('heading', { name: 'Exceptions in this design (1)' }).isVisible() && (await ho.locator('details.std-apply > summary b').first().innerText()).trim() === firstStd && await ho.getByText('The other 9, followed as written').isVisible(), 'the standards with an exception are listed first, and the rest fold away');
    });
    await section("Authoring engine", async () => {
    // The authoring engine: a simulation on three tabs (Floor, Work plan, Rules), with a real work plan.
    await page.goto(`${BASE}/i/e2e-two-role/handoff`, { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Open the concept and work plan' }).click();
    await page.getByRole('heading', { name: 'Authoring engine', level: 1 }).waitFor();
    aeTabs = page.getByRole('tablist', { name: 'Authoring engine' });
    ok(await page.getByText('A simulation of how six AI agents would build this design.').isVisible() && (await aeTabs.getByRole('tab').allInnerTexts()).map(x => x.trim()).join('|') === 'Floor|Work plan · 24 assets|Rules' && await page.locator('#ae-tab-floor').getAttribute('aria-selected') === 'true', 'the authoring engine page says it is a simulation and has three tabs, opening on the floor');
    ok(await page.getByRole('button', { name: 'Send to authoring engine' }).isDisabled() && await page.getByText('Sending is unavailable: no authoring engine is connected.').isVisible(), 'sending to the engine is unavailable and says why');
    // The live floor: a simulated day, driven by the work plan, that can be paused and replayed.
    floor = page.locator('.floor-wrap');
    await floor.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    if (await floor.getByRole('button', { name: 'Pause' }).isVisible()) await floor.getByRole('button', { name: 'Pause' }).click();
    ok((await floor.locator('.floor-board .board-top').innerText()).trim() === 'Simulation · the engine is not connected' && await floor.locator('.tok').count() === 6 && await floor.locator('.floor-roster li').count() === 6, 'the floor says it is a simulation with no engine connected, and shows the six agents');
    stepRange = floor.locator('.floor-range input[type=range]').first();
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
    await floor.getByRole('group', { name: 'Speed' }).getByRole('button', { name: '4×' }).click();
    await floor.locator('.signoff-list li').first().getByRole('button', { name: /^Send back / }).click();
    await floor.getByText(/You sent “.+” back to/).first().waitFor({ timeout: 30000 });
    if (await floor.getByRole('button', { name: 'Pause' }).isVisible()) await floor.getByRole('button', { name: 'Pause' }).click();
    await stepRange.fill(await stepRange.getAttribute('max'));
    ok(await floor.getByText(/reworked after you sent it back/).isVisible() && await floor.locator('.signoff-list li', { hasText: 'reworked after you sent it back' }).getByRole('button', { name: /^Send back / }).isDisabled(), 'an asset sent back by a person is reworked, returns to the desk, and cannot be sent back twice');
    await floor.locator('.floor-feed-spec summary').click();
    ok(await floor.getByText(/"kind": "momah.agent-status"/).first().isVisible(), 'the floor shows the status message a connected engine would send');
    // An agent's side panel: what it is doing, its work in this design, and where its part ends.
    await floor.getByRole('button', { name: /^Sara AI agent, Assessment designer/ }).click();
    sara = page.getByRole('dialog', { name: 'Sara' });
    await sara.waitFor();
    ok(await sara.getByRole('heading', { name: 'Responsibilities in the engine' }).isVisible() && await sara.getByText('Assessment design', { exact: true }).isVisible() && await sara.getByText(/Does not set rubrics or pass thresholds/).isVisible(), 'selecting an agent opens a side panel with its responsibilities, its skills and where its part ends');
    ok(await sara.getByRole('heading', { name: /^Queue at step \d+ of the simulated day$/ }).isVisible() && await sara.locator('.agent-photo img').evaluate(e => e.complete && e.naturalWidth > 0 && /Illustration/.test(e.alt)) && await sara.locator('.agent-photo').getByText('AI agent').isVisible(), 'the panel shows the agent with a picture, marked as an AI agent, and its queue at this step');
    await sara.getByRole('button', { name: 'Show Sara’s work in the work plan' }).click();
    await page.locator('#ae-plan').getByRole('heading', { name: 'The work plan for this design' }).waitFor();
    ok(await page.locator('#ae-tab-plan').getAttribute('aria-selected') === 'true' && await page.getByLabel('Show the work of').inputValue() === 'assessor', 'the panel opens the work plan narrowed to that agent');
    fewer = await page.locator('.ae-table tbody tr.ae-row').count();
    await page.getByLabel('Show the work of').selectOption('');
    aeRows = await page.locator('.ae-table tbody tr.ae-row').count();
    ok(aeRows === 24 && await page.locator('.ae-table').getByText(/exception recorded/).first().isVisible(), 'the work plan lists the assets of the design with the standard each must meet');
    ok(fewer > 0 && fewer < aeRows, 'the work plan can be narrowed to one agent');
    // Each agent can be asked what it would do, and answers from the rules with AI off.
    await page.locator('#ae-tab-floor').click();
    await floor.locator('.floor-roster').getByRole('button', { name: /^Faisal/ }).click();
    await page.getByRole('dialog', { name: 'Faisal' }).getByRole('button', { name: 'Talk to Faisal' }).click();
    talk = page.getByRole('dialog', { name: /At Faisal/ });
    await talk.waitFor();
    ok(await talk.getByText('Faisal is an AI agent that explains its part of the work. It builds nothing here.').isVisible(), 'a conversation says the agent explains its part and builds nothing');
    await talk.getByRole('button', { name: 'What would you build for this design?' }).click();
    await talk.locator('.bubble.agent .bubble-src').first().waitFor();
    ok(/I would build \d+ assets?/.test(await talk.locator('.talk-log').innerText()) && await talk.locator('.bubble-src', { hasText: 'From the studio’s rules' }).first().isVisible(), 'an agent answers a suggested question from the design and says where the answer came from');
    ok(await talk.getByLabel('Your question for Faisal').isDisabled() && await talk.getByText(/needs Rafeeq’s AI, which is off/).isVisible(), 'typing a question is unavailable with AI off and says why');
    await talk.getByRole('button', { name: /^Sara,/ }).click();
    await page.getByRole('dialog', { name: /At Sara/ }).waitFor();
    await page.getByRole('dialog').getByRole('button', { name: /^Faisal,/ }).click();
    await page.getByRole('dialog', { name: /At Faisal/ }).waitFor();
    ok(/I would build/.test(await page.locator('.talk-log').innerText()), 'walking to another desk and back keeps the conversation');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await floor.locator('.floor-roster').getByRole('button', { name: /^Faisal/ }).click();
    ok(await page.getByRole('dialog', { name: 'Faisal' }).getByRole('button', { name: 'Continue with Faisal' }).isVisible(), 'an agent remembers that a conversation was started');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.locator('#ae-tab-rules').click();
    ok(await page.locator('#ae-rules').getByRole('heading', { name: 'What stays with people' }).isVisible() && await page.locator('#ae-rules .ae-flow li').count() === 6 && await page.locator('#floor').isHidden(), 'the Rules tab explains the six steps and what stays with people');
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
    stdBar = stds.locator('.save-bar');
    ok(await stdBar.getByRole('heading', { name: '1 change not saved yet' }).isVisible() && await stdBar.getByLabel('What changed, and why').count() === 0 && await stdBar.evaluate(e => getComputedStyle(e).position) === 'sticky', 'a change to the standards shows in the save bar at the bottom of the tab, which asks for no note');
    await stdBar.getByRole('button', { name: 'Save as version 2' }).click();
    await stdBar.locator('.save-said', { hasText: 'Delivery standards saved as version 2.' }).waitFor();
    ok(await stdBar.getByRole('heading', { name: 'No changes to save' }).isVisible(), 'saving the standards empties the save bar');
    await page.goto(`${BASE}/foundations/standards`, { waitUntil: 'networkidle' });
    ok(await page.getByText(/Version 2/).first().isVisible(), 'saving the standards in Settings makes a new version');
    await page.goto(`${BASE}/settings/user-types`, { waitUntil: 'networkidle' });
    uts = page.locator('#user-types');
    await uts.locator('summary', { hasText: 'People Manager' }).click();
    await uts.getByLabel('Type 2 name').fill('Team lead');
    ok(await uts.locator('.save-bar').getByRole('heading', { name: '1 change not saved yet' }).isVisible() && await tabs.getByRole('link', { name: /User types/ }).locator('.tab-dot').count() === 1, 'a change to the user types shows in the save bar and marks the tab');
    await uts.getByRole('button', { name: 'Save user types' }).click();
    await uts.locator('.save-said', { hasText: /User types saved/ }).waitFor();
    await page.goto(`${BASE}/solutions`, { waitUntil: 'networkidle' });
    await solCard(SOLUTION_NAME).locator('.sol-more summary').click();
    await solCard('Permit & Licensing Agent').locator('.sol-more summary').click();
    ok(await solCard(SOLUTION_NAME).locator('.sol-facts').getByText('Team lead').isVisible() && await solCard('Permit & Licensing Agent').locator('.sol-facts').getByText('Team lead').isVisible(), 'renaming a user type in Settings renames it on the solutions that use it');
    await page.goto(`${BASE}/settings/user-types`, { waitUntil: 'networkidle' });
    await uts.locator('summary', { hasText: 'Team lead' }).click();
    ok(await uts.getByRole('button', { name: 'Remove Team lead' }).isDisabled(), 'a user type in use cannot be removed');
    await uts.getByLabel('Type 2 name').fill('People Manager');
    await uts.getByRole('button', { name: 'Save user types' }).click();
    await uts.locator('.save-said', { hasText: /User types saved/ }).waitFor();
    await menu.getByRole('link', { name: 'Help' }).click();
    await page.getByRole('heading', { name: 'How the studio works', level: 1 }).waitFor();
    ok(page.url().endsWith('/foundations/studio') && await menu.getByRole('link', { name: 'Help' }).getAttribute('aria-current') === 'page', 'Help in the menu opens How the studio works, inside Guides');
    await page.goto(`${BASE}/help`, { waitUntil: 'networkidle' });
    ok(page.url().endsWith('/foundations/studio') && await page.getByRole('heading', { name: 'How the studio works', level: 1 }).isVisible(), 'the old Help address opens inside Guides');
    await page.goto(`${BASE}/i/e2e-two-role/steps/7`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Meet the four personas' }).click();
    ok(await page.getByRole('dialog').getByRole('heading', { name: 'Adoption personas' }).isVisible() && /\/steps\/7$/.test(page.url()), 'the personas open in a side panel without leaving the step');
    await page.keyboard.press('Escape');

    });
    await section("Delete, restore and stale save", async () => {
    // Each initiative row has Open and a "More actions" menu: Copy, Export, Delete.
    await page.goto(`${BASE}/initiatives`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Initiatives', level: 1 }).waitFor();
    ok(/\/solutions$/.test(page.url()), 'the old Initiatives address opens the Initiatives page');
    more = page.getByRole('button', { name: `More actions for ${name}` });
    await more.focus();
    await page.keyboard.press('Enter');
    rowMenu = page.getByRole('menu', { name: `More actions for ${name}` });
    await rowMenu.waitFor();
    ok((await rowMenu.getByRole('menuitem').allInnerTexts()).map(x => x.trim()).join('|') === 'Copy|Export|Delete' && await more.getAttribute('aria-expanded') === 'true', 'a row opens a menu of more actions from the keyboard: Copy, Export, Delete');
    await page.keyboard.press('Escape');
    await rowMenu.waitFor({ state: 'detached' });
    ok(await more.evaluate(e => e === document.activeElement), 'Escape closes the menu and returns to its button');
    await more.click();
    [exported] = await Promise.all([page.waitForEvent('download'), rowMenu.getByRole('menuitem', { name: 'Export' }).click()]);
    ok(/\.json$/.test(exported.suggestedFilename()) && require('fs').readFileSync(await exported.path(), 'utf8').includes(name), 'Export downloads the initiative as a file');
    await more.click();
    await rowMenu.getByRole('menuitem', { name: 'Copy' }).click();
    await page.waitForURL(/initiatives\/new\?from=init-/);
    ok(await page.locator('input[name="start"][value="copy"]').isChecked(), 'Copy opens the start page with a copy of that design chosen');
    await page.goBack();
    await more.click();
    await rowMenu.getByRole('menuitem', { name: 'Delete' }).click();
    ok((await rowsOf('initiatives')).some(r => r.data.name === name), 'Delete asks first');
    await page.getByRole('group', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('link', { name, exact: true }).waitFor({ state: 'detached' });
    deleted = page.locator('details.fold', { has: page.getByRole('heading', { name: 'Recently deleted' }) });
    ok(await deleted.locator('summary').isVisible() && !(await deleted.evaluate(e => e.open)) && await page.locator('.list-said').getByText(`“${name}” was deleted. It is kept for 90 days under “Recently deleted”.`).isVisible(), 'a deleted initiative leaves the list and is kept, folded away, for restoring');
    await deleted.locator('summary').click();
    await deleted.getByRole('button', { name: `Restore ${name}` }).click();
    await page.getByRole('link', { name, exact: true }).waitFor();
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
    // the activity blocked by on-screen guidance and its alternative, all without any export.
    J = `${BASE}/i/e2e-two-role/journeys`;
    await page.goto(`${BASE}/i/e2e-two-role/steps/11`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Journeys', exact: true }).waitFor();
    ok(/\/journeys$/.test(page.url()), 'the journey builder is a stage of the flow');
    ok(await page.getByRole('navigation', { name: 'Design flow' }).getByRole('link', { name: 'Guidance readiness' }).isVisible(), 'guidance readiness appears once a design uses a guided walkthrough');
    ok(await page.locator('.journey-card').first().getByText('1 blocked by guidance').isVisible(), 'the journey list flags the journey with an item blocked by guidance');
    await page.getByRole('link', { name: /Open builder/ }).first().click();
    await page.getByRole('region', { name: /Journey canvas/ }).waitFor();
    jbStatus = page.locator('.jb-status');
    ok(await jbStatus.locator('.checks-head').getByText('Journey checks pass').isVisible() && await jbStatus.locator('.coverage-btn').getByText(/^\d of \d required domains reach their target$/).isVisible() && await jbStatus.locator('.tracks-head').getByText('Support tracks by adoption persona').isVisible() && await page.locator('.jb-status').count() === 1, 'the builder shows the journey checks, the capability coverage and the support tracks in one status row');
    ok(await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('link', { name: /Manifest/ }).count() === 0 && await page.locator('.page-head, .jb-head').getByRole('link', { name: /^Manifest/ }).count() === 0, 'the manifest is not a button of the builder');
    ok(await page.locator('.node.is-blocked').getByText(/Blocked: on-screen guidance is not ready\./).isVisible(), 'the builder marks the blocked item');
    bug(!/\bDAP\b/.test(await page.locator('.node.is-blocked').innerText()), 'the reason on a blocked item is in plain words, without the abbreviation DAP', `the item reads: ${(await page.locator('.node.is-blocked').innerText()).replace(/\s+/g, ' ').match(/Blocked:.*?Alternative/)?.[0]}`);
    ok(await page.locator('.node.is-blocked').getByText('Sandbox review lab').first().isVisible(), 'the builder names the alternative');

    order = () => page.locator('.lane').nth(1).locator('.node-text b').allTextContents();
    before = await order();
    await page.getByRole('button', { name: 'Move Workflow demonstration down' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(t => document.querySelectorAll('.lane')[1].querySelectorAll('.node-text b')[0].textContent !== t, before[0]);
    ok((await order())[1] === before[0], 'an item is reordered from the keyboard');
    await page.getByRole('button', { name: 'Move Workflow demonstration up' }).click();
    await page.waitForFunction(t => document.querySelectorAll('.lane')[1].querySelectorAll('.node-text b')[0].textContent === t, before[0]);

    // Undo takes back the last change made in this visit.
    undoBtn = page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: /^Undo/ });
    ok(await undoBtn.isEnabled() && await page.locator('.jb-last').getByText(/^Last change: /).isVisible(), 'the builder names the last change and offers to undo it');
    await page.getByRole('button', { name: 'Move Workflow demonstration down' }).click();
    await page.waitForFunction(t => document.querySelectorAll('.lane')[1].querySelectorAll('.node-text b')[0].textContent !== t, before[0]);
    await undoBtn.click();
    await page.waitForFunction(t => document.querySelectorAll('.lane')[1].querySelectorAll('.node-text b')[0].textContent === t, before[0]);
    ok((await order()).join('|') === before.join('|'), 'Undo puts a moved item back');
    // Compact shows the whole journey at once; Detailed is the full card. The choice is kept in this browser.
    canvasView = page.getByRole('group', { name: 'Canvas view' });
    nodeBox = async () => (await page.locator('.node').first().boundingBox()).height;
    tall = await nodeBox();
    await canvasView.getByRole('button', { name: 'Compact' }).click();
    ok(await canvasView.getByRole('button', { name: 'Compact' }).getAttribute('aria-pressed') === 'true' && await page.getByText('The whole journey at once.').isVisible() && await nodeBox() < tall && await page.locator('.node').count() === 15, 'Compact shows every item in less room');
    await page.reload({ waitUntil: 'networkidle' });
    ok(await canvasView.getByRole('button', { name: 'Compact' }).getAttribute('aria-pressed') === 'true', 'the chosen view is kept in this browser');
    await canvasView.getByRole('button', { name: 'Detailed' }).click();
    ok(await page.getByText('Pictures, tags and notes on every item.').isVisible() && Math.abs(await nodeBox() - tall) < 2, 'Detailed brings the full cards back');
    // An item can be linked to: ?item=<id> opens it in the side panel.
    await page.goto(`${J}/j-officer?item=n-lab`, { waitUntil: 'networkidle' });
    await page.getByRole('dialog', { name: 'Sandbox review lab' }).waitFor();
    ok(await page.getByRole('dialog').getByLabel('Title').inputValue() === 'Sandbox review lab', 'a link to an item opens it in the builder');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    ok(!/item=/.test(page.url()), 'closing the item clears it from the address');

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
    ok(await side.locator('.lp-item.s-locked', { hasText: 'Knowledge check' }).count() === 1 && await side.locator('.lp-item.s-locked', { hasText: 'AI fundamentals for permit work' }).count() === 1, 'an item waits for its prerequisite');
    ok(await side.locator('.lp-item.s-available', { hasText: 'Responsible use scenario' }).count() === 1, 'a mandatory item does not wait on an optional one: it is open from the start');
    await page.getByLabel(/Simulate a fast track/).check();
    await side.getByRole('button', { name: /Prior proficiency check/ }).click();
    await page.getByRole('button', { name: 'Simulate a pass' }).click();
    ok(await side.locator('.lp-item.s-done', { hasText: 'Prior proficiency check' }).count() === 1 && await side.locator('.lp-item.s-available', { hasText: 'Responsible use scenario' }).count() === 1 && await side.locator('.lp-item.s-locked', { hasText: 'Knowledge check' }).count() === 1, 'the fast-track branch keeps the mandatory item and the assessment after it');
    ok(await side.locator('.lp-item.s-bypassed', { hasText: 'AI fundamentals for permit work' }).getByText('Optional on your fast track').count() === 1, 'the branch marks what it lets the learner skip');
    await side.getByRole('button', { name: /Guided walkthrough in the live workflow/ }).click();
    await page.locator('.lp-fallback').waitFor();
    ok(await page.locator('.lp-stage').getByText('Not available yet').first().isVisible() && await page.locator('.lp-stage').getByText('This guided activity runs inside the live system and is not ready to be delivered.').isVisible(), 'the preview shows the activity that waits for on-screen guidance');
    ok(await page.getByText('Your alternative').isVisible() && await page.locator('.lp-fallback').getByText('Sandbox review lab').first().isVisible(), 'the preview offers the alternative');

    await page.goto(`${J}/j-officer/manifest`, { waitUntil: 'networkidle' });
    ok(await page.getByText('"momah.journey-manifest"').isVisible(), 'the journey manifest is shown as JSON');
    await page.goto(`${J}/j-officer`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Journey settings/ }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'View the manifest file' }).click();
    await page.getByText('"momah.journey-manifest"').waitFor();
    ok(/\/journeys\/j-officer\/manifest$/.test(page.url()), 'the manifest is reached from the journey settings');

    // Guidance readiness: a register of the on-screen guidance each guided activity waits for.
    await page.goto(`${BASE}/i/e2e-two-role/dap`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Guidance readiness', level: 1 }).waitFor();
    gd = page.locator('.gd-card').first();
    gdChecks = gd.locator('.gd-checks');
    ok(await page.locator('.gd-card').count() === 1 && await gd.getByRole('heading', { name: 'Review a permit application' }).isVisible() && await gd.locator('.gd-head').getByText('Not delivery-ready').isVisible() && await page.getByText('1 record, 0 delivery-ready.').isVisible(), 'the guidance register lists the record and says it is not delivery-ready');
    ok(await gdChecks.getByRole('heading', { name: 'Needed before it is delivery-ready' }).isVisible() && await gdChecks.getByText('0 of 4 met.').isVisible() && await gdChecks.locator('li').count() === 4 && await gdChecks.locator('li.met').count() === 0, 'and lists what is needed before it is delivery-ready');
    ok(await gd.locator('.gd-used').getByRole('link', { name: 'Guided walkthrough in the live workflow' }).isVisible() && await gd.locator('.gd-used').getByText('Sandbox review lab').isVisible(), 'the record names the journey item that depends on it and the alternative learners get');
    await gd.getByRole('radio', { name: 'Implemented, not validated' }).check();
    await gdChecks.getByText('1 of 4 met.').waitFor();
    ok(await gdChecks.locator('li.met').count() === 1 && await gd.locator('.gd-head').getByText('Not delivery-ready').isVisible(), 'moving the state forward ticks the checklist, and the record stays not ready until all four are met');
    await gd.getByRole('radio', { name: 'Planned' }).check();
    await gdChecks.getByText('0 of 4 met.').waitFor();
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    await gd.locator('.gd-remove > summary').click();
    ok(await gd.getByRole('group', { name: 'Why this record cannot be removed' }).getByText('This record cannot be removed yet.').isVisible(), 'a record something depends on cannot be removed, and the page says why');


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
    whyApprove = (await page.locator('#rv-why-approved').innerText()).replace(/\s+/g, ' ').trim();
    whyReturn = (await page.locator('#rv-why-returned').innerText()).replace(/\s+/g, ' ').trim();
    ok(/^Unavailable\. Still needed: /.test(whyApprove) && /review/.test(whyApprove) && /the reviewer name/.test(whyApprove) && /a note saying what must change/.test(whyReturn) && !/review/.test(whyReturn.replace('the reviewer name', '')), `each decision button says what it still needs (approve: ${whyApprove})`);
    ok(/^Under review: version \d+ of the record/.test((await page.locator('.rv-subject').innerText()).trim()) && await page.locator('.rv-subject').getByRole('link', { name: 'Read the design document' }).isVisible(), 'the review says which version of the record is under review');
    ok(await page.locator('.rv-side').evaluate(e => getComputedStyle(e).position) === 'sticky' && await page.locator('.rv-side #rv-d').getByRole('heading', { name: 'Record a decision' }).isVisible(), 'the decision panel stays beside the page while it scrolls');
    await page.getByLabel('Reviewer').fill('Design reviewer (browser test)');
    await page.locator('#rv-d').getByLabel('Note').fill('Returned by the browser test.');
    ok(await page.getByRole('button', { name: 'Return for changes' }).isEnabled() && await page.getByRole('button', { name: 'Approve this design' }).isDisabled() && !/the reviewer name/.test(await page.locator('#rv-why-approved').innerText()), 'with a name and a note a return can be recorded, and approval still waits for the review items');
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
    ok(await page.getByText(/Draft: the design has not been approved/).first().isVisible() && await page.getByRole('button', { name: 'Generate a draft package' }).isVisible() && await page.getByRole('button', { name: /^Generate a package$|^Generate package$/ }).count() === 0, 'until the design is approved a package can only be generated as a draft, and is labelled so');
    downloads = page.getByRole('region', { name: 'Downloads' });
    ok(await page.getByRole('heading', { name: 'Downloads', level: 2 }).count() === 1 && await downloads.locator('li').count() >= 7 && await downloads.getByRole('link', { name: 'Open the page to print: Design document' }).isVisible() && await downloads.getByRole('button', { name: 'Download: capability architecture spreadsheet' }).isVisible(), 'every file that can be taken from the design is in one Downloads card');
    await page.goto(`${I}/document`, { waitUntil: 'networkidle' });
    ok(await page.getByText('How readiness will be assessed. Not results.').isVisible(), 'the design document says it holds no results');
    docHeads = async () => (await page.locator('.doc-page section > h2').allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => /^\d+\. /.test(x));
    docToc = async () => (await page.locator('.doc-toc ol li').allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => /^\d+ /.test(x));
    heads = await docHeads();
    ok(await page.locator('.doc-cover').getByText(INITIATIVE_NAME).isVisible() && await page.locator('.doc-toc').getByRole('heading', { name: 'Contents' }).isVisible() && heads.length === 16 && heads.every((h, k) => h.startsWith(`${k + 1}. `)) && (await docToc()).join('|') === heads.map(h => h.replace('. ', ' ')).join('|'), 'the design document has a cover, a contents list and numbered sections that match it');
    await page.goto(`${DM}/document`, { waitUntil: 'networkidle' });
    heads = await docHeads();
    ok(heads.length === 17 && heads.every((h, k) => h.startsWith(`${k + 1}. `)) && heads[0] === '1. AI solution' && heads[16] === '17. Decision log' && await page.locator('.doc-cover').getByText(DEMO_NAME).isVisible(), 'the document of the demonstration has sections 1 to 17');

    await page.goto(`${BASE}/i/does-not-exist`, { waitUntil: 'networkidle' });
    ok(await page.getByText('This initiative could not be found').isVisible(), 'a missing initiative explains itself');
    await page.goto(`${BASE}/nowhere`, { waitUntil: 'networkidle' });
    ok(await page.getByText('This page does not exist').isVisible(), 'an unknown address explains itself');

    });
    await section("Framework version in Settings", async () => {
    // Settings: a framework change makes a new version; the initiative keeps its own and is flagged.
    await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
    fwPanel = page.locator('.settings > .settings-panel:not([hidden])');
    fwBar = fwPanel.locator('.save-bar');
    ok(await page.locator('.settings > .settings-panel:not([hidden])').count() === 1 && await fwBar.getByRole('heading', { name: 'No changes to save' }).isVisible(), 'Settings starts with nothing to save');
    await fwPanel.getByLabel('Description').first().fill(`What the AI solution is and is not (${Date.now()}).`);
    ok(await fwBar.getByRole('heading', { name: '1 change not saved yet' }).isVisible() && await fwBar.locator('.change-list li').count() === 1 && await fwBar.evaluate(e => getComputedStyle(e).position) === 'sticky', 'an edit is listed as an unsaved change, in a bar that stays at the bottom of the window');
    // Another tab keeps the draft; a link out of Settings asks first.
    await tabs.getByRole('link', { name: 'User types' }).click();
    await page.locator('#user-types').getByRole('heading', { name: 'No changes to save' }).waitFor();
    ok(/\/settings\/user-types$/.test(page.url()) && await tabs.getByRole('link', { name: /Capability framework/ }).locator('.tab-dot').count() === 1, 'another tab opens in place, and the tab with unsaved changes is marked');
    await tabs.getByRole('link', { name: /Capability framework/ }).click();
    ok(await fwBar.getByRole('heading', { name: '1 change not saved yet' }).isVisible(), 'coming back to the tab finds the draft as it was left');
    await menu.getByRole('link', { name: 'Dashboard' }).click();
    leave = page.getByRole('dialog', { name: 'Leave without saving?' });
    await leave.waitFor();
    ok(/\/settings\/framework$/.test(page.url()) && await leave.getByText('There are changes not saved yet in Capability framework.').isVisible(), 'a link out of Settings with unsaved changes asks before leaving');
    await leave.getByRole('button', { name: 'Stay and keep editing' }).click();
    await leave.waitFor({ state: 'hidden' });
    ok(/\/settings\/framework$/.test(page.url()) && await fwBar.getByRole('heading', { name: '1 change not saved yet' }).isVisible(), 'staying keeps the page and the draft');
    saveBtn = fwBar.getByRole('button', { name: 'Save as version 3' });
    ok(await saveBtn.isDisabled() && await fwBar.getByLabel('What changed, and why').isVisible(), 'a new framework version cannot be saved without a note');
    await fwBar.getByLabel('What changed, and why').fill('Browser test: reworded a description.');
    await saveBtn.click();
    await fwBar.locator('.save-said', { hasText: 'Saved as framework version 3.' }).waitFor();
    ok(await fwBar.getByRole('heading', { name: 'No changes to save' }).isVisible() && (await page.locator('.settings .page-head .tag').innerText()).trim() === 'Framework version 3', 'saving says which framework version was made, and empties the bar');
    ok(await fwPanel.getByText('Browser test: reworded a description.').first().isVisible(), 'the new version is in the history with its note');
    await fwPanel.getByLabel('Description').first().fill('A draft to throw away.');
    await fwBar.getByRole('button', { name: 'Discard changes' }).click();
    ok(await fwBar.getByRole('heading', { name: 'No changes to save' }).isVisible() && /^What the AI solution is and is not/.test(await fwPanel.getByLabel('Description').first().inputValue()), 'Discard changes puts the saved wording back');
    await menu.getByRole('link', { name: 'Dashboard' }).click();
    await page.getByRole('heading', { name: 'Dashboard', level: 1 }).waitFor();
    ok(await page.getByRole('dialog', { name: 'Leave without saving?' }).count() === 0 || !(await leave.isVisible()), 'with nothing unsaved a link leaves Settings at once');
    await page.goto(`${BASE}/i/e2e-two-role/summary`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Needs review: the capability framework changed').isVisible(), 'the initiative is flagged when the framework changes');
    await page.goto(`${BASE}/i/e2e-two-role/review`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: /Approve this design/ }).isDisabled(), 'and cannot be approved until someone decides');
    await page.getByRole('button', { name: /^Keep version \d+$/ }).click();
    await page.getByText('Needs review: the capability framework changed').waitFor({ state: 'detached' });
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
    ok(true, 'keeping the earlier version clears the flag');
    await page.goto(`${BASE}/help`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: 'The flow', exact: true }).isVisible() && await page.locator('.help-groups > li').count() === 6, 'Help explains the flow and its six groups');


    });
    await section("Rafeeq with AI off", async () => {
    // Rafeeq with no keys set: suggestions come from the rules, show where they came from, and
    // change nothing until accepted.
    await page.goto(`${BASE}/i/e2e-two-role`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Readiness evidence', level: 1 }).waitFor();
    ok(/\/steps\/13$/.test(page.url()), 'the address of an initiative opens its next open step');
    rq = page.locator('.rafeeq-panel');
    robot = page.locator('.rafeeq-btn');
    robotCount = async () => Number((await page.locator('.rafeeq-count').innerText()).trim());
    startCount = await robotCount();
    await robot.click();
    await rq.waitFor();
    ok(startCount >= 2 && (await rq.locator('p.rq-sum').innerText()).replace(/\s+/g, ' ').trim() === `${startCount} things to look at · ${INITIATIVE_NAME}`, 'the robot counts the things to look at, and the panel says the same for this initiative');
    ok(await rq.getByRole('heading', { name: 'On this page' }).isVisible() && await rq.getByRole('heading', { name: 'Elsewhere in this initiative' }).isVisible() && await rq.getByRole('heading', { name: 'What Rafeeq can do' }).isVisible(), 'the panel sorts what it sees into this page and the rest of the initiative, and lists what Rafeeq can do');
    ok(await rq.getByRole('region', { name: 'On this page' }).locator('.rq-here').getByText('You are here').first().isVisible(), 'a point about the page that is open says so, with no link to follow');
    await rq.getByRole('button', { name: 'AI drafting off', exact: true }).click();
    ok(await rq.locator('#rq-ai-note').isVisible() && (await rq.locator('#rq-ai-note').innerText()).length > 20, 'Rafeeq says AI drafting is off, and why behind the tag');
    ok(await rq.getByText(/Why I say this:/).first().isVisible() && await rq.getByText('It is the first step that still has something open.').isVisible(), 'Rafeeq gives the reason for each observation');
    ok(await rq.getByText(/1 activity is waiting for on-screen guidance that is not ready/).isVisible() && await rq.getByRole('link', { name: 'Open guidance readiness' }).isVisible() && !/\bgate|\bDAP\b|dependency/i.test(await rq.innerText()), 'Rafeeq names the guidance blocker in plain words');
    // A noted point lowers the count, and stays noted after a reload.
    notedPoint = rq.getByRole('button', { name: /^Noted: The current level is unknown/ });
    await notedPoint.click();
    await rq.getByRole('button', { name: 'Show noted (1)' }).waitFor();
    ok(await robotCount() === startCount - 1 && (await rq.locator('p.rq-sum').innerText()).startsWith(`${startCount - 1} thing`), 'a noted point lowers the count on the robot');
    await page.reload({ waitUntil: 'networkidle' });
    ok(await robotCount() === startCount - 1, 'and stays noted after a reload');
    await robot.click();
    await rq.getByRole('button', { name: 'Show noted (1)' }).click();
    await rq.getByRole('button', { name: /^Undo noted: The current level is unknown/ }).click();
    ok(await robotCount() === startCount && await rq.getByRole('button', { name: /^Show noted/ }).count() === 0, 'Undo puts a noted point back on the list');
    // Docked, the panel sits beside the page; floating, over it.
    await rq.getByRole('button', { name: 'Dock to the side' }).click();
    ok(await rq.getByRole('button', { name: 'Float' }).getAttribute('aria-pressed') === 'true' && await page.locator('.rafeeq-docked').count() > 0 && await noSideways(page), 'the panel can be docked to the side of the page');
    await rq.getByRole('button', { name: 'Float' }).click();
    ok(await rq.getByRole('button', { name: 'Dock to the side' }).isVisible() && await page.locator('.rafeeq-docked').count() === 0, 'and floated again');
    await rq.getByRole('link', { name: 'Open guidance readiness' }).click();
    await page.getByRole('heading', { name: 'Guidance readiness', level: 1 }).waitFor();
    await rq.waitFor({ state: 'detached' });
    ok(/\/dap$/.test(page.url()), 'a point leads to the page that settles it, and the floating panel gets out of the way');
    await robot.click();
    await rq.waitFor();
    await page.keyboard.press('Escape');
    await rq.waitFor({ state: 'detached' });
    ok(await robot.evaluate(e => e === document.activeElement), 'Escape closes Rafeeq and returns to the robot');
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
    await robot.click();
    ok(await rq.getByRole('heading', { name: 'Initiatives that need attention' }).isVisible() && await rq.getByText(INITIATIVE_NAME).first().isVisible(), 'outside an initiative Rafeeq lists the initiatives that need attention');
    await page.keyboard.press('Escape');
    await rq.waitFor({ state: 'detached' });
    await page.goto(`${BASE}/i/e2e-two-role/journeys`, { waitUntil: 'networkidle' });
    cardsBefore = await page.locator('.journey-card').count();
    // ?draft=1 opens the draft dialog, so the guided demo and Rafeeq's own list can link to it.
    await page.goto(`${BASE}/i/e2e-two-role/journeys?draft=1`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('button', { name: 'Draft the journey' }).isVisible(), 'a link can open the draft dialog on the Journeys page');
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
    ok(/\/foundations\/personas$/.test(page.url()) && await page.getByRole('heading', { name: 'Adoption personas', level: 1 }).isVisible() && await page.getByRole('navigation', { name: 'Guides' }).getByRole('link', { name: 'Adoption personas' }).getAttribute('aria-current') === 'page', 'the old personas address opens the Adoption personas guide');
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
    [rule] = await Promise.all([page.waitForEvent('download'), page.getByRole('region', { name: 'Downloads' }).getByRole('button', { name: 'Download: placement rule and pulse survey' }).click()]);
    ruleJson = JSON.parse(require('fs').readFileSync(await rule.path(), 'utf8'));
    ok(ruleJson.pulseSurvey.questions.length === 8 && ruleJson.statements.length === 6 && ruleJson.supportTracks.some(j => j.tracks.length === 1), 'the placement rule downloads with the survey, its cut-offs and the tracks');
    await page.goto(`${BASE}/i/e2e-two-role/document`, { waitUntil: 'networkidle' });
    ok(await page.getByRole('heading', { name: /Placement rule, support tracks and pulse survey/ }).isVisible(), 'the design document has the placement rule and the survey');

    await page.goto(`${BASE}/settings/personas`, { waitUntil: 'networkidle' });
    await page.getByLabel('Advocacy', { exact: true }).fill('1');
    ok(await page.locator('.adopt-set').getByText(/no set of answers gives: Practitioners/).isVisible(), 'settings warn when a persona cannot be reached');
    await page.getByLabel('Advocacy', { exact: true }).fill('4.2');
    adBar = page.locator('#adoption .save-bar');
    ok(await adBar.getByRole('button', { name: 'Save as version 2' }).isDisabled() && await adBar.getByLabel('What changed, and why').isVisible(), 'a new version of the personas cannot be saved without a note');
    await adBar.getByLabel('What changed, and why').fill('Browser test: advocacy cut-off raised to 4.2.');
    await adBar.getByRole('button', { name: 'Save as version 2' }).click();
    await adBar.locator('.save-said', { hasText: 'Saved as version 2.' }).waitFor();
    await page.goto(`${BASE}/personas#survey`, { waitUntil: 'networkidle' });
    ok(await page.getByText('Adoption pulse survey · version 2').isVisible() && await page.getByText('Open and using, advocacy 4.2 or more').isVisible(), 'a changed cut-off is saved as a new version and used by the survey');

    });
    await section("Importing from files", async () => {
    // ---- Importing from files ----
    D = `${BASE}/i/e2e-two-role/steps/`;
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
    // The framework record is only stored once a version has been saved; until then the studio uses the starting record.
    txr = ((await get('/api/settings')).items.find(r => r.id === 'taxonomy')?.data ?? load('../../shared/taxonomy.ts').startingRecord()).versions;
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

    // ---- Packages: one entry for each initiative, latest first, with what has happened to it since ----
    genCard = page.getByRole('region', { name: 'Generate a package' });
    generate = async who => {
      await page.goto(`${C}/handoff`, { waitUntil: 'networkidle' });
      await page.getByLabel('Recipient').fill(who);
      const [file] = await Promise.all([page.waitForEvent('download'), genCard.getByRole('button', { name: /^Generate/ }).click()]);
      await page.locator('.save-state', { hasText: 'Saved' }).waitFor();
      return file;
    };
    firstPkg = await generate('Delivery team (browser test)');
    ok(/-package-v\d+\.json$/.test(firstPkg.suggestedFilename()) && await genCard.getByRole('heading', { name: 'Packages generated (1)' }).isVisible() && await genCard.getByRole('button', { name: 'Generate a draft package' }).count() === 0, 'an approved design generates a package that is not a draft, and it downloads straight away');
    pkgTable = page.getByRole('region', { name: 'Design packages by initiative' });
    copyPkgs = pkgTable.locator('tbody').filter({ has: page.getByRole('link', { name: copyName, exact: true }) });
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    ok(await pkgTable.locator('tbody').count() === 2 && await copyPkgs.locator('tr').first().getByText('Current', { exact: true }).isVisible() && await copyPkgs.locator('tr').first().getByText('Approved design').isVisible() && await copyPkgs.locator('tr').first().getByText('Delivery team (browser test)').isVisible(), 'the Packages page lists the new package under its initiative, as current');
    ok(!(await page.getByRole('region', { name: /^Initiatives without a package/ }).innerText()).includes(copyName), 'and the initiative leaves the list of those without a package');
    // The design changes after the package was generated: the package is out of date.
    rec = (await get('/api/initiatives')).items.find(r => r.id === copyId);
    rec.data.tasks[0].expectedOutcome += ' (after the package)';
    ok((await page.request.put(`${BASE}/api/initiatives/${copyId}`, { headers: WRITE, data: { data: rec.data, baseVersion: rec.version } })).ok(), 'the design changes after its package was generated');
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    ok(await copyPkgs.locator('tr').first().getByText('Out of date', { exact: true }).isVisible() && await copyPkgs.locator('tr').first().getByText('Current', { exact: true }).count() === 0, 'the Packages page marks a package as out of date once its design has changed');
    await generate('Delivery team (browser test), second issue');
    await page.goto(`${BASE}/packages`, { waitUntil: 'networkidle' });
    older = copyPkgs.locator('tr.pkg-older');
    ok(await copyPkgs.locator('> tr:not(.pkg-older)').count() === 1 && await copyPkgs.locator('tr').first().getByText('Current', { exact: true }).isVisible() && await copyPkgs.locator('tr').first().getByText('second issue').isVisible() && await older.locator('summary').first().getByText('1 older version').isVisible() && !(await older.getByText('Replaced', { exact: true }).isVisible()), 'a newer package takes its place as the latest, with the older one folded away');
    await older.locator('summary').first().click();
    ok(await older.getByText('Replaced', { exact: true }).isVisible() && await older.getByText(/for Delivery team \(browser test\)$/).isVisible(), 'the older version opens from the fold, marked as replaced');
    [again] = await Promise.all([page.waitForEvent('download'), copyPkgs.locator('tr').first().getByRole('button', { name: /^Download the package as JSON/ }).click()]);
    againJson = JSON.parse(require('fs').readFileSync(await again.path(), 'utf8'));
    ok(/-package-v\d+\.json$/.test(again.suggestedFilename()) && JSON.stringify(againJson).includes('(after the package)'), 'a package row downloads the package as JSON, with the design as it is now');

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

    // The leadership summary was confirmed before the design changed above, so it is now out of date.
    await page.goto(`${G}/summary`, { waitUntil: 'networkidle' });
    brief = page.locator('.brief');
    ok(await brief.locator('.brief-tags').getByText('Out of date').isVisible() && await brief.getByText('The design has changed since this summary was confirmed').isVisible(), 'a confirmed summary is marked out of date once the design has changed');
    await brief.getByRole('button', { name: 'Confirm it still holds' }).click();
    ok(await brief.locator('.brief-tags').getByText('Out of date').count() === 0 && await brief.getByText('Confirmed by a person').isVisible() && await brief.getByRole('button', { name: 'Confirm it still holds' }).count() === 0, 'a person can confirm that it still holds');
    await page.locator('.save-state', { hasText: 'Saved' }).waitFor();

    });
    await section("Phone widths", async () => {
    phone = await browser.newPage({ viewport: { width: 390, height: 800 } });
    designPages = ['/summary', '/steps/1', '/steps/2', '/steps/3', '/steps/4', '/steps/5', '/steps/6', '/steps/7', '/steps/8', '/steps/13', '/journeys', '/journeys/j-officer', '/journeys/j-officer/preview', '/journeys/j-officer/manifest', '/dap', '/review', '/handoff', '/authoring', '/document'];
    for (const p of ['/home', '/dashboard', '/dashboard?view=capability', '/dashboard?show=blockers', '/solutions', '/initiatives/new', '/packages', '/demo',
      '/foundations', '/foundations/framework', '/foundations/user-types', '/foundations/personas', '/foundations/standards', '/foundations/studio',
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
