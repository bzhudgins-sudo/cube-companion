// node tests/elshot.js <page> <selector> <out.png> [index]
const puppeteer = require('puppeteer-core');
(async () => {
  const [page, sel, out, idx] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1100, height: 900, deviceScaleFactor: 2.5 });
  await p.goto('http://127.0.0.1:8765/' + page, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 400));
  const els = await p.$$(sel);
  const el = els[Number(idx || 0)];
  await el.screenshot({ path: out });
  await b.close();
})();
