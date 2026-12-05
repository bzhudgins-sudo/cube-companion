/* Cube Companion - 3x3 sticker model (works in browser and Node).
   Coordinates: x = right, y = up, z = toward viewer (front).
   Sticker order follows the Kociemba facelet string: U R F D L B, 9 each. */
(function (root) {
  'use strict';
  var FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  var NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  var COLOR_OF = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' }; // home face -> colour letter
  var FACE_OF_COLOR = { W: 'U', R: 'R', G: 'F', Y: 'D', O: 'L', B: 'B' };
  var HEX = { W: '#ffffff', Y: '#ffd500', G: '#009b48', B: '#0046ad', R: '#b71234', O: '#ff5800', X: '#8a8f98' };

  // grid position of sticker (row r, col c) on each face, viewed from outside
  function stickerPos(face, r, c) {
    var a = r - 1, b = c - 1; // -1..1
    switch (face) {
      case 'U': return [b, 1, a];
      case 'D': return [b, -1, -a];
      case 'F': return [b, -a, 1];
      case 'B': return [-b, -a, -1];
      case 'R': return [1, -a, -b];
      case 'L': return [-1, -a, b];
    }
  }
  var STICKERS = []; // {face, pos, normal}
  FACES.forEach(function (f) {
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++)
      STICKERS.push({ face: f, pos: stickerPos(f, r, c), normal: NORMALS[f].slice() });
  });
  function key(p, n) { return p.join(',') + '|' + n.join(','); }
  var INDEX = {};
  STICKERS.forEach(function (s, i) { INDEX[key(s.pos, s.normal)] = i; });

  function rot(v, axis, q) { // rotate vector by q quarter turns (+ = counter-clockwise looking from +axis)
    var x = v[0], y = v[1], z = v[2];
    q = ((q % 4) + 4) % 4;
    for (var i = 0; i < q; i++) {
      if (axis === 0) { var t = y; y = -z; z = t; }
      else if (axis === 1) { var t2 = z; z = -x; x = t2; }
      else { var t3 = x; x = -y; y = t3; }
    }
    return [x, y, z];
  }
  var permCache = {};
  // physical move: axis 0/1/2, layers array of -1/0/1, q quarter turns (+ = ccw seen from +axis)
  function perm(axis, layers, q) {
    var k = axis + ':' + layers.join('') + ':' + q;
    if (permCache[k]) return permCache[k];
    var p = new Array(54);
    for (var i = 0; i < 54; i++) {
      var s = STICKERS[i];
      if (layers.indexOf(s.pos[axis]) >= 0) p[i] = INDEX[key(rot(s.pos, axis, q), rot(s.normal, axis, q))];
      else p[i] = i;
    }
    permCache[k] = p;
    return p;
  }

  // Move table: letter -> [axis, layers, q for clockwise]
  var MOVES = {
    R: [0, [1], -1], L: [0, [-1], 1], M: [0, [0], 1], x: [0, [-1, 0, 1], -1], r: [0, [0, 1], -1], l: [0, [-1, 0], 1],
    U: [1, [1], -1], D: [1, [-1], 1], E: [1, [0], 1], y: [1, [-1, 0, 1], -1], u: [1, [0, 1], -1], d: [1, [-1, 0], 1],
    F: [2, [1], -1], B: [2, [-1], 1], S: [2, [0], -1], z: [2, [-1, 0, 1], -1], f: [2, [0, 1], -1], b: [2, [-1, 0], 1]
  };
  var ROTATIONS = { x: 1, y: 1, z: 1 };

  function parse(alg) {
    // returns [{base, amount, raw}] ; amount in {1,2,-1}; brackets/trigger markers ignored
    var out = [];
    var s = String(alg || '').replace(/[()\[\]]/g, ' ').replace(/[’`]/g, "'");
    var re = /([URFDLBMESxyzurfdlb])(w?)(2|3)?(')?(2)?/g, m;
    var cleaned = s.replace(/\b[rgb]:/g, ' ');
    while ((m = re.exec(cleaned))) {
      var base = m[1];
      if (m[2] === 'w') base = base.toLowerCase();
      var n = m[3] === '2' || m[5] === '2' ? 2 : m[3] === '3' ? 3 : 1;
      if (m[4]) n = -n;
      if (n === 3) n = -1; if (n === -3) n = 1; if (n === -2) n = 2;
      out.push({ base: base, amount: n, raw: m[0] });
    }
    return out;
  }
  function moveToString(m) { return m.base + (m.amount === 2 ? '2' : m.amount === -1 ? "'" : ''); }
  function invert(moves) { return moves.slice().reverse().map(function (m) { return { base: m.base, amount: m.amount === 2 ? 2 : -m.amount }; }); }
  function invertAlg(alg) { return invert(parse(alg)).map(moveToString).join(' '); }

  function solvedState() { var s = []; FACES.forEach(function (f) { for (var i = 0; i < 9; i++) s.push(f); }); return s; }
  function applyPerm(state, p) { var n = new Array(54); for (var i = 0; i < 54; i++) n[p[i]] = state[i]; return n; }
  function applyMove(state, m) { var t = MOVES[m.base]; return applyPerm(state, perm(t[0], t[1], t[2] * m.amount)); }
  // Literal application: rotations rotate the stickers (the way you actually hold the cube).
  function apply(state, alg) { var moves = typeof alg === 'string' ? parse(alg) : alg; moves.forEach(function (m) { state = applyMove(state, m); }); return state; }

  // Physical (rotation-free) conversion: returns list of {axis, layers, q} in the starting frame.
  function toPhysical(moves) {
    var frame = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; // current axes expressed in original coords
    var out = [];
    moves.forEach(function (m) {
      var t = MOVES[m.base];
      var v = frame[t[0]];
      var ax = v[0] !== 0 ? 0 : v[1] !== 0 ? 1 : 2, sign = v[ax];
      if (ROTATIONS[m.base]) {
        // rotate the frame itself
        var q = t[2] * m.amount;
        // F' = F * G^-1 : new frame[i] = F * (G^-1 e_i)
        frame = [0, 1, 2].map(function (i) {
          var e = [0, 0, 0]; e[i] = 1;
          var w = rot(e, t[0], -q);
          return [0, 1, 2].map(function (k) { return w[0] * frame[0][k] + w[1] * frame[1][k] + w[2] * frame[2][k]; });
        });
        return;
      }
      var layers = t[1].map(function (l) { return l * sign; });
      out.push({ axis: ax, layers: layers, q: t[2] * m.amount * sign });
    });
    return out;
  }
  function rotAbout(v, axisVec, q) { // axisVec is a signed unit basis vector
    var ax = axisVec[0] !== 0 ? 0 : axisVec[1] !== 0 ? 1 : 2;
    return rot(v, ax, q * axisVec[ax]);
  }
  function applyPhysical(state, phys) { phys.forEach(function (p) { state = applyPerm(state, perm(p.axis, p.layers, p.q)); }); return state; }
  function invertPhysical(phys) { return phys.slice().reverse().map(function (p) { return { axis: p.axis, layers: p.layers, q: -p.q }; }); }

  // Case state: the state you must be in so that `alg` (performed literally) solves it,
  // shown in the same orientation as `setup` (rotations from the standard WCA orientation).
  // Works for any algorithm, including slice, wide and rotation moves: try each of the 24 final
  // orientations and keep the one whose starting state has the centres where `setup` puts them.
  var ROT24 = ['', 'y', 'y2', "y'", 'x', 'x y', 'x y2', "x y'", 'x2', 'x2 y', 'x2 y2', "x2 y'", "x'", "x' y", "x' y2", "x' y'", 'z', 'z y', 'z y2', "z y'", "z'", "z' y", "z' y2", "z' y'"];
  var CENTRES = [4, 13, 22, 31, 40, 49];
  function caseState(alg, setup) {
    var s0 = apply(solvedState(), setup || ''), inv = invert(parse(alg));
    for (var i = 0; i < ROT24.length; i++) {
      var x = apply(apply(s0, ROT24[i]), inv);
      if (CENTRES.every(function (c) { return x[c] === s0[c]; })) return x;
    }
    return applyPhysical(s0, invertPhysical(toPhysical(parse(alg))));
  }

  // cubie helpers
  var CUBIE_STICKERS = {};
  STICKERS.forEach(function (s, i) { var k = s.pos.join(','); (CUBIE_STICKERS[k] = CUBIE_STICKERS[k] || []).push(i); });
  function pieceColors(state, i) { // sorted colour letters of the cubie that sticker i belongs to
    return CUBIE_STICKERS[STICKERS[i].pos.join(',')].map(function (j) { return COLOR_OF[state[j]]; }).sort().join('');
  }
  function normPiece(p) { return p.toUpperCase().split('').sort().join(''); }
  // mask: show = array of piece colour-sets (e.g. 'WB', 'WBR') or presets; returns colour letters array with X
  var PRESETS = {
    centers: ['W', 'Y', 'G', 'B', 'R', 'O'],
    wcross: ['WG', 'WB', 'WR', 'WO'],
    ycross: ['YG', 'YB', 'YR', 'YO'],
    wcorners: ['WGR', 'WGO', 'WBR', 'WBO'],
    ycorners: ['YGR', 'YGO', 'YBR', 'YBO'],
    middle: ['GR', 'GO', 'BR', 'BO'],
  };
  PRESETS.layer1 = PRESETS.wcross.concat(PRESETS.wcorners);
  PRESETS.f2l = PRESETS.layer1.concat(PRESETS.middle);
  PRESETS.all = PRESETS.f2l.concat(PRESETS.ycross, PRESETS.ycorners);
  function expandShow(show) {
    if (!show || show === 'all') return null;
    var set = {};
    PRESETS.centers.forEach(function (c) { set[c] = 1; });
    String(show).split(/[\s,]+/).filter(Boolean).forEach(function (tok) {
      var neg = tok[0] === '-'; if (neg) tok = tok.slice(1);
      var list = PRESETS[tok] || [tok];
      list.forEach(function (p) { if (neg) delete set[normPiece(p)]; else set[normPiece(p)] = 1; });
    });
    return set;
  }
  function colors(state, show, opts) {
    var set = expandShow(show);
    opts = opts || {};
    return state.map(function (f, i) {
      var c = COLOR_OF[f];
      if (opts.onlyColor) return c === opts.onlyColor ? c : 'X';
      if (!set) return c;
      return set[pieceColors(state, i)] ? c : 'X';
    });
  }

  function isSolved(state) { // solved in any orientation
    for (var f = 0; f < 6; f++) { var c = state[f * 9 + 4]; for (var i = 0; i < 9; i++) if (state[f * 9 + i] !== c) return false; }
    return true;
  }
  function toFacelets(state) { return state.join(''); }
  function fromFacelets(str) { return str.split(''); }

  // Validate a facelet string (centres in standard place). Returns null if ok, else an error message.
  var CORNERS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
  var EDGES = [[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14]];
  var CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
  var EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
  function validate(str) {
    if (!/^[URFDLB]{54}$/.test(str)) return 'Every sticker needs a colour.';
    var cnt = {}; for (var i = 0; i < 54; i++) cnt[str[i]] = (cnt[str[i]] || 0) + 1;
    for (var k = 0; k < 6; k++) if (cnt[FACES[k]] !== 9) return 'Each colour must appear exactly 9 times (' + colorName(COLOR_OF[FACES[k]]) + ' appears ' + (cnt[FACES[k]] || 0) + ').';
    for (var c = 0; c < 6; c++) if (str[c * 9 + 4] !== FACES[c]) return 'Centres must stay in their standard places (white top, green front).';
    var cp = [], co = [], ep = [], eo = [], seen = {};
    for (var a = 0; a < 8; a++) {
      var f = CORNERS[a].map(function (ix) { return str[ix]; });
      var ori = f.indexOf('U') >= 0 ? f.indexOf('U') : f.indexOf('D');
      if (ori < 0) return 'A corner piece has no white or yellow sticker - check corner ' + CORNER_NAMES[a] + '.';
      var c1 = f[(ori + 1) % 3], c2 = f[(ori + 2) % 3], found = -1;
      for (var j = 0; j < 8; j++) { var n = CORNER_NAMES[j]; if (n[1] === c1 && n[2] === c2) found = j; }
      if (found < 0) return 'Corner ' + CORNER_NAMES[a] + ' has a colour combination that does not exist on a real cube.';
      if (seen['c' + found]) return 'The same corner piece appears twice.'; seen['c' + found] = 1;
      cp.push(found); co.push(ori);
    }
    for (var e = 0; e < 12; e++) {
      var g = EDGES[e].map(function (ix) { return str[ix]; }), fe = -1, o = 0;
      for (var q = 0; q < 12; q++) {
        var nm = EDGE_NAMES[q];
        if (g[0] === nm[0] && g[1] === nm[1]) { fe = q; o = 0; }
        else if (g[0] === nm[1] && g[1] === nm[0]) { fe = q; o = 1; }
      }
      if (fe < 0) return 'Edge ' + EDGE_NAMES[e] + ' has a colour combination that does not exist on a real cube.';
      if (seen['e' + fe]) return 'The same edge piece appears twice.'; seen['e' + fe] = 1;
      ep.push(fe); eo.push(o);
    }
    if (co.reduce(function (s, v) { return s + v; }, 0) % 3) return 'One corner is twisted - this state cannot be solved (a corner was twisted in place).';
    if (eo.reduce(function (s, v) { return s + v; }, 0) % 2) return 'One edge is flipped - this state cannot be solved (an edge was flipped in place).';
    if (parity(cp) !== parity(ep)) return 'Two pieces are swapped - this state cannot be solved (it needs taking apart to fix).';
    return null;
  }
  function parity(p) { var n = 0; for (var i = 0; i < p.length; i++) for (var j = i + 1; j < p.length; j++) if (p[i] > p[j]) n++; return n % 2; }
  function colorName(c) { return { W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange', X: 'grey' }[c]; }

  function randomMoveScramble(n) {
    n = n || 25; var faces = ['U', 'D', 'L', 'R', 'F', 'B'], axisOf = { U: 0, D: 0, L: 1, R: 1, F: 2, B: 2 }, out = [], last = null, prev = null;
    while (out.length < n) {
      var f = faces[Math.floor(Math.random() * 6)];
      if (f === last) continue;
      if (prev && axisOf[f] === axisOf[last] && axisOf[f] === axisOf[prev] && f === prev) continue;
      out.push(f + ['', "'", '2'][Math.floor(Math.random() * 3)]); prev = last; last = f;
    }
    return out.join(' ');
  }

  var api = {
    FACES: FACES, STICKERS: STICKERS, COLOR_OF: COLOR_OF, FACE_OF_COLOR: FACE_OF_COLOR, HEX: HEX, MOVES: MOVES, PRESETS: PRESETS,
    parse: parse, moveToString: moveToString, invert: invert, invertAlg: invertAlg, solvedState: solvedState,
    apply: apply, applyMove: applyMove, toPhysical: toPhysical, applyPhysical: applyPhysical, invertPhysical: invertPhysical,
    caseState: caseState, colors: colors, pieceColors: pieceColors, isSolved: isSolved, toFacelets: toFacelets,
    fromFacelets: fromFacelets, validate: validate, colorName: colorName, randomMoveScramble: randomMoveScramble,
    CUBIE_STICKERS: CUBIE_STICKERS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CubeCore = api;
})(this);
