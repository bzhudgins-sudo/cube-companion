/* Cube Companion - SVG diagrams drawn from a 54-sticker colour array (letters W Y G B R O X). */
(function (root) {
  'use strict';
  var C = root.CubeCore || (typeof require !== 'undefined' ? require('./cube-core.js') : null);
  var HEX = C.HEX;
  function fill(c) { return HEX[c] || HEX.X; }

  // Isometric view of U, F, R faces.
  function iso(cols, opts) {
    opts = opts || {};
    var size = opts.size || 120, cos30 = Math.cos(Math.PI / 6), sin30 = 0.5;
    var under = !!opts.under;
    function P(x, y, z) { return under ? [(x - z) * cos30, -y - (x + z) * sin30] : [(x - z) * cos30, -y + (x + z) * sin30]; }
    var polys = [];
    function quad(center, du, dv, color) {
      var g = 0.44; // half sticker (0.5 minus gap)
      var pts = [[-g, -g], [g, -g], [g, g], [-g, g]].map(function (o) {
        return P(center[0] + du[0] * o[0] + dv[0] * o[1], center[1] + du[1] * o[0] + dv[1] * o[1], center[2] + du[2] * o[0] + dv[2] * o[1]);
      });
      polys.push('<polygon points="' + pts.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' ') + '" fill="' + fill(color) + '"/>');
    }
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      if (under) quad([c - 1, -1.5, 1 - r], [1, 0, 0], [0, 0, -1], cols[27 + r * 3 + c]); // D (seen from below)
      else quad([c - 1, 1.5, r - 1], [1, 0, 0], [0, 0, 1], cols[r * 3 + c]);       // U
      quad([c - 1, 1 - r, 1.5], [1, 0, 0], [0, -1, 0], cols[18 + r * 3 + c]);       // F
      quad([1.5, 1 - r, 1 - c], [0, 0, -1], [0, -1, 0], cols[9 + r * 3 + c]);       // R
    }
    // body outline
    var yy = under ? -1 : 1;
    var o = [P(-1.5, 1.5 * yy, -1.5), P(1.5, 1.5 * yy, -1.5), P(1.5, -1.5 * yy, -1.5), P(1.5, -1.5 * yy, 1.5), P(-1.5, -1.5 * yy, 1.5), P(-1.5, 1.5 * yy, 1.5)];
    var body = '<polygon class="cube-body" points="' + o.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' ') + '" fill="#1b1d22" stroke="#1b1d22" stroke-width="0.12" stroke-linejoin="round"/>';
    var vb = [-3 * cos30 - 0.15, -1.5 - 1.5 - 0.15, 6 * cos30 + 0.3, 6 + 0.3].map(function (v) { return v.toFixed(3); }).join(' ');
    return '<svg class="cube-svg" viewBox="' + vb + '" width="' + size + '" height="' + size + '" role="img" aria-label="' + (opts.label || 'Cube diagram') + '">' + body + polys.join('') + '</svg>';
  }

  // Top-down last-layer view: U face plus the top row of each side; optional arrows.
  function topdown(cols, opts) {
    opts = opts || {};
    var size = opts.size || 120, cell = 1, s = 0.42, rects = [];
    function sq(x, y, w, h, c) { rects.push('<rect x="' + x.toFixed(3) + '" y="' + y.toFixed(3) + '" width="' + w.toFixed(3) + '" height="' + h.toFixed(3) + '" rx="0.08" fill="' + fill(c) + '"/>'); }
    rects.push('<rect x="-0.06" y="-0.06" width="3.12" height="3.12" rx="0.12" fill="#1b1d22"/>');
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) sq(c + 0.05, r + 0.05, 0.9, 0.9, cols[r * 3 + c]);
    for (var i = 0; i < 3; i++) {
      sq(i + 0.08, 3.1, 0.84, s - 0.06, cols[18 + i]);          // F top row (below)
      sq(2 - i + 0.08, -s + 0.04, 0.84, s - 0.06, cols[45 + i]);  // B top row (above, reversed)
      sq(3.1, 2 - i + 0.08, s - 0.06, 0.84, cols[9 + i]);        // R top row (right)
      sq(-s + 0.04, i + 0.08, s - 0.06, 0.84, cols[36 + i]);      // L top row (left)
    }
    var arrows = '';
    if (opts.arrows && opts.arrows.length) {
      arrows = opts.arrows.map(function (a) {
        var x1 = a.from[0] + 0.5, y1 = a.from[1] + 0.5, x2 = a.to[0] + 0.5, y2 = a.to[1] + 0.5;
        var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy), ux = dx / L, uy = dy / L, sh = 0.2;
        x1 += ux * sh; y1 += uy * sh; x2 -= ux * sh; y2 -= uy * sh;
        return '<line x1="' + x1.toFixed(3) + '" y1="' + y1.toFixed(3) + '" x2="' + x2.toFixed(3) + '" y2="' + y2.toFixed(3) + '" stroke="#111" stroke-width="0.09" marker-end="url(#ah)"' + (a.both ? ' marker-start="url(#ah)"' : '') + '/>';
      }).join('');
    }
    var defs = '<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#111"/></marker></defs>';
    return '<svg class="cube-svg ll" viewBox="-0.5 -0.5 4 4" width="' + size + '" height="' + size + '" role="img" aria-label="' + (opts.label || 'Last layer diagram') + '">' + defs + rects.join('') + arrows + '</svg>';
  }

  // Arrows showing where each top-layer piece must travel (for PLL diagrams).
  function pllArrows(state, setup) {
    var solved = C.apply(C.solvedState(), setup || '');
    var homes = {}, list = [];
    function cubiesTop(st) {
      var out = [];
      for (var x = -1; x <= 1; x++) for (var z = -1; z <= 1; z++) {
        if (x === 0 && z === 0) continue;
        var k = x + ',1,' + z, idx = C.CUBIE_STICKERS[k];
        var id = idx.map(function (j) { return st[j]; }).sort().join('');
        out.push({ x: x, z: z, id: id });
      }
      return out;
    }
    cubiesTop(solved).forEach(function (c) { homes[c.id] = c; });
    cubiesTop(state).forEach(function (c) {
      var h = homes[c.id];
      if (h && (h.x !== c.x || h.z !== c.z)) list.push({ from: [c.x + 1, c.z + 1], to: [h.x + 1, h.z + 1] });
    });
    // merge 2-cycles into double-headed arrows
    var out = [];
    list.forEach(function (a) {
      var rev = out.find(function (b) { return b.from[0] === a.to[0] && b.from[1] === a.to[1] && b.to[0] === a.from[0] && b.to[1] === a.from[1]; });
      if (rev) rev.both = true; else out.push(a);
    });
    return out;
  }

  // Flat net (for scrambles / solver previews): U on top, L F R B in a row, D below.
  function net(cols, opts) {
    opts = opts || {};
    var w = opts.width || 240, parts = [], cell = 1;
    var origin = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
    var faceStart = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 };
    Object.keys(origin).forEach(function (f) {
      parts.push('<rect x="' + (origin[f][0] - 0.02) + '" y="' + (origin[f][1] - 0.02) + '" width="3.04" height="3.04" rx="0.18" fill="#1b1d22"/>');
      for (var i = 0; i < 9; i++) {
        var x = origin[f][0] + (i % 3), y = origin[f][1] + Math.floor(i / 3);
        parts.push('<rect x="' + (x + 0.05) + '" y="' + (y + 0.05) + '" width="0.9" height="0.9" rx="0.12" fill="' + fill(cols[faceStart[f] + i]) + '"/>');
      }
    });
    return '<svg class="cube-net" viewBox="-0.1 -0.1 12.2 9.2" width="' + w + '" height="' + (w * 9.2 / 12.2).toFixed(0) + '" role="img" aria-label="' + (opts.label || 'Cube net') + '">' + parts.join('') + '</svg>';
  }

  var api = { iso: iso, topdown: topdown, pllArrows: pllArrows, net: net };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CubeSVG = api;
})(this);
