// Stills for the capability chapter: the Guides page, the target levels, the gap heat-map, the role profile.
const { chromium } = require('playwright');
const B = 'http://localhost:3900', I = '/i/demo-permit-licensing', d = process.argv[2] || '.';
const HIDE = '.alert.warn[role="status"] { display: none !important; }';
(async () => { const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1300, height: 812 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' });
  const p = await c.newPage();
  const top = sel => p.evaluate(s => { const h = document.querySelector(s); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 120); }, sel);
  await p.goto(B + '/foundations', { waitUntil: 'networkidle' }); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(900);
  await top('h1'); await p.waitForTimeout(400); await p.screenshot({ path: `${d}/shots/k1.png` });
  await p.goto(B + I + '/steps/5', { waitUntil: 'networkidle' }); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(900);
  await top('h1'); await p.waitForTimeout(400); await p.screenshot({ path: `${d}/shots/k2.png` });
  await p.getByText('Gap heat-map', { exact: true }).click(); await p.waitForTimeout(700);
  await top('h1'); await p.waitForTimeout(400); await p.screenshot({ path: `${d}/shots/k3.png` });
  await top('#prof-h'); await p.waitForTimeout(500); await p.screenshot({ path: `${d}/shots/k4.png` });
  await b.close(); })();
