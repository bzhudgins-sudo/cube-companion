/* Notation page: 3D cubes with move buttons */
(function () {
  'use strict';
  var C = window.CubeCore;
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.notation-box').forEach(function (box) {
      var cube = new window.Cube3D(box);
      var queue = Promise.resolve(), pending = 0;
      var pad = document.createElement('div'); pad.className = 'notation-pad';
      box.dataset.moves.split(' ').forEach(function (m) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'move'; b.textContent = m; b.dataset.move = m;
        pad.appendChild(b);
      });
      var r = document.createElement('button'); r.type = 'button'; r.className = 'reset'; r.textContent = 'Reset';
      pad.appendChild(r);
      var last = document.createElement('p'); last.className = 'hint'; last.textContent = 'Tap a move to see it. Drag the cube to look around.';
      box.appendChild(pad); box.appendChild(last);
      pad.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('reset')) { queue = queue.then(function () { cube.setState(C.solvedState()); last.textContent = 'Reset to solved.'; }); return; }
        if (pending > 3) return;
        pending++;
        var mv = C.parse(b.dataset.move)[0];
        queue = queue.then(function () { last.textContent = 'Move: ' + b.dataset.move; return cube.animate(mv, 420); }).then(function () { pending--; });
      });
      box._cube = cube;
    });
  });
})();
