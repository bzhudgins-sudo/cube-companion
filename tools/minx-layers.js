// Megaminx layer report: which pieces an algorithm changes, grouped by spatial layer (white-on-top frame).
// L1 = U-face pieces, L2 = upper-ring edges, L3 = upper/lower-ring corners and edges, L4 = column pieces, L5 = D-face pieces.
const D = require('../js/puzzles/defs.js'); const m = D.get('minx');
const ring1 = ['F', 'L', 'BL', 'BR', 'R'], ring2 = ['B', 'DBL', 'DBR', 'DL', 'DR'];
function faceSet(pc) { return pc.stickers.map(i => m.stickers[i].face).sort(); }
function layerOf(pc) {
  const fs = faceSet(pc); if (fs.includes('D')) return 5; if (fs.includes('U')) return 1;
  const r1 = fs.filter(f => ring1.includes(f)).length, r2 = fs.filter(f => ring2.includes(f)).length;
  if (pc.type === 'edge') { if (r1 === 2) return 2; if (r2 === 2) return 4; return 3; }
  if (pc.type === 'corner') { if (r1 === 2) return 3; return 4; } return 0;
}
function check(alg, setup) {
  const s0 = m.apply(m.solvedState(), setup || ''); const s = m.apply(s0, alg); const ch = {};
  m.pieces.forEach(pc => { if (pc.stickers.some(i => s[i] !== s0[i])) { const k = 'L' + layerOf(pc) + pc.type[0]; (ch[k] = ch[k] || []).push(faceSet(pc).join('')); } });
  return ch;
}
module.exports = { check, layerOf };
if (require.main === module) for (const a of process.argv.slice(2)) console.log(a.padEnd(40), JSON.stringify(check(a)));
