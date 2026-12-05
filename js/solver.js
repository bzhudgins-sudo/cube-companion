/* Solver page: colour input + Kociemba solve in a worker */
(function () {
  'use strict';
  var C = window.CubeCore, $ = function (id) { return document.getElementById(id); };
  var ORDER = ['U', 'L', 'F', 'R', 'B', 'D'];
  var ORIGIN = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
  var START = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 };
  var cur = C.solvedState().slice(); // face letters or '?'
  var paint = 'U', player = null, busy = false;

  function hexFor(f) { return f === '?' ? 'var(--soft)' : C.HEX[C.COLOR_OF[f]]; }
  function render() {
    document.querySelectorAll('#net-input .stk').forEach(function (b) { var i = Number(b.dataset.i); b.style.background = hexFor(cur[i]); b.setAttribute('aria-label', 'Sticker ' + (i + 1) + ': ' + (cur[i] === '?' ? 'empty' : C.colorName(C.COLOR_OF[cur[i]]))); });
    var cnt = {}; cur.forEach(function (f) { cnt[f] = (cnt[f] || 0) + 1; });
    $('counts').innerHTML = ['U', 'R', 'F', 'D', 'L', 'B'].map(function (f) { var n = cnt[f] || 0; return '<span style="color:' + (n === 9 ? 'inherit' : 'var(--red)') + '">' + C.colorName(C.COLOR_OF[f]) + ' ' + n + '/9</span>'; }).join(' · ');
  }
  function msg(t, kind) { var m = $('solver-msg'); m.textContent = t || ''; m.className = 'solver-msg' + (kind ? ' ' + kind : ''); }
  function build() {
    var pal = document.querySelector('.palette');
    ['U', 'R', 'F', 'D', 'L', 'B'].forEach(function (f) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.f = f; b.style.background = C.HEX[C.COLOR_OF[f]];
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', f === paint ? 'true' : 'false'); b.setAttribute('aria-label', C.colorName(C.COLOR_OF[f]));
      pal.appendChild(b);
    });
    pal.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; paint = b.dataset.f; pal.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); }); });
    var net = $('net-input');
    ORDER.forEach(function (f) {
      for (var k = 0; k < 9; k++) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'stk' + (k === 4 ? ' center' : '');
        b.dataset.i = START[f] + k;
        b.style.gridColumn = String(ORIGIN[f][0] + (k % 3) + 1); b.style.gridRow = String(ORIGIN[f][1] + Math.floor(k / 3) + 1);
        if (k === 4) { b.disabled = true; b.title = f + ' centre'; }
        net.appendChild(b);
      }
    });
    var dragging = false;
    function paintAt(el) { var b = el && el.closest && el.closest('.stk'); if (!b || b.disabled) return; cur[Number(b.dataset.i)] = paint; render(); clearSolution(); }
    net.addEventListener('pointerdown', function (e) { dragging = true; paintAt(e.target); });
    net.addEventListener('pointermove', function (e) { if (dragging && e.pointerType === 'mouse') paintAt(document.elementFromPoint(e.clientX, e.clientY)); });
    window.addEventListener('pointerup', function () { dragging = false; });
  }
  function clearSolution() { $('solution-text').textContent = 'Press Solve when your colours are in.'; $('solution-text').classList.add('muted'); if (player) player.load('', cur.indexOf('?') < 0 ? cur : C.solvedState()); msg(''); }
  function setState(s) { cur = s.slice(); render(); clearSolution(); }

  function solve() {
    if (busy) return;
    var str = cur.join('');
    if (str.indexOf('?') >= 0) { msg('Some stickers are still empty.', 'err'); return; }
    var err = C.validate(str);
    if (err) { msg(err, 'err'); return; }
    if (C.isSolved(cur)) { msg('That cube is already solved!', 'ok'); $('solution-text').textContent = 'Nothing to do.'; return; }
    busy = true; $('solve').disabled = true;
    msg(window.CubeWorker.isReady() ? 'Solving…' : 'Getting the solver ready (first time only, a few seconds)…');
    var startState = cur.slice();
    window.CubeWorker.solve(str).then(function (r) {
      busy = false; $('solve').disabled = false;
      var moves = C.parse(r.solution);
      var check = C.isSolved(C.apply(startState, moves));
      if (!check) { msg('Something went wrong with that solution. Please check your colours.', 'err'); return; }
      msg('Solved in ' + moves.length + ' moves.', 'ok');
      var t = $('solution-text'); t.classList.remove('muted'); t.textContent = r.solution;
      player.load(r.solution, startState);
      window.CC.lastSolution = { start: startState.join(''), solution: r.solution };
    }).catch(function (e) { busy = false; $('solve').disabled = false; msg('Solver error: ' + e.message, 'err'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    build(); render();
    player = new window.CubePlayer($('solution-player'), { alg: '', start: cur });
    if (typeof Worker !== 'undefined') window.CubeWorker.warm();
    $('solve').addEventListener('click', solve);
    $('reset').addEventListener('click', function () { setState(C.solvedState()); });
    $('clear').addEventListener('click', function () { var s = C.solvedState().map(function (f, i) { return i % 9 === 4 ? f : '?'; }); cur = s; render(); clearSolution(); msg('Now paint every sticker.'); });
    $('random').addEventListener('click', function () {
      msg('Making a random scramble…');
      var apply = function (scr) { setState(C.apply(C.solvedState(), scr)); $('moves-in').value = scr; msg('Scrambled with: ' + scr); };
      if (window.CubeWorker.isReady()) window.CubeWorker.scramble(1).then(function (l) { apply(l[0]); });
      else apply(C.randomMoveScramble(25));
    });
    $('moves-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('moves-in').value.trim();
      var all = C.parse(v), moves = all.filter(function (m) { return 'URFDLB'.indexOf(m.base) >= 0; });
      if (!moves.length) { msg('Type some face moves, e.g. R U R\' U\'.', 'err'); return; }
      setState(C.apply(C.solvedState(), moves));
      msg('Applied ' + moves.length + ' moves.' + (all.length > moves.length ? ' (Rotations, slices and wide moves were skipped. Use face moves only.)' : ''));
    });
  });
})();
