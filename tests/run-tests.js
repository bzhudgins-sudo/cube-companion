/* Cube Companion test suite.
   Usage: NODE_PATH=/workspace/testdeps/node_modules node tests/run-tests.js
   Starts its own static server on a free port, runs unit tests in Node and browser tests in headless Chrome,
   and saves screenshots to screenshots/. */
const path = require('path'), fs = require('fs'), http = require('http');
const ROOT = path.join(__dirname, '..');
const C = require('../js/cube-core.js'), A = require('../js/algdata.js'), SVG = require('../js/cube-svg.js');
const Cube = require('../vendor/cubejs/cube.js'); require('../vendor/cubejs/solve.js');
const puppeteer = require('puppeteer-core');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const SHOTS = path.join(ROOT, 'screenshots');
const PAGES = ['index', 'speedcubing', 'algorithms', 'notation', 'timer', 'solver', 'faq', 'about'];
let pass = 0, fail = 0; const failures = [];
function ok(cond, name, extra) { if (cond) { pass++; console.log('  ✓ ' + name); } else { fail++; failures.push(name); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function serve() {
  const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

function unitTests() {
  console.log('\nUnit tests (Node)');
  const S = C.solvedState();
  let same = true;
  for (let i = 0; i < 300; i++) { const sc = C.randomMoveScramble(25); const c = new Cube(); c.move(sc); if (c.asString() !== C.apply(S, sc).join('')) { same = false; break; } }
  ok(same, 'sticker model matches cube.js on 300 random scrambles');
  ok(C.isSolved(C.apply(S, "R U R' U' ".repeat(6))), "(R U R' U') x6 returns to solved");
  ok(C.apply(S, 'x').join('') === C.apply(S, "R M' L'").join('') && C.apply(S, 'y').join('') === C.apply(S, "U E' D'").join('') && C.apply(S, 'z').join('') === C.apply(S, "F S B'").join(''), 'rotations equal their slice decompositions');
  ok(C.apply(S, 'r').join('') === C.apply(S, "R M'").join('') && C.apply(S, 'Rw').join('') === C.apply(S, 'r').join(''), 'wide moves (r and Rw) work');
  // every algorithm in the tables
  const f2lOK = (s) => { const col = C.colors(s, 'f2l'); for (let f = 0; f < 6; f++) { const c = s[f * 9 + 4]; for (let i = 0; i < 9; i++) { const k = f * 9 + i; if (col[k] !== 'X' && s[k] !== c) return false; } } return true; };
  const llOriented = (s) => { for (let i = 0; i < 9; i++) if (s[i] !== s[4]) return false; return true; };
  let n = 0, bad = [];
  A.F2L_GROUPS.forEach(g => g[2].forEach(a => { n++; const cs = C.caseState(a, 'x2'); const keep = C.colors(cs, 'wcross'); if (!f2lOK(C.apply(cs, a))) bad.push('F2L ' + a); }));
  ok(n === 41, 'F2L table has 41 cases', n);
  Object.keys(A.OLL).forEach(k => { const cs = C.caseState(A.OLL[k], 'x2'); if (!f2lOK(cs) || llOriented(cs) || !llOriented(C.apply(cs, A.OLL[k]))) bad.push('OLL ' + k); });
  ok(Object.keys(A.OLL).length === 57, 'OLL table has 57 cases');
  let pn = 0; A.PLL_GROUPS.forEach(g => g[2].forEach(([nm, a]) => { pn++; const cs = C.caseState(a, 'x2'); if (!f2lOK(cs) || !llOriented(cs) || C.isSolved(cs) || !C.isSolved(C.apply(cs, a))) bad.push('PLL ' + nm); }));
  ok(pn === 21, 'PLL table has 21 cases');
  let centreBad = []; const S0x = C.apply(S, 'x2');
  const allAlgs = [].concat(...A.F2L_GROUPS.map(g => g[2]), Object.values(A.OLL), ...A.PLL_GROUPS.map(g => g[2].map(p => p[1])));
  allAlgs.forEach(a => { const cs = C.caseState(a, 'x2'); if (![4, 13, 22, 31, 40, 49].every(i => cs[i] === S0x[i]) || !C.isSolved(C.apply(cs, a))) centreBad.push(a); });
  ok(centreBad.length === 0, 'every case diagram is drawn in the standard orientation and the algorithm (done literally) solves it', centreBad.join(' | '));
  ok(bad.length === 0, 'all 119 algorithms verified by simulation (F2L keeps cross & slots, OLL orients without breaking F2L, PLL solves)', bad.join(', '));
  const allOll = new Set(); A.OLL_SHAPES.forEach(s => s[2].forEach(x => allOll.add(x))); const allTrig = new Set(); A.OLL_TRIGGERS.forEach(s => s[2].forEach(x => allTrig.add(x)));
  ok(allOll.size === 57 && allTrig.size === 57, 'OLL shape and trigger groupings each cover all 57 cases');
  // validator
  ok(C.validate(S.join('')) === null, 'validator accepts a solved cube');
  let vOK = true; for (let i = 0; i < 50; i++) { if (C.validate(Cube.random().asString()) !== null) vOK = false; } ok(vOK, 'validator accepts 50 random legal states');
  const tw = S.slice(); [tw[8], tw[9], tw[20]] = [tw[20], tw[8], tw[9]]; ok(/twisted/.test(C.validate(tw.join('')) || ''), 'validator rejects a twisted corner');
  const fl = S.slice(); [fl[7], fl[19]] = [fl[19], fl[7]]; ok(/flipped/.test(C.validate(fl.join('')) || ''), 'validator rejects a flipped edge');
  const sw = S.slice(); [sw[1], sw[7]] = [sw[7], sw[1]]; [sw[46], sw[19]] = [sw[19], sw[46]]; ok(/swapped/.test(C.validate(sw.join('')) || ''), 'validator rejects two swapped edges');
  const cnt = S.slice(); cnt[0] = 'R'; ok(/9 times/.test(C.validate(cnt.join('')) || ''), 'validator rejects wrong colour counts');
  // solver (Node)
  Cube.initSolver();
  let solved = 0; for (let i = 0; i < 10; i++) { const sc = Cube.scramble(); const st = C.apply(S, sc); const sol = Cube.fromString(st.join('')).solve(); if (C.isSolved(C.apply(st, sol)) && C.parse(sol).length <= 22) solved++; }
  ok(solved === 10, 'Kociemba solver solves 10 random-state scrambles in ≤22 moves (checked by simulation)');
  ok(SVG.pllArrows(C.caseState(A.PLL_GROUPS[0][2][0][1], 'x2'), 'x2').length === 2, 'H-perm diagram has 2 double-headed arrows');
}

async function browserTests(base) {
  const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'], protocolTimeout: 120000 });
  const errors = {};
  async function open(pg, opts = {}) {
    let p;
    for (let tries = 0; ; tries++) { try { p = await browser.newPage(); break; } catch (e) { if (tries > 4) throw e; await sleep(300); } }
    if (opts.mobile) await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    else await p.setViewport({ width: 1280, height: 900 });
    errors[pg] = errors[pg] || [];
    p.on('pageerror', e => errors[pg].push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors[pg].push(m.text()); });
    await p.goto(base + pg, { waitUntil: 'networkidle0' });
    return p;
  }

  console.log('\nEvery page loads');
  for (const name of PAGES) {
    const p = await open(name + '.html');
    const info = await p.evaluate(() => ({ h1: document.querySelector('h1') && document.querySelector('h1').textContent, nav: document.querySelectorAll('.top-links a').length, ads: document.querySelectorAll('script[src*="googlesyndication"], iframe, ins.adsbygoogle').length, ext: [...document.querySelectorAll('script[src]')].filter(s => !s.src.startsWith(location.origin)).length }));
    ok(info.h1 && info.nav === 8 && info.ads === 0 && info.ext === 0, `${name}.html loads ("${info.h1}"), 8 nav links, no ads, no external scripts`);
    await p.close();
  }

  console.log('\nGuides & diagrams');
  {
    const p = await open('index.html');
    const r = await p.evaluate(() => {
      const C = window.CubeCore, out = { algs: 0, pics: 0, bad: [] };
      document.querySelectorAll('.alg[data-alg]').forEach(a => { out.algs++; if (!a.querySelector('svg')) out.bad.push('no svg ' + a.dataset.alg); });
      document.querySelectorAll('.pic').forEach(p => { out.pics++; if (!p.querySelector('svg')) out.bad.push('no pic svg'); });
      return out;
    });
    ok(r.algs >= 18 && r.pics >= 14 && r.bad.length === 0, `beginner guide renders ${r.algs} algorithm diagrams and ${r.pics} pictures`, r.bad.join(','));
    ok(await p.evaluate(() => document.querySelectorAll('.section-bar a').length) >= 8, 'section bar lists every step');
    await p.close();
  }
  // data-target checks on all guide pages: the shown algorithm solves its target pieces and keeps everything else shown
  for (const name of ['index', 'speedcubing']) {
    const p = await open(name + '.html');
    const r = await p.evaluate(() => {
      const C = window.CubeCore, bad = [], S0 = (setup) => C.apply(C.solvedState(), setup || '');
      let n = 0;
      document.querySelectorAll('.alg[data-target]').forEach(a => {
        n++;
        const setup = a.dataset.setup || '', ref = S0(setup), start = a._start;
        const end = C.apply(start, a.dataset.alg);
        // compare ignoring whole-cube orientation: re-orient end so centres match ref
        const rots = ['', 'y', 'y2', "y'", 'x', 'x2', "x'", 'z', "z'", 'x y', 'x y2', "x y'", "x' y", "x' y2", "x' y'", 'z y', "z y'", 'z y2', "z' y", "z' y'", "z' y2", 'x2 y', "x2 y'", 'x2 y2'];
        let e2 = end; for (const r of rots) { const t = C.apply(end, r); if ([4, 13, 22, 31, 40, 49].every(i => t[i] === ref[i])) { e2 = t; break; } }
        const targets = a.dataset.target.split(' ');
        const solvedPieces = (st, pieces) => { const want = new Set(pieces.map(p => p.split('').sort().join(''))); for (let i = 0; i < 54; i++) { const pc = C.pieceColors(ref, i); if (want.has(pc) && st[i] !== ref[i]) return false; } return true; };
        const shown = new Set(); ref.forEach((_, i) => { const m = C.colors(ref, a.dataset.show)[i]; if (m !== 'X') shown.add(C.pieceColors(ref, i)); });
        const keep = [...shown].filter(p => p.length > 1 && !targets.map(t => t.split('').sort().join('')).includes(p));
        if (!solvedPieces(e2, targets)) bad.push('target not solved: ' + a.dataset.alg);
        if (!solvedPieces(start, keep)) bad.push('case breaks shown pieces: ' + a.dataset.alg);
        if (!solvedPieces(e2, keep)) bad.push('alg breaks shown pieces: ' + a.dataset.alg);
        if (solvedPieces(start, targets)) bad.push('case already solved: ' + a.dataset.alg);
      });
      return { n, bad };
    });
    ok(r.n > 0 && r.bad.length === 0, `${name}: ${r.n} guide algorithms solve their target pieces without breaking the rest (simulated)`, r.bad.join('; '));
    await p.close();
  }
  {
    const p = await open('index.html');
    const span = await p.$('.alg .mv[data-i="0"]');
    await span.hover(); await sleep(150);
    ok(await p.evaluate(() => document.querySelector('.move-popup').classList.contains('show') && !!document.querySelector('.move-popup svg')), 'hovering a move shows the cube-state popup');
    await p.click('.alg .diagram'); await sleep(400);
    ok(await p.evaluate(() => document.querySelector('.modal.open .c3d-cube') !== null), 'tapping a diagram opens the 3D player');
    await sleep(2500);
    ok(await p.evaluate(() => document.querySelectorAll('.modal .pm.done').length > 0), '3D player animates through the moves');
    await p.keyboard.press('Escape');
    // example solve player
    const r = await p.evaluate(() => { const n = document.querySelector('[data-player]'); const pl = n._player; pl.jump(pl.moves.length); return { solved: window.CubeCore.isSolved(pl.cube.state), startSolved: window.CubeCore.isSolved(pl.start), moves: pl.moves.length }; });
    ok(r.solved && !r.startSolved && r.moves > 20, `example-solve player ends solved (${r.moves} moves)`);
    await p.click('[data-player] .player-controls [data-a="start"]');
    await p.click('[data-player] .player-controls [data-a="fwd"]'); await sleep(600);
    ok(await p.evaluate(() => document.querySelector('[data-player]')._player.pos === 1), 'player step-forward button advances one move');
    await p.close();
  }

  console.log('\nAlgorithms page');
  {
    const p = await open('algorithms.html');
    const counts = await p.evaluate(() => ({ f2l: document.querySelectorAll('#f2l-list .alg').length, oll: document.querySelectorAll('#oll-list .alg').length, pll: document.querySelectorAll('#pll-list .alg').length, trig: document.querySelectorAll('#oll-list .grp.trig').length }));
    ok(counts.f2l === 41 && counts.oll === 57 && counts.pll === 21, `shows 41 F2L, 57 OLL, 21 PLL (${counts.f2l}/${counts.oll}/${counts.pll})`);
    ok(counts.trig > 30, 'trigger groups are colour-highlighted');
    await p.click('[data-sort="trigger"]'); await sleep(200);
    const trig = await p.evaluate(() => ({ n: document.querySelectorAll('#oll-list .alg').length, first: document.querySelector('#oll-list .alg').dataset.label, heads: document.querySelectorAll('#oll-list h3').length }));
    ok(trig.n === 57 && trig.first === 'OLL 45' && trig.heads === 4, 'OLL sort by trigger (4 groups, starts with OLL 45)');
    await p.click('[data-sort="number"]'); await sleep(200);
    const num = await p.evaluate(() => [...document.querySelectorAll('#oll-list .alg')].map(a => Number(a.dataset.label.split(' ')[1])));
    ok(num.length === 57 && num.every((v, i) => v === i + 1), 'OLL sort by number (1 to 57)');
    await p.click('[data-sort="shape"]'); await sleep(200);
    ok(await p.evaluate(() => document.querySelectorAll('#oll-list h3').length) === 13, 'OLL sort by shape (13 shape groups)');
    await p.click('#pll-list .alg .learned'); await sleep(100);
    await p.reload({ waitUntil: 'networkidle0' });
    ok(await p.evaluate(() => document.querySelector('#pll-list .alg').classList.contains('is-learned') && /1 of 21/.test(document.querySelector('[data-progress="pll"]').textContent)), '"Learned" checkmark is saved and survives reload');
    await p.close();
  }

  console.log('\nNotation page');
  {
    const p = await open('notation.html');
    const res = {};
    for (const mv of ['R', "U'", 'F2']) {
      await p.evaluate(() => { const b = document.querySelectorAll('.notation-box')[0]; b.querySelector('.reset').click(); });
      await sleep(80);
      await p.evaluate((mv) => { [...document.querySelectorAll('.notation-box')[0].querySelectorAll('.move')].find(b => b.textContent === mv).click(); }, mv);
      await sleep(700);
      res[mv] = await p.evaluate((mv) => { const C = window.CubeCore; return document.querySelectorAll('.notation-box')[0]._cube.state.join('') === C.apply(C.solvedState(), mv).join(''); }, mv);
    }
    ok(res.R && res["U'"] && res.F2, 'move buttons turn the 3D cube correctly (R, U\', F2)');
    const btns = await p.evaluate(() => [...document.querySelectorAll('.notation-box')].map(b => b.querySelectorAll('.move').length));
    ok(btns.join() === '18,18,18', 'face, rotation/slice, and wide move pads each have 18 buttons');
    await p.close();
  }

  console.log('\nTimer');
  {
    const p = await open('timer.html');
    await p.evaluate(() => { localStorage.removeItem('cc-timer'); }); await p.reload({ waitUntil: 'networkidle0' });
    await p.select('#inspection', '0');
    const solve = async (ms) => { await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(ms); await p.keyboard.down('Space'); await sleep(50); await p.keyboard.up('Space'); await sleep(350); };
    await solve(1200);
    const first = await p.evaluate(() => JSON.parse(localStorage.getItem('cc-timer')).sessions[0].times);
    ok(first.length === 1 && first[0].ms > 1100 && first[0].ms < 1700, `space starts/stops the timer (recorded ${first[0] && first[0].ms} ms for a ~1.2 s solve)`);
    ok(first[0].scr && C.parse(first[0].scr).length >= 15, 'solve is saved with its scramble');
    for (let i = 0; i < 4; i++) await solve(300 + i * 100);
    const st = await p.evaluate(() => [...document.querySelectorAll('#stats td')].reduce((o, td) => (o[td.dataset.stat] = td.textContent, o), {}));
    ok(st['Current ao5'] && st['Current ao5'] !== '–' && st['Best'] !== '–' && st['Solves'] === '5 / 5', `stats update after 5 solves (ao5 ${st['Current ao5']}, best ${st['Best']}, mean ${st['Mean']})`);
    // penalties
    await p.click('#times li .pen[data-pen="dnf"]'); await sleep(100);
    const afterDnf = await p.evaluate(() => document.querySelector('#times li .t').textContent);
    ok(afterDnf === 'DNF', 'DNF penalty can be applied to a time');
    await p.click('#times li .pen[data-pen="+2"]'); await sleep(100);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('cc-timer')).sessions[0].times[4].pen === '+2'), '+2 penalty can be applied');
    await p.reload({ waitUntil: 'networkidle0' });
    ok(await p.evaluate(() => document.querySelectorAll('#times li').length) === 5, 'times persist in localStorage after reload');
    p.on('dialog', d => d.accept());
    await p.click('#times li .del'); await sleep(150);
    ok(await p.evaluate(() => document.querySelectorAll('#times li').length) === 4, 'a time can be deleted');
    // inspection
    await p.select('#inspection', '3');
    await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(300);
    const insp = await p.evaluate(() => ({ s: window.CCTimer.getState(), v: document.getElementById('time-value').textContent }));
    ok(insp.s === 'inspecting' && ['3', '2'].includes(insp.v), `inspection countdown runs (showing ${insp.v})`);
    await sleep(3400);
    await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(300); await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(300);
    ok(await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('cc-timer')).sessions[0].times; return t[t.length - 1].pen === '+2'; }), 'going over inspection gives an automatic +2');
    // stats math
    const m = await p.evaluate(() => { const T = window.CCTimer; const mk = (a) => a.map(x => x === 'D' ? { ms: 0, pen: 'dnf' } : { ms: x }); return { a: T.stats(mk([10000, 12000, 11000, 9000, 15000])).ao5, b: T.stats(mk([10000, 'D', 11000, 9000, 15000])).ao5, c: String(T.stats(mk([10000, 'D', 'D', 9000, 15000])).ao5), t: T.stats(mk([10000, 12000, 11000])).trimmed, a12: T.stats(mk([1,2,3,4,5,6,7,8,9,10,11,12].map(x => x * 1000))).ao12 }; });
    ok(Math.round(m.a) === 11000 && Math.round(m.b) === 12000 && m.c === 'Infinity' && Math.round(m.t) === 11000 && Math.round(m.a12) === 6500, 'ao5 math: drops best/worst, one DNF counts as worst, two DNFs = DNF; trimmed average correct');
    // random-state scramble from the worker
    let kind = ''; for (let i = 0; i < 40 && kind !== 'random-state'; i++) { await sleep(500); await p.click('#new-scramble'); kind = await p.evaluate(() => document.querySelector('.scr-kind').textContent); }
    const scr = await p.evaluate(() => document.getElementById('scramble').textContent);
    ok(kind === 'random-state' && C.parse(scr).length >= 15, `random-state scrambles arrive from the solver worker (${C.parse(scr).length} moves)`);
    ok(await p.evaluate(() => !!document.querySelector('#scramble-preview svg')), 'scramble preview net is drawn');
    // touch start/stop on mobile
    const pm = await open('timer.html', { mobile: true });
    await pm.select('#inspection', '0');
    const btn = await pm.$('#time'); const bb = await btn.boundingBox();
    await pm.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(700);
    const running = await pm.evaluate(() => window.CCTimer.getState());
    await pm.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(300);
    ok(running === 'running' && (await pm.evaluate(() => window.CCTimer.getState())) !== 'running', 'tapping the timer starts and stops it on a touch screen');
    await pm.close(); await p.close();
  }

  console.log('\nSolver');
  {
    const p = await open('solver.html');
    p.on('dialog', d => d.accept());
    // type a scramble
    const scramble = "R U2 F' L D2 B R' U F2 D' L2 B' U R2 F D";
    await p.type('#moves-in', scramble); await p.click('#moves-form button');
    await p.click('#solve');
    await p.waitForFunction(() => window.CC.lastSolution || document.querySelector('.solver-msg.err'), { timeout: 30000 });
    const r = await p.evaluate(() => window.CC.lastSolution);
    const st = C.apply(C.solvedState(), scramble);
    ok(r && r.start === st.join(''), 'typed scramble sets up the matching cube state');
    ok(r && C.isSolved(C.apply(st, r.solution)) && C.parse(r.solution).length <= 22, `solver returns a valid solution (${r && C.parse(r.solution).length} moves) that solves the cube when simulated`);
    await p.evaluate(() => { const pl = document.querySelector('#solution-player .player'); });
    const playerEnd = await p.evaluate(() => { const box = document.getElementById('solution-player'); return true; });
    // random states via the button, 3 times
    let good = 0;
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => { window.CC.lastSolution = null; });
      await p.click('#random'); await sleep(300); await p.click('#solve');
      await p.waitForFunction(() => window.CC.lastSolution, { timeout: 30000 });
      const s = await p.evaluate(() => window.CC.lastSolution);
      if (C.isSolved(C.apply(s.start.split(''), s.solution))) good++;
    }
    ok(good === 3, 'solver solves 3 random-state scrambles (each verified by simulation)');
    // colour painting: paint a sticker wrong -> validation error
    await p.click('#reset');
    await p.click('.palette button[data-f="R"]');
    const stk = await p.$('#net-input .stk[data-i="0"]'); await stk.click();
    await p.click('#solve'); await sleep(100);
    const msg = await p.evaluate(() => document.getElementById('solver-msg').textContent);
    ok(/9 times/.test(msg), `colour input validates impossible states ("${msg}")`);
    // paint a twisted corner by hand: U8=F(green), F20... -> use cycle via painting
    await p.click('#reset');
    for (const [i, f] of [[8, 'R'], [9, 'F'], [20, 'U']]) { await p.click(`.palette button[data-f="${f}"]`); await (await p.$(`#net-input .stk[data-i="${i}"]`)).click(); }
    await p.click('#solve'); await sleep(100);
    ok(/twisted/.test(await p.evaluate(() => document.getElementById('solver-msg').textContent)), 'painting a twisted corner gives a clear "twisted" message');
    await p.close();
  }

  console.log('\nMobile layout');
  for (const name of PAGES) {
    const p = await open(name + '.html', { mobile: true });
    const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
    ok(r.sw <= r.w + 1, `${name}.html has no horizontal scrolling at 390px (${r.sw}px)`);
    if (name === 'index') {
      await p.tap('.menu-btn'); await sleep(350);
      ok(await p.evaluate(() => document.body.classList.contains('menu-open') && getComputedStyle(document.querySelector('.drawer')).transform === 'none'), 'mobile menu opens');
    }
    await p.close();
  }

  console.log('\nTheme');
  {
    const p = await open('faq.html');
    await p.click('.theme-btn'); await sleep(100);
    const t1 = await p.evaluate(() => document.documentElement.dataset.theme);
    await p.reload({ waitUntil: 'networkidle0' });
    ok(t1 && (await p.evaluate(() => document.documentElement.dataset.theme)) === t1, `theme toggle switches and is remembered (${t1})`);
    await p.evaluate(() => localStorage.removeItem('cc-theme'));
    await p.close();
  }

  console.log('\nOffline (service worker)');
  {
    const ctx = await browser.createBrowserContext();
    const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 900 });
    const offErr = []; p.on('pageerror', e => offErr.push(e.message));
    await p.goto(base + 'index.html', { waitUntil: 'networkidle0' });
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.reload({ waitUntil: 'networkidle0' });
    const controlled = await p.evaluate(() => !!navigator.serviceWorker.controller);
    ok(controlled, 'service worker installs and controls the page');
    await p.setOfflineMode(true);
    let okPages = 0;
    for (const name of PAGES) {
      try { await p.goto(base + name + '.html', { waitUntil: 'load', timeout: 10000 }); const h = await p.evaluate(() => document.querySelector('h1') && document.querySelector('h1').textContent); if (h) okPages++; } catch (e) { }
    }
    ok(okPages === PAGES.length, `all ${PAGES.length} pages load with the network turned off (${okPages}/${PAGES.length})`);
    await p.goto(base + 'algorithms.html', { waitUntil: 'load' }); await sleep(300);
    ok(await p.evaluate(() => document.querySelectorAll('#oll-list .alg svg').length) === 57, 'algorithm diagrams render offline');
    await p.goto(base + 'solver.html', { waitUntil: 'load' });
    await p.click('#random'); await sleep(200); await p.click('#solve');
    let offSolved = false;
    try { await p.waitForFunction(() => window.CC.lastSolution, { timeout: 30000 }); const s = await p.evaluate(() => window.CC.lastSolution); offSolved = C.isSolved(C.apply(s.start.split(''), s.solution)); } catch (e) { }
    ok(offSolved, 'solver works offline');
    await p.goto(base + 'timer.html', { waitUntil: 'load' }); await p.select('#inspection', '0');
    await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(400); await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(200);
    ok(await p.evaluate(() => document.querySelectorAll('#times li').length) >= 1, 'timer works offline');
    ok(offErr.length === 0, 'no script errors while offline', offErr.join(' | '));
    await ctx.close();
  }

  console.log('\nConsole errors');
  const allErr = Object.entries(errors).filter(([k, v]) => v.length).map(([k, v]) => k + ': ' + v.join(' | '));
  ok(allErr.length === 0, 'no JavaScript errors on any page', allErr.join(' ;; '));

  console.log('\nScreenshots');
  fs.mkdirSync(SHOTS, { recursive: true });
  const shots = [
    ['index.html', 'desktop-beginner-guide.png', {}, null],
    ['speedcubing.html', 'desktop-speedcubing.png', {}, null],
    ['algorithms.html', 'desktop-algorithms-oll.png', {}, '#oll'],
    ['algorithms.html', 'desktop-algorithms-pll.png', {}, '#pll'],
    ['notation.html', 'desktop-notation.png', {}, '#faces'],
    ['timer.html', 'desktop-timer.png', {}, 'timer'],
    ['solver.html', 'desktop-solver.png', {}, 'solve'],
    ['faq.html', 'desktop-faq.png', {}, null],
    ['index.html', 'mobile-beginner-guide.png', { mobile: true }, null],
    ['index.html', 'mobile-menu.png', { mobile: true }, 'menu'],
    ['index.html', 'mobile-step3-popup.png', { mobile: true }, 'popup'],
    ['index.html', 'mobile-3d-player.png', { mobile: true }, 'player'],
    ['algorithms.html', 'mobile-algorithms.png', { mobile: true }, '#oll'],
    ['timer.html', 'mobile-timer.png', { mobile: true }, 'timer'],
    ['solver.html', 'mobile-solver.png', { mobile: true }, 'solve'],
    ['notation.html', 'mobile-notation.png', { mobile: true }, '#faces'],
    ['index.html', 'mobile-dark-mode.png', { mobile: true }, 'dark'],
  ];
  for (const [pg, file, opts, action] of shots) {
    const p = await open(pg, opts);
    if (action && action.startsWith('#')) { await p.evaluate((s) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 110); }, action); await sleep(300); }
    if (action === 'timer') { await p.evaluate(() => { const d = { sessions: [{ id: 's1', name: 'Session 1', times: [14320, 12880, 15410, 11960, 13270, 16020, 12450, 13900].map((ms, i) => ({ ms, pen: i === 5 ? '+2' : null, scr: "R U R' U'", at: Date.now() })) }], current: 's1', settings: { inspection: 15, sound: true, penalties: true, hide: false } }; localStorage.setItem('cc-timer', JSON.stringify(d)); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(1500); }
    if (action === 'solve') { await p.click('#random'); await sleep(300); await p.click('#solve'); await p.waitForFunction(() => window.CC.lastSolution, { timeout: 30000 }); await p.evaluate(() => document.querySelector('#solution-player')._x = 1); await p.evaluate(() => { const pl = document.querySelector('#solution-player .player'); }); await sleep(300); if (opts.mobile) await p.evaluate(() => window.scrollTo(0, 300)); }
    if (action === 'menu') { await p.tap('.menu-btn'); await sleep(400); }
    if (action === 'popup') { await p.evaluate(() => { const h = document.getElementById('step3'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY + 180); }); await sleep(200); const s = await p.$$('#step3 ~ .algs .mv'); await s[3].tap(); await sleep(300); }
    if (action === 'player') { await p.evaluate(() => { const h = document.getElementById('example'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 60); }); await sleep(200); await p.tap('[data-player] [data-a="play"]'); await sleep(3200); }
    if (action === 'dark') { await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; const h = document.getElementById('step4'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 110); }); await sleep(300); }
    await p.screenshot({ path: path.join(SHOTS, file) });
    console.log('  saved screenshots/' + file);
    await p.close();
  }
  await browser.close();
}

(async () => {
  unitTests();
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  try { await browserTests(base); } catch (e) { fail++; failures.push('crash: ' + e.message); console.error(e); }
  srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})();
