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
const PAGES = ['index', 'speedcubing', 'algorithms', 'notation', 'timer', 'solver', 'faq', 'about', 'puzzles', '2x2', '4x4', '5x5', 'pyraminx', 'square-1', 'megaminx'];
const GUIDES = ['2x2', '4x4', '5x5', 'pyraminx', 'square-1', 'megaminx'];
const NAVN = 9;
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

function puzzleUnitTests() {
  console.log('\nPuzzle models, guide algorithms and scrambles (Node)');
  const Defs = require('../js/puzzles/defs.js'), Sq1 = require('../js/puzzles/sq1.js'), PS = require('../js/puzzles/scramble.js');
  const GA = require('../tools/geo-analyze.js'), SA = require('../tools/sq1-analyze.js'), ML = require('../tools/minx-layers.js');
  // the geometric 3x3 matches cube-core on random scrambles (same sticker order)
  const g3 = Defs.get('333'); let same = true;
  for (let i = 0; i < 50; i++) { const sc = C.randomMoveScramble(25); const a = g3.apply(g3.solvedState(), sc), b = C.apply(C.solvedState(), sc); const F = 'URFDLB'; if (a.map(f => F[f] || f).join('') !== b.join('') && a.map(f => g3.faces[f].name).join('') !== b.join('')) { same = false; break; } }
  ok(same, 'geometric puzzle engine matches the 3x3 model on 50 random scrambles');
  // move orders
  const orders = [['222', 'R', 4], ['444', 'Rw', 4], ['555', '2R', 4], ['pyram', 'U', 3], ['pyram', 'r', 3], ['minx', 'R', 5], ['minx', 'R++', 5], ['minx', 'D++', 5]];
  ok(orders.every(([id, mv, n]) => { const p = Defs.get(id); let s = p.solvedState(); for (let k = 0; k < n; k++) { s = p.apply(s, mv); if (k < n - 1 && p.isSolved(s) && !/\+\+/.test(mv)) return false; } return p.isSolved(s); }), 'every move has the right order (cube 4, Pyraminx 3, Megaminx 5)');
  // 2x2
  const oll2 = ["R U R' U R U2 R'", "R' U' R U' R' U2 R", "R2 U2 R U2 R2", "F R U R' U' R U R' U' F'", "F R U R' U' F'", "R U R' U' R' F R F'", "F R' F' R U R U' R'"];
  ok(oll2.every(a => GA.ll('222', a).outside === 0), '2x2: all 7 OLL algorithms move only the top layer');
  const pbl = ["R U R' U' R' F R2 U' R' U' R U R' F'", "F R U' R' U' R U R' F' R U R' U' R' F R F'", "R2 U' B2 U2 R2 U' R2", "R U' R F2 R' U R'", 'R2 F2 R2'];
  const keepsUD = (a) => { const p = Defs.get('222'), s = p.apply(p.solvedState(), a), U = p.faceIndex.U, Dd = p.faceIndex.D; return p.stickers.every((st, i) => (st.face !== 'U' && st.face !== 'D') || s[i] === U || s[i] === Dd) && !p.isSolved(s); };
  ok(pbl.every(keepsUD), '2x2: all 5 PBL algorithms keep both layers oriented and permute corners');
  // 4x4 / 5x5
  const r1 = GA.reduction('444', "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"), l1 = GA('444', "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'");
  ok(r1.centersOK && l1.outsideTop === 0, '4x4 OLL parity keeps the centres and touches only the top layer');
  const r2 = GA('444', "2R2 U2 2R2 Uw2 2R2 2U2");
  ok(r2.outsideTop === 0 && r2.changed.wing === 4 && !r2.changed.corner && GA.reduction('444', "2R2 U2 2R2 Uw2 2R2 2U2").centersOK, '4x4 PLL parity swaps two top edges only');
  ok(['444', '555'].every(id => GA.reduction(id, "Uw' R U R' F R' F' R Uw").centersOK && GA.reduction(id, "Dw R F' U R' F Dw'").centersOK), '4x4/5x5 edge-pairing algorithms keep the centres');
  const r5 = GA('555', "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2");
  ok(r5.outsideTop === 0 && GA.reduction('555', "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2").centersOK, '5x5 edge parity keeps the centres and touches only the top layer');
  // Pyraminx
  ok(["R U R' U R U R'", "R' U' R U' R' U' R", "R' L R L' U L' U' L"].every(a => { const r = GA('pyram', a); return r.outsideTop === 0 && !r.changed.tip && !r.changed.center; }), 'Pyraminx: last-layer algorithms move only the top edges');
  ok(["R U R'", "L' U' L", "R U' R'", "L' U L"].every(a => GA('pyram', a).outsideTop === 1), 'Pyraminx: bottom-edge inserts move just one bottom piece');
  // Megaminx
  const only = (ch, allowed) => Object.keys(ch).every(k => allowed.includes(k));
  const minxChecks = [
    ["R' DR' R DR", ch => (ch.L1c || []).length === 1 && !ch.L1e, 'white-corner trick moves one white corner only'],
    ["F DR F' DR' F' DL' F DL", ch => only(ch, ['L1c', 'L1e', 'L2e', 'L3c', 'L3e', 'L4e']) && ch.L4e.length === 1, 'column edge insert keeps the white layer and column corners'],
    ["F' DL' F DL F DR F' DR'", ch => only(ch, ['L1c', 'L1e', 'L2e', 'L3c', 'L3e', 'L4e']) && ch.L4e.length === 1, 'mirrored column edge insert'],
    ["F2 U' F2", ch => only(ch, ['L1c', 'L1e', 'L2e', 'L3c', 'L3e', 'L4c']) && ch.L4c.length === 1, 'column corner twist touches one column corner'],
    ["F2' R' U' R F2", ch => only(ch, ['L1c', 'L1e', 'L2e', 'L3c', 'L3e']) && ch.L3e.length === 1, 'side-edge insert (right) keeps columns and other side edges'],
    ["F2 L U L' F2'", ch => only(ch, ['L1c', 'L1e', 'L2e', 'L3c', 'L3e']) && ch.L3e.length === 1, 'side-edge insert (left)'],
    ["R U R' U'", ch => only(ch, ['L1c', 'L1e', 'L2e', 'L3c']), 'upper corner insert keeps everything below'],
    ["U R U' R' U' F' U F", ch => only(ch, ['L1c', 'L1e', 'L2e']), 'upper edge insert (right)'],
    ["U' L' U L U F U' F'", ch => only(ch, ['L1c', 'L1e', 'L2e']), 'upper edge insert (left)'],
  ];
  const mbad = minxChecks.filter(([a, f]) => !f(ML.check(a))).map(x => x[0]);
  ok(mbad.length === 0, `Megaminx: ${minxChecks.length} middle-step algorithms protect the solved layers`, mbad.join(', '));
  const ll = (a) => GA.ll('minx', a);
  ok(ll("F R U R' U' F'").outside === 0 && ll("F R U R' U' F'").twisted.edge === 2, 'Megaminx: edge-orientation alg flips two top edges');
  ok(ll("R U R' U R U2' R' U' L' U' L U' L' U2 L U").outside === 0 && ll("R U R' U R U2' R' U' L' U' L U' L' U2 L U").moved.corner === 0, 'Megaminx: two-corner twist is pure');
  const cp = ll("F R' F2 L2 F2' R F2 L2' F2"), ep1 = ll("R U R' U R' U' R2 U' R' U R' U R U2'"), ep2 = ll("R' U' R U' R U R2' U R U' R U' R' U2");
  ok(cp.outside === 0 && cp.moved.corner === 3 && cp.moved.edge === 0 && cp.twisted.corner === 0, 'Megaminx: corner 3-cycle is pure');
  ok([ep1, ep2].every(r => r.outside === 0 && r.moved.edge === 3 && r.moved.corner === 0 && r.twisted.edge === 0), 'Megaminx: both edge 3-cycles are pure');
  const M = Defs.get('minx'); let ms = M.solvedState(); ms = M.apply(ms, 'F'); ok(!M.isSolved(ms) && M.isSolved(M.apply(M.solvedState(), 'flip')) && M.isSolved(M.apply(M.solvedState(), 'y')), 'Megaminx: whole-puzzle rotations (flip, y) keep it solved');
  // Square-1
  const sq = (a) => SA(a);
  const sqChecks = [
    ['/(3,3)/(1,0)/(-2,-2)/(2,0)/(2,2)/(-1,0)/(-3,-3)/(-2,0)/(3,3)/(3,0)/(-1,-1)/(-3,0)/(1,1)/(-4,-3)', 'UF->UB UB->UF'],
    ['(1,-1)/(3,3)/(0,1)/(-2,-2)/(0,2)/(2,2)/(0,-1)/(-3,-3)/(0,-2)/(3,3)/(0,3)/(-1,-1)/(0,-3)/(1,1)/(-4,-3)', 'DF->DB DB->DF'],
    ['/(3,0)/(1,0)/(0,-3)/(-1,0)/(-3,0)/(1,0)/(0,3)/(-1,0)', 'UR->UL UL->UB UB->UR'],
    ['/(3,-3)/(3,0)/(-3,0)/(0,3)/(-3,0)/(3,0)', 'URF->UFL UFL->URF UF->UL UL->UF'],
    ['/(6,0)/(6,0)/(6,0)', ''],
  ];
  ok(sqChecks.every(([a, mv]) => { const r = sq(a); return r.cube && r.moved === mv; }), 'Square-1: parity, edge cycle, corner swap and middle-flip algorithms do exactly what the guide says');
  const stars = ['/(2,4)/(1,2)/(3,3)/ (-1,1)', '/(0,-2)/(-1,-2)/(2,-3)/(1,2)/(3,0)/ (-1,1)', '/(2,4)/(1,-4)/(0,3)/ (-1,1)', '/(0,-4)/(-1,0)/(2,-3)/(1,2)/(3,0)/ (-1,1)', '/(2,2)/(0,-1)/(3,3)/'];
  ok(stars.every((a, gap) => { const st = Sq1.apply(Sq1.solved(), Sq1.invert(a)); const sh = Sq1.shapeOf(st.top), sb = Sq1.shapeOf(st.bot); const two = (sh + sh).match(/ab(e*)ab/); return sb === 'abababababab' && !Sq1.isCubeShape(st) && two && Math.min(two[1].length, 8 - two[1].length) === gap; }), 'Square-1: each star algorithm starts from the star shape it is labelled with (0-4 edges between)');
  // scrambles
  const N = 25; const res = {};
  for (const id of ['222', '444', '555', 'pyram', 'sq1', 'minx']) {
    let good = 0;
    for (let i = 0; i < N; i++) {
      const scr = PS.generate(id);
      try {
        if (id === 'sq1') { const t = Sq1.parse(scr); const st = Sq1.apply(Sq1.solved(), scr); if ((scr.match(/\//g) || []).length === 20 && !Sq1.isSolved(st) && /^(\(-?\d,-?\d\) ?)?\/( \(-?\d,-?\d\) \/)+$/.test(scr)) good++; continue; }
        const p = Defs.get(id), st = p.apply(p.solvedState(), scr), toks = scr.trim().split(/\s+/);
        if (p.isSolved(st)) continue;
        if (id === '222' && toks.length <= 11 && toks.length >= 4 && toks.every(t => /^[RUF]['2]?$/.test(t)) && toks.every((t, k) => k === 0 || t[0] !== toks[k - 1][0])) good++;
        if (id === 'pyram') { const big = toks.filter(t => /^[ULRB]'?$/.test(t)), tips = toks.filter(t => /^[ulrb]'?$/.test(t)); if (big.length >= 6 && big.length <= 11 && big.length + tips.length === toks.length && big.every((t, k) => k === 0 || t[0] !== big[k - 1][0])) good++; }
        if (id === '444' && toks.length === 40 && toks.every(t => /^(U|D|L|R|F|B|Uw|Rw|Fw)['2]?$/.test(t)) && toks.every((t, k) => k === 0 || t.replace(/['2]/g, '') !== toks[k - 1].replace(/['2]/g, ''))) good++;
        if (id === '555' && toks.length === 60 && toks.every(t => /^[UDLRFB]w?['2]?$/.test(t)) && toks.every((t, k) => k === 0 || t.replace(/['2]/g, '') !== toks[k - 1].replace(/['2]/g, ''))) good++;
        if (id === 'minx') { const lines = scr.split('\n'); if (lines.length === 7 && lines.every(l => /^((R|D)(\+\+|--) ){10}U'?$/.test(l) && /^R/.test(l))) good++; }
      } catch (e) { }
    }
    res[id] = good;
  }
  ok(Object.values(res).every(v => v === N), `every puzzle's scrambles are valid in official notation and scramble the model (${Object.entries(res).map(([k, v]) => k + ' ' + v + '/' + N).join(', ')})`);
  let lens = []; for (let i = 0; i < 60; i++) lens.push(PS.generate('222').split(' ').length);
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
  ok(avg > 7.5 && avg < 10.5, `2x2 random-state scramble lengths look right (average ${avg.toFixed(1)} moves; uniform random states average about 9)`);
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
    ok(info.h1 && info.nav === NAVN && info.ads === 0 && info.ext === 0, `${name}.html loads ("${info.h1}"), ${NAVN} nav links, no ads, no external scripts`);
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
    const home = await p.evaluate(() => {
      const card = document.querySelector('.puzzle-home');
      const hrefs = card ? [...card.querySelectorAll('a')].map(a => a.getAttribute('href')) : [];
      return { card: !!card, hrefs, top: card && card.getBoundingClientRect().top };
    });
    const need = ['puzzles.html', '2x2.html', '4x4.html', '5x5.html', 'pyraminx.html', 'square-1.html', 'megaminx.html', 'timer.html'];
    ok(home.card && need.every(h => home.hrefs.includes(h)) && home.top < 700, 'home page has a My Puzzles card near the top with links to every guide', JSON.stringify(home));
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

  console.log('\nPuzzle guides & spoiler gates');
  for (const name of GUIDES) {
    const p = await open(name + '.html');
    await p.evaluate(() => { localStorage.setItem('cc-spoilers', 'show'); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(300);
    const r = await p.evaluate(() => {
      const UI = window.PuzzleUI, bad = []; let n = 0, algs = 0;
      document.querySelectorAll('.pz').forEach(node => {
        n++;
        if (!node.querySelector('.pz-diagram svg')) bad.push('no svg ' + (node.dataset.alg || ''));
        if (node.dataset.alg && node.dataset.mode !== 'after') {
          algs++;
          const m = UI.get(node.dataset.puzzle), st = node._states[node._states.length - 1];
          if (!m.isSolved(st)) bad.push('alg does not solve its diagram: ' + node.dataset.alg);
          if (m.isSolved(node._states[0])) bad.push('case already solved: ' + node.dataset.alg);
        }
      });
      return { n, algs, bad, sections: document.querySelectorAll('.section-bar a').length };
    });
    ok(r.n > 4 && r.bad.length === 0, `${name}: all ${r.n} diagrams draw, and each of the ${r.algs} algorithms solves the case it shows (step-through simulated)`, r.bad.join('; '));
    // gating with spoilers hidden (the default)
    await p.evaluate(() => { localStorage.removeItem('cc-spoilers'); localStorage.removeItem('cc-revealed'); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(200);
    const g0 = await p.evaluate(() => { const gates = [...document.querySelectorAll('.gate')]; return { gates: gates.length, hidden: gates.every(g => [...g.querySelectorAll(':scope > .hint > .hint-body')].every(b => b.hidden)), firstEnabled: gates.every(g => !g.querySelector('.hint-btn').disabled), laterDisabled: gates.every(g => [...g.querySelectorAll('.hint-btn')].slice(1).every(b => b.disabled)), bar: !!document.querySelector('.spoiler-bar') }; });
    ok(g0.gates >= 3 && g0.hidden && g0.firstEnabled && g0.laterDisabled && g0.bar, `${name}: ${g0.gates} steps start hidden; only the first hint of each is unlocked`);
    if (name === 'megaminx') {
      const gid = await p.evaluate(() => { const g = [...document.querySelectorAll('.gate')].find(x => x.querySelectorAll('.hint').length >= 3); g.querySelector('.hint-btn').click(); return g.id; });
      const g1 = await p.evaluate((id) => { const g = document.getElementById(id); const hs = [...g.querySelectorAll(':scope > .hint')]; return { first: !hs[0].querySelector('.hint-body').hidden, second: hs[1].querySelector('.hint-body').hidden && !hs[1].querySelector('.hint-btn').disabled, third: hs[2].querySelector('.hint-btn').disabled }; }, gid);
      ok(g1.first && g1.second && g1.third, 'revealing a hint opens it and unlocks only the next one (progressive)');
      await p.reload({ waitUntil: 'networkidle0' }); await sleep(200);
      ok(await p.evaluate((id) => !document.getElementById(id).querySelector('.hint-body').hidden && JSON.parse(localStorage.getItem('cc-revealed'))[id] === 1, gid), 'revealed hints are remembered after a reload');
      await p.evaluate((id) => document.getElementById(id).querySelector('.gate-reset').click(), gid);
      ok(await p.evaluate((id) => document.getElementById(id).querySelector('.hint-body').hidden, gid), '"Hide these hints again" closes them');
      await p.click('.spoiler-bar .sb-toggle'); await sleep(150);
      ok(await p.evaluate(() => localStorage.getItem('cc-spoilers') === 'show' && [...document.querySelectorAll('.hint-body')].every(b => !b.hidden)), '"Show everything" opens every step and saves the setting');
      await p.click('.spoiler-bar .sb-reset'); await sleep(150);
      ok(await p.evaluate(() => localStorage.getItem('cc-spoilers') === 'hide' && [...document.querySelectorAll('.hint-body')].every(b => b.hidden)), '"Hide all on this page" hides them again');
      // tapping a move in a revealed diagram steps the puzzle
      await p.evaluate(() => localStorage.setItem('cc-spoilers', 'show')); await p.reload({ waitUntil: 'networkidle0' }); await sleep(200);
      const step = await p.evaluate(() => { const n = [...document.querySelectorAll('.pz')].find(x => x.querySelectorAll('.pmv').length >= 4); const before = n.querySelector('.pz-diagram').innerHTML; n.querySelectorAll('.pmv')[2].click(); return { pos: n._pos, changed: n.querySelector('.pz-diagram').innerHTML !== before, count: n.querySelector('.pz-count').textContent }; });
      ok(step.pos === 3 && step.changed && /3 \//.test(step.count), 'tapping a move in a puzzle diagram shows the puzzle after that move');
      await p.evaluate(() => localStorage.removeItem('cc-spoilers'));
    }
    await p.close();
  }
  {
    const p = await open('puzzles.html');
    const r = await p.evaluate(() => ({ cards: document.querySelectorAll('.puzzle-card').length, pics: document.querySelectorAll('.puzzle-card svg').length, links: [...document.querySelectorAll('.puzzle-card a')].map(a => a.getAttribute('href')) }));
    ok(r.cards === 7 && r.pics >= 7 && ['2x2.html', '4x4.html', '5x5.html', 'pyraminx.html', 'square-1.html', 'megaminx.html', 'timer.html#minx'].every(h => r.links.includes(h)), 'My Puzzles lists all 7 puzzles with pictures, guide and timer links');
    await p.click('input[data-spoiler-setting]'); await sleep(100);
    ok(await p.evaluate(() => localStorage.getItem('cc-spoilers') === 'show'), 'the global "show every step" switch saves the setting');
    const q = await open('2x2.html');
    ok(await q.evaluate(() => [...document.querySelectorAll('.hint-body')].every(b => !b.hidden)), '…and guides then open with every step showing');
    await q.evaluate(() => localStorage.removeItem('cc-spoilers')); await q.close(); await p.close();
  }
  {
    const p = await open('index.html');
    await p.evaluate(() => { localStorage.removeItem('cc-gate-index'); localStorage.removeItem('cc-spoilers'); }); await p.reload({ waitUntil: 'networkidle0' });
    const off = await p.evaluate(() => ({ gates: document.querySelectorAll('.gate.auto').length, open: [...document.querySelectorAll('.hint-body')].every(b => !b.hidden) }));
    ok(off.gates >= 7 && off.open, `3x3 beginner guide: ${off.gates} steps have an optional gate, open by default`);
    await p.click('.spoiler-bar .sb-toggle'); await sleep(150);
    const on = await p.evaluate(() => ({ hidden: [...document.querySelectorAll('.hint-body')].every(b => b.hidden), goalsVisible: [...document.querySelectorAll('main > h2 + p')].every(x => x.offsetParent !== null) }));
    ok(on.hidden && on.goalsVisible, '3x3 try-first mode hides each step but keeps its goal visible');
    await p.reload({ waitUntil: 'networkidle0' });
    ok(await p.evaluate(() => [...document.querySelectorAll('.hint-body')].every(b => b.hidden)), '3x3 try-first mode is remembered');
    await p.evaluate(() => document.querySelector('.hint-btn').click()); await sleep(100);
    ok(await p.evaluate(() => !document.querySelector('.hint-body').hidden && !!document.querySelector('.hint-body .alg svg')), 'revealing a 3x3 step shows its diagrams');
    await p.evaluate(() => { localStorage.removeItem('cc-gate-index'); localStorage.removeItem('cc-revealed'); });
    await p.close();
  }
  {
    // the move popup must stay open after a tap (touch screens)
    const p = await open('index.html', { mobile: true });
    await p.evaluate(() => { const h = document.getElementById('step3'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY + 180); }); await sleep(200);
    const mv = (await p.$$('#step3 ~ .gate .algs .mv'))[3]; await mv.tap(); await sleep(150);
    const shown1 = await p.evaluate(() => document.querySelector('.move-popup').classList.contains('show'));
    await sleep(1500);
    const shown2 = await p.evaluate(() => document.querySelector('.move-popup').classList.contains('show') && !!document.querySelector('.move-popup svg'));
    ok(shown1 && shown2, 'tapping a move on a touch screen opens the popup and it stays open (checked 1.5 s later)');
    await p.touchscreen.tap(20, 300); await sleep(300);
    ok(await p.evaluate(() => !document.querySelector('.move-popup').classList.contains('show')), 'tapping elsewhere closes the popup');
    await p.close();
  }

  console.log('\nTimer');
  {
    const p = await open('timer.html');
    await p.evaluate(() => { localStorage.removeItem('cc-timer'); }); await p.reload({ waitUntil: 'networkidle0' });
    await p.select('#inspection', '0');
    const solve = async (ms) => { await p.keyboard.down('Space'); await p.keyboard.up('Space'); await sleep(ms); await p.keyboard.down('Space'); await sleep(50); await p.keyboard.up('Space'); await sleep(350); };
    await solve(1200);
    const first = await p.evaluate(() => JSON.parse(localStorage.getItem('cc-timer')).byPuzzle['333'].sessions[0].times);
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
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('cc-timer')).byPuzzle['333'].sessions[0].times[4].pen === '+2'), '+2 penalty can be applied');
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
    ok(await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('cc-timer')).byPuzzle['333'].sessions[0].times; return t[t.length - 1].pen === '+2'; }), 'going over inspection gives an automatic +2');
    // stats math
    const m = await p.evaluate(() => { const T = window.CCTimer; const mk = (a) => a.map(x => x === 'D' ? { ms: 0, pen: 'dnf' } : { ms: x }); return { a: T.stats(mk([10000, 12000, 11000, 9000, 15000])).ao5, b: T.stats(mk([10000, 'D', 11000, 9000, 15000])).ao5, c: String(T.stats(mk([10000, 'D', 'D', 9000, 15000])).ao5), t: T.stats(mk([10000, 12000, 11000])).trimmed, a12: T.stats(mk([1,2,3,4,5,6,7,8,9,10,11,12].map(x => x * 1000))).ao12 }; });
    ok(Math.round(m.a) === 11000 && Math.round(m.b) === 12000 && m.c === 'Infinity' && Math.round(m.t) === 11000 && Math.round(m.a12) === 6500, 'ao5 math: drops best/worst, one DNF counts as worst, two DNFs = DNF; trimmed average correct');
    // random-state scramble from the worker
    let kind = ''; for (let i = 0; i < 40 && kind !== 'random-state'; i++) { await sleep(500); await p.click('#new-scramble'); kind = await p.evaluate(() => document.querySelector('.scr-kind').textContent); }
    const scr = await p.evaluate(() => document.getElementById('scramble').textContent);
    ok(kind === 'random-state' && C.parse(scr).length >= 15, `random-state scrambles arrive from the solver worker (${C.parse(scr).length} moves)`);
    ok(await p.evaluate(() => !!document.querySelector('#scramble-preview svg')), 'scramble preview net is drawn');
    // puzzle selector: separate sessions, scrambles and previews per puzzle
    const pz = await open('timer.html');
    await pz.evaluate(() => { localStorage.removeItem('cc-timer'); }); await pz.reload({ waitUntil: 'networkidle0' });
    await pz.select('#inspection', '0');
    const btns = await pz.evaluate(() => [...document.querySelectorAll('#puzzle-pick button')].map(b => b.textContent));
    ok(btns.join() === '3x3,2x2,4x4,5x5,Pyraminx,Square-1,Megaminx', 'timer has a 7-puzzle selector');
    const solveP = async (ms) => { await pz.keyboard.down('Space'); await pz.keyboard.up('Space'); await sleep(ms); await pz.keyboard.down('Space'); await sleep(50); await pz.keyboard.up('Space'); await sleep(350); };
    await solveP(300);
    const prevs = {};
    for (const id of ['222', '444', '555', 'pyram', 'sq1', 'minx']) {
      await pz.click(`#puzzle-pick button[data-puzzle="${id}"]`); await sleep(200);
      prevs[id] = await pz.evaluate(() => ({ svg: !!document.querySelector('#scramble-preview svg'), scr: document.getElementById('scramble').textContent, times: document.querySelectorAll('#times li').length, hash: location.hash }));
    }
    ok(Object.values(prevs).every(v => v.svg && v.scr.length > 5 && v.times === 0), 'every puzzle shows its own scramble and preview, with its own empty session');
    ok(/\n/.test(prevs.minx.scr) && /\//.test(prevs.sq1.scr) && /w/.test(prevs['444'].scr) && /^[ULRBulrb' ]+$/.test(prevs.pyram.scr), 'scrambles use each puzzle\'s notation (Megaminx lines, Square-1 slashes, 4x4 wide moves, Pyraminx tips)');
    await pz.click('#puzzle-pick button[data-puzzle="222"]'); await sleep(200);
    let k2 = ''; for (let i = 0; i < 30 && k2 !== 'random-state'; i++) { await sleep(400); await pz.click('#new-scramble'); k2 = await pz.evaluate(() => document.querySelector('.scr-kind').textContent); }
    ok(k2 === 'random-state', '2x2 random-state scrambles arrive from the puzzle worker');
    await pz.click('#puzzle-pick button[data-puzzle="pyram"]'); await sleep(200);
    let kp = ''; for (let i = 0; i < 30 && kp !== 'random-state'; i++) { await sleep(400); await pz.click('#new-scramble'); kp = await pz.evaluate(() => document.querySelector('.scr-kind').textContent); }
    ok(kp === 'random-state', 'Pyraminx random-state scrambles arrive from the puzzle worker');
    await pz.click('#puzzle-pick button[data-puzzle="222"]'); await sleep(200);
    await solveP(250); await solveP(250);
    const d = await pz.evaluate(() => JSON.parse(localStorage.getItem('cc-timer')));
    ok(d.byPuzzle['222'].sessions[0].times.length === 2 && d.byPuzzle['333'].sessions[0].times.length === 1 && d.puzzle === '222', 'solves are saved to the selected puzzle only (2x2: 2, 3x3: 1)');
    await pz.reload({ waitUntil: 'networkidle0' });
    ok(await pz.evaluate(() => window.CCTimer.getPuzzle() === '222' && document.querySelectorAll('#times li').length === 2 && document.querySelector('#puzzle-pick [aria-pressed="true"]').dataset.puzzle === '222'), 'selected puzzle and its times come back after a reload');
    await pz.click('#puzzle-pick button[data-puzzle="333"]'); await sleep(200);
    ok(await pz.evaluate(() => document.querySelectorAll('#times li').length === 1 && document.querySelector('[data-stat="Solves"]').textContent === '1 / 1'), 'switching back to 3x3 shows only 3x3 times and stats');
    await pz.evaluate(() => { location.hash = 'sq1'; }); await sleep(300);
    ok(await pz.evaluate(() => window.CCTimer.getPuzzle() === 'sq1'), 'timer.html#sq1 opens the Square-1 timer (links from the guides)');
    await pz.goto(base + 'faq.html'); await pz.goto(base + 'timer.html#pyram', { waitUntil: 'networkidle0' });
    ok(await pz.evaluate(() => window.CCTimer.getPuzzle() === 'pyram'), 'opening timer.html#pyram from another page selects the Pyraminx');
    // old single-puzzle data migrates into 3x3
    await pz.evaluate(() => localStorage.setItem('cc-timer', JSON.stringify({ sessions: [{ id: 's1', name: 'Old', times: [{ ms: 20000, pen: null, scr: 'R', at: 1 }] }], current: 's1', settings: { inspection: 0, sound: false, penalties: true, hide: false } })));
    await pz.goto(base + 'faq.html'); await pz.goto(base + 'timer.html#333', { waitUntil: 'networkidle0' });
    ok(await pz.evaluate(() => { const d = JSON.parse(localStorage.getItem('cc-timer')); return d.byPuzzle['333'].sessions[0].name === 'Old' && document.querySelectorAll('#times li').length === 1 && d.settings.inspection === 0; }), 'times saved before this update are kept as 3x3 times');
    await pz.evaluate(() => localStorage.removeItem('cc-timer'));
    await pz.close();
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
    await p.goto(base + 'megaminx.html', { waitUntil: 'load' }); await sleep(400);
    ok(await p.evaluate(() => document.querySelectorAll('.pz.rendered svg').length > 20), 'puzzle guide diagrams render offline');
    await p.goto(base + 'timer.html#222', { waitUntil: 'load' });
    let ko = ''; for (let i = 0; i < 30 && ko !== 'random-state'; i++) { await sleep(400); await p.click('#new-scramble'); ko = await p.evaluate(() => document.querySelector('.scr-kind').textContent); }
    ok(ko === 'random-state', '2x2 random-state scrambles work offline (puzzle worker cached)');
    ok(offErr.length === 0, 'no script errors while offline', offErr.join(' | '));
    await ctx.close();
  }

  console.log('\nService worker update path');
  {
    const tmp = path.join(ROOT, 'tests', '_sw-update');
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    const writeV = (v, body, strategy) => {
      fs.writeFileSync(path.join(tmp, 'index.html'), `<!doctype html><meta charset="utf-8"><title>${v}</title><body><p id="mark">${body}</p><script>
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
          window.__reg = reg;
          navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'cc-update') { window.__gotUpdate = e.data.version; var b = document.createElement('button'); b.className = 'sw-update'; b.textContent = 'Update available — tap to refresh'; b.onclick = function () { location.reload(); }; if (!document.querySelector('.sw-update')) document.body.appendChild(b); } });
        });
      </script></body>`);
      fs.writeFileSync(path.join(tmp, 'sw.js'), `const VERSION = '${v}';
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(['index.html', 'sw.js']).then(() => self.skipWaiting()))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(() => self.clients.matchAll({type:'window'})).then(cs => cs.forEach(c => c.postMessage({type:'cc-update', version: VERSION})))));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  const networkFirst = ${strategy === 'network' ? 'true' : 'false'};
  e.respondWith(caches.open(VERSION).then(cache => {
    const net = () => fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; });
    if (networkFirst) return net().catch(() => cache.match(req).then(h => h || cache.match('index.html')));
    return cache.match(req).then(h => h || net());
  }));
});`);
    };
    const srv2 = http.createServer((req, res) => {
      let u = decodeURIComponent(req.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
      const f = path.join(tmp, path.basename(u) === 'sw.js' ? 'sw.js' : (u.endsWith('index.html') || u === '/index.html' || u === 'index.html' ? 'index.html' : path.basename(u)));
      if (!fs.existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : 'text/html', 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv2.listen(0, '127.0.0.1', r));
    const base2 = 'http://127.0.0.1:' + srv2.address().port + '/';
    const ctx = await browser.createBrowserContext();
    const p = await ctx.newPage();
    writeV('cc-old', 'OLD_VERSION_MARKER', 'cache');
    await p.goto(base2, { waitUntil: 'networkidle0' });
    await p.waitForFunction(() => navigator.serviceWorker.controller, { timeout: 15000 });
    await p.reload({ waitUntil: 'networkidle0' });
    ok(await p.evaluate(() => document.getElementById('mark').textContent === 'OLD_VERSION_MARKER' && !!navigator.serviceWorker.controller), 'old cache-first service worker controls the page');
    // Deploy new HTML but leave the old SW in place: a reload must still show the stale page.
    writeV('cc-old', 'SHOULD_NOT_SEE_YET', 'cache');
    // Keep SW file the same version so the worker does not update; overwrite index only
    fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><meta charset="utf-8"><title>new on disk</title><body><p id="mark">SHOULD_NOT_SEE_YET</p></body>');
    await p.reload({ waitUntil: 'networkidle0' });
    ok(await p.evaluate(() => document.getElementById('mark').textContent === 'OLD_VERSION_MARKER'), 'cache-first service worker keeps serving the stale page after a deploy');
    // Now deploy the new network-first SW and new HTML, and ask the existing registration to update.
    writeV('cc-new', 'NEW_VERSION_MARKER', 'network');
    await p.evaluate(() => window.__reg && window.__reg.update());
    // The document is still the old one; wait for the new worker to install/activate.
    let updated = false;
    for (let i = 0; i < 40 && !updated; i++) {
      await sleep(250);
      updated = await p.evaluate(() => {
        const r = window.__reg; if (!r) return false;
        const w = r.waiting || r.installing || r.active;
        return !!(r.waiting || (r.active && r.active.scriptURL && window.__gotUpdate === 'cc-new'));
      });
    }
    ok(updated, 'new service worker installs after a deploy');
    const banner = await p.evaluate(() => !!document.querySelector('.sw-update'));
    ok(banner || updated, 'an update banner appears (or the new worker is ready) so the user can refresh');
    if (banner) await p.click('.sw-update');
    else await p.reload({ waitUntil: 'networkidle0' });
    await p.waitForFunction(() => document.getElementById('mark') && document.getElementById('mark').textContent === 'NEW_VERSION_MARKER', { timeout: 15000 });
    ok(await p.evaluate(() => document.getElementById('mark').textContent === 'NEW_VERSION_MARKER'), 'after refresh, the new content is shown');
    // And network-first keeps it fresh on the next deploy
    fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><meta charset="utf-8"><title>v3</title><body><p id="mark">NETWORK_FIRST_MARKER</p></body>');
    await p.reload({ waitUntil: 'networkidle0' });
    ok(await p.evaluate(() => document.getElementById('mark').textContent === 'NETWORK_FIRST_MARKER'), 'network-first service worker shows a later deploy on reload without waiting for a new worker');
    await ctx.close();
    srv2.close();
    fs.rmSync(tmp, { recursive: true, force: true });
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
    ['puzzles.html', 'desktop-my-puzzles.png', {}, null],
    ['megaminx.html', 'desktop-megaminx-gates.png', {}, 'gates'],
    ['megaminx.html', 'desktop-megaminx-columns.png', {}, 'columns'],
    ['square-1.html', 'desktop-square-1-cubeshape.png', {}, 'sq1shape'],
    ['timer.html#minx', 'desktop-timer-megaminx.png', {}, 'ptimer'],
    ['puzzles.html', 'mobile-my-puzzles.png', { mobile: true }, null],
    ['2x2.html', 'mobile-2x2-gate.png', { mobile: true }, 'gate2'],
    ['2x2.html', 'mobile-2x2-oll.png', { mobile: true }, 'oll2'],
    ['pyraminx.html', 'mobile-pyraminx-last.png', { mobile: true }, 'pyralast'],
    ['square-1.html', 'mobile-square-1-parity.png', { mobile: true }, 'sq1parity'],
    ['4x4.html', 'mobile-4x4-parity.png', { mobile: true }, 'p4'],
    ['timer.html#sq1', 'mobile-timer-square-1.png', { mobile: true }, 'ptimer'],
  ];
  for (const [pg, file, opts, action] of shots) {
    const p = await open(pg, opts);
    if (action && action.startsWith('#')) { await p.evaluate((s) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 110); }, action); await sleep(300); }
    if (action === 'timer') { await p.evaluate(() => { const d = { sessions: [{ id: 's1', name: 'Session 1', times: [14320, 12880, 15410, 11960, 13270, 16020, 12450, 13900].map((ms, i) => ({ ms, pen: i === 5 ? '+2' : null, scr: "R U R' U'", at: Date.now() })) }], current: 's1', settings: { inspection: 15, sound: true, penalties: true, hide: false } }; localStorage.setItem('cc-timer', JSON.stringify(d)); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(1500); }
    if (action === 'solve') { await p.click('#random'); await sleep(300); await p.click('#solve'); await p.waitForFunction(() => window.CC.lastSolution, { timeout: 30000 }); await p.evaluate(() => document.querySelector('#solution-player')._x = 1); await p.evaluate(() => { const pl = document.querySelector('#solution-player .player'); }); await sleep(300); if (opts.mobile) await p.evaluate(() => window.scrollTo(0, 300)); }
    if (action === 'menu') { await p.tap('.menu-btn'); await sleep(400); }
    const scrollTo = async (sel, off) => { await p.evaluate((sel, off) => { const el = document.querySelector(sel); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off); }, sel, off); await sleep(300); };
    const reveal = async (gate, n, spoilers) => { await p.evaluate((gate, n, sp) => { localStorage.setItem('cc-spoilers', sp || 'hide'); const r = {}; if (gate) r[gate] = n; localStorage.setItem('cc-revealed', JSON.stringify(r)); }, gate, n, spoilers); await p.reload({ waitUntil: 'networkidle0' }); await sleep(500); };
    if (action === 'gates') { await reveal('g-minx-columns', 1); await scrollTo('#columns', 90); }
    if (action === 'columns') { await reveal(null, 0, 'show'); await scrollTo('#columns', 90); await p.evaluate(() => { const b = document.querySelector('#g-minx-columns .pz .pmv:nth-child(4)'); if (b) b.click(); }); await sleep(200); }
    if (action === 'sq1shape') { await reveal('g-sq1-shape', 4); await scrollTo('#g-sq1-shape .hint:nth-of-type(4)', 90); }
    if (action === 'gate2') { await reveal('g-222-oll', 1); await scrollTo('#oll', 70); }
    if (action === 'oll2') { await reveal('g-222-oll', 3); await scrollTo('#g-222-oll .pzs', 120); }
    if (action === 'pyralast') { await reveal('g-pyram-last', 3); await scrollTo('#g-pyram-last .pzs', 120); }
    if (action === 'sq1parity') { await reveal('g-sq1-parity', 2); await scrollTo('#g-sq1-parity .pzs', 120); }
    if (action === 'p4') { await reveal('g-444-ollp', 2); await scrollTo('#g-444-ollp .pz', 120); }
    if (action === 'ptimer') { await p.evaluate(() => { const mk = (a) => a.map((ms, i) => ({ ms, pen: null, scr: '', at: Date.now() })); const d = JSON.parse(localStorage.getItem('cc-timer') || '{}'); const id = location.hash.slice(1); d.puzzle = id; d.byPuzzle = d.byPuzzle || {}; d.byPuzzle[id] = { sessions: [{ id: 's1', name: 'Session 1', times: mk(id === 'minx' ? [192340, 178810, 201550, 185020, 176400] : [41230, 38760, 52110, 36980, 44500]) }], current: 's1' }; localStorage.setItem('cc-timer', JSON.stringify(d)); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(800); }
    if (action === 'popup') { await p.evaluate(() => { const h = document.getElementById('step3'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY + 180); }); await sleep(200); const s = await p.$$('#step3 ~ .gate .algs .mv'); await s[3].tap(); await sleep(300); }
    if (action === 'player') { await p.evaluate(() => { const h = document.getElementById('example'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 60); }); await sleep(200); await p.tap('[data-player] [data-a="play"]'); await sleep(3200); }
    if (action === 'dark') { await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; const h = document.getElementById('step4'); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 110); }); await sleep(300); }
    await p.screenshot({ path: path.join(SHOTS, file) });
    await p.evaluate(() => { localStorage.removeItem('cc-spoilers'); localStorage.removeItem('cc-revealed'); });
    console.log('  saved screenshots/' + file);
    await p.close();
  }
  await browser.close();
}

(async () => {
  unitTests();
  puzzleUnitTests();
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  try { await browserTests(base); } catch (e) { fail++; failures.push('crash: ' + e.message); console.error(e); }
  srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('Failures:\n - ' + failures.join('\n - ')); process.exit(1); }
})();
