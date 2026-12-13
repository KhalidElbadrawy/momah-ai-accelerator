const { chromium } = require('playwright');
const B = 'http://localhost:3900', I = '/i/demo-permit-licensing', d = process.argv[2];
const HIDE = '.alert.warn[role="status"] { display: none !important; }';
(async () => { const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1300, height: 812 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' });
  const p = await c.newPage();
  for (const [n, u, y] of [['a1', I + '/steps/2', 150], ['a2', I + '/steps/4', 330], ['b1', I + '/journeys/j-officer', 215], ['b2', I + '/journeys/j-officer/preview', 0], ['c0', I + '/summary', 0]]) {
    await p.goto(B + u, { waitUntil: 'networkidle' }); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(700);
    await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(400);
    await p.screenshot({ path: `${d}/shots/${n}.png` });
  }
  await b.close(); })();
