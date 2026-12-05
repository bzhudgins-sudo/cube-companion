// Fast DFS over <R,U> megaminx sequences (depth up to ~13) for pure last-layer edge 3-cycles.
const D = require('../js/puzzles/defs.js');
const m = D.get('minx'), n = m.n;
const id = [...Array(n).keys()];
const perm = (f, k) => { const p = m.perm(f); let out = id.slice(); for (let r = 0; r < ((k % 5) + 5) % 5; r++) { const o = new Array(n); for (let i = 0; i < n; i++) o[p[i]] = out[i]; out = o; } return out; };
// moving perms as "slot j receives from slot src[j]"
const moves = [];
for (const f of ['R', 'U']) for (const k of [1, -1, 2, -2]) { const p = perm(f, k); const src = new Int32Array(n); for (let i = 0; i < n; i++) src[p[i]] = i; moves.push({ f, k, src, name: f + ({ 1: '', 2: '2', '-1': "'", '-2': "2'" })[k] }); }
const union = []; for (let i = 0; i < n; i++) if (moves.some(mv => mv.src[i] !== i)) union.push(i);
const mU = m.spec.moves.U, Ui = m.faceIndex.U;
const top = new Set(); m.stickers.forEach((s, i) => { const d = s.probe[0] * mU.axis[0] + s.probe[1] * mU.axis[1] + s.probe[2] * mU.axis[2]; if (d > mU.lo) top.add(i); });
const nonTopU = union.filter(i => !top.has(i));
const Ucyc = [0, 1, 2, 3, 4].map(k => { const p = perm('U', k); return p; });
const edgesTop = m.pieces.filter(pc => pc.type === 'edge' && top.has(pc.stickers[0]));
const cornersTop = m.pieces.filter(pc => pc.type === 'corner' && top.has(pc.stickers[0]));
const want = process.argv[2] || 'ep', maxD = Number(process.argv[3] || 13);
const found = [];
function check(arr, path) {
  for (const i of nonTopU) if (arr[i] !== i) return;
  for (let k = 0; k < 5; k++) {
    const p = Ucyc[k]; const a = new Int32Array(n); for (let i = 0; i < n; i++) a[p[i]] = arr[i];
    let me = 0, mc = 0, te = 0, tc = 0;
    for (const pc of edgesTop) { if (pc.stickers.every(i => a[i] === i)) continue; const set = pc.stickers; if (set.every(i => set.includes(a[i]))) te++; else me++; }
    for (const pc of cornersTop) { if (pc.stickers.every(i => a[i] === i)) continue; const set = pc.stickers; if (set.every(i => set.includes(a[i]))) tc++; else mc++; }
    const ok = want === 'ep' ? (me === 3 && !mc && !te && !tc) : want === 'cp' ? (mc === 3 && !me && !te && !tc) : want === 'eo' ? (te === 2 && !me && !mc && !tc) : (tc === 2 && !me && !mc && !te);
    if (ok) { found.push(path.join(' ') + (k ? '  +U^' + k : '')); return; }
  }
}
const arr0 = new Int32Array(n); for (let i = 0; i < n; i++) arr0[i] = i;
const stack = [];
function dfs(arr, depth, lastF) {
  if (found.length >= 4) return;
  if (depth && lastF === 'R') check(arr, stack);
  if (depth === maxD) return;
  for (const mv of moves) {
    if (mv.f === lastF || (depth === 0 && mv.f === 'U')) continue;
    const next = new Int32Array(arr); for (const j of union) next[j] = arr[mv.src[j]];
    stack.push(mv.name); dfs(next, depth + 1, mv.f); stack.pop();
  }
}
const t0 = Date.now();
dfs(arr0, 0, null);
console.log(want, 'depth<=', maxD, found, ((Date.now() - t0) / 1000).toFixed(1) + 's');
