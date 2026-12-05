// Find colour-separation tools and report which slots they exchange.
const S = require('../js/puzzles/sq1.js');
const ORD = [0, 3, -3, 1, -1, 2, -2, 6, 4, -4, 5, -5];
const SLOTNAME = { 0: 'back-right corner', 2: 'right edge', 3: 'front-right corner', 5: 'front edge', 6: 'front-left corner', 8: 'left edge', 9: 'back-left corner', 11: 'back edge' };
function proj(s) { const f = arr => arr.map((x, i) => S.PIECES[x.p].ud + (S.isCorner(x.p) ? (S.firstHalf(arr, i) ? 'a' : 'b') : 'e')).join(''); return f(s.top) + '|' + f(s.bot); }
function alignCanon(t) { // turn layers so the state is in the standard cube orientation (pattern abe...)
  for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) { const u = S.turn(t, x, y); if (S.shapeOf(u.top) === 'abeabeabeabe' && S.shapeOf(u.bot) === 'abeabeabeabe') return [x > 6 ? x - 12 : x, y > 6 ? y - 12 : y]; }
}
function exchanged(alg) {
  const start = S.solved(); const end = S.apply(start, alg);
  const res = { down: [], up: [] };
  const locEnd = {}; ['top', 'bot'].forEach(L => end[L].forEach((x, i) => { if (!(x.p in locEnd) || S.firstHalf(end[L], i)) locEnd[x.p] = L; }));
  ['top', 'bot'].forEach(L => start[L].forEach((x, i) => { if (x.h !== 0) return; if (locEnd[x.p] !== L) res[L === 'top' ? 'down' : 'up'].push(SLOTNAME[i]); }));
  return res;
}
function search(goal, maxDepth, limit) {
  let frontier = [{ s: S.solved(), path: '' }]; const seen = new Set([proj(S.solved())]); const found = [];
  for (let d = 1; d <= maxDepth; d++) {
    const next = [];
    for (const n of frontier) for (const x of ORD) for (const y of ORD) {
      let t = S.turn(n.s, x, y); if (!S.canSlash(t)) continue; t = S.slash(t);
      const k = proj(t); if (seen.has(k)) continue; seen.add(k);
      const path = n.path + ((x || y) ? '(' + x + ',' + y + ')' : '') + '/';
      if (S.isCubeShape(t) && goal(t)) { const a = alignCanon(t); found.push(path + ((a[0] || a[1]) ? '(' + a[0] + ',' + a[1] + ')' : '')); }
      next.push({ s: t, path });
    }
    if (found.length >= limit) break;
    frontier = next;
  }
  return found;
}
function wrong(s) { let wc = 0, we = 0; s.top.forEach(x => { if (S.PIECES[x.p].ud !== 'W') { if (S.isCorner(x.p)) wc += 0.5; else we++; } }); return { wc, we }; }
const goals = { corner1: s => { const c = wrong(s); return c.wc === 1 && c.we === 0; }, corner2: s => { const c = wrong(s); return c.wc === 2 && c.we === 0; },
  edge1: s => { const c = wrong(s); return c.wc === 0 && c.we === 1; }, edge2: s => { const c = wrong(s); return c.wc === 0 && c.we === 2; } };
const g = process.argv[2];
search(goals[g], Number(process.argv[3] || 5), 40).forEach(a => { const e = exchanged(a); const end = S.apply(S.solved(), a); console.log(a.padEnd(48), 'mid', end.mid, 'down:', e.down.join(','), '| up:', e.up.join(',')); });
