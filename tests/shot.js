// quick screenshot helper: node tests/shot.js <page> <out.png> [mobile]
const puppeteer = require('puppeteer-core');
(async () => {
  const [page, out, mode] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  if (mode === 'mobile') await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  else await p.setViewport({ width: 1280, height: 900 });
  await p.goto('http://127.0.0.1:8765/' + page, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 600));
  await p.screenshot({ path: out, fullPage: process.argv[5] === 'full' });
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();
