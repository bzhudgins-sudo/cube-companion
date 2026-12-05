// Search commutators [A, U^k] (A from short sequences of other faces) and Sune-combos for pure megaminx LL algorithms.
const D = require('../js/puzzles/defs.js');
const A = require('./geo-analyze.js');
const m = D.get('minx');
const pw = { 1: '', 2: '2', '-1': "'", '-2': "2'" };
function seqs(faces, len) {
  const out = [];
  (function rec(path, last) {
    if (path.length) out.push(path.join(' '));
    if (path.length === len) return;
    for (const f of faces) { if (f === last) continue; for (const k of [1, -1, 2, -2]) rec(path.concat(f + pw[k]), f); }
  })([], null);
  return out;
}
function inv(alg) { return alg.split(' ').reverse().map(t => t.endsWith("2'") ? t.slice(0, -1) : t.endsWith('2') ? t + "'" : t.endsWith("'") ? t.slice(0, -1) : t + "'").join(' '); }
const want = process.argv[2] || 'cp';
const results = [];
const famFaces = (process.argv[3] || 'R,DR').split(','), famLen = Number(process.argv[4] || 4);
for (const a of seqs(famFaces, famLen)) for (const k of [1, -1, 2, -2]) {
  const u = 'U' + pw[k];
  const alg = a + ' ' + u + ' ' + inv(a) + ' ' + inv(u);
  const r = A.ll('minx', alg);
  if (r.error || r.outside) continue;
  const ok = want === 'ep' ? (r.moved.edge === 3 && r.moved.corner === 0 && r.twisted.corner === 0 && r.twisted.edge === 0)
    : want === 'cp' ? (r.moved.corner === 3 && r.moved.edge === 0 && r.twisted.corner === 0 && r.twisted.edge === 0)
    : want === 'co' ? (r.twisted.corner === 2 && r.moved.corner === 0 && r.moved.edge === 0 && r.twisted.edge === 0)
    : (r.twisted.edge === 2 && r.moved.corner === 0 && r.moved.edge === 0 && r.twisted.corner === 0);
  if (ok) { results.push(alg + (r.auf ? '  (+U x' + r.auf + ')' : '')); if (results.length > 8) break; }
}
console.log(want, famFaces.join(''), famLen, results);
