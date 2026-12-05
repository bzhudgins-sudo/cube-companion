// Shortest ways from "star" shapes (bottom = 6 corners, top = 2 corners + 8 edges) to cube shape.
const S = require('../js/puzzles/sq1.js');
const ORD = [0, 3, -3, 1, -1, 2, -2, 6, 4, -4, 5, -5];
function shapeKey(s) { return S.shapeOf(s.top) + '|' + S.shapeOf(s.bot); }
function bfs(start, maxD) {
  let frontier = [{ s: start, path: [] }]; const seen = new Set([shapeKey(start)]);
  for (let d = 1; d <= maxD; d++) {
    const next = [];
    for (const n of frontier) for (const x of ORD) for (const y of ORD) {
      let t = S.turn(n.s, x, y); if (!S.canSlash(t)) continue; t = S.slash(t);
      const k = shapeKey(t); if (seen.has(k)) continue; seen.add(k);
      const path = n.path.concat([[x, y]]);
      if (S.isCubeShape(t)) return { path, end: t };
      next.push({ s: t, path });
    }
    frontier = next;
  }
}
// build a star state: bottom = six corners, top = two corners with `a` edges between them on one side
function star(a) {
  const corners = [0, 1, 2, 3, 4, 5, 6, 7], edges = [8, 9, 10, 11, 12, 13, 14, 15];
  const bot = []; for (let k = 0; k < 6; k++) { bot.push({ p: corners[k], h: 0 }); bot.push({ p: corners[k], h: 1 }); }
  const top = []; let e = 0;
  top.push({ p: corners[6], h: 0 }, { p: corners[6], h: 1 });
  for (let k = 0; k < a; k++) top.push({ p: edges[e++], h: 0 });
  top.push({ p: corners[7], h: 0 }, { p: corners[7], h: 1 });
  while (top.length < 12) top.push({ p: edges[e++], h: 0 });
  return { top, bot, mid: 0 };
}
function fmt(path) { return path.map(([x, y]) => (x || y ? '(' + x + ',' + y + ')' : '') + '/').join(''); }
const out = {};
for (let a = 0; a <= 4; a++) {
  // try every rotation of the top and bottom; keep the shortest/simplest
  let best = null;
  for (let rt = 0; rt < 12; rt++) for (let rb = 0; rb < 12; rb++) {
    const st = S.turn(star(a), rt, rb);
    if (!S.canSlash(st)) continue;
    const r = bfs(st, 6); if (!r) continue;
    const alg = fmt(r.path);
    const cost = r.path.length * 100 + r.path.reduce((s, [x, y]) => s + Math.abs(x) + Math.abs(y), 0) + (r.path[0][0] || r.path[0][1] ? 5 : 0);
    if (!best || cost < best.cost) best = { cost, alg, rt, rb };
  }
  const st = S.turn(star(a), best.rt, best.rb), end = S.apply(st, best.alg);
  console.log('gap', a, 'alg', best.alg, 'rot', best.rt, best.rb, 'cube', S.isCubeShape(end), 'top', S.shapeOf(st.top), 'bot', S.shapeOf(st.bot));
  out[a] = { alg: best.alg, rt: best.rt, rb: best.rb, top: S.shapeOf(st.top), bot: S.shapeOf(st.bot) };
}
require('fs').writeFileSync(__dirname + '/sq1-shapes.json', JSON.stringify(out, null, 1));
