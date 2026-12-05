// BFS over Square-1 states projected to (colour, piece type) to find short colour-separation tools.
const S = require('../js/puzzles/sq1.js');
function proj(s) { // W/Y + c/e per slot (corner halves marked a/b)
  const f = arr => arr.map((x, i) => S.PIECES[x.p].ud + (S.isCorner(x.p) ? (S.firstHalf(arr, i) ? 'a' : 'b') : 'e')).join('');
  return f(s.top) + '|' + f(s.bot);
}
const ORD = [0, 3, -3, 1, -1, 2, -2, 6, 4, -4, 5, -5];
function search(goal, maxDepth) {
  let frontier = [{ s: S.solved(), path: '' }];
  const seen = new Set([proj(S.solved())]);
  const found = [];
  for (let d = 1; d <= maxDepth; d++) {
    const next = [];
    for (const n of frontier) {
      for (const x of ORD) for (const y of ORD) {
        let t = S.turn(n.s, x, y); if (!S.canSlash(t)) continue;
        t = S.slash(t);
        const k = proj(t); if (seen.has(k)) continue; seen.add(k);
        const path = n.path + ((x || y) ? '(' + x + ',' + y + ')' : '') + '/';
        // goal check: allow a final layer alignment
        if (S.isCubeShape(t) && goal(t)) found.push({ path, d });
        next.push({ s: t, path });
      }
    }
    if (found.length) return found;
    frontier = next;
    console.error('depth', d, 'states', next.length);
  }
  return found;
}
function countWrong(s) {
  let wc = 0, we = 0;
  s.top.forEach(x => { if (S.PIECES[x.p].ud !== 'W') { if (S.isCorner(x.p)) wc += 0.5; else we++; } });
  return { wc, we };
}
const which = process.argv[2] || 'corner';
const goals = {
  corner: s => { const c = countWrong(s); return c.wc === 1 && c.we === 0; },
  edge: s => { const c = countWrong(s); return c.wc === 0 && c.we === 1; },
  both: s => { const c = countWrong(s); return c.wc === 1 && c.we === 1; },
  edge2: s => { const c = countWrong(s); return c.wc === 0 && c.we === 2; },
  corner2: s => { const c = countWrong(s); return c.wc === 2 && c.we === 0; },
  any: s => { const c = countWrong(s); return (c.wc + c.we) > 0 && (c.wc + c.we) <= 2; },
};
const res = search(goals[which], Number(process.argv[3] || 6));
const analyze = require('./sq1-analyze.js');
res.slice(0, 12).forEach(r => console.log(JSON.stringify(analyze(r.path))));
