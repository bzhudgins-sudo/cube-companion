/* Cube Companion - drawing and step-through widgets for the extra puzzles (2x2, 4x4, 5x5, Pyraminx, Megaminx, Square-1). */
(function () {
  'use strict';
  var Defs = window.PuzzleDefs, Sq1 = window.Square1, Geo = window.PuzzleGeo;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- a uniform wrapper around the two kinds of model ---------- */
  function model(id) {
    if (id === 'sq1') return {
      id: id, kind: 'sq1',
      solved: function () { return Sq1.solved(); },
      tokens: function (alg) { return Sq1.parse(alg); },
      apply: function (s, alg) { return Sq1.apply(s, alg); },
      applyTokens: function (s, toks) { return Sq1.apply(s, toks); },
      invert: function (alg) { return Sq1.invert(alg); },
      isSolved: Sq1.isSolved
    };
    var p = Defs.get(id);
    return {
      id: id, kind: p.kind, p: p,
      solved: function () { return p.solvedState(); },
      tokens: function (alg) { return p.parse(alg); },
      apply: function (s, alg) { return p.apply(s, alg); },
      applyTokens: function (s, toks) { return p.apply(s, toks); },
      invert: function (alg) { return p.invert(alg); },
      isSolved: function (s) { return p.isSolved(s); }
    };
  }
  var models = {};
  function get(id) { return models[id] || (models[id] = model(id)); }

  /* ---------- masks: which stickers keep their colour ---------- */
  // expression: comma = OR of terms; term: '&'-joined conditions
  //   has:F   piece currently contains the colour of face F      type:corner|edge|center|wing|midge|tip
  //   only:U  sticker-level: only stickers showing the U colour   layer:U / notlayer:U  piece sits in the U-face layer
  function inLayer(p, pc, face) {
    var m = p.spec.moves[face], st = p.stickers[pc.stickers[0]];
    var d = st.probe[0] * m.axis[0] + st.probe[1] * m.axis[1] + st.probe[2] * m.axis[2];
    return d > m.lo && d < m.hi;
  }
  function colorsFor(m, state, expr) {
    var p = m.p, cols = state.map(function (f) { return p.faces[f].color; });
    if (!expr || expr === 'all') return cols;
    var terms = expr.split(',').map(function (t) { return t.trim().split('&'); });
    var GREY = Geo.GREY;
    return state.map(function (f, i) {
      var pc = p.pieces[p.stickers[i].pieceIdx];
      var show = terms.some(function (conds) {
        return conds.every(function (c) {
          var kv = c.split(':'), k = kv[0], v = kv[1];
          if (k === 'has') return pc.stickers.some(function (s) { return state[s] === p.faceIndex[v]; });
          if (k === 'type') return v.split('|').some(function (t) { return pc.type === t || (t === 'edge' && /wing|midge|edge/.test(pc.type)) || (t === 'center' && /center|fixed/.test(pc.type)); });
          if (k === 'only') return state[i] === p.faceIndex[v];
          if (k === 'layer') return inLayer(p, pc, v);
          if (k === 'notlayer') return !inLayer(p, pc, v);
          return true;
        });
      });
      return show ? cols[i] : GREY;
    });
  }

  /* ---------- views ---------- */
  function draw(id, state, opts) {
    opts = opts || {};
    var m = get(id), size = opts.size || 120, view = opts.view || (m.kind === 'sq1' ? 'layers' : m.kind === 'pyraminx' ? 'net' : m.kind === 'megaminx' ? 'top' : 'iso');
    if (m.kind === 'sq1') {
      var mask = null;
      if (opts.show === 'shape') mask = function () { return false; };
      return Sq1.draw(state, { size: size * 1.7, mask: mask, label: opts.label });
    }
    var p = m.p, cols = colorsFor(m, state, opts.show), label = opts.label || (p.name + ' diagram');
    if (view === 'iso') return p.view3d(cols, { view: [1, 1.15, 1.25], size: size, label: label });
    if (view === 'front') return p.view3d(cols, { view: m.kind === 'pyraminx' ? [0, 0.35, 1] : [0, 0.5, 1], size: size, label: label });
    if (view === 'low') return p.view3d(cols, { view: [0.35, -0.3, 1], size: size, label: label });
    if (view === 'net') return p.net(cols, { size: opts.netSize || size * 1.8, label: label });
    if (view === 'top' || view === 'bottom') {
      var face = view === 'top' ? 'U' : 'D';
      var ring = m.kind === 'megaminx' ? (face === 'U' ? ['F', 'L', 'BL', 'BR', 'R'] : ['B', 'DBL', 'DBR', 'DL', 'DR']) : ['F', 'R', 'B', 'L'];
      var filt = function (si) { return inLayer(p, p.pieces[p.stickers[si].pieceIdx], face); };
      var up = face === 'D' ? [0, 0, 1] : null;
      return p.net(cols, { layout: [{ center: face, ring: ring, up: up }], filter: filt, size: size, label: label });
    }
    if (view === 'ud') return '<span class="pz-pair">' + draw(id, state, Object.assign({}, opts, { view: 'top', label: 'Top layer' })) + draw(id, state, Object.assign({}, opts, { view: 'bottom', label: 'Bottom layer, seen from below' })) + '</span>';
    return p.view3d(cols, { size: size, label: label });
  }

  function startState(node) {
    var m = get(node.dataset.puzzle), s = m.solved();
    if (node.dataset.setup) s = m.apply(s, node.dataset.setup);
    if (node.dataset.state) s = JSON.parse(node.dataset.state);
    if (node.dataset.moves) s = m.apply(s, node.dataset.moves);
    if (node.dataset.alg && node.dataset.mode !== 'after') s = m.applyTokens(s, m.invert(node.dataset.alg));
    return s;
  }

  /* ---------- the widget: diagram + clickable moves + step / play ---------- */
  function render(node) {
    var id = node.dataset.puzzle, m = get(id), alg = node.dataset.alg || '';
    var start; try { start = startState(node); } catch (e) { node.innerHTML = '<p class="error">Diagram error: ' + esc(e.message) + '</p>'; return; }
    var toks = alg ? m.tokens(alg) : [];
    var states = [start]; toks.forEach(function (t) { states.push(m.applyTokens(states[states.length - 1], [t])); });
    var opts = { view: node.dataset.view, show: node.dataset.show, size: Number(node.dataset.size || (id === 'sq1' ? 110 : 110)) };
    node._states = states; node._opts = opts; node._pos = 0;
    var label = node.dataset.label ? '<span class="case-label">' + esc(node.dataset.label) + '</span>' : '';
    var cap = node.dataset.caption ? '<span class="caption">' + esc(node.dataset.caption) + '</span>' : '';
    var moves = toks.map(function (t, i) { return '<button type="button" class="pmv" data-i="' + (i + 1) + '" aria-label="Show the puzzle after move ' + esc(t.text) + '">' + esc(t.text) + '</button>'; }).join('');
    var ctrls = toks.length ? '<div class="pz-ctrls"><button type="button" class="btn tiny pz-reset" aria-label="Back to the start">⟲</button>' +
      '<button type="button" class="btn tiny pz-prev" aria-label="Previous move">◀</button><button type="button" class="btn tiny pz-play" aria-label="Play the moves">▶ Play</button>' +
      '<button type="button" class="btn tiny pz-next" aria-label="Next move">▶|</button><span class="pz-count muted"></span></div>' : '';
    node.innerHTML = '<div class="pz-diagram" aria-live="polite"></div><div class="pz-text">' + label + (moves ? '<div class="pz-moves">' + moves + '</div>' : '') + cap + ctrls + '</div>';
    node.classList.add('rendered', 'pz-' + id);
    show(node, 0);
  }
  function show(node, pos) {
    var states = node._states; pos = Math.max(0, Math.min(states.length - 1, pos)); node._pos = pos;
    node.querySelector('.pz-diagram').innerHTML = draw(node.dataset.puzzle, states[pos], node._opts);
    node.querySelectorAll('.pmv').forEach(function (b) { var i = Number(b.dataset.i); b.classList.toggle('done', i <= pos); b.classList.toggle('cur', i === pos); });
    var c = node.querySelector('.pz-count'); if (c) c.textContent = pos === 0 ? 'start' : pos + ' / ' + (states.length - 1);
  }
  function stop(node) { if (node._timer) { clearInterval(node._timer); node._timer = 0; var b = node.querySelector('.pz-play'); if (b) b.textContent = '▶ Play'; } }
  document.addEventListener('click', function (e) {
    var node = e.target.closest('.pz.rendered'); if (!node) return;
    var b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('pmv')) { stop(node); show(node, Number(b.dataset.i)); }
    else if (b.classList.contains('pz-reset')) { stop(node); show(node, 0); }
    else if (b.classList.contains('pz-prev')) { stop(node); show(node, node._pos - 1); }
    else if (b.classList.contains('pz-next')) { stop(node); show(node, node._pos + 1); }
    else if (b.classList.contains('pz-play')) {
      if (node._timer) { stop(node); return; }
      if (node._pos >= node._states.length - 1) show(node, 0);
      b.textContent = '❚❚ Pause';
      node._timer = setInterval(function () { if (node._pos >= node._states.length - 1) { stop(node); return; } show(node, node._pos + 1); }, 650);
    }
  });
  function renderAll(root) { (root || document).querySelectorAll('.pz:not(.rendered)').forEach(render); }
  window.PuzzleUI = { get: get, draw: draw, colorsFor: colorsFor, render: render, renderAll: renderAll, startState: startState };
  document.addEventListener('DOMContentLoaded', function () { renderAll(); });
})();
