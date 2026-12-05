// DFS for short megaminx algorithms that solve one slot while protecting already-solved layers.
const D = require('../js/puzzles/defs.js'); const m = D.get('minx'), n = m.n;
const ring1 = ['F', 'L', 'BL', 'BR', 'R'], ring2 = ['B', 'DBL', 'DBR', 'DL', 'DR'];
const fs = pc => pc.stickers.map(i => m.stickers[i].face).sort();
function layerOf(pc) { const f = fs(pc); if (f.includes('D')) return 5; if (f.includes('U')) return 1; const r1 = f.filter(x => ring1.includes(x)).length; if (pc.type === 'edge') return r1 === 2 ? 2 : r1 === 1 ? 3 : 4; if (pc.type === 'corner') return r1 === 2 ? 3 : 4; return 0; }
const task = process.argv[2], gens = process.argv[3].split(','), maxD = Number(process.argv[4] || 5);
const key = pc => fs(pc).join('');
let target, protect;
if (task === 'L4c') { target = p => key(p) === ['DL', 'DR', 'F'].sort().join(''); protect = p => layerOf(p) === 5 || (layerOf(p) === 4 && !target(p)); }
if (task === 'L4e') { target = p => key(p) === ['DL', 'DR'].sort().join(''); protect = p => layerOf(p) === 5 || (layerOf(p) === 4 && !target(p)); }
if (task === 'L4pair') { target = p => key(p) === ['DL', 'DR', 'F'].sort().join('') || key(p) === ['DL', 'DR'].sort().join(''); protect = p => layerOf(p) === 5 || (layerOf(p) === 4 && !target(p)); }
if (task === 'L4twist') { target = p => key(p) === ['DL', 'DR', 'F'].sort().join(''); protect = p => layerOf(p) === 5 || (layerOf(p) === 4 && !target(p)); }
if (task === 'L3e') { target = p => key(p) === ['DR', 'F'].sort().join(''); protect = p => layerOf(p) >= 4 || (layerOf(p) === 3 && p.type === 'edge' && !target(p)); }
if (task === 'L3eL') { target = p => key(p) === ['DL', 'F'].sort().join(''); protect = p => layerOf(p) >= 4 || (layerOf(p) === 3 && p.type === 'edge' && !target(p)); }
const prot = [], tgt = [];
m.pieces.forEach(pc => { if (target(pc)) tgt.push(pc); else if (protect(pc)) prot.push(pc); });
const protSt = [].concat(...prot.map(p => p.stickers)), tgtSt = [].concat(...tgt.map(p => p.stickers));
const pw = { '-1': '', '-2': '2', 1: "'", 2: "2'" }; // arrMap applies the inverse move, so names are inverted
const mv = []; gens.forEach(f => [1, -1, 2, -2].forEach(k => { const p = m.perm(f); let src = [...Array(n).keys()]; for (let r = 0; r < ((k % 5) + 5) % 5; r++) { const o = new Array(n); for (let i = 0; i < n; i++) o[p[i]] = src[i]; src = o; } const s2 = new Int32Array(n); for (let i = 0; i < n; i++) s2[src[i]] = i; mv.push({ f, name: f + pw[k], arrMap: src }); }));
// arrangement arr[slot] = original sticker id at that slot; apply move: new[p[i]] = arr[i]
const found = [];
function apply(arr, M) { const o = new Int32Array(n); for (let i = 0; i < n; i++) o[M.arrMap[i]] = arr[i]; return o; }
const path = [];
function dfs(arr, d, last) {
  if (d) {
    let ok = true; for (const i of protSt) if (arr[i] !== i) { ok = false; break; }
    if (ok) { let moved = tgtSt.some(i => arr[i] !== i); if (moved) { found.push(path.join(' ')); } }
  }
  if (d === maxD || found.length > 12) return;
  for (const M of mv) { if (M.f === last) continue; path.push(M.name); dfs(apply(arr, M), d + 1, M.f); path.pop(); }
}
const a0 = new Int32Array(n); for (let i = 0; i < n; i++) a0[i] = i;
for (let L = 1; L <= maxD && !found.length; L++) { const save = maxD; dfsL(L); }
function dfsL(L) { const old = found.length; (function rec(arr, d, last) { if (d === L) { let ok = true; for (const i of protSt) if (arr[i] !== i) { ok = false; break; } if (ok && tgtSt.some(i => arr[i] !== i) && (task !== 'L4twist' || tgtSt.every(i => tgtSt.includes(arr[i])))) found.push(path.join(' ')); return; } for (const M of mv) { if (M.f === last) continue; path.push(M.name); rec(apply(arr, M), d + 1, M.f); path.pop(); if (found.length > 20) return; } })(a0, 0, null); }
console.log(task, gens.join(''), found.slice(0, 20));
