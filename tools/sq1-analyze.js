// Describe what a Square-1 algorithm does to a solved puzzle (piece cycles, shape, middle).
const S = require('../js/puzzles/sq1.js');
const NAMES = ['UBR','URF','UFL','ULB','DBR','DRF','DFL','DLB','UR','UF','UL','UB','DR','DF','DL','DB'];
function where(s) { // piece -> location label (layer + first slot)
  const loc = {};
  ['top', 'bot'].forEach(L => s[L].forEach((x, i) => { if (x.h === 0) loc[x.p] = L[0] + i; }));
  return loc;
}
function analyze(alg) {
  let r; try { r = S.apply(S.solved(), alg); } catch (e) { return { alg, error: e.message }; }
  // allow a final layer turn to align
  let best = null;
  for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) {
    const t = S.turn(r, x, y), sol = S.solved();
    let d = 0; ['top', 'bot'].forEach(L => t[L].forEach((q, i) => { if (q.p !== sol[L][i].p || q.h !== sol[L][i].h) d++; }));
    if (!best || d < best.d) best = { d, x, y, t };
  }
  const t = best.t, sol = S.solved(), solLoc = where(sol), curLoc = where(t);
  const moved = [];
  for (let p = 0; p < 16; p++) if (curLoc[p] !== solLoc[p]) {
    const tgt = Object.keys(solLoc).find(q => solLoc[q] === curLoc[p]);
    moved.push(NAMES[p] + '->' + (tgt !== undefined ? NAMES[tgt] : curLoc[p]));
  }
  return { alg, cube: S.isCubeShape(r), mid: r.mid, align: [best.x > 6 ? best.x - 12 : best.x, best.y > 6 ? best.y - 12 : best.y], moved: moved.join(' ') };
}
module.exports = analyze;
if (require.main === module) process.argv.slice(2).forEach(a => console.log(JSON.stringify(analyze(a))));
