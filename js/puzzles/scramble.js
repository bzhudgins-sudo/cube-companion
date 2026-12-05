/* Cube Companion - scramblers for every timer puzzle.
   2x2 and Pyraminx: random-state (a full distance table is built from the puzzle geometry, a state is drawn
   uniformly from all reachable states, and the scramble is the reverse of an optimal solution).
   4x4, 5x5, Megaminx, Square-1: random-move, in WCA notation. 3x3 is handled by the cube.js worker. */
(function (root) {
  'use strict';
  var Geo = root.PuzzleGeo || (typeof require !== 'undefined' ? require('./geo.js') : null);
  var Defs = root.PuzzleDefs || (typeof require !== 'undefined' ? require('./defs.js') : null);
  var Sq1 = root.Square1 || (typeof require !== 'undefined' ? require('./sq1.js') : null);
  var V = Geo.v;
  function rnd(n) { return Math.floor(Math.random() * n); }

  /* ---------- coordinate solver built from a geometric puzzle ---------- */
  function factorial(n) { var f = 1; for (var i = 2; i <= n; i++) f *= i; return f; }
  function permIndex(a) { var n = a.length, idx = 0; for (var i = 0; i < n; i++) { var c = 0; for (var j = i + 1; j < n; j++) if (a[j] < a[i]) c++; idx = idx * (n - i) + c; } return idx; }
  function permFromIndex(idx, n) {
    var digits = new Array(n); for (var i = n - 1; i >= 0; i--) { digits[i] = idx % (n - i); idx = Math.floor(idx / (n - i)); }
    var pool = []; for (i = 0; i < n; i++) pool.push(i);
    return digits.map(function (d) { return pool.splice(d, 1)[0]; });
  }
  // moves: [{name, power, text}] ; groups: [{type, ori}] piece types to track (ori = stickers per piece)
  function CoordSolver(puzzle, moves, permTypes, oriTypes) {
    var self = this;
    this.p = puzzle; this.moves = moves;
    // slots: pieces moved by at least one move, of the chosen types
    function movedPieces(types) {
      return puzzle.pieces.map(function (pc, i) { return i; }).filter(function (i) {
        var pc = puzzle.pieces[i]; if (types.indexOf(pc.type) < 0) return false;
        return moves.some(function (mv) { var pm = puzzle.perm(mv.name); return pc.stickers.some(function (s) { return pm[s] !== s; }); });
      });
    }
    function orderStickers(pc) { // cyclic order around the piece's outward direction
      var c = [0, 0, 0]; pc.stickers.forEach(function (s) { c = V.add(c, puzzle.stickers[s].center); });
      var n = V.norm(c), list = pc.stickers.slice();
      var ref = V.norm(V.sub(puzzle.stickers[list[0]].center, V.mul(n, V.dot(puzzle.stickers[list[0]].center, n))));
      var ref2 = V.cross(n, ref);
      list.sort(function (a, b) {
        function ang(s) { var q = puzzle.stickers[s].center; return Math.atan2(V.dot(q, ref2), V.dot(q, ref)); }
        return ang(a) - ang(b);
      });
      var lo = list.indexOf(Math.min.apply(null, list)); return list.slice(lo).concat(list.slice(0, lo));
    }
    function buildGroup(types, withPerm) {
      var slots = movedPieces(types), k = puzzle.pieces[slots[0]].stickers.length;
      var ordered = slots.map(function (i) { return orderStickers(puzzle.pieces[i]); });
      var stickerSlot = {}; ordered.forEach(function (lst, si) { lst.forEach(function (s, t) { stickerSlot[s] = [si, t]; }); });
      // per move: dest slot and twist for each slot (applied power times)
      var tables = moves.map(function (mv) {
        var st = puzzle.applyMove(puzzle.stickers.map(function (_, i) { return i; }), mv); // st[j] = sticker id now at slot j
        var where = {}; st.forEach(function (orig, pos) { where[orig] = pos; });
        return ordered.map(function (lst) { var to = stickerSlot[where[lst[0]]]; return { dest: to[0], twist: to[1] }; });
      });
      return { slots: slots, k: k, n: slots.length, tables: tables };
    }
    this.pg = buildGroup(permTypes, true);
    this.og = oriTypes ? buildGroup(oriTypes, false) : null;
    var pg = this.pg, og = this.og, M = moves.length;
    // perm + ori of the perm group, ori of the second group
    this.nPerm = factorial(pg.n); this.nOri = Math.pow(pg.k, pg.n); this.nOri2 = og ? Math.pow(og.k, og.n) : 1;
    // move tables
    var permMove = new Int32Array(this.nPerm * M), oriMove = new Int32Array(this.nOri * M), ori2Move = new Int32Array(this.nOri2 * M);
    for (var pi = 0; pi < this.nPerm; pi++) {
      var a = permFromIndex(pi, pg.n);
      for (var m = 0; m < M; m++) { var b = new Array(pg.n); for (var s = 0; s < pg.n; s++) b[pg.tables[m][s].dest] = a[s]; permMove[pi * M + m] = permIndex(b); }
    }
    function decode(idx, base, n) { var o = new Array(n); for (var i = n - 1; i >= 0; i--) { o[i] = idx % base; idx = Math.floor(idx / base); } return o; }
    function encode(o, base) { var idx = 0; for (var i = 0; i < o.length; i++) idx = idx * base + o[i]; return idx; }
    for (var oi = 0; oi < this.nOri; oi++) {
      var o = decode(oi, pg.k, pg.n);
      for (m = 0; m < M; m++) { var o2 = new Array(pg.n); for (s = 0; s < pg.n; s++) { var t = pg.tables[m][s]; o2[t.dest] = (o[s] + t.twist) % pg.k; } oriMove[oi * M + m] = encode(o2, pg.k); }
    }
    if (og) for (oi = 0; oi < this.nOri2; oi++) {
      var q = decode(oi, og.k, og.n);
      for (m = 0; m < M; m++) { var q2 = new Array(og.n); for (s = 0; s < og.n; s++) { var t2 = og.tables[m][s]; q2[t2.dest] = (q[s] + t2.twist) % og.k; } ori2Move[oi * M + m] = encode(q2, og.k); }
    }
    this.permMove = permMove; this.oriMove = oriMove; this.ori2Move = ori2Move;
    // BFS distance table
    var N = this.nPerm * this.nOri * this.nOri2, dist = new Uint8Array(N).fill(255);
    var no = this.nOri, no2 = this.nOri2;
    function idx(p, o, o2) { return (p * no + o) * no2 + o2; }
    var solvedIdx = idx(0, 0, 0); dist[solvedIdx] = 0;
    var frontier = new Int32Array([solvedIdx]), depth = 0, count = 1;
    while (frontier.length) {
      var next = [];
      for (var f = 0; f < frontier.length; f++) {
        var x = frontier[f], o2v = x % no2, rest = (x - o2v) / no2, ov = rest % no, pv = (rest - ov) / no;
        for (m = 0; m < M; m++) {
          var y = idx(permMove[pv * M + m], oriMove[ov * M + m], ori2Move[o2v * M + m]);
          if (dist[y] === 255) { dist[y] = depth + 1; next.push(y); count++; }
        }
      }
      frontier = next; depth++;
    }
    this.dist = dist; this.reachable = count; this.maxDepth = depth - 1; this.N = N;
  }
  CoordSolver.prototype.randomState = function (minDist) {
    for (var tries = 0; tries < 100000; tries++) {
      var i = rnd(this.N);
      if (this.dist[i] !== 255 && this.dist[i] >= (minDist || 0)) return i;
    }
    throw new Error('no state');
  };
  CoordSolver.prototype.solve = function (i) {
    var M = this.moves.length, no = this.nOri, no2 = this.nOri2, path = [];
    while (this.dist[i] > 0) {
      var o2v = i % no2, rest = (i - o2v) / no2, ov = rest % no, pv = (rest - ov) / no, d = this.dist[i], done = false;
      for (var m = 0; m < M && !done; m++) {
        var y = (this.permMove[pv * M + m] * no + this.oriMove[ov * M + m]) * no2 + this.ori2Move[o2v * M + m];
        if (this.dist[y] === d - 1) { path.push(m); i = y; done = true; }
      }
      if (!done) throw new Error('solver stuck');
    }
    return path;
  };
  function inverseText(moves, path) { // scramble = inverse of the solution
    return path.slice().reverse().map(function (m) { var mv = moves[m]; return mv.inv; }).join(' ');
  }

  /* ---------- 2x2 (random-state, R U F, at least 4 moves) ---------- */
  var solvers = {};
  function moveSet(faces, powers, order) {
    var out = [];
    faces.forEach(function (f) { powers.forEach(function (k) {
      var suf = k === 1 ? '' : k === -1 ? "'" : '2';
      var inv = -k, isuf = ((inv % order) + order) % order === 1 ? '' : ((inv % order) + order) % order === order - 1 ? "'" : '2';
      out.push({ name: f, power: k, order: order, text: f + suf, inv: f + isuf });
    }); });
    return out;
  }
  function solver222() {
    if (!solvers.c222) solvers.c222 = new CoordSolver(Defs.cube(2), moveSet(['R', 'U', 'F'], [1, 2, -1], 4), ['corner'], null);
    return solvers.c222;
  }
  function scramble222() {
    var S = solver222(), st = S.randomState(4);
    return inverseText(S.moves, S.solve(st));
  }
  /* ---------- Pyraminx (random-state, at least 6 moves, plus random tips) ---------- */
  function solverPyra() {
    if (!solvers.pyra) solvers.pyra = new CoordSolver(Defs.pyraminx(), moveSet(['U', 'L', 'R', 'B'], [1, -1], 3), ['edge'], ['center']);
    return solvers.pyra;
  }
  function scramblePyra() {
    var S = solverPyra(), st = S.randomState(6);
    var s = inverseText(S.moves, S.solve(st));
    var tips = ['u', 'l', 'r', 'b'].map(function (t) { var k = rnd(3); return k === 0 ? '' : k === 1 ? t : t + "'"; }).filter(Boolean);
    return (s + ' ' + tips.join(' ')).trim();
  }
  /* ---------- random-move NxN ---------- */
  function randomMoveNxN(N, len) {
    var faces = N >= 5 ? ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw'] : ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Rw', 'Fw'];
    var axis = { U: 0, D: 0, L: 1, R: 1, F: 2, B: 2 }, out = [], lastAxis = -1, usedOnAxis = [];
    while (out.length < len) {
      var f = faces[rnd(faces.length)], ax = axis[f[0]];
      if (ax === lastAxis) { if (usedOnAxis.indexOf(f) >= 0) continue; } else { usedOnAxis = []; }
      usedOnAxis.push(f); lastAxis = ax;
      out.push(f + ['', "'", '2'][rnd(3)]);
    }
    return out.join(' ');
  }
  /* ---------- Megaminx (Pochmann style, as TNoodle) ---------- */
  function scrambleMinx() {
    var lines = [];
    for (var i = 0; i < 7; i++) {
      var line = [], dir = 0;
      for (var j = 0; j < 10; j++) { dir = rnd(2); line.push((j % 2 === 0 ? 'R' : 'D') + (dir === 0 ? '++' : '--')); }
      line.push(dir === 0 ? 'U' : "U'");
      lines.push(line.join(' '));
    }
    return lines.join('\n');
  }
  /* ---------- Square-1 (random-move, every / is legal) ---------- */
  function scrambleSq1(slashes) {
    var s = Sq1.solved(), parts = [];
    for (var n = 0; n < (slashes || 20); n++) {
      var opts = [];
      for (var x = -5; x <= 6; x++) for (var y = -5; y <= 6; y++) {
        if (x === 0 && y === 0 && n > 0) continue;
        if (Sq1.canSlash(Sq1.turn(s, x, y))) opts.push([x, y]);
      }
      var c = opts[rnd(opts.length)];
      s = Sq1.slash(Sq1.turn(s, c[0], c[1]));
      parts.push((c[0] || c[1]) ? '(' + c[0] + ',' + c[1] + ')' : '');
    }
    return parts.map(function (p) { return p + ' /'; }).join(' ').replace(/^\s*\//, '/').replace(/\s+/g, ' ').trim();
  }

  var PUZZLES = {
    '222': { name: '2x2', kind: 'random-state', gen: scramble222 },
    '333': { name: '3x3', kind: 'random-state' },
    '444': { name: '4x4', kind: 'random moves', gen: function () { return randomMoveNxN(4, 40); } },
    '555': { name: '5x5', kind: 'random moves', gen: function () { return randomMoveNxN(5, 60); } },
    pyram: { name: 'Pyraminx', kind: 'random-state', gen: scramblePyra },
    sq1: { name: 'Square-1', kind: 'random moves', gen: function () { return scrambleSq1(20); } },
    minx: { name: 'Megaminx', kind: 'random moves', gen: scrambleMinx }
  };
  // a quick fallback for 2x2 / Pyraminx when tables are not ready yet
  function quick(id) {
    if (id === '222') { var out = [], last = ''; while (out.length < 11) { var f = 'RUF'[rnd(3)]; if (f === last) continue; last = f; out.push(f + ['', "'", '2'][rnd(3)]); } return out.join(' '); }
    if (id === 'pyram') { var o = [], l = ''; while (o.length < 11) { var g = 'ULRB'[rnd(4)]; if (g === l) continue; l = g; o.push(g + (rnd(2) ? "'" : '')); } return o.join(' '); }
    return PUZZLES[id].gen();
  }
  var API = { PUZZLES: PUZZLES, generate: function (id) { return PUZZLES[id].gen(); }, quick: quick, CoordSolver: CoordSolver,
    solver222: solver222, solverPyra: solverPyra, randomMoveNxN: randomMoveNxN, scrambleSq1: scrambleSq1, scrambleMinx: scrambleMinx };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PuzzleScramble = API;
})(typeof self !== 'undefined' ? self : this);
