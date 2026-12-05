// DFS over 2-generator <R,U> megaminx sequences to find pure last-layer 3-cycles (edges or corners).
const D = require('../js/puzzles/defs.js');
const m = D.get('minx'), s0 = m.solvedState(), n = m.n;
const P = {}; ['R', 'U'].forEach(f => { P[f] = {}; [1, 2, -1, -2].forEach(k => { let p = [...Array(n).keys()]; const st = m.applyMove(p, { name: f, power: k, order: 5 }); P[f][k] = st; }); });
// st arrays here hold "which original sticker is in this slot"
const Uperms = [0, 1, 2, 3, 4].map(k => m.applyMove([...Array(n).keys()], { name: 'U', power: k, order: 5 }));
const Ui = m.faceIndex.U, mU = m.spec.moves.U;
const topPieces = [], otherStickers = [];
m.pieces.forEach(pc => { const st = m.stickers[pc.stickers[0]]; const d = st.probe[0] * mU.axis[0] + st.probe[1] * mU.axis[1] + st.probe[2] * mU.axis[2]; if (d > mU.lo) topPieces.push(pc); else pc.stickers.forEach(i => otherStickers.push(i)); });
function compose(a, mv) { const o = new Array(n); for (let i = 0; i < n; i++) o[mv[i]] = a[i]; return o; } // apply move perm to arrangement
function classify(arr) {
  for (const i of otherStickers) if (arr[i] !== i) return null;
  let best = null;
  for (let k = 0; k < 5; k++) {
    const a = compose(arr, Uperms[k]);
    let movedC = 0, movedE = 0, twC = 0, twE = 0;
    for (const pc of topPieces) {
      const same = pc.stickers.every(i => a[i] === i); if (same) continue;
      const set = new Set(pc.stickers); const inPlace = pc.stickers.every(i => set.has(a[i]));
      if (pc.type === 'corner') { if (inPlace) twC++; else movedC++; } else if (pc.type === 'edge') { if (inPlace) twE++; else movedE++; }
    }
    const r = { k, movedC, movedE, twC, twE };
    if (!best || movedC + movedE + twC + twE < best.movedC + best.movedE + best.twC + best.twE) best = r;
  }
  return best;
}
const want = process.argv[2] || 'ep', maxD = Number(process.argv[3] || 11);
const found = []; const names = { 1: '', 2: '2', '-1': "'", '-2': "2'" };
function dfs(arr, depth, last, path) {
  if (depth > 0 && last === 'R') {
    const c = classify(arr);
    if (c) {
      const ok = want === 'ep' ? (c.movedE === 3 && c.movedC === 0 && c.twC === 0 && c.twE === 0) : want === 'cp' ? (c.movedC === 3 && c.movedE === 0 && c.twC === 0 && c.twE === 0) : (c.twC === 2 && c.movedC === 0 && c.movedE === 0 && c.twE === 0);
      if (ok) { found.push(path.join(' ') + (c.k ? ' U' + (c.k === 1 ? '' : c.k === 2 ? '2' : c.k === 3 ? "2'" : "'") : '')); if (found.length >= 6) throw 'done'; }
    }
  }
  if (depth === maxD) return;
  for (const f of ['R', 'U']) { if (f === last) continue; if (depth === 0 && f === 'U') continue;
    for (const k of [1, -1, 2, -2]) { path.push(f + names[k]); dfs(compose(arr, P[f][k]), depth + 1, f, path); path.pop(); } }
}
try { for (let d = 1; d <= maxD; d++) { dfs([...Array(n).keys()], 0, null, []); if (found.length) break; } } catch (e) { if (e !== 'done') throw e; }
// note: iterative loop re-runs with growing maxD would need maxD param; simple version uses fixed maxD
console.log(want, found);
