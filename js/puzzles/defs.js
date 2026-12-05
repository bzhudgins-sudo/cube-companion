/* Cube Companion - puzzle definitions: NxN cubes, Pyraminx, Megaminx (built on PuzzleGeo). */
(function (root) {
  'use strict';
  var Geo = root.PuzzleGeo || (typeof require !== 'undefined' ? require('./geo.js') : null);
  var V = Geo.v;
  var COLORS = { W: '#ffffff', Y: '#ffd500', G: '#009b48', B: '#0046ad', R: '#b71234', O: '#ff5800',
    P: '#7e3fb8', N: '#1d2f8f', LG: '#7ed957', SB: '#55b8f0', PK: '#f59ac4', OR: '#ff8c1a', GR: '#8a8f98', CR: '#f3e7b3', GD: '#e7b416', DG: '#0b7a3b', RD: '#d7262e' };

  function powerOf(suf, order) {
    if (!suf) return 1;
    if (suf === "'") return -1;
    if (suf === '2') return 2;
    if (suf === "2'") return -2;
    if (suf === '++') return 2;
    if (suf === '--') return -2;
    return 1;
  }
  function tokenizer(re, toMove) {
    return function (s) {
      var out = [], rest = s.replace(/[()\[\]]/g, ' ');
      rest.split(/\s+/).filter(Boolean).forEach(function (tok) {
        var m = re.exec(tok); if (!m) throw new Error('Cannot read move "' + tok + '"');
        out.push(Object.assign({ text: tok }, toMove(m)));
      });
      return out;
    };
  }

  /* ---------- NxN cubes ---------- */
  var FACES6 = [
    { name: 'U', normal: [0, 1, 0], color: COLORS.W, u: [1, 0, 0], v: [0, 0, 1] },
    { name: 'R', normal: [1, 0, 0], color: COLORS.R, u: [0, 0, -1], v: [0, -1, 0] },
    { name: 'F', normal: [0, 0, 1], color: COLORS.G, u: [1, 0, 0], v: [0, -1, 0] },
    { name: 'D', normal: [0, -1, 0], color: COLORS.Y, u: [1, 0, 0], v: [0, 0, -1] },
    { name: 'L', normal: [-1, 0, 0], color: COLORS.O, u: [0, 0, 1], v: [0, -1, 0] },
    { name: 'B', normal: [0, 0, -1], color: COLORS.B, u: [-1, 0, 0], v: [0, -1, 0] }
  ];
  var cache = {};
  function cube(N) {
    if (cache['c' + N]) return cache['c' + N];
    var h = N / 2, stickers = [];
    FACES6.forEach(function (f) {
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        var a = c - h + 0.5, b = r - h + 0.5;
        var ctr = V.add(V.mul(f.normal, h), V.add(V.mul(f.u, a), V.mul(f.v, b)));
        var poly = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(function (o) { return V.add(ctr, V.add(V.mul(f.u, o[0]), V.mul(f.v, o[1]))); });
        var probe = V.sub(ctr, V.mul(f.normal, 0.5));
        var ext = probe.filter(function (x) { return Math.abs(Math.abs(x) - (h - 0.5)) < 1e-9; }).length;
        var type = ext >= 3 ? 'corner' : ext === 2 ? 'edge' : 'center';
        if (N === 1) type = 'center';
        if (type === 'edge' && N % 2 === 1 && probe.some(function (x) { return Math.abs(x) < 1e-9; })) type = 'midge';
        else if (type === 'edge' && N > 3) type = 'wing';
        if (type === 'center' && N % 2 === 1 && probe.filter(function (x) { return Math.abs(x) < 1e-9; }).length === 2) type = 'fixed';
        stickers.push({ face: f.name, poly: poly, probe: probe, piece: probe.map(function (x) { return Math.round(x * 2); }).join(','), type: type, rc: [r, c] });
      }
    });
    var moves = {};
    FACES6.forEach(function (f) {
      for (var k = 1; k <= N; k++) moves[(k > 1 ? k : '') + f.name] = { axis: f.normal, angle: -Math.PI / 2, lo: h - k, hi: h - k + 1 };
      for (var n = 2; n < N; n++) moves[n + f.name + 'w'] = { axis: f.normal, angle: -Math.PI / 2, lo: h - n, hi: 1e9 };
      if (N === 2) moves['2' + f.name + 'w'] = moves[f.name] && { axis: f.normal, angle: -Math.PI / 2, lo: -1e9, hi: 1e9 };
    });
    moves.x = { axis: [1, 0, 0], angle: -Math.PI / 2, lo: -1e9, hi: 1e9 };
    moves.y = { axis: [0, 1, 0], angle: -Math.PI / 2, lo: -1e9, hi: 1e9 };
    moves.z = { axis: [0, 0, 1], angle: -Math.PI / 2, lo: -1e9, hi: 1e9 };
    if (N % 2 === 1) { // middle slices, SiGN style, for odd cubes
      moves.M = { axis: [-1, 0, 0], angle: -Math.PI / 2, lo: -0.5, hi: 0.5 };
      moves.E = { axis: [0, -1, 0], angle: -Math.PI / 2, lo: -0.5, hi: 0.5 };
      moves.S = { axis: [0, 0, 1], angle: -Math.PI / 2, lo: -0.5, hi: 0.5 };
    }
    var re = /^(\d*)([URFDLBxyzMES]|[urfdlb])(w?)(2'|2|')?$/;
    var p = new Geo.Puzzle({
      name: N + 'x' + N, faces: FACES6.map(function (f) { return { name: f.name, normal: f.normal, color: f.color }; }), stickers: stickers, moves: moves,
      netLayout: [{ center: 'F', ring: ['U', 'R', 'D', 'L', ['R', 'B']] }],
      parse: tokenizer(re, function (m) {
        var num = m[1] ? Number(m[1]) : 0, face = m[2], wide = !!m[3], name;
        if (/[urfdlb]/.test(face)) { face = face.toUpperCase(); wide = true; }
        if ('xyzMES'.indexOf(face) >= 0) name = face;
        else if (wide) { var n = num || 2; name = n >= N ? 'x' : n + face + 'w'; if (n >= N) throw new Error('Too wide for ' + N + 'x' + N); }
        else name = (num > 1 ? num : '') + face;
        if (!moves[name]) throw new Error('Move ' + m[0] + ' does not exist on the ' + N + 'x' + N);
        return { name: name, power: powerOf(m[4]), order: 4 };
      })
    });
    p.N = N; p.kind = 'cube';
    cache['c' + N] = p; return p;
  }

  /* ---------- Pyraminx ---------- */
  function pyraminx() {
    if (cache.pyra) return cache.pyra;
    var s3 = Math.sqrt(3), H = 2 * Math.sqrt(2 / 3);
    var raw = { U: [0, H, 0], L: [-1, 0, 1 / s3], R: [1, 0, 1 / s3], B: [0, 0, -2 / s3] };
    var cen = [0, H / 4, 0], VX = {};
    Object.keys(raw).forEach(function (k) { VX[k] = V.sub(raw[k], cen); });
    var R0 = Math.sqrt(V.dot(VX.U, VX.U));
    var FACES = [ // face name, its 3 vertices, colour
      { name: 'F', vs: ['U', 'L', 'R'], color: COLORS.G },
      { name: 'L', vs: ['U', 'B', 'L'], color: COLORS.R },
      { name: 'R', vs: ['U', 'R', 'B'], color: COLORS.B },
      { name: 'D', vs: ['L', 'B', 'R'], color: COLORS.Y }
    ];
    var stickers = [];
    FACES.forEach(function (f) {
      var A = VX[f.vs[0]], Bv = VX[f.vs[1]], Cv = VX[f.vs[2]];
      f.normal = V.norm(V.centroid([A, Bv, Cv]));
      function P(i, j) { return V.add(A, V.add(V.mul(V.sub(Bv, A), i / 3), V.mul(V.sub(Cv, A), j / 3))); }
      var names = f.vs;
      function nearestVertex(pt) { var best = null, bd = 1e9; names.forEach(function (n) { var d = V.sub(pt, VX[n]); d = V.dot(d, d); if (d < bd) { bd = d; best = n; } }); return best; }
      for (var i = 0; i < 3; i++) for (var j = 0; i + j < 3; j++) { // up triangles
        var poly = [P(i, j), P(i + 1, j), P(i, j + 1)], c = V.centroid(poly), type, piece;
        if ((i === 0 && j === 0) || (i === 2 && j === 0) || (i === 0 && j === 2)) { type = 'tip'; piece = 't' + nearestVertex(c); }
        else { // edge: which two vertices is it between?
          var two = names.slice().sort(function (a, b) { var da = V.sub(c, VX[a]), db = V.sub(c, VX[b]); return V.dot(da, da) - V.dot(db, db); }).slice(0, 2).sort();
          type = 'edge'; piece = 'e' + two.join('');
        }
        stickers.push({ face: f.name, poly: poly, type: type, piece: piece });
      }
      for (i = 0; i < 2; i++) for (j = 0; i + j < 2; j++) { // down triangles = centre pieces
        var dp = [P(i + 1, j), P(i, j + 1), P(i + 1, j + 1)];
        stickers.push({ face: f.name, poly: dp, type: 'center', piece: 'c' + nearestVertex(V.centroid(dp)) });
      }
    });
    var moves = {};
    ['U', 'L', 'R', 'B'].forEach(function (k) {
      var ax = V.norm(VX[k]);
      moves[k] = { axis: ax, angle: -2 * Math.PI / 3, lo: R0 / 9, hi: 1e9 };
      moves[k.toLowerCase()] = { axis: ax, angle: -2 * Math.PI / 3, lo: 5 * R0 / 9, hi: 1e9 };
    });
    var p = new Geo.Puzzle({
      name: 'Pyraminx', faces: FACES.map(function (f) { return { name: f.name, normal: f.normal, color: f.color }; }), stickers: stickers, moves: moves,
      netLayout: [{ center: 'F', up: [0, 1, 0], ring: ['L', 'R', 'D'] }],
      parse: tokenizer(/^([ULRBulrb])(')?$/, function (m) { return { name: m[1], power: m[2] ? -1 : 1, order: 3 }; })
    });
    p.kind = 'pyraminx'; p.vertices = VX;
    cache.pyra = p; return p;
  }

  /* ---------- Megaminx ---------- */
  var MEGA_FACES = ['U', 'F', 'L', 'BL', 'BR', 'R', 'D', 'B', 'DBR', 'DR', 'DL', 'DBL'];
  function megaminx() {
    if (cache.mega) return cache.mega;
    var ca = 1 / Math.sqrt(5), sa = 2 / Math.sqrt(5), normals = {};
    normals.U = [0, 1, 0]; normals.D = [0, -1, 0];
    var ring = ['F', 'L', 'BL', 'BR', 'R'], opp = { F: 'B', L: 'DBR', BL: 'DR', BR: 'DL', R: 'DBL' };
    ring.forEach(function (n, k) { var th = -72 * k * Math.PI / 180; normals[n] = [sa * Math.sin(th), ca, sa * Math.cos(th)]; normals[opp[n]] = V.mul(normals[n], -1); });
    var colors = { U: COLORS.W, F: COLORS.DG, L: COLORS.P, BL: COLORS.GD, BR: COLORS.N, R: COLORS.RD, D: COLORS.GR, B: COLORS.LG, DBR: COLORS.PK, DR: COLORS.CR, DL: COLORS.SB, DBL: COLORS.OR };
    var names = MEGA_FACES;
    // vertices: mutually adjacent triples
    function adj(a, b) { return Math.abs(V.dot(normals[a], normals[b]) - ca) < 1e-6; }
    function solve3(a, b, c) { // n.p = 1 for three normals
      var A = normals[a], B = normals[b], C = normals[c], bc = V.cross(B, C), ca2 = V.cross(C, A), ab = V.cross(A, B), det = V.dot(A, bc);
      return V.mul(V.add(V.add(bc, ca2), ab), 1 / det);
    }
    var verts = [];
    for (var i = 0; i < 12; i++) for (var j = i + 1; j < 12; j++) for (var k = j + 1; k < 12; k++) {
      var a = names[i], b = names[j], c = names[k];
      if (adj(a, b) && adj(b, c) && adj(a, c)) verts.push({ p: solve3(a, b, c), faces: [a, b, c] });
    }
    var D_FRAC = 0.5, stickers = [], tCut = null;
    function inter(p1, d1, p2, d2, n) { // intersect two lines in the plane with normal n
      var w = V.sub(p2, p1), cr = V.cross(d1, d2), den = V.dot(cr, n);
      var t = V.dot(V.cross(w, d2), n) / den; return V.add(p1, V.mul(d1, t));
    }
    function key(p) { return p.map(function (v) { return Math.round(v * 1000); }).join(','); }
    names.forEach(function (fn) {
      var n = normals[fn], c = n; // face centre at distance 1
      var vs = verts.filter(function (v) { return v.faces.indexOf(fn) >= 0; });
      var e1 = V.norm(V.sub(vs[0].p, c)), e2 = V.cross(n, e1);
      vs.sort(function (A, B) { var a1 = V.sub(A.p, c), b1 = V.sub(B.p, c); return Math.atan2(V.dot(a1, e2), V.dot(a1, e1)) - Math.atan2(V.dot(b1, e2), V.dot(b1, e1)); });
      var P = vs.map(function (v) { return v.p; });
      var apo = V.dot(V.sub(V.mul(V.add(P[0], P[1]), 0.5), c), V.norm(V.sub(V.mul(V.add(P[0], P[1]), 0.5), c)));
      var d = D_FRAC * apo, E = [], L = [];
      for (var q = 0; q < 5; q++) {
        var A = P[q], B = P[(q + 1) % 5], dir = V.norm(V.sub(B, A)), mid = V.mul(V.add(A, B), 0.5), inward = V.norm(V.sub(c, mid));
        E.push({ p: A, d: dir }); L.push({ p: V.add(A, V.mul(inward, d)), d: dir, inward: inward, mid: mid });
        // neighbour across this edge
      }
      if (tCut === null) { // threshold: dot of a neighbour's normal with a point on this face's cut line
        var nb = names.filter(function (o) { return o !== fn; }).sort(function (x, y) { return V.dot(normals[y], L[0].mid) - V.dot(normals[x], L[0].mid); })[0];
        tCut = V.dot(normals[nb], L[0].p);
      }
      function I(l1, l2) { return inter(l1.p, l1.d, l2.p, l2.d, n); }
      var Q = []; for (q = 0; q < 5; q++) Q.push(I(L[q], L[(q + 1) % 5])); // Q[q] near vertex q+1
      stickers.push({ face: fn, poly: Q.slice(), type: 'center', piece: 'c' + fn });
      for (q = 0; q < 5; q++) {
        var nq = (q + 1) % 5, pq = (q + 4) % 5;
        // corner at vertex q+1
        stickers.push({ face: fn, poly: [P[nq], I(L[q], E[nq]), Q[q], I(L[nq], E[q])], type: 'corner', piece: 'v' + key(P[nq]) });
        // edge on edge q
        stickers.push({ face: fn, poly: [I(L[pq], E[q]), I(L[nq], E[q]), Q[q], Q[pq]], type: 'edge', piece: 'e' + key(V.mul(V.add(P[q], P[nq]), 0.5)) });
      }
    });
    var moves = {};
    names.forEach(function (fn) { moves[fn] = { axis: normals[fn], angle: -2 * Math.PI / 5, lo: tCut - 1e-6, hi: 1e9 }; });
    moves['R++'] = { axis: normals.DBR, angle: -2 * Math.PI / 5, lo: -tCut + 1e-6, hi: 1e9 };
    moves['D++'] = { axis: normals.D, angle: -2 * Math.PI / 5, lo: -tCut + 1e-6, hi: 1e9 };
    moves.y = { axis: normals.U, angle: -2 * Math.PI / 5, lo: -1e9, hi: 1e9 };
    moves.flip = { axis: [1, 0, 0], angle: Math.PI, lo: -1e9, hi: 1e9 }; // white to the bottom (U <-> D, F <-> B)
    var re = /^(?:([RD])(\+\+|--)|(flip|DBR|DBL|DR|DL|BR|BL|[UFLRDBy])(2'|2|')?)$/;
    var p = new Geo.Puzzle({
      name: 'Megaminx', faces: names.map(function (fn) { return { name: fn, normal: normals[fn], color: colors[fn] }; }), stickers: stickers, moves: moves,
      netLayout: [{ center: 'U', ring: ['F', 'L', 'BL', 'BR', 'R'] }, { center: 'D', dx: 5.6, ring: ['B', 'DBL', 'DBR', 'DL', 'DR'] }],
      parse: tokenizer(re, function (m) {
        if (m[1]) return { name: m[1] + '++', power: m[2] === '++' ? 2 : -2, order: 5 };
        if (m[3] === 'flip') return { name: 'flip', power: 1, order: 2 };
        return { name: m[3], power: powerOf(m[4]), order: 5 };
      })
    });
    p.kind = 'megaminx'; p.tCut = tCut;
    cache.mega = p; return p;
  }

  var Defs = { COLORS: COLORS, cube: cube, pyraminx: pyraminx, megaminx: megaminx, MEGA_FACES: MEGA_FACES,
    get: function (id) { return id === '222' ? cube(2) : id === '333' ? cube(3) : id === '444' ? cube(4) : id === '555' ? cube(5) : id === 'pyram' ? pyraminx() : id === 'minx' ? megaminx() : null; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Defs; else root.PuzzleDefs = Defs;
})(typeof self !== 'undefined' ? self : this);
