/* Cube Companion - generic "geometric" twisty-puzzle engine.
   A puzzle is a set of flat stickers in 3D. A move rotates every sticker whose probe point lies in a slab
   (lo < dot(probe, axis) < hi) about that axis. Move permutations are worked out once from the geometry,
   so the same code drives NxN cubes, the Pyraminx and the Megaminx. */
(function (root) {
  'use strict';
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; }
  function rotate(p, axis, ang) { // Rodrigues, axis unit, right-hand rule
    var c = Math.cos(ang), s = Math.sin(ang), k = axis, d = dot(k, p), x = cross(k, p);
    return [p[0] * c + x[0] * s + k[0] * d * (1 - c), p[1] * c + x[1] * s + k[1] * d * (1 - c), p[2] * c + x[2] * s + k[2] * d * (1 - c)];
  }
  function centroid(poly) { var c = [0, 0, 0]; poly.forEach(function (p) { c = add(c, p); }); return mul(c, 1 / poly.length); }
  function key(p) { return p.map(function (v) { return Math.round(v * 1000); }).join(','); }

  /* spec: { faces:[{name,normal,color}], stickers:[{face, poly:[p3..], probe?:p3, piece:'key', type:'corner'|..}],
             moves: {name:{axis, angle, lo, hi}}, parse(str)->[{name, power, text}] } */
  function Puzzle(spec) {
    var self = this;
    this.spec = spec; this.name = spec.name;
    this.faces = spec.faces; this.faceIndex = {};
    spec.faces.forEach(function (f, i) { self.faceIndex[f.name] = i; f.normal = norm(f.normal); });
    this.stickers = spec.stickers.map(function (s) {
      var c = centroid(s.poly);
      return { face: s.face, faceIdx: self.faceIndex[s.face], poly: s.poly, center: c, probe: s.probe || c, piece: s.piece, type: s.type };
    });
    this.n = this.stickers.length;
    var lookup = {}; this.stickers.forEach(function (s, i) { lookup[key(s.center)] = i; });
    this._lookup = lookup;
    // pieces
    var pieces = {}, plist = [];
    this.stickers.forEach(function (s, i) { if (!(s.piece in pieces)) { pieces[s.piece] = plist.length; plist.push({ key: s.piece, type: s.type, stickers: [] }); } plist[pieces[s.piece]].stickers.push(i); s.pieceIdx = pieces[s.piece]; });
    this.pieces = plist;
    this.solved = this.stickers.map(function (s) { return s.faceIdx; });
    this._perm = {};
  }
  Puzzle.prototype.solvedState = function () { return this.solved.slice(); };
  // permutation for a base move: perm[i] = where sticker i goes
  Puzzle.prototype.perm = function (name) {
    if (this._perm[name]) return this._perm[name];
    var m = this.spec.moves[name]; if (!m) throw new Error('Unknown move ' + name + ' on ' + this.name);
    var axis = norm(m.axis), self = this, p = new Array(this.n);
    this.stickers.forEach(function (s, i) {
      var d = dot(s.probe, axis);
      if (d > m.lo && d < m.hi) {
        var j = self._lookup[key(rotate(s.center, axis, m.angle))];
        if (j === undefined) throw new Error('Geometry mismatch for move ' + name);
        p[i] = j;
      } else p[i] = i;
    });
    this._perm[name] = p; return p;
  };
  Puzzle.prototype.applyMove = function (state, mv) {
    var p = this.perm(mv.name), k = ((mv.power % mv.order) + mv.order) % mv.order, s = state;
    for (var r = 0; r < k; r++) { var o = new Array(s.length); for (var i = 0; i < s.length; i++) o[p[i]] = s[i]; s = o; }
    return s;
  };
  Puzzle.prototype.parse = function (alg) { return this.spec.parse(String(alg || '')); };
  Puzzle.prototype.apply = function (state, alg) {
    var self = this, s = state.slice();
    (typeof alg === 'string' ? this.parse(alg) : alg).forEach(function (mv) { s = self.applyMove(s, mv); });
    return s;
  };
  Puzzle.prototype.invert = function (alg) {
    return (typeof alg === 'string' ? this.parse(alg) : alg).slice().reverse().map(function (m) { return Object.assign({}, m, { power: -m.power }); });
  };
  Puzzle.prototype.isSolved = function (state) {
    // solved = every face shows one colour (any orientation of the whole puzzle)
    var col = {};
    for (var i = 0; i < this.n; i++) { var f = this.stickers[i].faceIdx; if (col[f] === undefined) col[f] = state[i]; else if (col[f] !== state[i]) return false; }
    return true;
  };
  Puzzle.prototype.equal = function (a, b) { for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

  /* ---------- drawing ---------- */
  var DARK = '#1b1d22', GREY = '#9aa0a6';
  function shrink(poly, c, k) { return poly.map(function (p) { return add(c, mul(sub(p, c), k)); }); }
  function pts(arr) { return arr.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' '); }
  function svgWrap(inner, box, size, label, cls) {
    var pad = 0.04 * Math.max(box[2] - box[0], box[3] - box[1]);
    var vb = [box[0] - pad, box[1] - pad, box[2] - box[0] + 2 * pad, box[3] - box[1] + 2 * pad];
    var w = size, h = size;
    if (vb[2] > vb[3]) h = Math.round(size * vb[3] / vb[2]); else w = Math.round(size * vb[2] / vb[3]);
    return '<svg class="pz-svg ' + (cls || '') + '" viewBox="' + vb.map(function (v) { return v.toFixed(3); }).join(' ') + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + (label || 'Puzzle diagram') + '">' + inner + '</svg>';
  }
  function bbox(list) { var b = [1e9, 1e9, -1e9, -1e9]; list.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); return b; }
  // colours: array of CSS colours per sticker (already masked)
  Puzzle.prototype.facePolys = function (fi) { var self = this; return this.stickers.map(function (s, i) { return i; }).filter(function (i) { return self.stickers[i].faceIdx === fi; }); };
  Puzzle.prototype.faceOutline = function (fi) {
    // convex hull of this face's sticker corners, in 3D
    var f = this.faces[fi], n = f.normal, all = [], self = this;
    this.facePolys(fi).forEach(function (i) { self.stickers[i].poly.forEach(function (p) { all.push(p); }); });
    var c = centroid(all), u = norm(sub(all[0], c)), v = cross(n, u);
    var P = all.map(function (p) { var d = sub(p, c); return { p: p, x: dot(d, u), y: dot(d, v) }; });
    P.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    function cr(o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
    var lo = [], hi = [];
    P.forEach(function (p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 1e-9) lo.pop(); lo.push(p); });
    P.slice().reverse().forEach(function (p) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 1e-9) hi.pop(); hi.push(p); });
    return lo.slice(0, -1).concat(hi.slice(0, -1)).map(function (q) { return q.p; });
  };
  // 3D view: orthographic along `view` (unit vector toward the viewer), `up` hint
  Puzzle.prototype.view3d = function (colors, opts) {
    opts = opts || {};
    var v = norm(opts.view || [1, 1, 1]), upHint = opts.up || [0, 1, 0];
    var right = norm(cross(upHint, v)), up = cross(v, right), self = this;
    function P(p) { return [dot(p, right), -dot(p, up)]; }
    var faces = this.faces.map(function (f, i) { return { i: i, d: dot(f.normal, v) }; }).filter(function (f) { return f.d > 0.05; });
    faces.sort(function (a, b) { return a.d - b.d; });
    var out = '', all = [];
    faces.forEach(function (f) {
      var ol = self.faceOutline(f.i).map(P); ol.forEach(function (p) { all.push(p); });
      out += '<polygon points="' + pts(ol) + '" fill="' + DARK + '" stroke="' + DARK + '" stroke-width="' + (opts.edge || 0.08) + '" stroke-linejoin="round"/>';
      self.facePolys(f.i).forEach(function (si) {
        var s = self.stickers[si];
        out += '<polygon points="' + pts(shrink(s.poly, s.center, opts.shrink || 0.86).map(P)) + '" fill="' + colors[si] + '"/>';
      });
    });
    return svgWrap(out, bbox(all), opts.size || 120, opts.label, opts.cls);
  };
  // Net: each listed face unfolded about its shared edge into the plane of a centre face.
  // layout: [{center:'U', ring:['F',...], dx, dy, flip}] ; faces drawn in 2D basis of the centre face.
  Puzzle.prototype.net = function (colors, opts) {
    opts = opts || {};
    var self = this, out = '', all = [];
    (opts.layout || this.spec.netLayout).forEach(function (grp) {
      var cf = self.faces[self.faceIndex[grp.center]], n = cf.normal;
      var up = grp.up ? norm(grp.up) : (Math.abs(n[1]) > 0.9 ? [0, 0, -1 * Math.sign(n[1])] : [0, 1, 0]);
      up = norm(sub(up, mul(n, dot(up, n))));
      var right = cross(up, n); // looking at the face from outside
      var origin = mul(n, 0);
      function P2(p) { return [dot(p, right) + (grp.dx || 0), -dot(p, up) + (grp.dy || 0)]; }
      function drawFace(fi, xf, partial) {
        var list = self.facePolys(fi);
        if (partial && opts.filter) list = list.filter(opts.filter);
        if (!partial || !opts.filter) {
          var ol = self.faceOutline(fi).map(xf).map(P2); ol.forEach(function (p) { all.push(p); });
          out += '<polygon points="' + pts(ol) + '" fill="' + DARK + '" stroke="' + DARK + '" stroke-width="' + (opts.edge || 0.08) + '" stroke-linejoin="round"/>';
        } else list.forEach(function (si) { var s = self.stickers[si]; var pp = s.poly.map(xf).map(P2); pp.forEach(function (p) { all.push(p); }); out += '<polygon points="' + pts(pp) + '" fill="' + DARK + '" stroke="' + DARK + '" stroke-width="' + (opts.edge || 0.08) + '" stroke-linejoin="round"/>'; });
        list.forEach(function (si) { var s = self.stickers[si]; out += '<polygon points="' + pts(shrink(s.poly, s.center, opts.shrink || 0.86).map(xf).map(P2)) + '" fill="' + colors[si] + '"/>'; });
      }
      drawFace(self.faceIndex[grp.center], function (p) { return p; }, false);
      function hinge(fromIdx, toIdx) { // transform taking face `fromIdx` into the plane of face `toIdx`
        var fn = self.faces[fromIdx].normal, tn = self.faces[toIdx].normal;
        var ang = Math.acos(Math.max(-1, Math.min(1, dot(fn, tn)))), ax = norm(cross(fn, tn));
        var olc = self.faceOutline(toIdx), olf = self.faceOutline(fromIdx);
        var shared = olc.filter(function (p) { return olf.some(function (q) { var d = sub(p, q); return dot(d, d) < 1e-6; }); });
        var pivot = centroid(shared);
        return function (p) { return add(pivot, rotate(sub(p, pivot), ax, ang)); };
      }
      (grp.ring || []).forEach(function (path) {
        path = [grp.center].concat(Array.isArray(path) ? path : [path]);
        var chain = [];
        for (var k = path.length - 1; k > 0; k--) chain.push(hinge(self.faceIndex[path[k]], self.faceIndex[path[k - 1]]));
        drawFace(self.faceIndex[path[path.length - 1]], function (p) { chain.forEach(function (t) { p = t(p); }); return p; }, true);
      });
    });
    return svgWrap(out, bbox(all), opts.size || 220, opts.label, opts.cls);
  };

  var Geo = { Puzzle: Puzzle, v: { dot: dot, add: add, sub: sub, mul: mul, cross: cross, norm: norm, rotate: rotate, centroid: centroid }, GREY: GREY, DARK: DARK };
  if (typeof module !== 'undefined' && module.exports) module.exports = Geo; else root.PuzzleGeo = Geo;
})(typeof self !== 'undefined' ? self : this);
