const puppeteer = require('puppeteer-core');
const C = require('../js/cube-core.js'), SVG = require('../js/cube-svg.js');
(async () => {
  const items = JSON.parse(process.argv[2]); // [[label, svg]]
  const html = '<body style="background:#fff;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:20px">' + items.map(([l, a, setup, show, view]) => {
    let st = a.startsWith('case:') ? C.caseState(a.slice(5), setup) : C.apply(C.apply(C.solvedState(), setup), a);
    const svg = view === 'top' ? SVG.topdown(C.colors(st, show), { size: 220 }) : SVG.iso(C.colors(st, show), { size: 220, under: view === 'under' });
    return '<div>' + svg + '<div>' + l + '</div></div>';
  }).join('') + '</body>';
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 1000, height: 600 });
  await p.setContent(html); await p.screenshot({ path: process.argv[3] || '/tmp/dbg.png', fullPage: true }); await b.close();
})();
