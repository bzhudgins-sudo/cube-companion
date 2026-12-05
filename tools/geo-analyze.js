// What does an algorithm do to a solved puzzle? Lists changed pieces by type and whether only the top layer moved.
const D = require('../js/puzzles/defs.js');
function analyze(id, alg) {
  const p = D.get(id), s0 = p.solvedState();
  let s; try { s = p.apply(s0, alg); } catch (e) { return { id, alg, error: e.message }; }
  const changed = {}; let outsideTop = 0;
  p.pieces.forEach(pc => {
    const diff = pc.stickers.some(i => s[i] !== s0[i]);
    if (!diff) return;
    changed[pc.type] = (changed[pc.type] || 0) + 1;
    // is the piece in the top layer? (probe of first sticker vs. U-face move slab)
    const m = p.spec.moves.U; const st = p.stickers[pc.stickers[0]];
    const d = st.probe[0] * m.axis[0] + st.probe[1] * m.axis[1] + st.probe[2] * m.axis[2];
    if (!(d > m.lo && d < m.hi)) outsideTop++;
  });
  return { id, alg, solved: p.isSolved(s), changed, outsideTop };
}
module.exports = analyze;
if (require.main === module) { const id = process.argv[2]; process.argv.slice(3).forEach(a => console.log(JSON.stringify(analyze(id, a)))); }
// NxN reduction checks: are centres solid, how many edge groups are unpaired?
function reduction(id, alg, start) {
  const p = D.get(id), N = p.N; let s = start || p.solvedState();
  s = p.apply(s, alg);
  const byFace = {}; p.stickers.forEach((st, i) => { (byFace[st.face] = byFace[st.face] || []).push(i); });
  let centersOK = true;
  Object.keys(byFace).forEach(f => { const cs = byFace[f].filter(i => /center|fixed/.test(p.stickers[i].type)).map(i => s[i]); if (new Set(cs).size > 1) centersOK = false; });
  // edge groups: stickers of type wing/midge on a face grouped by the cube edge they sit on (two extreme coords)
  const groups = {};
  p.stickers.forEach((st, i) => {
    if (!/wing|midge/.test(st.type)) return;
    const pr = st.probe, h = N / 2 - 0.5;
    const axes = [0, 1, 2].filter(k => Math.abs(Math.abs(pr[k]) - h) < 1e-9).map(k => k + (pr[k] > 0 ? '+' : '-')).sort().join('');
    (groups[axes + st.face] = groups[axes + st.face] || []).push(i);
  });
  let unpaired = 0; const edgeKeys = {};
  Object.keys(groups).forEach(k => { const cols = groups[k].map(i => s[i]); if (new Set(cols).size > 1) unpaired++; });
  return { centersOK, unpairedRows: unpaired, solved: p.isSolved(s) };
}
module.exports.reduction = reduction;
// Last-layer report: for pieces in the top layer, which moved (by colour set) and which are mis-oriented (top sticker not U colour).
function ll(id, alg, opts) {
  opts = opts || {};
  if (!opts.noAuf && (id === 'minx' || /^\d/.test(id))) { // try every final U turn, keep the cleanest
    let best = null; const order = id === 'minx' ? 5 : 4;
    for (let k = 0; k < order; k++) { const r = ll(id, alg + ' U'.repeat(k), Object.assign({}, opts, { noAuf: true })); if (r.error) return r; const sc = r.outside * 100 + r.moved.corner + r.moved.edge + r.twisted.corner + r.twisted.edge; if (!best || sc < best.sc) best = Object.assign(r, { sc, auf: k }); }
    best.alg = alg; return best;
  }
  const p = D.get(id), s0 = p.solvedState(); let s;
  try { s = p.apply(s0, alg); } catch (e) { return { error: e.message }; }
  const Ui = p.faceIndex[opts.top || 'U'], m = p.spec.moves[opts.top || 'U'];
  const inTop = pc => { const st = p.stickers[pc.stickers[0]]; const d = st.probe[0] * m.axis[0] + st.probe[1] * m.axis[1] + st.probe[2] * m.axis[2]; return d > m.lo && d < m.hi; };
  const colorKey = (state, pc) => pc.stickers.map(i => state[i]).sort().join(',');
  const home = {}; p.pieces.forEach((pc, k) => { home[colorKey(s0, pc)] = k; });
  let outside = 0; const moved = { corner: 0, edge: 0, other: 0 }, twisted = { corner: 0, edge: 0 }, cycles = [];
  p.pieces.forEach((pc, k) => {
    const changed = pc.stickers.some(i => s[i] !== s0[i]);
    if (!changed) return;
    if (!inTop(pc)) { outside++; return; }
    const t = /corner/.test(pc.type) ? 'corner' : /edge|wing|midge/.test(pc.type) ? 'edge' : 'other';
    const from = home[colorKey(s, pc)];
    if (from !== k) moved[t]++;
    if (Ui !== undefined) { const topSt = pc.stickers.find(i => p.stickers[i].faceIdx === Ui); if (topSt !== undefined && s[topSt] !== Ui) twisted[t === 'corner' ? 'corner' : 'edge']++; }
    else if (from === k) twisted[t === 'corner' ? 'corner' : 'edge']++; // in place but turned
  });
  return { alg, outside, moved, twisted };
}
module.exports.ll = ll;
