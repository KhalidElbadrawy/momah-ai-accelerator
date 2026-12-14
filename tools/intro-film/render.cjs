const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file://' + __dirname + '/film.html' + (process.env.CUT ? '?cut=' + process.env.CUT : '')); const end = await p.evaluate(() => window.ready);
  const fps = 30, n = Math.round(end * fps);
  for (let i = 0; i < n; i++) { await p.evaluate(t => window.renderOut(t), i / fps); await p.screenshot({ path: `${__dirname}/${process.env.OUTDIR || 'frames'}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
  console.log('frames', n); await b.close(); })();
