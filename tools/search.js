// Find short move sequences: node tools/search.js
const C = require('../js/cube-core.js');
function piecesSolved(st, ref, pieces) {
  const want = new Set(pieces.map(p => p.split('').sort().join('')));
  for (let i = 0; i < 54; i++) { if (want.has(C.pieceColors(ref, i)) && st[i] !== ref[i]) return false; }
  return true;
}
function search(start, goal, moves, maxDepth) {
  const res = [];
  function dfs(st, path, d, lastFace) {
    if (goal(st)) { res.push(path.join(' ')); return true; }
    if (d === 0) return false;
    for (const m of moves) { if (m[0] === lastFace) continue; if (dfs(C.apply(st, m), path.concat(m), d - 1, m[0]) && res.length > 5) return true; }
    return false;
  }
  for (let d = 1; d <= maxDepth && !res.length; d++) dfs(start, [], d, null);
  return res;
}
module.exports = { search, piecesSolved };
if (require.main === module) {
  const S = C.solvedState();
  const all = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
  const cross = ['WG', 'WR', 'WB', 'WO'];
  // Case: WG edge at DF with white facing front, other cross solved. Build by literal moves from solved: F' U' R ... just try candidate algs
  const cands = ["F2", "F", "F'", "D' R F' R'", "D R' F R", "F' U' R U", "F U' R U", "F' U L' U'", "D' L' F L", "D R' F R F2", "F D R F' R'"];
  for (const a of cands) {
    const cs = C.caseState(a, '');
    const others = cross.filter(p => p !== 'WG');
    console.log(a.padEnd(14), 'others intact in case:', piecesSolved(cs, S, others), ' WG solved after:', piecesSolved(C.apply(cs, a), S, ['WG']), ' WG solved in case:', piecesSolved(cs,S,['WG']));
  }
  // swapped cross edges WG <-> WR (adjacent), white up
  let st = S.slice();
  // construct: take state where UF and UR edges swapped: use T-perm and ignore corners
  st = C.caseState("R U R' U' R' F R2 U' R' U' R U R' F'", ''); // T-perm swaps UL/UR edges -> pick pieces
  const fix = search(st, s => piecesSolved(s, S, cross), all, 6);
  console.log('swap fix (UL<->UR):', fix.slice(0, 6));
}
