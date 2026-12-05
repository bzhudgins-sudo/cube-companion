/* Cube Companion - Square-1 model and drawing.
   Each layer has 12 slots of 30 degrees, numbered clockwise as seen from ABOVE, starting just right of the
   slice cut at the back (slots 0-5 = right half, which "/" flips). Bottom slots use the same angles (x-ray view).
   A slot holds {p: piece, h: half}. Corners fill two slots (h 0, 1), edges one. */
(function (root) {
  'use strict';
  var COL = { W: '#ffffff', Y: '#ffd500', G: '#009b48', B: '#0046ad', R: '#b71234', O: '#ff5800' };
  // pieces: U/D colour + side colour of each half (by slot angle in the solved state)
  var PIECES = [
    { ud: 'W', sides: ['B', 'R'] }, { ud: 'W', sides: ['R', 'G'] }, { ud: 'W', sides: ['G', 'O'] }, { ud: 'W', sides: ['O', 'B'] }, // 0-3 top corners
    { ud: 'Y', sides: ['B', 'R'] }, { ud: 'Y', sides: ['R', 'G'] }, { ud: 'Y', sides: ['G', 'O'] }, { ud: 'Y', sides: ['O', 'B'] }, // 4-7 bottom corners
    { ud: 'W', sides: ['R'] }, { ud: 'W', sides: ['G'] }, { ud: 'W', sides: ['O'] }, { ud: 'W', sides: ['B'] },                 // 8-11 top edges
    { ud: 'Y', sides: ['R'] }, { ud: 'Y', sides: ['G'] }, { ud: 'Y', sides: ['O'] }, { ud: 'Y', sides: ['B'] }                  // 12-15 bottom edges
  ];
  function isCorner(p) { return p < 8; }
  function layer(c0, e0) { // corner pieces c0..c0+3, edges e0..e0+3 in the solved pattern C C E C C E ...
    var out = [];
    for (var k = 0; k < 4; k++) { out.push({ p: c0 + k, h: 0 }); out.push({ p: c0 + k, h: 1 }); out.push({ p: e0 + k, h: 0 }); }
    return out;
  }
  function solved() { return { top: layer(0, 8), bot: layer(4, 12), mid: 0 }; }
  function clone(s) { return { top: s.top.slice(), bot: s.bot.slice(), mid: s.mid }; }
  function rot(arr, k) { var n = 12, out = new Array(n); for (var i = 0; i < n; i++) out[((i + k) % n + n) % n] = arr[i]; return out; }
  function sliceable(arr) { return !(arr[11].p === arr[0].p && isCorner(arr[0].p)) && !(arr[5].p === arr[6].p && isCorner(arr[5].p)); }
  function canSlash(s) { return sliceable(s.top) && sliceable(s.bot); }
  function turn(s, x, y) { var o = clone(s); o.top = rot(s.top, x); o.bot = rot(s.bot, -y); return o; }
  function slash(s) {
    if (!canSlash(s)) throw new Error('A / move is blocked here: a corner is in the way of the slice.');
    var o = clone(s);
    for (var i = 0; i < 6; i++) { o.top[i] = s.bot[5 - i]; o.bot[5 - i] = s.top[i]; }
    o.mid = s.mid ^ 1; return o;
  }
  function parse(alg) {
    var out = [], re = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|(-?\d+)\s*,\s*(-?\d+)|\//g, m, s = String(alg || '');
    while ((m = re.exec(s))) {
      if (m[0] === '/') out.push({ type: 'slash', text: '/' });
      else { var x = Number(m[1] != null ? m[1] : m[3]), y = Number(m[2] != null ? m[2] : m[4]); out.push({ type: 'turn', x: x, y: y, text: '(' + x + ',' + y + ')' }); }
    }
    return out;
  }
  function applyMove(s, mv) { return mv.type === 'slash' ? slash(s) : turn(s, mv.x, mv.y); }
  function apply(s, alg) { (typeof alg === 'string' ? parse(alg) : alg).forEach(function (mv) { s = applyMove(s, mv); }); return s; }
  function invert(alg) {
    return (typeof alg === 'string' ? parse(alg) : alg).slice().reverse().map(function (m) { return m.type === 'slash' ? m : { type: 'turn', x: -m.x, y: -m.y, text: '(' + (-m.x) + ',' + (-m.y) + ')' }; });
  }
  function toString(alg) { return alg.map(function (m) { return m.text; }).join('').replace(/\//g, ' / ').replace(/\s+/g, ' ').trim(); }
  function key(s) { return s.top.map(function (x) { return x.p.toString(16) + x.h; }).join('') + '|' + s.bot.map(function (x) { return x.p.toString(16) + x.h; }).join('') + '|' + s.mid; }
  function equal(a, b) { return key(a) === key(b); }
  function isSolved(s) {
    // solved up to turning the top and bottom layers
    if (s.mid) return false;
    for (var x = 0; x < 12; x++) for (var y = 0; y < 12; y++) { if (equal(turn(s, x, y), solved())) return true; }
    return false;
  }
  function firstHalf(arr, i) { return arr[(i + 1) % 12].p === arr[i].p; } // corner slot that comes first clockwise
  function shapeOf(arr) { return arr.map(function (x, i) { return isCorner(x.p) ? (firstHalf(arr, i) ? 'a' : 'b') : 'e'; }).join(''); }
  function isCubeShape(s) {
    function sq(a) { var str = shapeOf(a); for (var k = 0; k < 12; k++) { var r = str.slice(k) + str.slice(0, k); if (r === 'abeabeabeabe') return true; } return false; }
    return sq(s.top) && sq(s.bot);
  }

  /* ---------- drawing ---------- */
  var DARK = '#1b1d22', GREY = '#9aa0a6';
  function P(r, deg) { var a = deg * Math.PI / 180; return [r * Math.sin(a), -r * Math.cos(a)]; }
  function pts(a) { return a.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' '); }
  var RE = 1 / Math.cos(Math.PI / 12), RC = Math.SQRT2;
  function drawLayer(arr, cx, mask) {
    var out = '';
    function sh(p) { return [p[0] + cx, p[1]]; }
    function out1(a, b, c) { // side strip outside segment a-b
      var k = 1.18;
      return '<polygon points="' + pts([a, b, [b[0] * k, b[1] * k], [a[0] * k, a[1] * k]].map(sh)) + '" fill="' + c + '" stroke="' + DARK + '" stroke-width="0.04"/>';
    }
    for (var i = 0; i < 12; i++) {
      var x = arr[i], pc = PIECES[x.p], show = !mask || mask(x.p);
      var ud = show ? COL[pc.ud] : GREY, side = show ? COL[pc.sides[x.h]] : GREY;
      var a0 = 15 + 30 * i;
      if (isCorner(x.p)) {
        var fh = firstHalf(arr, i), cdir = fh ? a0 + 30 : a0; // direction of the corner tip
        var ep = fh ? P(RE, a0) : P(RE, a0 + 30), cp = P(RC, cdir);
        out += '<polygon points="' + pts([[0, 0], ep, cp].map(sh)) + '" fill="' + ud + '" stroke="' + DARK + '" stroke-width="0.04"/>';
        out += out1(ep, cp, side);
      } else {
        var e1 = P(RE, a0), e2 = P(RE, a0 + 30);
        out += '<polygon points="' + pts([[0, 0], e1, e2].map(sh)) + '" fill="' + ud + '" stroke="' + DARK + '" stroke-width="0.04"/>';
        out += out1(e1, e2, side);
      }
    }
    // re-outline whole pieces (hide the line between the two halves of a corner)
    var cut = [P(1.75, 15), P(1.75, 195)].map(sh);
    out += '<line x1="' + cut[0][0].toFixed(3) + '" y1="' + cut[0][1].toFixed(3) + '" x2="' + cut[1][0].toFixed(3) + '" y2="' + cut[1][1].toFixed(3) + '" stroke="#e11" stroke-width="0.05" stroke-dasharray="0.12 0.08" opacity="0.8"/>';
    return out;
  }
  function draw(s, opts) {
    opts = opts || {};
    var size = opts.size || 200, mask = opts.mask || null;
    var gap = 3.9, inner = drawLayer(s.top, 0, mask) + drawLayer(s.bot, gap, mask);
    // middle layer front view
    var my = 2.25, midLeft = '#009b48', midRight = s.mid ? '#0046ad' : '#009b48';
    inner += '<rect x="-1" y="' + my + '" width="0.72" height="0.34" fill="' + midLeft + '" stroke="' + DARK + '" stroke-width="0.04"/>' +
      '<rect x="-0.24" y="' + my + '" width="1.24" height="0.34" fill="' + midRight + '" stroke="' + DARK + '" stroke-width="0.04"/>' +
      '<text x="1.2" y="' + (my + 0.27) + '" font-size="0.3" fill="currentColor">' + (s.mid ? 'middle flipped' : 'middle OK') + '</text>';
    inner += '<text x="0" y="-1.95" font-size="0.32" text-anchor="middle" fill="currentColor">Top</text><text x="' + gap + '" y="-1.95" font-size="0.32" text-anchor="middle" fill="currentColor">Bottom (x-ray)</text>';
    var vb = [-1.9, -2.3, gap + 3.8, 4.9];
    var h = Math.round(size * vb[3] / vb[2]);
    return '<svg class="pz-svg sq1-svg" viewBox="' + vb.join(' ') + '" width="' + size + '" height="' + h + '" role="img" aria-label="' + (opts.label || 'Square-1 diagram') + '">' + inner + '</svg>';
  }

  var Sq1 = { PIECES: PIECES, COL: COL, solved: solved, clone: clone, turn: turn, slash: slash, canSlash: canSlash, parse: parse, apply: apply, applyMove: applyMove,
    invert: invert, toString: toString, key: key, equal: equal, isSolved: isSolved, isCubeShape: isCubeShape, shapeOf: shapeOf, firstHalf: firstHalf, isCorner: isCorner, draw: draw, kind: 'sq1' };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sq1; else root.Square1 = Sq1;
})(typeof self !== 'undefined' ? self : this);
